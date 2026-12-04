import { connectInlineDropdown } from '../shell/ui/overlays.js?v=35d2919766';

const MIN_DETAILS_WIDTH = 360;
const DIVIDER_WIDTH = 9;
const RESIZE_SPACE = MIN_DETAILS_WIDTH + DIVIDER_WIDTH;

export function createCatalogTabs() {
    const ids = new Set();
    const recentlyActive = new Set();
    let active = null;
    let visible = false;
    return {
        ids,
        get active() { return active; },
        get activationOrder() { return [...recentlyActive]; },
        get visible() { return visible; },
        open(id) {
            ids.add(id);
            recentlyActive.delete(id);
            recentlyActive.add(id);
            active = id;
            visible = true;
        },
        close(id) {
            ids.delete(id);
            recentlyActive.delete(id);
            if (active === id) active = [...recentlyActive].at(-1) ?? null;
            if (!ids.size) visible = false;
        },
        hide() { visible = false; },
        show() { visible = ids.size > 0; },
        clear() {
            ids.clear();
            recentlyActive.clear();
            active = null;
            visible = false;
        }
    };
}

export function catalogSplitWidth(width, available) {
    return Math.max(260, Math.min(available - RESIZE_SPACE, width));
}

export function connectCatalogDivider(divider, layout, left) {
    function resize(width) {
        const value = catalogSplitWidth(width, layout.clientWidth);
        layout.style.setProperty('--catalog-list-width', value + 'px');
        divider.setAttribute('aria-valuenow', String(Math.round(value)));
    }

    divider.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        divider.focus();
        const start = event.clientX;
        const width = left.offsetWidth;
        const pointer = event.pointerId;
        divider.setPointerCapture(pointer);
        divider.classList.add('is-resizing');
        function move(event) {
            if (event.pointerId === pointer) resize(width + event.clientX - start);
        }
        divider.addEventListener('pointermove', move);
        divider.addEventListener('lostpointercapture', () => {
            divider.removeEventListener('pointermove', move);
            divider.classList.remove('is-resizing');
        }, { once: true });
    });

    divider.addEventListener('keydown', event => {
        const widths = {
            ArrowLeft: left.offsetWidth - 24,
            ArrowRight: left.offsetWidth + 24,
            Home: 260,
            End: layout.clientWidth - RESIZE_SPACE
        };
        if (!Object.hasOwn(widths, event.key)) return;
        event.preventDefault();
        resize(widths[event.key]);
    });

    new ResizeObserver(() => {
        if (divider.hidden) return;
        divider.setAttribute('aria-valuemax', String(layout.clientWidth - RESIZE_SPACE));
        const width = layout.style.getPropertyValue('--catalog-list-width');
        if (width) resize(parseFloat(width));
        else divider.setAttribute('aria-valuenow', String(left.offsetWidth));
    }).observe(layout);
    new ResizeObserver(() => {
        if (!divider.hidden) divider.setAttribute('aria-valuenow', String(left.offsetWidth));
    }).observe(left);
}



