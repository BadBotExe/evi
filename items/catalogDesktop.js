import { connectInlineDropdown } from '../shell/ui/overlays.js?v=06035a317c';
import { connectTabNavigation, connectTabScrolling, createTabScrollButtons } from '../shell/ui/horizontalTabs.js?v=bb36030279';
import { createCatalogFilterControls } from './catalogFilterControls.js?v=f71a0e1cfd';

const MIN_DETAILS_WIDTH = 360;
const DIVIDER_WIDTH = 12;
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



export function createCatalogDesktop(node, t, { activate, close, closeAll, keepCurrent, hide, changeCategory, toggle, reset }) {
    const layout = node('div', null, 'catalog-desktop-layout');
    const left = node('div', null, 'catalog-desktop-list ui-panel-stack');
    const resultsPanel = node('div', null, 'catalog-desktop-results ui-surface-panel ui-surface-radius-sm');
    const scroll = node('div', null, 'catalog-desktop-scroll ui-scroll-region');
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
    const tabs = node('div', null, 'catalog-desktop-tabs');
    const { previous, next, updateLabels } = createTabScrollButtons(node, tabs);
    tabs.setAttribute('role', 'tablist');
    connectTabNavigation(tabs);
    connectTabScrolling(tabs);
    const hideButton = node('button', '\u00d7', 'ui-button-surface ui-button-close');
    hideButton.type = 'button';
    hideButton.addEventListener('click', hide);
    const header = node('div');
    const body = node('div', null, 'catalog-desktop-scroll catalog-desktop-body ui-scroll-region');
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

    tabs.addEventListener('scroll', updateScrollControls);
    new ResizeObserver(updateOverflow).observe(bar);
    top.append(bar, header);
    right.append(top, body);
    resultsPanel.append(scroll);
    left.append(resultsPanel);
    layout.append(left, divider, right);
    divider.hidden = right.hidden = true;
    connectCatalogDivider(divider, layout, left);

    const filterBar = node('div', null, 'catalog-desktop-bar');
    const { categories, chips, renderFilters: renderChoices } = createCatalogFilterControls(node, t, {
        idPrefix: 'catalog-desktop-filter',
        tabClass: 'catalog-desktop-categories ui-filter-chips',
        chipClass: 'catalog-desktop-chips ui-filter-chips',
        changeCategory,
        toggle
    });
    const resetButton = node('button', null, 'ui-button-text ui-contextual-link catalog-desktop-reset');
    resetButton.type = 'button';
    resetButton.dataset.contextualLink = 'plain';
    resetButton.addEventListener('click', reset);
    filterBar.append(categories, resetButton);

    function renderFilters(...args) {
        resetButton.textContent = t('catalog.reset');
        renderChoices(...args);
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
        updateLabels(t('catalog.scrollTabsLeft'), t('catalog.scrollTabsRight'));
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

    return { layout, left, resultsPanel, scroll, header, body, tabs, filterBar, chips, renderFilters, renderTabs };
}
