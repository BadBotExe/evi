import { createActionSheetSubpage, openOverlay } from '../shell/ui/overlays.js?v=dde5391c8e';
import { searchIcon } from '../shell/layout/shellLayout.js?v=c1362012e1';
import { runWithGlobalShellLoader } from '../shell/loading/shellLoader.js?v=55923b6437';
import { normalizeSearchText } from '../shell/search/searchQuery.js?v=ba06b3a3e8';
import { gameTerm, onLocaleChange, t, translateLabel } from '../i18n/locale.js?v=76d7b21e29';
import { bindStaticLabels } from '../i18n/staticLocale.js?v=999a7c45ed';
import {
    buildSmithBrowseSections,
    buildSmithTabSummaries,
    resolveSelectedSmithItemId
} from './app/browserModel.js?v=0a9ea79c6b';
import { buildFlattenedSmithRecipeRows } from './app/recipeTree.js?v=b35f588051';
import { loadSmithData } from './app/dataLoader.js?v=a9b17b4b22';
import { publishedLinkHref, syncPublishedMetadata } from '../shell/routing/publishedRoutes.js?v=1ba8cdb95c';
import { decodeSmithRouteState, normalizeSmithRouteState, serializeSmithRouteState } from './app/urlState.js?v=6d57a7eaf2';
import {
    buildSmelteryTimingRows,
    calculateSmelteryGemshopMultiplier,
    calculateSmelteryMulticraftMultiplier,
    calculateSmelterySpeedFromMeasuredSeconds,
    normalizeSmelteryGemshopLevel,
    normalizeSmelterySpeed,
    parseSmelteryMeasuredDuration
} from './app/smelteryModel.js?v=af4efceeda';
import { isAtlasImageAsset } from '../shell/lib/imageAtlas.js?v=2593e30b08';
import { localeState } from '../i18n/localeState.js?v=4b16b5aec1';
import { formatCompactNumber, formatFishQuantity } from '../bonuses/lib/utils.js?v=c411872a46';

const TEMPLATE = `
    <div class="smith-page">
        <main class="smith-content-center ui-panel-stack">
            <section class="smith-catalog-controls ui-panel-fixed ui-surface-panel ui-surface-radius-sm ui-surface-pad-sm">
                <div class="global-search-field">
                    ${searchIcon}
                    <input id="smith-search-input" class="global-search-input ui-input"
                        type="search" aria-label="Search items..." placeholder="Search items..." autocomplete="off" spellcheck="false">
                </div>
                <div class="ui-filter-toolbar" id="smith-tab-bar" role="group" aria-label="Categories">
                    <button type="button" class="ui-button-text ui-contextual-link" data-contextual-link="plain" id="smith-reset-catalog">Reset</button>
                </div>
            </section>
            <section class="smith-results-panel ui-scroll-panel ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md">
                <div class="ui-desktop-browse-content" id="smith-grid"></div>
                <div class="smith-empty-state shell-hidden" id="smith-search-empty" role="status">No items found</div>
            </section>
        </main>

        <aside class="smith-sidebar-right ui-panel-stack ui-scroll-panel">
            <div class="smith-detail-panel">
                <div class="smith-item-card">
                    <div class="smith-cell-frame smith-item-thumb" id="smith-item-thumb"></div>
                    <div class="smith-item-meta">
                        <div class="smith-item-name" id="smith-item-name">Select an item</div>
                        <table class="smith-stats-table" id="smith-stats-table"></table>
                    </div>
                </div>

                <div class="smith-smeltery-control shell-hidden" id="smith-smeltery-control">
                    <details class="ui-disclosure ui-disclosure-plain" id="smith-calculation-details">
                        <summary><span><span aria-hidden="true">&#9783;</span> <span>Configure calculation</span></span></summary>
                        <div class="ui-calculation-fields-grid ui-calculation-body ui-surface-row ui-surface-pad-sm ui-surface-radius-sm">
                            <label class="ui-field" id="smith-smeltery-gemshop-field">
                                <span class="ui-field-label">Gemshop Speed</span>
                                <select class="ui-input ui-input-surface ui-input-filled ui-input-full"
                                        id="smith-smeltery-gemshop-input" aria-label="Gemshop Smeltery Speed"></select>
                            </label>
                            <label class="ui-field" id="smith-smeltery-multicraft-field">
                                <span class="ui-field-label">Multicraft</span>
                                <select class="ui-input ui-input-surface ui-input-filled ui-input-full"
                                        id="smith-smeltery-multicraft-input" aria-label="Gemshop Smeltery Multicraft"></select>
                            </label>
                            <label class="ui-field" id="smith-smeltery-speed-field">
                                <span class="ui-field-label">Speed %</span>
                                <input class="ui-input ui-number-input ui-input-full"
                                       id="smith-smeltery-speed-input" type="number" step="1" inputmode="decimal"
                                       aria-label="Smeltery Speed Percent">
                            </label>
                            <div class="smith-smeltery-action-field" id="smith-smeltery-calc-field">
                                <button type="button" class="smith-smeltery-calc-toggle"
                                        id="smith-smeltery-calc-toggle" aria-label="Open smeltery speed calculator">🧮</button>
                            </div>
                        </div>
                    </details>
                    <div class="ui-calculation-status-row">
                        <p class="smith-calculation-status ui-calculation-status" id="smith-calculation-status" role="status"></p>
                        <button type="button" class="ui-button-text ui-contextual-link" data-contextual-link="plain" id="smith-reset-calculation" hidden>Reset</button>
                    </div>
                </div>

                <section class="smith-recipe-panel">
                    <div class="smith-recipe-list" id="smith-recipe-list"></div>
                    <div class="smith-empty-state shell-hidden" id="smith-recipe-empty">Recipe data has not been added yet.</div>
                </section>
            </div>
        </aside>
    </div>

    <div class="smith-mobile-root">
        <div class="smith-mobile-panel-wrap">
            <section class="smith-mobile-panel smith-mobile-browse-panel ui-scroll-panel active" data-panel="browse">
                <div class="ui-mobile-browse-search">
                    <div class="ui-mobile-catalog-toolbar">
                        <div class="global-search-field">
                            ${searchIcon}
                            <input id="m-smith-search-input" class="global-search-input ui-input"
                                type="search" aria-label="Search items..." placeholder="Search items..." autocomplete="off" spellcheck="false">
                        </div>
                        <button type="button" class="ui-button-surface ui-button-compact ui-mobile-catalog-filter" id="m-smith-filter-trigger" aria-label="Filters" aria-haspopup="dialog" aria-expanded="false" aria-pressed="false">
                            <span aria-hidden="true">☷</span><span id="m-smith-filter-count" aria-hidden="true"></span>
                        </button>
                    </div>
                    <p class="ui-mobile-catalog-summary">
                        <span id="m-smith-browse-count"></span>
                        <button type="button" class="ui-button-text ui-action-sheet-reset" id="m-smith-reset-catalog">Reset</button>
                    </p>
                </div>
                <div class="smith-mobile-browse-content ui-mobile-browse-content" id="m-smith-browse-content"></div>
            </section>

            <section class="smith-mobile-panel smith-mobile-item-panel" data-panel="item">
                <div class="smith-mobile-detail-panel">
                    <div class="smith-item-card">
                        <div class="smith-cell-frame smith-item-thumb" id="m-smith-item-thumb"></div>
                        <div class="smith-item-meta">
                            <div class="smith-item-name" id="m-smith-item-name">Select an item</div>
                            <table class="smith-stats-table" id="m-smith-stats-table"></table>
                        </div>
                    </div>

                    <div class="smith-smeltery-control shell-hidden" id="m-smith-smeltery-control">
                        <button type="button" class="ui-button-text ui-contextual-link" data-contextual-link="plain" id="m-smith-calculation-trigger" aria-haspopup="dialog" aria-expanded="false">
                            <span aria-hidden="true">&#9783;</span> <span>Configure calculation</span>
                        </button>
                        <p class="smith-calculation-status ui-calculation-status" id="m-smith-calculation-status" role="status"></p>
                        <div id="m-smith-calculation-storage" hidden>
                            <div class="smith-mobile-calculation-content" id="m-smith-calculation-content">
                                <div class="ui-calculation-fields-grid">
                                    <label class="ui-field" id="m-smith-smeltery-gemshop-field">
                                        <span class="ui-field-label">Gemshop Speed</span>
                                        <select class="ui-input ui-input-surface ui-input-filled ui-input-full"
                                                id="m-smith-smeltery-gemshop-input" aria-label="Gemshop Smeltery Speed"></select>
                                    </label>
                                    <label class="ui-field" id="m-smith-smeltery-multicraft-field">
                                        <span class="ui-field-label">Multicraft</span>
                                        <select class="ui-input ui-input-surface ui-input-filled ui-input-full"
                                                id="m-smith-smeltery-multicraft-input" aria-label="Gemshop Smeltery Multicraft"></select>
                                    </label>
                                    <label class="ui-field" id="m-smith-smeltery-speed-field">
                                        <span class="ui-field-label">Speed %</span>
                                        <input class="ui-input ui-number-input ui-input-full"
                                               id="m-smith-smeltery-speed-input" type="number" step="1" inputmode="decimal"
                                               aria-label="Smeltery Speed Percent">
                                    </label>
                                    <div class="smith-smeltery-action-field" id="m-smith-smeltery-calc-field">
                                        <button type="button" class="smith-smeltery-calc-toggle"
                                                id="m-smith-smeltery-calc-toggle" aria-label="Open smeltery speed calculator">🧮</button>
                                    </div>
                                </div>
                                <div class="ui-action-sheet-footer">
                                    <button type="button" class="ui-button-surface ui-button-action" id="m-smith-calculation-show">Show recipe</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <section class="smith-recipe-panel">
                        <div class="smith-recipe-list" id="m-smith-recipe-list"></div>
                        <div class="smith-empty-state shell-hidden" id="m-smith-recipe-empty">Recipe data has not been added yet.</div>
                    </section>
                </div>
            </section>
        </div>

        <nav class="smith-mobile-tab-bar">
            <button class="smith-mobile-tab active" data-tab="browse">
                <span class="smith-mobile-tab-icon">&#128203;</span>
                Browse
            </button>
            <button class="smith-mobile-tab" data-tab="item">
                <span class="smith-mobile-tab-icon">&#9881;</span>
                Item
            </button>
        </nav>
    </div>

    <div class="shell-hidden" id="smith-smeltery-calc-storage">
        <div class="smith-smeltery-calc-form" id="smith-smeltery-calc-content">
            <p class="ui-popover-description">Uses the selected gemshop tier as the base and writes the remaining % speed</p>
            <select class="ui-input ui-input-surface ui-input-filled ui-input-full"
                    id="smith-smeltery-calc-item-input"
                    aria-label="Smeltery item"></select>
            <div class="smith-smeltery-calc-time-row">
                <input class="ui-input ui-number-input ui-input-full"
                       id="smith-smeltery-calc-hours-input"
                       type="number"
                       min="0"
                       step="1"
                       inputmode="numeric"
                       placeholder="hh"
                       aria-label="Hours">
                <input class="ui-input ui-number-input ui-input-full"
                       id="smith-smeltery-calc-minutes-input"
                       type="number"
                       min="0"
                       max="59"
                       step="1"
                       inputmode="numeric"
                       placeholder="mm"
                       aria-label="Minutes">
                <input class="ui-input ui-number-input ui-input-full"
                       id="smith-smeltery-calc-seconds-input"
                       type="number"
                       min="0"
                       max="59"
                       step="1"
                       inputmode="numeric"
                       placeholder="ss"
                       aria-label="Seconds">
            </div>
            <div class="ui-action-sheet-footer">
                <button type="button"
                        class="ui-button-surface ui-button-action"
                        id="smith-smeltery-calc-apply">Calculate</button>
            </div>
        </div>
    </div>
`;

