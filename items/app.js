import { localeState } from '../i18n/localeState.js?v=4b16b5aec1';
import { formatFixedNumber, formatFishQuantity } from '../bonuses/lib/utils.js?v=c411872a46';
import { gameTerm, onLocaleChange, t, translateLabel } from '../i18n/locale.js?v=4b38534be7';
import { loadSmithData } from '../smith/app/dataLoader.js?v=6f50730a77';
import { createAssetNode, renderSmithRecipeRows } from '../smith/module.js?v=f5ee61bad9';
import { searchIcon } from '../shell/layout/shellLayout.js?v=2a22606994';
import { effectiveRouteSearch, preservePublishedHref, resolveTopLevelRoute, resolvePublishedPath } from '../shell/routing/routeResolver.js?v=d6c3ab1a1a';
import { publishedLinkHref, syncPublishedMetadata } from '../shell/routing/publishedRoutes.js?v=3773ce5e78';
import { openOverlay } from '../shell/ui/overlays.js?v=dde5391c8e';
import { isAtlasImageAsset } from '../shell/lib/imageAtlas.js?v=2593e30b08';
import { buildFlattenedSmithRecipeRows, hasSmithRecipe } from '../smith/app/recipeTree.js?v=b35f588051';
import gameRu from '../i18n/game-ru.js?v=da4d80f411';
import { buildCatalog, catalogBonusSourceHref, catalogFilterTypes, catalogHref, catalogQueryLimit, catalogRouteKeys, catalogSourceGroups, catalogSubtypeOptions, filterCatalog, filterDesktopCatalog, parseCatalogFilters, parseCatalogSearch, sourceLocation } from './catalog.js?v=57b297a962';
import { createCatalogDesktop, createCatalogTabs } from './catalogDesktop.js?v=fbb4b3cf04';

import { createCatalogFilterControls } from './catalogFilterControls.js?v=f71a0e1cfd';
import { buildItemUsage } from './itemUsage.js?v=ad842e222a';
import { renderItemUsage } from './itemUsageContent.js?v=35da600740';

async function readJson(url) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
    return response.json();
}

function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
}

const itemName = item => gameTerm('item', item.id, translateLabel(item.name));
const searchNames = item => [item.name, itemName(item), gameRu.item[item.id]].filter(Boolean);
function sortedFilterChoices(ids, labelFor) {
    return ids.map(id => [id, labelFor(id)])
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id]) => id);
}

function sourceNavigationLink(name, href, _desktop, variant = 'navigation') {
    const link = node('a', name, 'ui-contextual-link');
    link.dataset.contextualLink = variant;
    link.href = publishedLinkHref(href);
    link.dataset.shellLink = '';
    return link;
}

function dropLink(drop, source) {
    const modeKeys = { normal: 'n', hard: 'h', nightmare: 'nm' };
    const params = new URLSearchParams({ c: drop.card.key ?? drop.card.id, t: 'd' });
    if (modeKeys[drop.modes[0]]) params.set('m', modeKeys[drop.modes[0]]);
    const link = sourceNavigationLink(source, '/cards?' + params, true);
    link.title = t('catalog.dropTable');
    link.setAttribute('aria-label', t('catalog.dropCard', { source }));
    return link;
}

function ingredientCombination(components, chance) {
    const combination = node('strong', null, 'catalog-source-requirements');
    components.forEach((component, index) => {
        if (index) combination.append(' + ');
        combination.append(component);
    });
    if (Number.isFinite(chance)) {
        const value = formatFixedNumber(chance, { maximumFractionDigits: 1 });
        combination.append(' ', node('small', t('catalog.recipeChance', { chance: value })));
    }
    return combination;
}

function groupedSourceName(name, type) {
    const prefix = '(' + type + ') ';
    return name?.toLowerCase().startsWith(prefix) ? name.slice(prefix.length) : name;
}

function sourceLists(groups) {
    return [...groups].flatMap(([type, entries]) => {
        const contextualId = ({ source, drop }) => !drop && source?.name && source.during.length ? source.id : null;
        const counts = new Map();
        for (const entry of entries) {
            const id = contextualId(entry);
            if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
        }

        const lists = new Map();
        for (const entry of entries) {
            const id = contextualId(entry);
            const repeatedId = counts.get(id) > 1 ? id : null;
            if (!lists.has(repeatedId)) {
                lists.set(repeatedId, { type, source: repeatedId ? entry.source : null, entries: [] });
            }
            lists.get(repeatedId).entries.push(entry);
        }
        return [...lists.values()];
    });
}

function itemSources(item, details, resolveRequirements, groupLabel, bonusData) {
    const section = node('section', null, 'catalog-acquisition');
    const groups = catalogSourceGroups(item);
    if (groups.size) {
        const list = node('ul', null, 'catalog-sources');
        for (const { type, source: sharedSource, entries } of sourceLists(groups)) {
            const grouped = entries.length > 1;
            const rows = grouped ? node('ul', null, 'ui-bulleted-list') : list;
            if (grouped) {
                const group = node('li', null, 'catalog-source-group');
                const label = sharedSource ? translateLabel(sharedSource.name) : groupLabel(type);
                const heading = node('h3', label, 'item-popover-bonus-section');
                group.append(heading, rows);
                list.append(group);
            }
            for (const { source, modes, drop } of entries) {
                const row = node('li', null, 'item-popover-row catalog-source-entry');
                const entry = node('div', null, 'catalog-source-row');
                const isZone = source?.type === 'zone';
                const hideQuestTown = source?.type === 'quest' && source.place === 'town';
                const location = hideQuestTown ? null : sourceLocation(source, drop);
                const sourceName = isZone ? source.zone_name : source?.name;
                const label = grouped ? groupedSourceName(sourceName, type) : sourceName;
                const name = label ? translateLabel(label) : null;
                const groupPrefix = grouped && type === 'monthly_reward' ? groupLabel(type) : null;
                const displayName = groupPrefix && name?.startsWith(groupPrefix)
                    ? name.slice(groupPrefix.length).replace(/^:?\s+/, '').replace(/^\p{L}/u, letter => letter.toUpperCase())
                    : name;
                const dropName = drop ? name ?? gameTerm('card', drop.card.id, drop.name) : null;
                if (location || dropName) {
                    const heading = node('strong', null, 'catalog-source-heading');
                    if (location) {
                        heading.append(node('span', location, 'ui-location-label'));
                    }
                    if (dropName) heading.append(dropLink(drop, dropName));
                    entry.append(heading);
                }
                const description = source?.description ? translateLabel(source.description) : null;
                if (description) entry.append(node('span', description));
                else if (!drop && name && !sharedSource) {
                    const href = catalogBonusSourceHref(source, bonusData);
                    if (href) {
                        entry.append(sourceNavigationLink(name, href, true));
                    } else {
                        entry.append(node(source.type === 'source_group' ? 'strong' : 'span', displayName));
                    }
                }
                for (const { components, chance } of resolveRequirements(source)) {
                    entry.append(ingredientCombination(components, chance));
                }
                const events = (source?.during ?? []).map(event => translateLabel(event.name));
                if (events.length) entry.append(node(sharedSource ? 'span' : 'small', events.join(', ')));
                if (modes.length) {
                    const difficulties = modes.map(mode => gameTerm('difficulty', mode)).join(', ');
                    entry.append(node('small', t('catalog.difficulty', { modes: difficulties }), 'catalog-source-difficulty'));
                }
                row.append(entry);
                rows.append(row);
            }
        }
        section.append(list);
    } else {
        const descriptions = [...new Set(details.map(entry => translateLabel(entry.where_to_get ?? entry.whereToGet)).filter(Boolean))];
        for (const description of descriptions) section.append(node('p', description));
    }
    return section;
}

