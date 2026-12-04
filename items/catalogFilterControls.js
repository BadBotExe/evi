import { connectTabNavigation, connectTabScrolling, createTabScrollButtons, revealHorizontalTab } from '../shell/ui/horizontalTabs.js?v=bb36030279';

function createFilterTabRail(node, t, categories) {
    const rail = node('div', null, 'catalog-mobile-filter-tab-rail');
    const { previous, next, updateLabels } = createTabScrollButtons(node, categories);
    previous.hidden = next.hidden = true;
    rail.append(previous, categories, next);

    function updateBoundaries() {
        previous.disabled = categories.scrollLeft < 1;
        next.disabled = categories.scrollWidth - categories.clientWidth - categories.scrollLeft < 1;
    }

    function update() {
        const first = categories.firstElementChild.getBoundingClientRect();
        const last = categories.querySelector('[role="tab"]:last-of-type').getBoundingClientRect();
        const style = getComputedStyle(categories);
        const inset = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const overflow = last.right - first.left + inset > rail.clientWidth + 0.5;
        previous.hidden = next.hidden = !overflow;
        updateLabels(t('catalog.scrollTabsLeft'), t('catalog.scrollTabsRight'));
        updateBoundaries();
    }

    categories.addEventListener('scroll', updateBoundaries, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(rail);
    return { rail, update, disconnect: () => resize.disconnect() };
}

export function createCatalogFilterControls(node, t, { idPrefix, tabClass, chipClass, changeCategory, toggle, scrollable }) {
    const categories = node('div', null, tabClass);
    categories.setAttribute('role', 'tablist');
    connectTabNavigation(categories);
    if (scrollable) connectTabScrolling(categories, { horizontalWheel: true });
    const chips = node('div', null, chipClass);
    chips.id = idPrefix + '-options';
    chips.setAttribute('role', 'tabpanel');
    const categoryButtons = new Map();
    function addCategoryButton(id) {
        const button = node('button', null, 'ui-button-surface ui-button-compact');
        button.id = idPrefix + '-' + id;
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
    const navigation = scrollable ? createFilterTabRail(node, t, categories) : null;

    function renderFilters(active, filterTabs, selectionFor, counts) {
        categories.setAttribute('aria-label', t('catalog.filters'));
        const visible = new Set(filterTabs.map(tab => tab.id));
        const activeId = active.id;
        const previousActive = categories.querySelector('[aria-selected="true"]');
        const offset = categories.scrollLeft;
        const chipOffset = chips.scrollTop;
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
        if (scrollable) {
            navigation.update();
            categories.scrollLeft = offset;
            if (previousActive !== activeButton) revealHorizontalTab(categories, activeButton);
        }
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
        if (scrollable) chips.scrollTop = previousActive === activeButton ? chipOffset : 0;
        if (focused !== null) {
            const button = [...chips.children].find(button => button.dataset.filter === focused && !button.disabled);
            (button ?? activeButton).focus({ preventScroll: true });
        } else if (restoreFocus) {
            activeButton.focus({ preventScroll: true });
        }
    }

    return {
        categories, chips, renderFilters,
        tabRail: navigation?.rail,
        disconnect: navigation?.disconnect
    };
}