let DATA = null;
let initPromise = null;
let hostApi = null;
let hostContainer = null;
let activeActIds = new Set();
let selectedItemId = '';
let searchQuery = '';
let mobileFilterSheet = null;
let smelterySpeed = '';
let smelteryGemshopLevel = '0';
let smelteryMulticraftLevel = '0';
let smelteryCalculatorOverlay = null;
let mobileSmelterySettings = null;
let smelteryCalculatorItemId = '';
let smelteryCalculatorHours = '';
let smelteryCalculatorMinutes = '';
let smelteryCalculatorSeconds = '';
let currentTab = 'browse';
let expandedRecipePaths = new Set();
let mobileBrowseScrollTop = 0;
const MOBILE_TAB_ORDER = ['browse', 'item'];

function routeStateFromHost() {
    return normalizeSmithRouteState(hostApi.initialRouteState);
}

function isSelectedSmelteryItem() {
    return DATA?.smelteryItemIds?.has(selectedItemId) ?? false;
}

function hasSmelteryDependency(itemId, ancestry = new Set()) {
    if (!itemId || ancestry.has(itemId)) return false;
    if (DATA?.smelteryItemIds?.has(itemId)) return true;

    const recipe = DATA?.recipesByItemId?.[itemId] ?? null;
    if (!recipe?.ingredients?.length) return false;

    const nextAncestry = new Set(ancestry);
    nextAncestry.add(itemId);

    return recipe.ingredients.some(entry => hasSmelteryDependency(entry?.item_id ?? '', nextAncestry));
}

function isSelectedSmelteryDependentItem() {
    if (!selectedItemId) return false;
    if (isSelectedSmelteryItem()) return true;
    return hasSmelteryDependency(selectedItemId);
}

function smelteryItems() {
    const tab = DATA?.tabs?.find(entry => entry.id === 'smeltery') ?? null;
    return (tab?.item_ids ?? [])
        .map(itemId => DATA?.itemsById?.[itemId] ?? null)
        .filter(Boolean);
}

function resolveSmelteryCalculatorItemId(itemId = '') {
    if (itemId && DATA?.smelteryItemIds?.has(itemId)) return itemId;
    if (isSelectedSmelteryItem()) return selectedItemId;
    return smelteryItems()[0]?.id ?? '';
}