function itemTitle(item, tag, typeLabel, atlasAsset) {
    const title = node(tag, null, 'catalog-item-name');
    const asset = item.icon ?? item.image;
    if (asset) {
        const usesAtlas = isAtlasImageAsset(atlasAsset);
        const image = createAssetNode(
            usesAtlas ? atlasAsset : new URL(asset, location.origin + '/items/').href,
            '', 'catalog-item-icon'
        );
        if (!usesAtlas) image.loading = 'lazy';
        image.setAttribute('aria-hidden', 'true');
        title.append(image);
    }
    const label = node('span', null, 'catalog-item-label');
    label.append(node('span', itemName(item)));
    const types = item.types.map(typeLabel);
    label.append(node('span', types.join(' - ') || t('catalog.unknownType'), 'catalog-item-type'));
    title.append(label);
    return title;
}

function itemGroupLink(data, source) {
    const type = data.types[source.type];
    if (!type?.key) return null;

    const group = translateLabel(type.label);
    const params = new URLSearchParams({ v: 'i', iy: type.key });
    return {
        href: '/bonuses?' + params,
        label: t('catalog.itemGroup', { group }),
        text: source.type === 'curios' ? t('catalog.allCurios') : t('catalog.groupShort', { group })
    };
}

function createItemCard(item, openItem, typeLabel, atlasAsset, keyById) {
    const card = node('li', null, 'catalog-card');
    const legacy = catalogHref([item.id], keyById);
    const href = publishedLinkHref(legacy);
    const linked = href !== legacy;
    const title = itemTitle(item, linked ? 'a' : 'button', typeLabel, atlasAsset);
    if (linked) {
        title.href = href;
        title.setAttribute('role', 'button');
        title.addEventListener('keydown', event => {
            if (event.key === ' ') { event.preventDefault(); title.click(); }
        });
    } else title.type = 'button';
    title.setAttribute('aria-haspopup', 'dialog');
    title.addEventListener('click', event => {
        if (linked && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
        if (linked) event.preventDefault();
        openItem(item, title);
    });
    card.append(title);
    return card;
}

export async function mountCatalog(root, getBonusesApp) {
    const [data, initialBonuses, initialSmith] = await Promise.all([
        Promise.all(['/items/items.json?v=ef8596e9aa', '/items/item-sources.json?v=3f3249df6d', '/cards/cards.json?v=f52b443083'].map(readJson)),
        getBonusesApp().catch(error => { console.error(error); return null; }),
        loadSmithData().catch(error => { console.error(error); return null; })
    ]);
    let items = buildCatalog(...data, initialBonuses?.data.sources);
    const { keyById, idByKey } = catalogRouteKeys(items);
    let itemsById = new Map(items.map(item => [item.id, item]));
    const hiddenTypes = new Set(data[1].hidden_type_filters ?? []);
    const types = catalogFilterTypes(items).filter(type => !hiddenTypes.has(type));
    let subtypeOptions = catalogSubtypeOptions(items, types);
    const hiddenMechanics = new Set(data[1].hidden_mechanic_filters ?? []);
    const filterKeys = data[1].filter_keys;
    const visibleMechanics = () => [...new Set(items.flatMap(item => [...item.mechanics]))]
        .filter(mechanic => !hiddenMechanics.has(mechanic));
    let route = parseCatalogSearch('');
    const controls = node('div', null, 'item-browser-sticky catalog-controls ui-panel-fixed');
    const filterPanel = node('div', null, 'item-browser-panel');
    const toolbar = node('div', null, 'item-browser-toolbar');
    const query = node('input', null, 'item-search global-search-input ui-input');
    query.autocomplete = 'off';
    query.spellcheck = false;
    query.type = 'search';
    query.maxLength = catalogQueryLimit;
    const filterTrigger = node('button', null, 'ui-button-surface ui-button-compact ui-mobile-catalog-filter catalog-mobile-filter-trigger');
    filterTrigger.type = 'button';
    filterTrigger.setAttribute('aria-haspopup', 'dialog');
    filterTrigger.setAttribute('aria-expanded', 'false');
    const filterIcon = node('span', '☷');
    filterIcon.setAttribute('aria-hidden', 'true');
    const filterBadge = node('span');
    filterBadge.setAttribute('aria-hidden', 'true');
    filterTrigger.append(filterIcon, filterBadge);
    const mobileReset = node('button', null, 'ui-button-text ui-action-sheet-reset catalog-mobile-filter-reset');
    mobileReset.type = 'button';
    const openAll = node('a');
    openAll.href = publishedLinkHref(catalogHref());
    openAll.dataset.shellLink = '';
    const summary = node('p', null, 'catalog-count');
    const count = node('span');
    summary.append(count, openAll);
    const results = node('ul', null, 'catalog-results');
    const mobileLayout = window.matchMedia('(max-width: 900px)');
    let mobileSession;
    let mobileOverlay;
    let mobileBack;
    let mobileDetail;
    let mobileCatalogSession;
    let mobileClosing = false;
    let bonusesApp = initialBonuses;
    let smithData = initialSmith;
    let itemUsage = createUsageIndex();

    function createUsageIndex() {
        return buildItemUsage(items, {
            recipes: smithData?.recipesByItemId,
            production: bonusesApp?.data.production_recipes,
            sources: bonusesApp?.data.sources,
            cards: data[2].categories
        });
    }
    let bonusesPromise;
    let smithPromise;
    let bonusDetailsError = !bonusesApp;
    let urlTimer;
    let scrollTimer;
    const tabs = createCatalogTabs();
    const desktopItems = new Map();
    const selections = { type: new Set(), mechanic: new Set(), subtypes: new Map() };
    let category = 'type';
    let fullCatalogTabs;
    let lastDesktopHref;
    let rememberedDesktop;
    let includeOpenedInUrl = true;
    let trackPublishedSelection = false;
    let filterSheet;
    let typeChoices;
    let mechanicChoices;
    let renderedCards;
    const filterActions = {
        changeCategory(id) {
            category = id;
            renderResults(!mobileLayout.matches);
            updateUrl();
        },
        toggle(group, id) {
            const selected = filterSelection(group);
            if (!selected.delete(id)) {
                selected.add(id);
                if (subtypeOptions.has(group)) selections.subtypes.set(group, selected);
            } else if (group === 'type') {
                selections.subtypes.delete(id);
            } else if (!selected.size && subtypeOptions.has(group)) {
                selections.subtypes.delete(group);
            }
            commitFilters();
        },
        reset() {
            selections.type.clear();
            selections.mechanic.clear();
            selections.subtypes.clear();
            category = 'type';
            query.value = '';
            commitFilters();
        }
    };
    const desktop = createCatalogDesktop(node, t, {
        ...filterActions,
        activate: id => openItem(itemsById.get(id)),
        close: closeDesktopTab,
        closeAll: closeAllDesktopTabs,
        keepCurrent: keepCurrentDesktopTab,
        hide: () => {
            tabs.hide();
            renderDesktopPanel();
            reopen.focus({ preventScroll: true });
            updateUrl();
        }
    });
    mobileReset.addEventListener('click', filterActions.reset);
    filterTrigger.addEventListener('click', openFilterSheet);

    function openFilterSheet() {
        const overlay = openOverlay(filterTrigger, {
            title: t('catalog.mobileFilters'),
            closeLabel: t('catalog.close'),
            panelClass: 'catalog-mobile-filter-sheet',
            bodyClass: 'catalog-mobile-filter-body',
            onClose: () => {
                filterSheet?.filters.disconnect();
                filterSheet = null;
            }
        });
        if (!overlay) return;
        const filters = createCatalogFilterControls(node, t, {
            ...filterActions,
            idPrefix: 'catalog-mobile-filter',
            tabClass: 'catalog-mobile-filter-tabs',
            chipClass: 'catalog-mobile-filter-chips',
            scrollable: true
        });
        const reset = node('button', null, 'ui-button-text ui-action-sheet-reset catalog-mobile-filter-reset');
        reset.type = 'button';
        reset.addEventListener('click', filterActions.reset);
        overlay.closeButton.before(reset);
        const footer = node('div', null, 'catalog-mobile-filter-footer');
        const show = node('button', null, 'ui-button-surface ui-button-action');
        show.type = 'button';
        show.addEventListener('click', () => overlay.close({ restoreFocus: true }));
        footer.append(show);
        overlay.body.append(filters.tabRail, filters.chips, footer);
        filterSheet = { overlay, filters, reset, show };
        renderResults(false);
    }

    const selectionHeader = node('div', null, 'catalog-desktop-selection');
    const selectedHeading = node('h2');
    const searchField = node('div', null, 'global-search-field catalog-search-field');
    searchField.insertAdjacentHTML('beforeend', searchIcon);
    searchField.append(query);
    const reopen = node('button', null, 'ui-button-surface ui-button-compact catalog-reopen-items');
    reopen.hidden = true;
    reopen.type = 'button';
    reopen.addEventListener('click', () => {
        tabs.show();
        renderDesktopPanel();
        desktop.layout.querySelector('.catalog-desktop-tabs [aria-selected="true"]').focus({ preventScroll: true });
        updateUrl();
    });
    openAll.addEventListener('click', event => {
        if (mobileLayout.matches || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;
        fullCatalogTabs = desktopHistory();
    });
    arrangeLayout();

    function arrangeLayout() {
        if (mobileLayout.matches) {
            summary.append(mobileReset);
            selectionHeader.replaceChildren(selectedHeading, openAll);
            toolbar.classList.add('ui-mobile-catalog-toolbar');
            summary.classList.add('ui-mobile-catalog-summary');
            toolbar.replaceChildren(searchField, filterTrigger);
            controls.replaceChildren(toolbar, summary);
            root.replaceChildren(controls, selectionHeader, results);
            return;
        }
        mobileReset.remove();
        toolbar.classList.remove('ui-mobile-catalog-toolbar');
        summary.classList.remove('ui-mobile-catalog-summary');
        toolbar.replaceChildren(searchField);
        openAll.classList.add('ui-contextual-link');
        selectionHeader.append(selectedHeading, openAll);
        filterPanel.replaceChildren(toolbar, desktop.filterBar, desktop.chips);
        controls.replaceChildren(filterPanel);
        desktop.left.prepend(controls);
        desktop.resultsPanel.prepend(summary, selectionHeader);
        desktop.scroll.append(results);
        root.replaceChildren(desktop.layout);
    }

    function closedDetailSections(content) {
        return [...(content?.querySelectorAll('details:not([open])') ?? [])].map(section => section.dataset.section);
    }

    function desktopHistory() {
        const shownId = desktop.body.firstElementChild?.dataset.item;
        return {
            query: query.value,
            tabScroll: desktop.tabs.scrollLeft,
            details: [...desktopItems].map(([id, state]) => [id, {
                scroll: id === shownId ? desktop.body.scrollTop : state.scroll,
                collapsed: state.content ? closedDetailSections(state.content) : state.collapsed,
                expanded: [...state.expandedRecipePaths]
            }]),
            ...filterHistory(),
            ids: [...tabs.ids],
            active: tabs.active,
            activationOrder: tabs.activationOrder,
            visible: tabs.visible,
            includeOpenedInUrl,
            trackPublishedSelection,
            scroll: desktop.scroll.scrollTop
        };
    }

    function filterHistory() {
        return {
            types: [...selections.type],
            mechanics: [...selections.mechanic],
            subtypes: [...selections.subtypes].map(([parent, selected]) => [parent, [...selected]]),
            category
        };
    }

    function typeLabel(id) {
        if (id === 'curio') return translateLabel('Curios');
        const category = bonusesApp?.data.categories?.find(category => category.id === id);
        const fallback = category ? translateLabel(category.label) : t('catalog.unknownType');
        return t('catalog.type.' + id, {}, fallback);
    }

    function filterSelection(group) {
        return group === 'type' || group === 'mechanic'
            ? selections[group]
            : selections.subtypes.get(group) ?? new Set();
    }

    function subtypeLabel(parent, id) {
        const definitions = parent === 'gear' ? bonusesApp?.data.slot_types : bonusesApp?.data.categories;
        const label = definitions?.find(definition => definition.id === id)?.label;
        const key = parent === 'gear' ? 'catalog.slot.' : 'catalog.type.';
        return t(key + id, {}, label ? translateLabel(label) : id);
    }

    function mechanicLabel(id) {
        if (id === 'curio') return translateLabel('Curios');
        return t('catalog.mechanic.' + id, {}, t('catalog.otherSources'));
    }

    function acquisitionGroupLabel(type) {
        return t('catalog.sourceGroup.' + type, {}, mechanicLabel(type));
    }

    function catalogLocation(ids) {
        const selection = route.shared && (!trackPublishedSelection || !ids.length) ? route.ids : ids;
        return publishedLinkHref(catalogHref(selection, keyById, {
            query: query.value,
            type: [...selections.type].at(-1),
            mechanic: [...selections.mechanic].at(-1),
            shared: route.shared
        }, filterKeys));
    }

    function updateUrl() {
        clearTimeout(urlTimer);
        if (resolveTopLevelRoute(location.pathname) !== 'catalog') return;
        const mobile = mobileLayout.matches;
        const ids = mobile ? (mobileDetail ? [mobileDetail.item.id] : [])
            : includeOpenedInUrl ? [...tabs.ids] : [];
        const href = preservePublishedHref(catalogLocation(ids));
        if (!mobile) {
            lastDesktopHref = href;
            history.replaceState({
                ...history.state,
                catalogDesktop: { ...desktopHistory(), href, shared: route.shared }
            }, '', href + location.hash);
        } else {
            history.replaceState({
                ...history.state,
                catalogMobile: { ...filterHistory(), href }
            }, '', href + location.hash);
        }
        syncPublishedMetadata();
    }

    function removeSharedContent(state) {
        if (!bonusesApp) return;
        for (const target of state.targets) bonusesApp.catalogItemPanels.delete(target);
        state.targets = [];
    }

    function renderBonuses(body, state, sources) {
        const links = new Map();
        for (const source of sources) {
            const target = node('div');
            body.append(target);
            state.targets.push(target);
            bonusesApp.catalogItemPanels.set(target, source);
            const link = itemGroupLink(bonusesApp.data, source);
            if (link) links.set(link.href, link);
        }
        for (const { href, label, text } of links.values()) {
            const link = node('a', text, 'ui-contextual-link');
            link.title = label;
            link.setAttribute('aria-label', label);
            link.href = publishedLinkHref(href);
            link.dataset.shellLink = '';
            body.append(link);
        }
    }

    function ingredientLinks(ingredients) {
        return ingredients.map(ingredient => requirementLink({ item_id: ingredient.item }, ingredient.quantity));
    }

    function catalogItemImage(item) {
        const asset = item?.icon ?? item?.image;
        return smithData?.itemsById[item?.id]?.image ?? (asset && '/items/' + asset);
    }

    function catalogRecipeRow(itemId) {
        const item = itemsById.get(itemId);
        return { item_id: itemId, item: item && { ...item, image: catalogItemImage(item) }, depth: 0 };
    }

    function renderFlatCatalogRecipe(entries, { showQuantity = true, showDescription = true, quantityItem = null } = {}) {
        const list = node('div', null, 'smith-root smith-recipe-list');
        const rows = entries.map(({ target, quantity }) => ({
            ...catalogRecipeRow(target), effectiveQuantity: quantity, quantityItem
        }));
        renderSmithRecipeRows(list, rows, smithData, null, {
            groupBranches: true,
            renderName: entry => requirementLink(entry, null, { showIcon: false }),
            showQuantity,
            showDescription
        });
        return list;
    }

    function renderRecipe(body, state, productionRecipe) {
        if (productionRecipe) {
            body.append(renderFlatCatalogRecipe(productionRecipe.map(({ item: target, quantity }) => ({ target, quantity }))));
            return;
        }
        const list = node('div', null, 'smith-root smith-recipe-list');
        body.append(list);
        function renderRows() {
            const rows = buildFlattenedSmithRecipeRows({
                itemId: state.item.id,
                recipesByItemId: smithData.recipesByItemId,
                itemsById: smithData.itemsById,
                expandedPaths: state.expandedRecipePaths,
                smelteryItemIds: smithData.smelteryItemIds
            });
            const maxDepth = rows.reduce((depth, row) => Math.max(depth, row.depth), 0);
            list.style.setProperty('--catalog-recipe-depth', String(maxDepth));
            renderSmithRecipeRows(list, rows, smithData, path => {
                if (!state.expandedRecipePaths.delete(path)) state.expandedRecipePaths.add(path);
                renderRows();
            }, {
                groupBranches: true,
                renderName: entry => requirementLink({
                    item_id: entry.item_id,
                    name: entry.item?.name ?? entry.item_id
                }, null, { showIcon: false })
            });
        }
        renderRows();
    }

    function requirementLink(component, quantity = null, { showIcon = true } = {}) {
        const item = itemsById.get(component.item_id ?? component.id);
        const name = item ? itemName(item) : translateLabel(component.name);
        const prefix = item?.category === 'fish' && quantity != null
            ? formatFishQuantity(quantity, localeState.current) + ' '
            : quantity > 1 ? '\u00d7' + formatFixedNumber(quantity) + ' ' : '';
        if (!item) return node('span', prefix + name);

        const link = node('a', name, 'catalog-requirement-link');
        const image = showIcon && catalogItemImage(item);
        if (image) {
            const icon = createAssetNode(image, '', 'ui-reference-link-icon');
            icon.setAttribute('aria-hidden', 'true');
            link.prepend(icon);
        }
        link.href = publishedLinkHref(catalogHref([item.id], keyById));
        link.classList.add('ui-reference-link');
        link.addEventListener('click', event => {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            openItem(item, link);
        });
        if (!prefix) return link;
        const ingredient = document.createDocumentFragment();
        ingredient.append(prefix, link);
        return ingredient;
    }

    function detailSources(item) {
        return bonusesApp?.data.sources.filter(source => (source.item_id ?? source.id) === item.id) ?? [];
    }

    function renderAcquisition(item, sources) {
        const resolveRequirements = acquisitionSource => {
            const recipes = (acquisitionSource?.recipes ?? []).map(recipe => ({
                chance: recipe.chance,
                components: ingredientLinks(recipe.ingredients)
            }));
            if (!acquisitionSource?.requirements || !bonusesApp) return recipes;
            const required = sources.flatMap(source => {
                const ids = source[acquisitionSource.requirements];
                if (!Array.isArray(ids) || !ids.length) return [];
                const components = ids.map(id => bonusesApp.data.sources.find(entry => entry.id === id));
                if (components.some(component => !component)) return [];
                return [{ components: components.map(component => requirementLink(component)) }];
            });
            return [...recipes, ...required];
        };
        return itemSources(item, sources, resolveRequirements, acquisitionGroupLabel, bonusesApp?.data);
    }

    function renderItemDetail(state) {
        const { item } = state;
        const sources = detailSources(item);
        const title = itemTitle(item, 'h2', typeLabel, smithData?.itemsById[item.id]?.image);
        const titleLabel = title.querySelector('.catalog-item-label');
        titleLabel.firstElementChild.classList.add('item-popover-name');
        titleLabel.lastElementChild.classList.add('item-popover-type');
        state.title = title;

        const body = node('div', null, 'catalog-desktop-sections');
        const collapsed = new Set(state.content ? closedDetailSections(state.content) : state.collapsed);
        removeSharedContent(state);
        function section(id, content) {
            const detail = node('details', null, 'ui-disclosure');
            detail.dataset.section = id;
            detail.open = !collapsed.has(id);
            detail.append(node('summary', t('catalog.' + id)), content);
            body.append(detail);
        }
        const description = item.description && translateLabel(item.description);
        if (description && !sources.some(source => source.description && translateLabel(source.description) === description)) {
            body.append(node('p', description, 'catalog-desktop-description'));
        }
        if (sources.length) {
            const stats = node('div', null, 'catalog-popover-body');
            renderBonuses(stats, state, sources);
            section('characteristics', stats);
        } else if (!bonusesApp && (bonusesPromise || bonusDetailsError)) {
            body.append(node('p', t(bonusDetailsError ? 'catalog.statsError' : 'catalog.statsLoading')));
        }
        const acquisition = renderAcquisition(item, sources);
        if (acquisition.childElementCount) {
            const content = node('div', null, 'catalog-popover-body');
            content.append(acquisition);
            section('acquisition', content);
        }
        const productionRecipe = bonusesApp?.data.production_recipes?.get(item.id);
        if (productionRecipe || hasSmithRecipe(smithData?.recipesByItemId, item.id)) {
            const recipe = node('div', null, 'catalog-popover-body');
            renderRecipe(recipe, state, productionRecipe);
            section('recipe', recipe);
        }
        const usage = renderItemUsage(item, itemUsage.get(item.id), {
            node, requirementLink, sourceNavigationLink, bonusesApp, renderFlatCatalogRecipe
        });
        if (usage) {
            const content = node('div', null, 'catalog-popover-body');
            content.append(usage);
            section('usedIn', content);
        }
        state.content = body;
        state.dirty = false;
    }

    function renderDesktopPanel(refresh = false) {
        if (mobileLayout.matches) return;
        const active = tabs.visible ? desktopItems.get(tabs.active) : null;
        const previous = desktopItems.get(desktop.body.firstElementChild?.dataset.item);
        if (previous && (previous !== active || refresh)) previous.scroll = desktop.body.scrollTop;
        desktop.renderTabs(tabs, id => itemName(itemsById.get(id)));
        reopen.hidden = tabs.visible || !tabs.ids.size;
        desktop.header.replaceChildren();
        if (!active) {
            desktop.body.replaceChildren();
        } else {
            if (refresh || !active.content || active.dirty) renderItemDetail(active);
            desktop.header.append(active.title);
            if (desktop.body.firstElementChild !== active.content) {
                active.content.dataset.item = active.item.id;
                desktop.body.replaceChildren(active.content);
                desktop.body.scrollTop = active.scroll;
            }
        }
        for (const card of results.querySelectorAll('[data-catalog-item]')) {
            updateCardState(card);
        }
    }

    function updateCardState(button) {
        const id = button.dataset.catalogItem;
        const active = tabs.visible && tabs.active === id;
        button.setAttribute('aria-pressed', String(active));
        button.closest('.catalog-card').classList.toggle('catalog-card-opened', tabs.ids.has(id) && !active);
    }

    function createItemDetailState(item) {
        return { item, targets: [], expandedRecipePaths: new Set(), scroll: 0 };
    }

    function addDesktopTab(item) {
        if (!desktopItems.has(item.id)) {
            desktopItems.set(item.id, createItemDetailState(item));
        }
        tabs.open(item.id);
    }

    function removeDesktopTab(id) {
        removeSharedContent(desktopItems.get(id));
        desktopItems.delete(id);
        tabs.close(id);
    }

    function closeDesktopTab(id) {
        removeDesktopTab(id);
        renderDesktopPanel();
        if (!tabs.visible) results.querySelector('[data-catalog-item]')?.focus({ preventScroll: true });
        updateUrl();
    }

    function resetDesktopTabs() {
        for (const state of desktopItems.values()) removeSharedContent(state);
        desktopItems.clear();
        tabs.clear();
        renderDesktopPanel();
    }

    function keepCurrentDesktopTab() {
        const current = tabs.active;
        for (const id of tabs.ids) {
            if (id !== current) removeDesktopTab(id);
        }
        renderDesktopPanel();
        desktop.tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
        updateUrl();
    }

    function closeAllDesktopTabs() {
        resetDesktopTabs();
        const firstItem = results.querySelector('[data-catalog-item]');
        (firstItem ?? query).focus({ preventScroll: true });
        updateUrl();
    }

    function saveMobileDetail() {
        if (mobileDetail && mobileOverlay?.body.isConnected) {
            mobileDetail.scroll = mobileOverlay.body.scrollTop;
        }
    }

    function releaseMobileDetailOverlay() {
        if (!bonusesApp?.catalogDetailOverlay) return;
        bonusesApp.closeTierPopover();
        bonusesApp.catalogDetailOverlay = null;
    }

    function closeMobileDetails() {
        saveMobileDetail();
        releaseMobileDetailOverlay();
        const overlay = mobileOverlay;
        mobileOverlay = null;
        mobileDetail = null;
        overlay?.close({ restoreFocus: true });
    }

    function mobileCard(id) {
        return [...results.querySelectorAll('[data-catalog-item]')]
            .find(button => button.dataset.catalogItem === id);
    }

    function showMobileDetail(index, trigger, refresh = false) {
        const state = mobileSession.entries[index - 1];
        if (!mobileOverlay) {
            mobileOverlay = openOverlay(trigger, {
                title: itemName(state.item),
                closeLabel: t('catalog.close'),
                panelClass: 'catalog-item-overlay',
                bodyClass: 'catalog-desktop-body',
                mobilePresentation: 'fullscreen',
                onClose() {
                    if (!mobileOverlay) return;
                    saveMobileDetail();
                    mobileOverlay = null;
                    mobileDetail = null;
                    releaseMobileDetailOverlay();
                    const index = indexOfMobileEntry();
                    if (!mobileLayout.matches || mobileClosing || !index) return;
                    mobileClosing = true;
                    history.go(-index);
                }
            });
            if (!mobileOverlay) return;
            mobileBack = node('button', '\u2190', 'ui-overlay-close catalog-item-back');
            mobileBack.type = 'button';
            mobileBack.addEventListener('click', () => history.back());
            mobileOverlay.header.prepend(mobileBack);
            mobileOverlay.header.append(mobileOverlay.closeButton);
        }

        const { panel, header, body, closeButton } = mobileOverlay;
        if (bonusesApp) {
            bonusesApp.catalogDetailOverlay = panel;
            if (mobileDetail !== state) bonusesApp.closeTierPopover();
        }
        const focusWasInDetails = body.contains(document.activeElement);
        saveMobileDetail();
        mobileDetail = state;
        if (refresh || state.dirty || !state.content) renderItemDetail(state);
        panel.setAttribute('aria-label', itemName(state.item));
        closeButton.setAttribute('aria-label', t('catalog.close'));
        mobileBack.setAttribute('aria-label', t('catalog.back'));
        mobileBack.hidden = index === 1;
        header.querySelector('.mobile-drawer-title').replaceChildren(state.title);
        body.replaceChildren(state.content);
        body.scrollTop = state.scroll;
        if (focusWasInDetails || (mobileBack.hidden && document.activeElement === mobileBack)) {
            closeButton.focus({ preventScroll: true });
        }
    }

    function indexOfMobileEntry() {
        const entry = history.state?.catalogItemOverlay;
        return entry && entry.session === mobileSession?.id ? entry.index : 0;
    }

    function restoreMobileEntry() {
        const entry = history.state?.catalogItemOverlay;
        if (!entry || entry.session !== mobileSession?.id) return false;
        if (mobileCatalogSession !== mobileSession.id) {
            route = parseCatalogSearch(mobileSession.search, idByKey);
            trackPublishedSelection = mobileSession.trackPublishedSelection;
            const filters = parseCatalogFilters(mobileSession.search, types, visibleMechanics(), filterKeys);
            restoreFilters(filters, mobileSession.filters);
            render(mobileSession.search);
            window.scrollTo(0, mobileSession.catalogScroll);
            mobileCatalogSession = mobileSession.id;
        }
        mobileClosing = false;
        if (entry.index === 0) {
            closeMobileDetails();
            mobileCard(mobileSession.entries[0].item.id)?.focus({ preventScroll: true });
            window.scrollTo(0, mobileSession.catalogScroll);
        } else {
            const trigger = mobileCard(mobileSession.entries[0].item.id) ?? results;
            showMobileDetail(entry.index, trigger);
        }
        return true;
    }

    function openItem(item, trigger) {
        if (!mobileLayout.matches) {
            if (!tabs.ids.has(item.id)) includeOpenedInUrl = true;
            addDesktopTab(item);
            loadDetails();
            renderDesktopPanel();
            updateUrl();
            return;
        }
        if (mobileClosing || mobileDetail?.item.id === item.id) return;
        if (!mobileOverlay) {
            for (const state of mobileSession?.entries ?? []) removeSharedContent(state);
            updateUrl();
            mobileSession = {
                id: crypto.getRandomValues(new Uint32Array(2)).join('-'),
                entries: [],
                catalogScroll: window.scrollY,
                search: effectiveRouteSearch(),
                trackPublishedSelection,
                filters: filterHistory()
            };
            mobileCatalogSession = mobileSession.id;
            history.replaceState({ ...history.state, catalogItemOverlay: { session: mobileSession.id, index: 0 } }, '');
        }
        const index = indexOfMobileEntry() + 1;
        for (const state of mobileSession.entries.splice(index - 1)) removeSharedContent(state);
        mobileSession.entries.push(createItemDetailState(item));
        const href = catalogLocation([item.id]);
        history.pushState({ ...history.state, catalogItemOverlay: { session: mobileSession.id, index } }, '', href + location.hash);
        showMobileDetail(index, trigger);
        updateUrl();
        loadDetails();
    }

    function receiveBonuses(promise) {
        bonusesPromise = promise.then(app => {
            bonusesApp = app;
            bonusDetailsError = !app;
            if (app) {
                items = buildCatalog(...data, app.data.sources);
                subtypeOptions = catalogSubtypeOptions(items, types);
                itemsById = new Map(items.map(item => [item.id, item]));
                itemUsage = createUsageIndex();
                render();
            }
        }).finally(() => {
            bonusesPromise = null;
            renderOpenItems();
        });
    }

    function receiveSmith(promise) {
        smithPromise = promise.then(data => {
            smithData = data;
            itemUsage = createUsageIndex();
            if (data) renderResults();
        }).finally(() => {
            smithPromise = null;
            renderOpenItems();
        });
    }

    function loadDetails() {
        if (!bonusesApp && !bonusesPromise) {
            bonusDetailsError = false;
            receiveBonuses(getBonusesApp().catch(error => { console.error(error); return null; }));
        }
        if (!smithData && !smithPromise) {
            receiveSmith(loadSmithData().catch(error => { console.error(error); return null; }));
        }
    }

    function renderOpenItems() {
        for (const state of mobileSession?.entries ?? []) {
            state.item = itemsById.get(state.item.id);
            state.dirty = true;
        }
        const index = indexOfMobileEntry();
        if (mobileOverlay && index) showMobileDetail(index, mobileOverlay.trigger, true);
        for (const [id, state] of desktopItems) {
            state.item = itemsById.get(id);
            if (id !== tabs.active || !tabs.visible) state.dirty = true;
        }
        renderDesktopPanel(true);
    }

    function renderResults(refreshCards = true) {
        const mobile = mobileLayout.matches;
        const candidates = route.shared ? filterCatalog(items, route, searchNames) : items;
        let filtered;
        const selectionOnly = route.shared && (!mobile || route.ids.length > 1);
        if (selectionOnly) {
            filtered = candidates;
            selectedHeading.textContent = t('catalog.selectedItems', { count: filtered.length });
            openAll.textContent = t('catalog.showFull', { count: items.length });
        } else {
            const result = filterDesktopCatalog(candidates, query.value, selections, searchNames);
            const contextualTabs = [...subtypeOptions.keys()].filter(parent => selections.type.has(parent));
            const filterTabs = [
                { id: 'type', label: t('catalog.filters.type'), choices: typeChoices, labelFor: typeLabel },
                { id: 'mechanic', label: t('catalog.filters.mechanic'), choices: mechanicChoices, labelFor: mechanicLabel },
                ...contextualTabs.map(parent => ({
                    id: parent,
                    label: typeLabel(parent),
                    choices: [...subtypeOptions.get(parent)],
                    labelFor: id => subtypeLabel(parent, id),
                    contextual: true
                }))
            ];
            const active = filterTabs.find(tab => tab.id === category) ?? filterTabs[0];
            category = active.id;
            const counts = active.contextual ? result.counts.subtypes.get(category) ?? new Map() : result.counts[category];
            const filterControls = mobile ? filterSheet?.filters : desktop;
            filterControls?.renderFilters(active, filterTabs, filterSelection, counts);
            filtered = result.filtered;
        }
        count.textContent = t(mobile ? 'catalog.count' : 'catalog.found', { count: filtered.length });
        if (mobile) renderMobileFilterSummary(filtered.length);
        controls.hidden = selectionOnly;
        selectionHeader.hidden = !selectionOnly;
        if (mobile) {
            openAll.classList.toggle('ui-contextual-link', selectionOnly);
            if (!selectionOnly) {
                summary.append(openAll);
                openAll.textContent = t('catalog.openAll');
            } else {
                selectionHeader.append(openAll);
            }
        } else {
            if (route.shared) selectedHeading.after(reopen);
            else toolbar.append(reopen);
        }
        if (!refreshCards) return;
        if (!route.shared) filtered.sort((a, b) => itemName(a).localeCompare(itemName(b)));
        const missing = route.ids.filter(id => !itemsById.has(id));
        const locale = localeState.current;
        if (renderedCards?.locale === locale && renderedCards.mobile === mobile && renderedCards.smithData === smithData &&
            renderedCards.items.length === filtered.length && filtered.every((item, index) => item === renderedCards.items[index]) &&
            renderedCards.missing.length === missing.length && missing.every((id, index) => id === renderedCards.missing[index])) {
            return;
        }
        const cards = filtered.map(item => {
            const card = createItemCard(item, openItem, typeLabel, smithData?.itemsById[item.id]?.image, keyById);
            const button = card.firstElementChild;
            button.dataset.catalogItem = item.id;
            if (!mobile) {
                button.removeAttribute('aria-haspopup');
                updateCardState(button);
            }
            return card;
        });
        if (!cards.length) {
            const empty = node('li', null, 'catalog-message empty-state item-empty-state');
            empty.append(
                node('div', translateLabel('No matching items'), 'empty-title'),
                node('div', translateLabel('Adjust the search or filters to see matching items.'), 'empty-sub')
            );
            cards.push(empty);
        }
        if (missing.length) cards.push(node('li', t('catalog.missing', { ids: missing.join(', ') }), 'catalog-message'));
        const offset = desktop.scroll.scrollTop;
        results.replaceChildren(...cards);
        renderedCards = { locale, mobile, smithData, items: [...filtered], missing };
        if (!mobile) desktop.scroll.scrollTop = offset;
    }

    function renderMobileFilterSummary(resultCount) {
        const activeCount = selections.type.size + selections.mechanic.size
            + [...selections.subtypes.values()].reduce((total, selected) => total + selected.size, 0);
        const title = t('catalog.mobileFilters');
        filterTrigger.setAttribute('aria-label', activeCount ? title + ' (' + activeCount + ')' : title);
        filterTrigger.setAttribute('aria-pressed', String(activeCount > 0));
        filterBadge.textContent = activeCount ? String(activeCount) : '';
        mobileReset.textContent = t('catalog.reset');
        if (!filterSheet) return;
        const { overlay, reset, show } = filterSheet;
        overlay.panel.setAttribute('aria-label', title);
        overlay.header.querySelector('.mobile-drawer-title').textContent = title;
        overlay.closeButton.setAttribute('aria-label', t('catalog.close'));
        reset.textContent = t('catalog.reset');
        show.textContent = t('catalog.applyMobileFilters', { count: resultCount });
    }

    function render(search) {
        reopen.textContent = t('catalog.openItems');
        openAll.textContent = t('catalog.openAll');
        openAll.href = publishedLinkHref(catalogHref());
        openAll.hidden = !route.shared;
        query.placeholder = t('catalog.search');
        query.setAttribute('aria-label', t('catalog.search'));
        typeChoices = sortedFilterChoices(types, typeLabel);
        mechanicChoices = sortedFilterChoices(visibleMechanics(), mechanicLabel);
        if (search !== undefined) query.value = parseCatalogFilters(search, types, mechanicChoices, filterKeys).query;
        renderResults();
        renderOpenItems();
    }

    function commitFilters() {
        renderResults();
        updateUrl();
    }

    query.addEventListener('input', () => {
        renderResults();
        clearTimeout(urlTimer);
        urlTimer = setTimeout(updateUrl, 250);
    });
    query.addEventListener('change', updateUrl);
    onLocaleChange(() => render());

    desktop.scroll.addEventListener('scroll', () => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
            const state = history.state?.catalogDesktop;
            const scroll = desktop.scroll.scrollTop;
            if (resolveTopLevelRoute(location.pathname) !== 'catalog' || mobileLayout.matches ||
                state?.href !== location.pathname + location.search || state.scroll === scroll) return;
            history.replaceState({ ...history.state, catalogDesktop: { ...state, scroll } }, '');
        }, 250);
    });

    mobileLayout.addEventListener('change', () => {
        const hadMobilePanel = Boolean(mobileOverlay);
        const hadDesktopTabs = tabs.ids.size > 0;
        closeItem();
        arrangeLayout();
        if (!mobileLayout.matches && route.shared && !root.classList.contains('shell-hidden')) {
            restoreDesktopTabs(route.ids);
        }
        render();
        if ((hadMobilePanel || hadDesktopTabs) && root.isConnected &&
            !root.classList.contains('shell-hidden')) updateUrl();
    });

    function restoreFilters(filters, saved) {
        const valid = { type: types, mechanic: visibleMechanics() };
        for (const [id, values] of Object.entries({ type: saved?.types, mechanic: saved?.mechanics })) {
            selections[id] = new Set((values ?? [filters[id]]).filter(value => valid[id].includes(value)));
        }
        selections.subtypes = new Map((saved?.subtypes ?? [])
            .filter(([parent]) => selections.type.has(parent) && subtypeOptions.has(parent))
            .map(([parent, ids]) => [parent, new Set(ids.filter(id => subtypeOptions.get(parent).has(id)))]));
        category = saved?.category ?? 'type';
    }

    function restoreDesktopTabs(ids, saved) {
        const details = new Map(saved?.details);
        for (const id of ids) {
            const item = itemsById.get(id);
            if (!item) continue;
            addDesktopTab(item);
            const detail = details.get(id);
            if (detail) {
                const state = desktopItems.get(id);
                state.scroll = detail.scroll;
                state.collapsed = detail.collapsed;
                state.expandedRecipePaths = new Set(detail.expanded);
            }
        }
        for (const id of saved?.activationOrder ?? []) {
            if (tabs.ids.has(id)) tabs.open(id);
        }
        if (saved?.active && tabs.ids.has(saved.active)) tabs.open(saved.active);
        else if (tabs.ids.size) tabs.open(tabs.ids.values().next().value);
        if (saved?.visible === false) tabs.hide();
        if (tabs.ids.size) loadDetails();
    }

    function closeItem() {
        filterSheet?.overlay.close();
        clearTimeout(urlTimer);
        clearTimeout(scrollTimer);
        closeMobileDetails();
        mobileClosing = false;
        bonusesApp?.closeTierPopover();
        bonusesApp?.closePriceBreakdownPopover();
        resetDesktopTabs();
    }

    return {
        closeItem,
        restoreMobileOverlayHistory() {
            return mobileLayout.matches && !root.classList.contains('shell-hidden') &&
                mobileCatalogSession === mobileSession?.id && restoreMobileEntry();
        },
        rememberRouteState() {
            if (mobileLayout.matches) {
                saveMobileDetail();
                return;
            }
            if (root.classList.contains('shell-hidden') || !lastDesktopHref) return;
            rememberedDesktop = { ...desktopHistory(), href: lastDesktopHref, shared: route.shared };
            if (history.state?.catalogDesktop?.href === lastDesktopHref && location.pathname + location.search === lastDesktopHref) {
                history.replaceState({ ...history.state, catalogDesktop: rememberedDesktop }, '');
            }
        },
        syncRouteState(search, { restoreFromSectionState = false } = {}) {
            if (mobileLayout.matches && restoreMobileEntry()) return;
            mobileCatalogSession = undefined;
            closeItem();
            const url = search ?? '';
            route = parseCatalogSearch(url, idByKey);
            trackPublishedSelection = Boolean(resolvePublishedPath(location.pathname) && route.ids.length === 1);
            if (mobileLayout.matches) {
                const href = location.pathname + location.search;
                const saved = history.state?.catalogMobile;
                const filters = parseCatalogFilters(url, types, visibleMechanics(), filterKeys);
                restoreFilters(filters, saved?.href === href ? saved : undefined);
                render(url);
                updateUrl();
                return;
            }
            const href = location.pathname + location.search;
            const historyEntry = history.state?.catalogDesktop;
            let saved = historyEntry?.href === href ? historyEntry : null;
            if (restoreFromSectionState && !url && rememberedDesktop) {
                saved = rememberedDesktop;
                route = parseCatalogSearch(effectiveRouteSearch(new URL(saved.href, location.origin)), idByKey);
            } else if (saved && rememberedDesktop?.href === href) {
                saved = rememberedDesktop;
            }
            if (saved?.shared === false) route = { shared: false, ids: [] };
            const returning = !route.shared && !url ? fullCatalogTabs : null;
            fullCatalogTabs = null;
            includeOpenedInUrl = returning ? false : saved?.includeOpenedInUrl ?? true;
            trackPublishedSelection = saved?.trackPublishedSelection ?? trackPublishedSelection;
            const filters = parseCatalogFilters(url, types, visibleMechanics(), filterKeys);
            restoreFilters(filters, saved);
            restoreDesktopTabs(saved?.ids ?? returning?.ids ?? route.ids, saved ?? returning);
            render(url);
            if (saved?.query !== undefined && saved.query !== query.value) {
                query.value = saved.query;
                renderResults();
            }
            desktop.scroll.scrollTop = saved?.scroll ?? 0;
            if (tabs.visible && saved?.tabScroll !== undefined) desktop.tabs.scrollLeft = saved.tabScroll;
            updateUrl();
        }
    };
}