function connectTabNavigation(tabs) {
    tabs.addEventListener('keydown', event => {
        if (!event.target.matches('[role="tab"]')) return;
        const buttons = [...tabs.querySelectorAll('[role="tab"]')];
        const index = buttons.indexOf(event.target);
        const next = {
            ArrowLeft: (index + buttons.length - 1) % buttons.length,
            ArrowRight: (index + 1) % buttons.length,
            Home: 0,
            End: buttons.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        buttons[next].click();
        tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
    });
}

function connectTabScrolling(tabs) {
    const hasOverflow = () => tabs.scrollWidth > tabs.clientWidth;
    tabs.addEventListener('wheel', event => {
        const { deltaMode, deltaX, deltaY } = event;
        if (event.defaultPrevented || event.ctrlKey || event.shiftKey || deltaX || !deltaY || !hasOverflow()) return;
        const unit = deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(tabs).fontSize)
            : deltaMode === WheelEvent.DOM_DELTA_PAGE ? tabs.clientWidth : 1;
        const previous = tabs.scrollLeft;
        tabs.scrollLeft += deltaY * unit;
        if (tabs.scrollLeft !== previous) event.preventDefault();
    }, { passive: false });

    let press = null;
    let suppressClick = false;
    tabs.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        suppressClick = false;
        if (hasOverflow()) press = { id: event.pointerId, x: event.clientX, offset: tabs.scrollLeft };
    });
    tabs.addEventListener('pointermove', event => {
        if (press?.id !== event.pointerId) return;
        if (!(event.buttons & 1)) {
            finishDrag(event);
            return;
        }
        const distance = event.clientX - press.x;
        if (!suppressClick) {
            if (Math.abs(distance) < 5) return;
            tabs.setPointerCapture(event.pointerId);
            suppressClick = true;
            tabs.classList.add('is-dragging');
        }
        tabs.scrollLeft = press.offset - distance;
    });

    function finishDrag(event) {
        if (press?.id !== event.pointerId) return;
        press = null;
        tabs.classList.remove('is-dragging');
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        tabs.addEventListener(type, finishDrag);
    }
    tabs.addEventListener('pointerleave', event => {
        if (!suppressClick) finishDrag(event);
    });
    tabs.addEventListener('click', event => {
        if (!suppressClick || !event.detail) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
}

export function createCatalogDesktop(node, t, { activate, close, closeAll, keepCurrent, hide, changeCategory, toggle, reset }) {
    const layout = node('div', null, 'catalog-desktop-layout');
    const left = node('div', null, 'catalog-desktop-list ui-surface-panel ui-surface-radius-sm');
    const scroll = node('div', null, 'catalog-desktop-scroll');
    const divider = node('div', null, 'catalog-desktop-divider');
    divider.tabIndex = 0;
    divider.setAttribute('role', 'separator');
    divider.setAttribute('aria-orientation', 'vertical');
    divider.setAttribute('aria-valuemin', '260');
    const right = node('section', null, 'catalog-desktop-details ui-surface-panel ui-surface-radius-sm');
    right.id = 'catalog-desktop-details';
    divider.setAttribute('aria-controls', right.id);
    const top = node('div', null, 'catalog-desktop-detail-top');
    const bar = node('div', null, 'catalog-desktop-bar catalog-desktop-tabbar');
    const previous = node('button', '‹', 'ui-button-surface ui-button-compact');
    const next = node('button', '›', 'ui-button-surface ui-button-compact');
    const allItems = node('button', null, 'ui-button-surface ui-button-compact ui-dropdown-trigger');
    const dropdown = node('div', null, 'ui-inline-dropdown ui-inline-dropdown-with-action');
    const dropdownOptions = node('div', null, 'ui-inline-dropdown-options');
    dropdown.id = 'catalog-desktop-opened-items';
    const itemList = connectInlineDropdown(allItems, dropdown, { boundary: right });
    const separator = node('hr', null, 'ui-inline-dropdown-separator');
    const closeAllButton = node('button', null, 'ui-inline-dropdown-option ui-inline-dropdown-action catalog-close-all-tabs');
    closeAllButton.type = 'button';
    closeAllButton.addEventListener('click', () => {
        itemList.close();
        closeAll();
    });
    const keepCurrentButton = node('button', null, 'ui-inline-dropdown-option ui-inline-dropdown-action catalog-keep-current-tab');
    keepCurrentButton.type = 'button';
    keepCurrentButton.addEventListener('click', () => {
        itemList.close();
        keepCurrent();
    });
    dropdown.append(dropdownOptions, separator, keepCurrentButton, closeAllButton);
    for (const button of [previous, next]) button.type = 'button';
    const tabs = node('div', null, 'catalog-desktop-tabs');
    tabs.setAttribute('role', 'tablist');
    connectTabNavigation(tabs);
    connectTabScrolling(tabs);
    const hideButton = node('button', '\u00d7', 'ui-button-surface ui-button-close');
    hideButton.type = 'button';
    hideButton.addEventListener('click', hide);
    const header = node('div');
    const body = node('div', null, 'catalog-desktop-scroll catalog-desktop-body');
    body.id = 'catalog-desktop-tab-content';
    body.setAttribute('role', 'tabpanel');
    bar.append(previous, tabs, next, allItems, hideButton, dropdown);

    function endInset() {
        return parseFloat(getComputedStyle(tabs).paddingInlineEnd);
    }

    function updateScrollControls() {
        previous.disabled = tabs.scrollLeft < 1;
        const last = tabs.lastElementChild;
        next.disabled = !last || last.getBoundingClientRect().right <= tabs.getBoundingClientRect().right - endInset() + 0.5;
    }

    function revealActive() {
        const tab = tabs.querySelector('[aria-selected="true"]')?.parentElement;
        if (!tab) return;
        const bounds = tab.getBoundingClientRect();
        const track = tabs.getBoundingClientRect();
        if (bounds.left < track.left) tabs.scrollLeft -= track.left - bounds.left;
        else if (bounds.right > track.right - endInset()) {
            tabs.scrollLeft += Math.ceil(bounds.right - track.right + endInset());
        }
    }

    function updateOverflow() {
        if (right.hidden) return;
        const last = tabs.lastElementChild;
        const contentWidth = last
            ? last.getBoundingClientRect().right - tabs.getBoundingClientRect().left + tabs.scrollLeft + endInset()
            : 0;
        const gap = parseFloat(getComputedStyle(bar).columnGap);
        const overflow = contentWidth > bar.clientWidth - hideButton.offsetWidth - allItems.offsetWidth - 2 * gap + 1;
        previous.hidden = next.hidden = !overflow;
        updateScrollControls();
    }

    previous.addEventListener('click', () => tabs.scrollBy({ left: -160, behavior: 'smooth' }));
    next.addEventListener('click', () => tabs.scrollBy({ left: 160, behavior: 'smooth' }));
    tabs.addEventListener('scroll', updateScrollControls);
    new ResizeObserver(updateOverflow).observe(bar);
    top.append(bar, header);
    right.append(top, body);
    left.append(scroll);
    layout.append(left, divider, right);
    divider.hidden = right.hidden = true;
    connectCatalogDivider(divider, layout, left);

    const filterBar = node('div', null, 'catalog-desktop-bar');
    const categories = node('div', null, 'catalog-desktop-categories');
    categories.setAttribute('role', 'tablist');
    connectTabNavigation(categories);
    const chips = node('div', null, 'catalog-desktop-chips');
    chips.id = 'catalog-desktop-filter-options';
    chips.setAttribute('role', 'tabpanel');
    const resetButton = node('button', null, 'ui-contextual-link catalog-desktop-reset');
    resetButton.type = 'button';
    resetButton.addEventListener('click', reset);
    filterBar.append(categories, resetButton);
    const categoryButtons = new Map();
    function addCategoryButton(id) {
        const button = node('button', null, 'ui-button-surface ui-button-compact');
        button.id = 'catalog-desktop-filter-' + id;
        button.type = 'button';
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-controls', chips.id);
        button.addEventListener('click', () => changeCategory(id));
        categoryButtons.set(id, button);
        categories.append(button);
        return button;
    }

    for (const id of ['type', 'mechanic']) addCategoryButton(id);
    const categoryDivider = node('span', null, 'ui-vertical-separator');
    categoryDivider.setAttribute('aria-hidden', 'true');
    categoryDivider.hidden = true;
    categories.append(categoryDivider);

    function renderFilters(active, filterTabs, selectionFor, counts) {
        categories.setAttribute('aria-label', t('catalog.filters'));
        resetButton.textContent = t('catalog.reset');
        const visible = new Set(filterTabs.map(tab => tab.id));
        const activeId = active.id;
        let restoreFocus = false;
        for (const [id, button] of categoryButtons) {
            if (visible.has(id)) continue;
            restoreFocus ||= document.activeElement === button;
            button.remove();
            categoryButtons.delete(id);
        }
        categoryDivider.hidden = !filterTabs.some(tab => tab.contextual);
        let previous = categoryDivider;
        for (const { id, label, contextual } of filterTabs) {
            const button = categoryButtons.get(id) ?? addCategoryButton(id);
            if (contextual) {
                if (previous.nextElementSibling !== button) previous.after(button);
                previous = button;
            }
            const count = selectionFor(id).size;
            button.textContent = label + (count ? ' (' + count + ')' : '');
            button.setAttribute('aria-selected', String(id === activeId));
            button.tabIndex = id === activeId ? 0 : -1;
        }
        const activeButton = categoryButtons.get(activeId);
        chips.setAttribute('aria-labelledby', activeButton.id);
        const selection = selectionFor(activeId);

        const focused = chips.contains(document.activeElement) ? document.activeElement.dataset.filter : null;
        chips.replaceChildren(...active.choices.map(id => {
            const count = counts.get(id) ?? 0;
            const selected = selection.has(id);
            const button = node('button', active.labelFor(id), 'ui-button-surface ui-button-compact');
            button.append(' ', node('span', String(count), 'ui-control-count'));
            button.type = 'button';
            button.dataset.filter = id;
            button.disabled = !count && !selected;
            button.setAttribute('aria-pressed', String(selected));
            button.addEventListener('click', () => toggle(activeId, id));
            return button;
        }));
        if (focused !== null) {
            const button = [...chips.children].find(button => button.dataset.filter === focused && !button.disabled);
            (button ?? activeButton).focus({ preventScroll: true });
        } else if (restoreFocus) {
            activeButton.focus({ preventScroll: true });
        }
    }

    function renderTabs(state, name) {
        right.hidden = divider.hidden = !state.visible;
        if (!state.visible) {
            itemList.close();
            if (!state.ids.size) {
                tabs.replaceChildren();
                dropdownOptions.replaceChildren();
                body.removeAttribute('aria-labelledby');
            }
            return;
        }
        const restoreFocus = tabs.contains(document.activeElement);
        previous.setAttribute('aria-label', t('catalog.scrollTabsLeft'));
        next.setAttribute('aria-label', t('catalog.scrollTabsRight'));
        allItems.textContent = String(state.ids.size);
        allItems.setAttribute('aria-label', t('catalog.listOpened', { count: state.ids.size }));
        divider.setAttribute('aria-label', t('catalog.resize'));
        hideButton.setAttribute('aria-label', t('catalog.hidePanel'));
        tabs.setAttribute('aria-label', t('catalog.openItems'));
        const offset = tabs.scrollLeft;
        let activeButton;
        tabs.replaceChildren(...[...state.ids].map(id => {
            const active = state.active === id;
            const label = name(id);
            const tab = node('div', null, 'ui-tab');
            tab.setAttribute('role', 'presentation');
            tab.setAttribute('aria-current', String(active));
            const button = node('button', label, 'ui-button-compact ui-tab-name');
            button.title = label;
            button.id = 'catalog-tab-' + id;
            button.type = 'button';
            button.setAttribute('role', 'tab');
            button.setAttribute('aria-controls', body.id);
            button.setAttribute('aria-selected', String(active));
            button.tabIndex = active ? 0 : -1;
            button.addEventListener('click', () => activate(id));
            button.addEventListener('keydown', event => {
                if (event.key === 'Delete') {
                    event.preventDefault();
                    close(id);
                }
            });
            const dismiss = node('button', '\u00d7', 'ui-button-close');
            dismiss.type = 'button';
            dismiss.setAttribute('aria-label', t('catalog.closeTab', { item: label }));
            dismiss.addEventListener('click', () => close(id));
            if (active) activeButton = button;
            tab.append(button, dismiss);
            return tab;
        }));
        body.setAttribute('aria-labelledby', activeButton.id);
        tabs.scrollLeft = offset;
        if (restoreFocus) activeButton.focus({ preventScroll: true });
        dropdownOptions.replaceChildren(...[...state.ids].map(id => {
            const option = node('button', name(id), 'ui-inline-dropdown-option');
            option.type = 'button';
            option.setAttribute('aria-current', String(id === state.active));
            option.addEventListener('click', () => {
                itemList.close();
                activate(id);
                tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
            });
            return option;
        }));
        keepCurrentButton.textContent = t('catalog.keepCurrentTab');
        keepCurrentButton.disabled = state.ids.size < 2;
        closeAllButton.textContent = t('catalog.closeAllTabs');
        updateOverflow();
        revealActive();
        updateScrollControls();
    }

    return { layout, left, scroll, header, body, tabs, filterBar, chips, renderFilters, renderTabs };
}