function resolveSmelterySettings(state) {
    return {
        speed: normalizeSmelterySpeed(state.speed),
        gemshop: normalizeSmelteryGemshopLevel(state.gemshop, DATA?.smelteryGemshop?.maxLevel),
        multicraft: normalizeSmelteryGemshopLevel(state.multicraft, DATA?.smelteryMulticraft?.maxLevel)
    };
}

function updateHostRouteState() {
    const nextState = {
        act: [...activeActIds].join(','),
        item: selectedItemId,
        tab: isMobile() ? currentTab : '',
        speed: isSelectedSmelteryItem() ? smelterySpeed : '',
        gemshop: isSelectedSmelteryItem() ? smelteryGemshopLevel : '',
        multicraft: isSelectedSmelteryDependentItem() ? smelteryMulticraftLevel : ''
    };

    const params = serializeSmithRouteState(nextState, { data: DATA, defaults: resolveSmelterySettings({}) });

    if (hostApi.onRouteChange) {
        const compactState = Object.fromEntries(params.entries());
        hostApi.initialRouteState = compactState;
        hostApi.onRouteChange(compactState);
        return;
    }

    const query = params.toString();
    history.replaceState(null, '', publishedLinkHref(query ? `/smith?${query}` : '/smith'));
    syncPublishedMetadata();
}

let atlasSpriteClipPathSequence = 0;

function createImage(src, alt, className) {
    const image = document.createElement('img');
    image.src = src;
    image.alt = alt;
    if (className) image.className = className;
    return image;
}

function createAtlasSprite(asset, alt, className) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    if (className) svg.setAttribute('class', className);
    svg.setAttribute('viewBox', `0 0 ${asset.width} ${asset.height}`);
    svg.setAttribute('overflow', 'hidden');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', alt || '');

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    const clipPathId = `smith-atlas-sprite-clip-${atlasSpriteClipPathSequence++}`;
    clipPath.setAttribute('id', clipPathId);
    clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');

    const clipRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    clipRect.setAttribute('width', String(asset.width));
    clipRect.setAttribute('height', String(asset.height));
    clipPath.appendChild(clipRect);
    defs.appendChild(clipPath);
    svg.appendChild(defs);

    const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    image.setAttribute('href', asset.url);
    image.setAttribute('clip-path', `url(#${clipPathId})`);
    image.setAttribute('x', String(-asset.x));
    image.setAttribute('y', String(-asset.y));
    image.setAttribute('width', String(asset.sheetWidth));
    image.setAttribute('height', String(asset.sheetHeight));
    image.setAttribute('image-rendering', 'pixelated');
    image.setAttribute('style', 'image-rendering: pixelated; shape-rendering: crispEdges;');
    image.setAttribute('preserveAspectRatio', 'none');
    svg.appendChild(image);
    return svg;
}

export function createAssetNode(asset, alt, className) {
    if (isAtlasImageAsset(asset)) {
        return createAtlasSprite(asset, alt, className);
    }
    return createImage(asset, alt, className);
}

function smithItemName(item, fallback = '') {
    return item ? gameTerm('item', item.id, translateLabel(item.name)) : fallback;
}

function formatRecipeQuantity(value, item) {
    if (item?.category === 'fish') return formatFishQuantity(value, localeState.current);
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
        return formatCompactNumber(numeric, { compactFrom: 1_000_000_000 });
    }
    return String(value ?? '');
}

function isMobile() {
    if (matchMedia('(pointer: coarse)').matches) return true;
    if (matchMedia('(hover: none)').matches) return true;
    if (/Mobile|Android|iPhone|iPad/i.test(navigator.userAgent)) return true;
    return window.innerWidth <= 980;
}

function resolveMobileTab(routeTab) {
    return MOBILE_TAB_ORDER.includes(routeTab) ? routeTab : 'browse';
}

function resolveMobileTabScrollLeft(tab, clientWidth) {
    const tabIndex = MOBILE_TAB_ORDER.indexOf(resolveMobileTab(tab));
    return Math.max(0, tabIndex) * Math.max(0, clientWidth || 0);
}

function clearNode(node) {
    if (node) node.replaceChildren();
}

function mobileBrowsePanel() {
    return document.querySelector('.smith-mobile-browse-panel');
}

function captureMobileBrowseScroll() {
    const panel = mobileBrowsePanel();
    if (!panel) return;
    mobileBrowseScrollTop = panel.scrollTop;
}

function restoreMobileBrowseScroll() {
    const panel = mobileBrowsePanel();
    if (!panel) return;
    panel.scrollTop = mobileBrowseScrollTop;
}

function resetRecipeExpansion() {
    expandedRecipePaths = new Set();
}

function toggleRecipePath(path) {
    if (!path) return;
    if (expandedRecipePaths.has(path)) {
        expandedRecipePaths.delete(path);
        return;
    }
    expandedRecipePaths.add(path);
}

function renderCategoryChips(tabBar, tabs, reset = null) {
    tabBar.querySelectorAll('[data-category]').forEach(button => button.remove());
    tabs.forEach(tab => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'smith-tab ui-button-surface ui-button-compact';
        button.dataset.category = tab.id;
        const count = document.createElement('span');
        count.className = 'ui-control-count';
        count.textContent = String(tab.count);
        button.append(translateLabel(tab.label), ' ', count);
        button.setAttribute('aria-pressed', String(tab.isActive));
        button.addEventListener('click', () => {
            if (activeActIds.has(tab.id)) activeActIds.delete(tab.id);
            else activeActIds.add(tab.id);
            renderTabs();
            renderGrid();
            renderMobileBrowse();
            updateHostRouteState();
        });
        tabBar.insertBefore(button, reset);
    });
}

function renderTabs() {
    const tabBar = document.getElementById('smith-tab-bar');
    if (!tabBar || !DATA) return;
    const tabs = buildSmithTabSummaries(DATA, activeActIds, searchQuery);
    renderCategoryChips(tabBar, tabs, document.getElementById('smith-reset-catalog'));
    const trigger = document.getElementById('m-smith-filter-trigger');
    const count = document.getElementById('m-smith-filter-count');
    trigger.setAttribute('aria-pressed', String(activeActIds.size > 0));
    count.textContent = activeActIds.size ? String(activeActIds.size) : '';
    const title = t('catalog.mobileFilters');
    trigger.setAttribute('aria-label', activeActIds.size ? title + ' (' + activeActIds.size + ')' : title);
    if (mobileFilterSheet) {
        renderCategoryChips(mobileFilterSheet.chips, tabs);
        mobileFilterSheet.overlay.header.querySelector('.shell-popover-title').textContent = title;
        mobileFilterSheet.overlay.panel.setAttribute('aria-label', title);
        mobileFilterSheet.overlay.closeButton.setAttribute('aria-label', t('catalog.close'));
        mobileFilterSheet.reset.textContent = t('catalog.reset');
        mobileFilterSheet.chips.setAttribute('aria-label', translateLabel('Categories'));
    }
}

function createGridCell(entry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `smith-cell${entry.isSelected ? ' is-selected' : ''}`;
    button.addEventListener('click', () => {
        resetRecipeExpansion();
        selectedItemId = entry.item.id;
        renderDetail();
        renderGrid();
        renderMobileBrowse();
        updateHostRouteState();
    });

    const frame = document.createElement('div');
    frame.className = 'smith-cell-frame';
    if (entry.item.image) {
        frame.appendChild(createAssetNode(entry.item.image, entry.item.name, 'smith-cell-image'));
    } else {
        const fallback = document.createElement('div');
        fallback.className = 'smith-cell-fallback';
        fallback.textContent = entry.item.name.slice(0, 1).toUpperCase();
        frame.appendChild(fallback);
    }

    const name = document.createElement('span');
    name.className = 'smith-cell-name';
    name.textContent = smithItemName(entry.item);

    button.append(frame, name);
    return button;
}

function createMobileBrowseCell(entry) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `smith-mobile-cell${entry.isSelected ? ' is-selected' : ''}`;
    button.addEventListener('click', () => {
        captureMobileBrowseScroll();
        resetRecipeExpansion();
        selectedItemId = entry.item.id;
        renderAll();
        switchTab('item');
    });

    const frame = document.createElement('div');
    frame.className = 'smith-mobile-cell-frame';
    if (entry.item.image) {
        frame.appendChild(createAssetNode(entry.item.image, entry.item.name, 'smith-mobile-cell-image'));
    } else {
        const fallback = document.createElement('div');
        fallback.className = 'smith-cell-fallback';
        fallback.textContent = entry.item.name.slice(0, 1).toUpperCase();
        frame.appendChild(fallback);
    }

    const name = document.createElement('span');
    name.className = 'smith-mobile-cell-name';
    name.textContent = smithItemName(entry.item);

    button.append(frame, name);
    return button;
}

function renderSmithBrowseGroups(root, sections, gridClass, createCell) {
    for (const section of sections) {
        const block = document.createElement('section');
        const label = document.createElement('h3');
        label.className = 'ui-section-heading ui-catalog-section-heading';
        label.textContent = translateLabel(section.label);

        const grid = document.createElement('div');
        grid.className = gridClass;
        section.entries.forEach(entry => {
            grid.appendChild(createCell(entry));
        });

        block.append(label, grid);
        root.appendChild(block);
    }
}

function renderGrid() {
    const root = document.getElementById('smith-grid');
    if (!root || !DATA) return;
    clearNode(root);

    const sections = buildSmithBrowseSections(DATA, selectedItemId, searchQuery, activeActIds);
    renderSmithBrowseGroups(root, sections, 'smith-grid', createGridCell);
    document.getElementById('smith-search-empty').classList.toggle('shell-hidden', sections.length > 0 || !(searchQuery || activeActIds.size));
}

function renderStatsTable(tableId, stats) {
    const table = document.getElementById(tableId);
    if (!table) return;
    clearNode(table);

    stats.forEach(stat => {
        const row = document.createElement('tr');
        const labelCell = document.createElement('td');
        const valueCell = document.createElement('td');
        labelCell.textContent = translateLabel(stat.label);
        valueCell.textContent = translateLabel(stat.value);
        row.append(labelCell, valueCell);
        table.appendChild(row);
    });
}

function renderRecipe(listId, emptyId, recipe) {
    const list = document.getElementById(listId);
    const empty = document.getElementById(emptyId);
    if (!list || !empty) return;
    clearNode(list);

    const ingredients = buildFlattenedSmithRecipeRows({
        itemId: recipe?.item_id ?? '',
        recipesByItemId: DATA?.recipesByItemId,
        itemsById: DATA?.itemsById,
        expandedPaths: expandedRecipePaths,
        smelteryItemIds: DATA?.smelteryItemIds,
        smelteryMulticraftMultiplier: calculateSmelteryMulticraftMultiplier(
            smelteryMulticraftLevel,
            DATA?.smelteryMulticraft
        )
    });
    const shouldShowEmpty = ingredients.length === 0;
    empty.classList.toggle('shell-hidden', !shouldShowEmpty);
    if (shouldShowEmpty) return;

    renderSmithRecipeRows(list, ingredients, DATA, path => {
        toggleRecipePath(path);
        renderDetail();
    });
}

export function renderSmithRecipeRows(list, rows, DATA, onToggle, { groupBranches = false, renderName, showQuantity = true, showDescription = true } = {}) {
    list.replaceChildren();
    const branches = [list];
    rows.forEach((entry, index) => {
        const ingredient = document.createElement('div');
        ingredient.className = `smith-ingredient${entry.canExpand ? ' is-craftable' : ''}${entry.isExpanded ? ' is-expanded' : ''}`;
        ingredient.style.setProperty('--smith-recipe-depth', String(entry.depth));
        if (entry.canExpand && !groupBranches) {
            ingredient.addEventListener('click', () => {
                onToggle(entry.path);
            });
        }

        const icon = document.createElement('div');
        icon.className = 'smith-ingredient-icon';
        if (entry.item?.image) {
            icon.appendChild(createAssetNode(entry.item.image, entry.item.name, 'smith-ingredient-image'));
        } else {
            const fallback = document.createElement('div');
            fallback.className = 'smith-ingredient-fallback';
            fallback.textContent = (entry.item?.name ?? entry.item_id ?? '?').slice(0, 1).toUpperCase();
            icon.appendChild(fallback);
        }

        const body = document.createElement('div');
        body.className = 'smith-ingredient-body';

        const name = document.createElement('div');
        name.className = 'smith-ingredient-name';
        if (renderName) name.append(renderName(entry));
        else name.textContent = smithItemName(entry.item, entry.item_id);
        body.appendChild(name);

        if (showDescription && entry.item?.description) {
            const hint = document.createElement('div');
            hint.className = 'smith-ingredient-hint';
            hint.textContent = translateLabel(entry.item.description);
            body.appendChild(hint);
        }

        const quantity = document.createElement('div');
        quantity.className = 'smith-ingredient-quantity';
        if (entry.canExpand) {
            const badge = document.createElement('button');
            badge.type = 'button';
            badge.className = 'smith-subrecipe-badge';
            if (groupBranches) badge.setAttribute('aria-expanded', String(entry.isExpanded));
            badge.setAttribute('aria-label', translateLabel(entry.isExpanded ? 'Collapse {0} recipe' : 'Expand {0} recipe', [smithItemName(entry.item, entry.item_id)]));
            badge.addEventListener('click', event => {
                event.stopPropagation();
                onToggle(entry.path);
            });

            const badgeCount = document.createElement('span');
            badgeCount.className = 'smith-subrecipe-badge-count';
            badgeCount.textContent = String(DATA?.recipesByItemId?.[entry.item_id]?.ingredients?.length ?? 0);

            const badgeLabel = document.createElement('span');
            badgeLabel.className = 'smith-subrecipe-badge-label';
            badgeLabel.textContent = 'sub';

            const chevron = document.createElement('span');
            chevron.className = `smith-subrecipe-badge-chevron ui-disclosure-triangle${entry.isExpanded ? '' : ' collapsed'}`;
            chevron.setAttribute('aria-hidden', 'true');

            badge.append(badgeCount, badgeLabel, chevron);
            bindStaticLabels(badge)();
            quantity.appendChild(badge);
        }

        if (showQuantity) {
            const quantityValue = document.createElement('span');
            quantityValue.className = 'smith-ingredient-quantity-value';
            quantityValue.textContent = formatRecipeQuantity(entry.effectiveQuantity, entry.quantityItem ?? entry.item);
            quantity.appendChild(quantityValue);
        }

        ingredient.append(icon, body);
        if (quantity.hasChildNodes()) ingredient.appendChild(quantity);
        if (!groupBranches) {
            list.appendChild(ingredient);
            return;
        }

        const row = document.createElement('div');
        row.className = 'smith-recipe-entry';
        row.append(ingredient);
        branches[entry.depth].append(row);
        if (rows[index + 1]?.depth > entry.depth) {
            const branch = document.createElement('div');
            branch.className = 'smith-recipe-branch';
            branches[entry.depth + 1] = branch;
            row.append(branch);
        }
    });
}

function renderSmelteryControl(controlId, inputId, options = {}) {
    const control = document.getElementById(controlId);
    const input = document.getElementById(inputId);
    if (!control || !input) return;

    const shouldShow = isSelectedSmelteryDependentItem();
    control.classList.toggle('shell-hidden', !shouldShow);
    if (!shouldShow) return;

    const speedField = document.getElementById(options.speedFieldId ?? '');
    const gemshopField = document.getElementById(options.gemshopFieldId ?? '');
    const multicraftField = document.getElementById(options.multicraftFieldId ?? '');
    const calcField = document.getElementById(options.calcFieldId ?? '');
    const shouldShowSpeedControls = isSelectedSmelteryItem();

    if (speedField) speedField.classList.toggle('shell-hidden', !shouldShowSpeedControls);
    if (gemshopField) gemshopField.classList.toggle('shell-hidden', !shouldShowSpeedControls);
    if (calcField) calcField.classList.toggle('shell-hidden', !shouldShowSpeedControls);
    if (multicraftField) multicraftField.classList.toggle('shell-hidden', false);

    const normalizedSpeed = normalizeSmelterySpeed(smelterySpeed);
    smelterySpeed = normalizedSpeed;
    input.value = normalizedSpeed;
}

function renderSmelteryTierSelect(selectId, config, level) {
    const select = document.getElementById(selectId);
    if (!select) return;

    if (select.dataset.smithOptionsBound !== 'true') {
        clearNode(select);
        const offOption = document.createElement('option');
        offOption.value = '0';
        offOption.textContent = translateLabel('Off');
        select.appendChild(offOption);

        for (let tier = 1; tier <= (config.maxLevel ?? 0); tier += 1) {
            const option = document.createElement('option');
            option.value = String(tier);
            option.textContent = translateLabel('Tier {0}', [tier]);
            select.appendChild(option);
        }

        select.dataset.smithOptionsBound = 'true';
    }

    return normalizeSmelteryGemshopLevel(level, config.maxLevel);
}

function renderSmelteryGemshopSelect(selectId) {
    const config = DATA?.smelteryGemshop ?? {};
    smelteryGemshopLevel = renderSmelteryTierSelect(selectId, config, smelteryGemshopLevel);
    const select = document.getElementById(selectId);
    if (select) select.value = smelteryGemshopLevel;
}

function renderSmelteryMulticraftSelect(selectId) {
    const config = DATA?.smelteryMulticraft ?? {};
    smelteryMulticraftLevel = renderSmelteryTierSelect(selectId, config, smelteryMulticraftLevel);
    const select = document.getElementById(selectId);
    if (select) select.value = smelteryMulticraftLevel;
}

function renderSmelteryCalculatorSelect(selectId) {
    const select = document.getElementById(selectId);
    if (!select) return;

    const items = smelteryItems();
    if (select.dataset.smithOptionsBound !== 'true') {
        clearNode(select);
        items.forEach(item => {
            const option = document.createElement('option');
            option.value = item.id;
            option.textContent = smithItemName(item);
            select.appendChild(option);
        });
        select.dataset.smithOptionsBound = 'true';
    }

    smelteryCalculatorItemId = resolveSmelteryCalculatorItemId(smelteryCalculatorItemId);
    select.value = smelteryCalculatorItemId;
}

function setSmelteryCalculatorInputValue(inputId, value) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.value = value;
}

function closeSmelteryCalculator() {
    if (mobileSmelterySettings?.calculatorPage.active) {
        mobileSmelterySettings.calculatorPage.back();
        return;
    }
    smelteryCalculatorOverlay?.close({ restoreFocus: true });
}

function openSmelteryCalculator(anchorId) {
    const trigger = document.getElementById(anchorId);
    if (!trigger) return;
    if (mobileSmelterySettings?.body.contains(trigger)) {
        mobileSmelterySettings.calculatorPage.show(trigger);
        renderSmelteryCalculator();
        return;
    }
    if (smelteryCalculatorOverlay?.trigger === trigger) {
        closeSmelteryCalculator();
        return;
    }
    const storage = document.getElementById('smith-smeltery-calc-storage');
    const content = document.getElementById('smith-smeltery-calc-content');
    const overlay = openOverlay(trigger, {
        title: translateLabel('Smeltery Speed Calculator'),
        closeLabel: translateLabel('Close smeltery speed calculator'),
        mobileViewport: isMobile() ? 'all' : '(max-width: 980px)',
        onClose: () => {
            storage.append(content);
            smelteryCalculatorOverlay = null;
        }
    });
    smelteryCalculatorOverlay = overlay;
    overlay.body.append(content);
    renderSmelteryCalculator();
    overlay.position();
}

function renderSmelteryCalculator() {
    renderSmelteryCalculatorSelect('smith-smeltery-calc-item-input');
    setSmelteryCalculatorInputValue('smith-smeltery-calc-hours-input', smelteryCalculatorHours);
    setSmelteryCalculatorInputValue('smith-smeltery-calc-minutes-input', smelteryCalculatorMinutes);
    setSmelteryCalculatorInputValue('smith-smeltery-calc-seconds-input', smelteryCalculatorSeconds);
    if (smelteryCalculatorOverlay) {
        const title = translateLabel('Smeltery Speed Calculator');
        smelteryCalculatorOverlay.header.querySelector('.shell-popover-title').textContent = title;
        smelteryCalculatorOverlay.panel.setAttribute('aria-label', title);
        smelteryCalculatorOverlay.closeButton.setAttribute('aria-label', translateLabel('Close smeltery speed calculator'));
    }
}

function applySmelteryCalculator() {
    const recipe = DATA?.recipesByItemId?.[resolveSmelteryCalculatorItemId(smelteryCalculatorItemId)] ?? null;
    const gemshopMultiplier = calculateSmelteryGemshopMultiplier(
        smelteryGemshopLevel,
        DATA?.smelteryGemshop
    );
    const measuredSeconds = parseSmelteryMeasuredDuration(
        smelteryCalculatorHours,
        smelteryCalculatorMinutes,
        smelteryCalculatorSeconds
    );
    const calculatedSpeed = calculateSmelterySpeedFromMeasuredSeconds(
        recipe?.base_time,
        measuredSeconds,
        gemshopMultiplier
    );
    if (!Number.isFinite(calculatedSpeed)) return;
    smelterySpeed = normalizeSmelterySpeed(Number(calculatedSpeed.toFixed(3)));
    closeSmelteryCalculator();
    renderDetail();
    updateHostRouteState();
}

function renderDetailPanel({ thumbId, nameId, statsTableId, recipeListId, recipeEmptyId }) {
    const item = DATA?.itemsById?.[selectedItemId] ?? null;
    const gear = DATA?.gearByItemId?.get(selectedItemId) ?? null;
    const recipe = DATA?.recipesByItemId?.[selectedItemId] ?? null;
    const gemshopMultiplier = calculateSmelteryGemshopMultiplier(
        smelteryGemshopLevel,
        DATA?.smelteryGemshop
    );
    const timingRows = isSelectedSmelteryItem() && recipe?.base_time
        ? buildSmelteryTimingRows(recipe, smelterySpeed, gemshopMultiplier)
        : [];

    const thumb = document.getElementById(thumbId);
    const name = document.getElementById(nameId);
    if (!thumb || !name) return;

    clearNode(thumb);
    if (item?.image) {
        thumb.appendChild(createAssetNode(item.image, item.name, 'smith-item-image'));
    } else if (item) {
        const fallback = document.createElement('div');
        fallback.className = 'smith-item-fallback';
        fallback.textContent = item.name.slice(0, 1).toUpperCase();
        thumb.appendChild(fallback);
    }

    name.textContent = smithItemName(item, translateLabel('Select an item'));
    renderStatsTable(statsTableId, isSelectedSmelteryItem() ? timingRows : (gear?.stats ?? []));
    renderRecipe(recipeListId, recipeEmptyId, recipe);
}

function renderDetail() {
    renderDetailPanel({
        thumbId: 'smith-item-thumb',
        nameId: 'smith-item-name',
        statsTableId: 'smith-stats-table',
        recipeListId: 'smith-recipe-list',
        recipeEmptyId: 'smith-recipe-empty'
    });
    renderSmelteryControl('smith-smeltery-control', 'smith-smeltery-speed-input', {
        speedFieldId: 'smith-smeltery-speed-field',
        gemshopFieldId: 'smith-smeltery-gemshop-field',
        multicraftFieldId: 'smith-smeltery-multicraft-field',
        calcFieldId: 'smith-smeltery-calc-field'
    });
    renderSmelteryGemshopSelect('smith-smeltery-gemshop-input');
    renderSmelteryMulticraftSelect('smith-smeltery-multicraft-input');
    renderDetailPanel({
        thumbId: 'm-smith-item-thumb',
        nameId: 'm-smith-item-name',
        statsTableId: 'm-smith-stats-table',
        recipeListId: 'm-smith-recipe-list',
        recipeEmptyId: 'm-smith-recipe-empty'
    });
    renderSmelteryControl('m-smith-smeltery-control', 'm-smith-smeltery-speed-input', {
        speedFieldId: 'm-smith-smeltery-speed-field',
        gemshopFieldId: 'm-smith-smeltery-gemshop-field',
        multicraftFieldId: 'm-smith-smeltery-multicraft-field',
        calcFieldId: 'm-smith-smeltery-calc-field'
    });
    renderSmelteryGemshopSelect('m-smith-smeltery-gemshop-input');
    renderSmelteryMulticraftSelect('m-smith-smeltery-multicraft-input');
    updateSmelteryCalculationStatus();
    renderSmelteryCalculator();
}

function renderMobileBrowse() {
    const root = document.getElementById('m-smith-browse-content');
    if (!root || !DATA) return;
    captureMobileBrowseScroll();
    clearNode(root);

    const sections = buildSmithBrowseSections(DATA, selectedItemId, searchQuery, activeActIds);
    const count = sections.reduce((total, section) => total + section.entries.length, 0);
    document.getElementById('m-smith-browse-count').textContent = t('catalog.count', { count });
    if (mobileFilterSheet) {
        mobileFilterSheet.show.textContent = t('catalog.applyMobileFilters', { count });
    }
    renderSmithBrowseGroups(root, sections, 'smith-mobile-grid', createMobileBrowseCell);

    if (!sections.length && (searchQuery || activeActIds.size)) {
        const empty = document.createElement('div');
        empty.className = 'smith-empty-state';
        empty.setAttribute('role', 'status');
        empty.textContent = translateLabel('No items found');
        root.appendChild(empty);
    }
    restoreMobileBrowseScroll();
}

function switchTab(tab) {
    currentTab = resolveMobileTab(tab);

    document.querySelectorAll('.smith-mobile-tab').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === currentTab);
    });

    document.querySelectorAll('.smith-mobile-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.panel === currentTab);
    });

    syncMobilePanelPosition(currentTab, 'smooth');
    if (currentTab === 'browse') {
        requestAnimationFrame(() => restoreMobileBrowseScroll());
    }
    updateHostRouteState();
}

function syncMobilePanelPosition(tab, behavior = 'auto', attempt = 0) {
    const wrap = document.querySelector('.smith-mobile-panel-wrap');
    if (!wrap) return;

    const targetLeft = resolveMobileTabScrollLeft(tab, wrap.clientWidth);
    if (!targetLeft && wrap.clientWidth <= 0 && attempt < 2) {
        requestAnimationFrame(() => syncMobilePanelPosition(tab, behavior, attempt + 1));
        return;
    }

    wrap.scrollTo({ left: targetLeft, behavior });
}

function initMobileSwipe() {
    const wrap = document.querySelector('.smith-mobile-panel-wrap');
    if (!wrap) return;

    let snapTimer = null;
    wrap.addEventListener('scroll', () => {
        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => {
            const idx = Math.round(wrap.scrollLeft / (wrap.clientWidth || 1));
            const tab = MOBILE_TAB_ORDER[Math.max(0, Math.min(idx, MOBILE_TAB_ORDER.length - 1))];
            if (tab === currentTab) return;

            currentTab = tab;

            document.querySelectorAll('.smith-mobile-tab').forEach(button => {
                button.classList.toggle('active', button.dataset.tab === tab);
            });
            document.querySelectorAll('.smith-mobile-panel').forEach(panel => {
                panel.classList.toggle('active', panel.dataset.panel === tab);
            });

            updateHostRouteState();
        }, 80);
    });
}

function initMobileTabs() {
    document.querySelectorAll('.smith-mobile-tab').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.tab));
    });
}

function initMobileBrowseScrollTracking() {
    const panel = mobileBrowsePanel();
    if (!panel || panel.dataset.smithScrollBound === 'true') return;

    panel.addEventListener('scroll', () => {
        mobileBrowseScrollTop = panel.scrollTop;
    }, { passive: true });
    panel.dataset.smithScrollBound = 'true';
}

function applyLayoutClass(layoutName) {
    if (!hostContainer) return;
    hostContainer.classList.toggle('smith-layout-desktop', layoutName === 'desktop');
    hostContainer.classList.toggle('smith-layout-mobile', layoutName === 'mobile');
}

function applyLayoutMode() {
    applyLayoutClass(isMobile() ? 'mobile' : 'desktop');
}

function onResize() {
    const wasMobile = hostContainer.classList.contains('smith-layout-mobile');
    applyLayoutMode();
    const mobile = isMobile();
    if (!mobile) {
        mobileSmelterySettings?.close();
        mobileFilterSheet?.overlay.close();
    }
    if (wasMobile !== mobile) smelteryCalculatorOverlay?.close();
    syncMobilePanelPosition(currentTab, 'auto');
}

function updateSearch(value) {
    searchQuery = normalizeSearchText(value);
    for (const id of ['smith-search-input', 'm-smith-search-input']) {
        const input = document.getElementById(id);
        if (input.value !== value) input.value = value;
    }
    renderTabs();
    renderGrid();
    renderMobileBrowse();
}

function resetCatalogFilters() {
    activeActIds.clear();
    updateSearch('');
    updateHostRouteState();
}

function openMobileFilters(event) {
    const overlay = openOverlay(event.currentTarget, {
        title: t('catalog.mobileFilters'),
        closeLabel: t('catalog.close'),
        panelClass: 'ui-action-sheet',
        bodyClass: 'ui-action-sheet-body',
        mobileViewport: 'all',
        onClose: () => { mobileFilterSheet = null; }
    });
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'ui-button-text ui-action-sheet-reset';
    reset.addEventListener('click', resetCatalogFilters);
    overlay.closeButton.before(reset);
    const chips = document.createElement('div');
    chips.className = 'ui-action-sheet-chips';
    chips.setAttribute('role', 'group');
    const footer = document.createElement('div');
    footer.className = 'ui-action-sheet-footer';
    const show = document.createElement('button');
    show.type = 'button';
    show.className = 'ui-button-surface ui-button-action';
    show.addEventListener('click', () => overlay.close({ restoreFocus: true }));
    footer.append(show);
    overlay.body.append(chips, footer);
    mobileFilterSheet = { overlay, reset, chips, show };
    renderTabs();
    renderMobileBrowse();
}

function initSearchInputs() {
    const inputs = ['smith-search-input', 'm-smith-search-input'].map(id => document.getElementById(id));
    inputs.forEach(input => {
        if (input.dataset.smithBound === 'true') return;
        input.addEventListener('input', () => updateSearch(input.value));
        input.dataset.smithBound = 'true';
    });
    const reset = document.getElementById('smith-reset-catalog');
    if (reset.dataset.smithBound !== 'true') {
        reset.addEventListener('click', resetCatalogFilters);
        document.getElementById('m-smith-reset-catalog').addEventListener('click', resetCatalogFilters);
        document.getElementById('m-smith-filter-trigger').addEventListener('click', openMobileFilters);
        reset.dataset.smithBound = 'true';
    }
}

function renderAll() {
    renderTabs();
    renderGrid();
    renderDetail();
    renderMobileBrowse();
}

function applyRouteState(state) {
    hostApi.initialRouteState = normalizeSmithRouteState(state);
    if (!DATA) return;

    const routeState = decodeSmithRouteState(routeStateFromHost(), { data: DATA });
    const settings = resolveSmelterySettings(routeState);
    smelterySpeed = settings.speed;
    smelteryGemshopLevel = settings.gemshop;
    smelteryMulticraftLevel = settings.multicraft;
    const previousSelectedItemId = selectedItemId;
    activeActIds = new Set(routeState.act.split(',').filter(Boolean));
    selectedItemId = resolveSelectedSmithItemId(DATA, routeState.item, activeActIds);
    if (selectedItemId !== previousSelectedItemId) {
        resetRecipeExpansion();
    }
    currentTab = resolveMobileTab(routeState.tab);
    renderAll();
    if (isMobile()) {
        switchTab(currentTab);
        return;
    }
    currentTab = 'browse';
    syncMobilePanelPosition(currentTab, 'auto');
}

function showSmithLoadError() {
    if (!hostContainer) return;
    hostContainer.innerHTML = '<p style="color:#f88;padding:2rem;font-size:1rem"></p>';
    hostContainer.firstElementChild.textContent = translateLabel('Could not load smith data');
}

async function init() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
        try {
            await runWithGlobalShellLoader(async () => {
                DATA = await loadSmithData({
                    fetchImpl: fetch,
                    moduleUrl: import.meta.url
                });
            });
        } catch(error) {
            console.log(error);
            initPromise = null;
            showSmithLoadError();
            throw new Error('Could not load smith data');
        }
    })();

    return initPromise;
}

function updateSmelterySpeed(rawValue) {
    smelterySpeed = normalizeSmelterySpeed(rawValue);
    renderDetail();
    updateHostRouteState();
}

function updateSmelteryGemshopLevel(rawValue) {
    smelteryGemshopLevel = normalizeSmelteryGemshopLevel(rawValue, DATA?.smelteryGemshop?.maxLevel);
    renderDetail();
    updateHostRouteState();
}

function updateSmelteryMulticraftLevel(rawValue) {
    smelteryMulticraftLevel = normalizeSmelteryGemshopLevel(rawValue, DATA?.smelteryMulticraft?.maxLevel);
    renderDetail();
    updateHostRouteState();
}

function updateSmelteryCalculatorItem(rawValue) {
    smelteryCalculatorItemId = resolveSmelteryCalculatorItemId(rawValue);
    renderSmelteryCalculator();
}

function updateSmelteryCalculatorPart(part, rawValue) {
    const nextValue = rawValue == null ? '' : String(rawValue).trim();
    if (part === 'hours') smelteryCalculatorHours = nextValue;
    if (part === 'minutes') smelteryCalculatorMinutes = nextValue;
    if (part === 'seconds') smelteryCalculatorSeconds = nextValue;
    renderSmelteryCalculator();
}

function updateSmelteryCalculationStatus() {
    const personalizedSpeed = isSelectedSmelteryItem() && (Number(smelterySpeed) || Number(smelteryGemshopLevel));
    const personalized = Boolean(personalizedSpeed || Number(smelteryMulticraftLevel));
    const label = translateLabel(personalized ? 'Personalized calculation' : 'Base calculation');
    for (const id of ['smith-calculation-status', 'm-smith-calculation-status']) {
        document.getElementById(id).textContent = label;
    }
    document.getElementById('smith-reset-calculation').hidden = !personalized;
    if (!isSelectedSmelteryDependentItem()) {
        document.getElementById('smith-calculation-details').open = false;
        mobileSmelterySettings?.close();
    }
    if (mobileSmelterySettings) {
        mobileSmelterySettings.calculatorPage.refresh();
        mobileSmelterySettings.closeButton.setAttribute('aria-label', translateLabel('Close'));
        mobileSmelterySettings.header.querySelector('.ui-action-sheet-reset').textContent = translateLabel('Reset');
    }
}

function resetSmelterySettings() {
    if (isSelectedSmelteryItem()) {
        smelterySpeed = normalizeSmelterySpeed('');
        smelteryGemshopLevel = normalizeSmelteryGemshopLevel(0, DATA?.smelteryGemshop?.maxLevel);
    }
    smelteryMulticraftLevel = normalizeSmelteryGemshopLevel(0, DATA?.smelteryMulticraft?.maxLevel);
    renderDetail();
    updateHostRouteState();
}

function openMobileSmelterySettings() {
    if (!isSelectedSmelteryDependentItem() || mobileSmelterySettings) return;
    const trigger = document.getElementById('m-smith-calculation-trigger');
    const storage = document.getElementById('m-smith-calculation-storage');
    const content = document.getElementById('m-smith-calculation-content');
    const overlay = openOverlay(trigger, {
        title: translateLabel('Configure calculation'),
        closeLabel: translateLabel('Close'),
        panelClass: 'ui-action-sheet',
        bodyClass: 'ui-action-sheet-body',
        mobileViewport: 'all',
        onClose: () => {
            overlay.calculatorPage.back({ restoreFocus: false });
            storage.appendChild(content);
            mobileSmelterySettings = null;
        }
    });
    mobileSmelterySettings = overlay;
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'ui-button-text ui-action-sheet-reset';
    reset.textContent = translateLabel('Reset');
    reset.addEventListener('click', resetSmelterySettings);
    overlay.closeButton.before(reset);
    overlay.body.append(content);
    overlay.calculatorPage = createActionSheetSubpage(overlay, {
        settings: content,
        content: document.getElementById('smith-smeltery-calc-content'),
        reset,
        settingsTitle: () => translateLabel('Configure calculation'),
        title: () => translateLabel('Smeltery Speed Calculator'),
        backLabel: () => t('catalog.back')
    });
}

function initSmelterySettings() {
    const details = document.getElementById('smith-calculation-details');
    if (details.dataset.smithBound === 'true') return;
    details.addEventListener('toggle', () => {
        if (!details.open && smelteryCalculatorOverlay && !isMobile()) closeSmelteryCalculator();
    });
    document.getElementById('smith-reset-calculation').addEventListener('click', () => {
        details.querySelector('summary').focus();
        resetSmelterySettings();
    });
    document.getElementById('m-smith-calculation-trigger').addEventListener('click', openMobileSmelterySettings);
    document.getElementById('m-smith-calculation-show').addEventListener('click', () => {
        mobileSmelterySettings?.close({ restoreFocus: true });
    });
    details.dataset.smithBound = 'true';
}

function initSmelteryInputs() {
    [
        document.getElementById('smith-smeltery-speed-input'),
        document.getElementById('m-smith-smeltery-speed-input')
    ].forEach(input => {
        if (!input || input.dataset.smithBound === 'true') return;
        const handleInput = event => updateSmelterySpeed(event.target.value);
        input.addEventListener('input', handleInput);
        input.addEventListener('change', handleInput);
        input.dataset.smithBound = 'true';
    });

    [
        document.getElementById('smith-smeltery-gemshop-input'),
        document.getElementById('m-smith-smeltery-gemshop-input')
    ].forEach(select => {
        if (!select || select.dataset.smithBound === 'true') return;
        const handleChange = event => updateSmelteryGemshopLevel(event.target.value);
        select.addEventListener('input', handleChange);
        select.addEventListener('change', handleChange);
        select.dataset.smithBound = 'true';
    });

    [
        document.getElementById('smith-smeltery-multicraft-input'),
        document.getElementById('m-smith-smeltery-multicraft-input')
    ].forEach(select => {
        if (!select || select.dataset.smithBound === 'true') return;
        const handleChange = event => updateSmelteryMulticraftLevel(event.target.value);
        select.addEventListener('input', handleChange);
        select.addEventListener('change', handleChange);
        select.dataset.smithBound = 'true';
    });

    [
        document.getElementById('smith-smeltery-calc-toggle'),
        document.getElementById('m-smith-smeltery-calc-toggle')
    ].forEach(button => {
        if (!button || button.dataset.smithBound === 'true') return;
        button.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            openSmelteryCalculator(button.id);
        });
        button.dataset.smithBound = 'true';
    });

    const calculatorSelect = document.getElementById('smith-smeltery-calc-item-input');
    if (calculatorSelect && calculatorSelect.dataset.smithBound !== 'true') {
        const handleChange = event => updateSmelteryCalculatorItem(event.target.value);
        calculatorSelect.addEventListener('input', handleChange);
        calculatorSelect.addEventListener('change', handleChange);
        calculatorSelect.dataset.smithBound = 'true';
    }

    [
        ['smith-smeltery-calc-hours-input', 'hours'],
        ['smith-smeltery-calc-minutes-input', 'minutes'],
        ['smith-smeltery-calc-seconds-input', 'seconds']
    ].forEach(([inputId, part]) => {
        const input = document.getElementById(inputId);
        if (!input || input.dataset.smithBound === 'true') return;
        const handleInput = event => updateSmelteryCalculatorPart(part, event.target.value);
        input.addEventListener('input', handleInput);
        input.addEventListener('change', handleInput);
        input.dataset.smithBound = 'true';
    });

    const calculateButton = document.getElementById('smith-smeltery-calc-apply');
    if (calculateButton && calculateButton.dataset.smithBound !== 'true') {
        calculateButton.addEventListener('click', applySmelteryCalculator);
        calculateButton.dataset.smithBound = 'true';
    }
}

export async function mountSmithApp({ container, initialRouteState, onRouteChange } = {}) {
    hostContainer = container;
    hostApi = { initialRouteState: initialRouteState ?? {}, onRouteChange };

    container.classList.add('smith-root');

    if (!container.querySelector('.smith-page')) {
        container.innerHTML = TEMPLATE;
        searchQuery = '';
        activeActIds.clear();
    }

    const refreshLabels = bindStaticLabels(container);
    refreshLabels();
    await init();
    refreshLabels();
    applyLayoutMode();
    initSmelteryInputs();
    initSmelterySettings();
    initSearchInputs();
    initMobileTabs();
    initMobileSwipe();
    initMobileBrowseScrollTracking();
    window.addEventListener('resize', onResize);
    applyRouteState(initialRouteState ?? {});
    requestAnimationFrame(() => syncMobilePanelPosition(currentTab, 'auto'));

    onLocaleChange(() => {
        refreshLabels();
        for (const root of [container, mobileSmelterySettings?.body, smelteryCalculatorOverlay?.body].filter(Boolean)) {
            for (const select of root.querySelectorAll('select[data-smith-options-bound]')) {
                delete select.dataset.smithOptionsBound;
            }
        }
        renderAll();
    });

    return {
        updateRouteState(nextState) {
            applyRouteState(nextState ?? {});
        },
        restoreRoute() {
            updateHostRouteState();
        },
        refresh() {
            onResize();
            renderAll();
        }
    };
}
