import { closeShellTextPopover, createActionSheetSubpage, openOverlay } from '../shell/ui/overlays.js?v=dde5391c8e';
import { searchIcon } from '../shell/layout/shellLayout.js?v=5a05627a1c';
import { preservePublishedHref } from '../shell/routing/routeResolver.js?v=93682ee61f';
import { publishedLinkHref, syncPublishedMetadata } from '../shell/routing/publishedRoutes.js?v=1ba8cdb95c';
import { createLocalizedCardsData } from './app/localizedCardsData.js?v=ede26794e4';
import { gameTerm, onLocaleChange, t, translateMarkup } from '../i18n/locale.js?v=2505fcfca3';
import { adjustedDropRate, formatDropRate } from './app/dropRates.js?v=8a29cf44fa';
import { appendFishingDrops, hasPersonalizedFishing, resetFishingCalculation } from './app/fishingDrops.js?v=9aa141a0b2';
import {
    buildCardIndex,
    buildFooterItems,
    findFirstCardForMode,
    resolveActiveModeId,
    resolveCardField,
    resolveCardFooter,
    resolveItemReference,
    resolveSelectedCardId
} from './app/cardDataModel.js?v=3c6beeba3f';
import {
    loadCardsData
} from './app/cardsDataLoader.js?v=22126ff179';
import {
    decodeCardsRouteState,
    normalizeCardsRouteState,
    serializeCardsRouteState
} from './app/urlState.js?v=2dec42a3e8';
import {
    buildDesktopBrowserSections,
    buildMobileBrowserSections,
    cardFilterCategories,
    cardMatchesBrowserFilters,
    cardMatchesDesktopCategories,
    countDesktopCardCategories,
    desktopCardCategories,
    desktopCategorySelection,
    normalizeCardSearchQuery
} from './app/browserModel.js?v=38cdfe5ac1';
import {
    atlasSourcePathToImageAsset,
    isAtlasImageAsset,
    resolveAtlasPathFromManifest
} from '../shell/lib/imageAtlas.js?v=2593e30b08';
import { runWithGlobalShellLoader } from '../shell/loading/shellLoader.js?v=55923b6437';

const DROP_QUANTITY_FIELD = `<label class="ui-field">
    <span class="ui-field-label" data-i18n="stat:drop_quantity">Drop Quantity</span>
    <input class="ui-input ui-number-input ui-input-full" data-drop-dr type="number" min="0" step="any" value="0">
</label>`;

const TEMPLATE = `
    <div class="app cards-desktop">
        <div class="cards-catalog-column ui-panel-stack ui-scroll-region">
            <section class="cards-catalog-controls ui-panel-fixed ui-surface-panel ui-surface-radius-sm ui-surface-pad-sm">
                <div class="global-search-field">
                    ${searchIcon}
                    <input id="browser-search-input" class="global-search-input ui-input"
                        type="search" aria-label="Search cards" data-i18n-aria-label="cards.search"
                        placeholder="Search cards" data-i18n-placeholder="cards.search" autocomplete="off" spellcheck="false">
                </div>
                <div id="cards-category-chips" class="ui-filter-toolbar" role="group"
                    aria-label="Categories" data-i18n-aria-label="cards.filterCategories">
                    <button type="button" class="ui-button-text ui-contextual-link" data-contextual-link="plain" id="cards-reset-catalog"
                        data-i18n-aria-label="cards.resetCatalog" data-i18n="catalog.reset">Reset</button>
                </div>
            </section>
            <section class="browser-panel" aria-label="Cards" data-i18n-aria-label="cards.browse">
                <div id="browser"></div>
            </section>
        </div>

        <div class="card-panel">
            <div class="game-card" id="game-card">
                <div class="card-art" id="card-art">
                    <div class="art-ph">
                        <svg viewBox="0 0 24 24">
                            <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>
                        </svg>
                    </div>
                </div>
                <div class="card-name" id="card-name" data-i18n="cards.pick">Select a card</div>
                <div class="card-mode-lbl" id="card-mode-lbl"></div>
                <div class="divider" id="divider"></div>
                <div class="stats" id="stats">
                    <div class="stat-box">
                        <div class="stat-swatch stat-swatch-health"></div>
                        <div><span class="stat-val">-</span><span class="stat-lbl" data-i18n="cardStat:hp">Health</span></div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-swatch stat-swatch-attack"></div>
                        <div><span class="stat-val">-</span><span class="stat-lbl" data-i18n="cardStat:atk">Attack</span></div>
                    </div>
                </div>
                <div class="bonus-area">
                    <div class="bonus-stars" id="bonus-stars"></div>
                    <div class="bonus-txt none" id="bonus-txt" data-i18n="cards.noBonus">No bonus</div>
                    <div class="cycle-bubble" id="m-cycle-bubble" data-i18n="cards.cycle">Tap to cycle<br>bonuses</div>
                </div>
                <div class="card-bottom">
                    <div class="bot-box">
                        <div class="bot-val" id="collected">-</div>
                        <div class="bot-lbl" data-i18n="cardsUi:collected">Cards collected</div>
                    </div>
                    <div class="bot-box">
                        <div class="bot-val" id="next-tier">-</div>
                        <div class="bot-lbl" data-i18n="cardsUi:nextTier">Cards until next tier</div>
                    </div>
                </div>
            </div>

            <div class="star-sel" id="star-sel">
                <label data-i18n="cards.stars">Stars</label>
            </div>
        </div>

        <section class="drop-panel cards-loot">
            <h2 class="drop-title" data-i18n="cards.lootTable">Loot Table</h2>
            <div class="mode-group" id="mode-group" role="group"
                aria-label="Difficulty" data-i18n-aria-label="cards.difficulty"></div>
            <details class="ui-disclosure ui-disclosure-plain" id="cards-calculation">
                <summary>
                    <span><span aria-hidden="true">&#9783;</span> <span data-i18n="cards.configureCalculation">Configure calculation</span></span>
                </summary>
                <div class="cards-calculation-body ui-calculation-body cards-calculation-fields ui-surface-row ui-surface-pad-sm">
                    <div class="drop-input-controls ui-calculation-fields-grid" id="cards-calculation-controls">
                        ${DROP_QUANTITY_FIELD}
                    </div>
                    <div class="cards-calculation-notes" id="cards-calculation-notes"></div>
                </div>
            </details>
            <div class="cards-calculation-status-row ui-calculation-status-row" id="cards-calculation-status-row" hidden>
                <p class="ui-calculation-status" id="cards-calculation-status" role="status"></p>
                <button type="button" class="ui-button-text ui-contextual-link" data-contextual-link="plain" id="cards-reset-calculation"
                    data-i18n-aria-label="cards.resetCalculation" data-i18n="catalog.reset" hidden>Reset</button>
            </div>
            <div class="drop-list ui-surface-row ui-surface-radius-sm" id="drop-list"></div>
            <div class="drop-footer" id="drop-footer"></div>
        </section>
    </div>

    <div class="mobile-root">
        <div class="mobile-panel-wrap">
            <div class="m-panel m-card-tab" data-panel="card">
                <div class="mode-group shell-inline-mode-hidden" id="m-mode-group"></div>
                <div id="m-card-slot"></div>
                <div class="star-sel" id="m-star-sel">
                    <label data-i18n="cards.stars">Stars</label>
                </div>
            </div>

            <div class="m-panel m-drops-tab cards-loot" data-panel="drops">
                <h2 class="drop-panel-title ui-surface-panel ui-surface-bordered ui-surface-radius-sm" id="m-drop-title" hidden></h2>
                <button type="button" class="ui-button-text ui-contextual-link" id="m-calculation-trigger"
                    data-contextual-link="plain" aria-haspopup="dialog" aria-expanded="false" hidden>
                    <span aria-hidden="true">&#9783;</span> <span data-i18n="cards.configureCalculation">Configure calculation</span>
                </button>
                <div class="cards-calculation-status-row ui-calculation-status-row" id="m-calculation-status-row" hidden>
                    <p class="ui-calculation-status" id="m-calculation-status" role="status"></p>
                </div>
                <div class="drop-list ui-surface-row ui-surface-radius-sm" id="m-drop-list"></div>
                <div class="drop-footer" id="m-drop-footer"></div>
                <div id="m-calculation-storage" hidden>
                    <div class="cards-calculation-fields" id="m-calculation-content">
                        <div class="drop-input-controls ui-calculation-fields-grid" id="m-calculation-controls">${DROP_QUANTITY_FIELD}</div>
                        <div class="cards-calculation-notes" id="m-calculation-notes"></div>
                        <div class="ui-action-sheet-footer">
                            <button type="button" class="ui-button-surface ui-button-action"
                                id="m-calculation-show" data-i18n="cards.showLoot">Show loot</button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="m-panel m-browse-tab ui-scroll-panel active" data-panel="browse">
                <div class="ui-mobile-browse-search">
                    <div class="ui-mobile-catalog-toolbar">
                        <div class="global-search-field">
                            ${searchIcon}
                            <input
                                class="global-search-input ui-input"
                                id="m-search-input-panel"
                                type="search"
                                placeholder="Search cards&#8230;" data-i18n-placeholder="cards.search"
                                autocomplete="off"
                                spellcheck="false"
                            >
                        </div>
                        <button type="button" class="ui-button-surface ui-button-compact ui-mobile-catalog-filter"
                                id="m-filter-btn" title="Filters" data-i18n-title="cards.filter" aria-label="Filters"
                                aria-haspopup="dialog" aria-expanded="false" aria-pressed="false">
                            <span aria-hidden="true">☷</span><span id="m-filter-badge" aria-hidden="true"></span>
                        </button>
                    </div>
                    <p class="ui-mobile-catalog-summary">
                        <span id="m-cards-browse-count"></span>
                        <button type="button" class="ui-button-text ui-action-sheet-reset" id="m-cards-reset-catalog" data-i18n="catalog.reset">Reset</button>
                    </p>
                </div>
                <div class="browse-content ui-mobile-browse-content" id="m-browse-content"></div>
            </div>
        </div>

        <nav class="mobile-tab-bar">
            <button class="m-tab" data-tab="card">
                <span class="m-tab-icon" aria-hidden="true">&#127183;</span>
                <span data-i18n="cards.card">Card</span>
            </button>
            <button class="m-tab" data-tab="drops">
                <span class="m-tab-icon" aria-hidden="true">&#128230;</span>
                <span data-i18n="cards.dropTableTab">Drop Table</span>
            </button>
            <button class="m-tab active" data-tab="browse">
                <span class="m-tab-icon" aria-hidden="true">&#128203;</span>
                <span data-i18n="cards.browse">Browse</span>
            </button>
        </nav>
    </div>

`;

function resolveCardsBaseUrl(moduleUrl = import.meta.url) {
    return new URL('./', moduleUrl);
}

function resolveCardsAtlasManifestUrl(moduleUrl = import.meta.url) {
    return new URL('../generated/image-atlas-manifest.json?v=bfcbba28b3', moduleUrl).toString();
}

function resolveLegacyCardsAtlasManifestUrl(moduleUrl = import.meta.url) {
    return resolveCardsAtlasManifestUrl(moduleUrl).replace('/generated/', '/bonuses/generated/');
}

function resolveCardsAtlasPathFromManifest(atlasPath, {
    manifestUrl = '',
    legacyManifestUrl = '',
    legacyPrefixes = []
} = {}) {
    if (typeof resolveAtlasPathFromManifest === 'function') {
        return resolveAtlasPathFromManifest(atlasPath, { manifestUrl, legacyManifestUrl, legacyPrefixes });
    }

    const trimmed = typeof atlasPath === 'string' ? atlasPath.trim() : '';
    if (!trimmed) return atlasPath;

    const baseUrl = legacyManifestUrl && legacyPrefixes.some(prefix => trimmed.startsWith(prefix))
        ? legacyManifestUrl
        : manifestUrl;
    return new URL(trimmed, baseUrl || undefined).toString();
}

function resolveCardsAtlasAssetUrl(atlasPath, moduleUrl = import.meta.url) {
    return resolveCardsAtlasPathFromManifest(atlasPath, {
        manifestUrl: resolveCardsAtlasManifestUrl(moduleUrl),
        legacyManifestUrl: resolveLegacyCardsAtlasManifestUrl(moduleUrl),
        legacyPrefixes: ['../../cards/']
    });
}

let cardsAtlasManifestContext = null;
let cardsAtlasPathResolver = null;

function normalizeCardsAssetPaths(node, moduleUrl = import.meta.url, atlasManifest = null) {
    const baseUrl = resolveCardsBaseUrl(moduleUrl);
    cardsAtlasManifestContext = atlasManifest;
    cardsAtlasPathResolver = atlasPath => resolveCardsAtlasAssetUrl(atlasPath, moduleUrl);
    normalizeCardsAssetNode(node, baseUrl);
    cardsAtlasManifestContext = null;
    cardsAtlasPathResolver = null;
    return node;
}

function resolveCardsAtlasSourcePath(value) {
    if (typeof value !== 'string') return null;
    if (value.startsWith('images/')) return `cards/${value}`;
    if (/^\.\.\/(?:items|cards|bonuses)\/images\//.test(value)) return value.slice(3);
    return null;
}

function normalizeCardsAssetNode(node, baseUrl) {
    if (Array.isArray(node)) {
        node.forEach(entry => normalizeCardsAssetNode(entry, baseUrl));
        return;
    }
    if (!node || typeof node !== 'object') return;

    Object.entries(node).forEach(([key, value]) => {
        const atlasSourcePath = resolveCardsAtlasSourcePath(value);
        if (atlasSourcePath) {
            const atlasAsset = cardsAtlasManifestContext
                ? atlasSourcePathToImageAsset(cardsAtlasManifestContext, atlasSourcePath, cardsAtlasPathResolver)
                : null;
            node[key] = atlasAsset ?? new URL(value, baseUrl).toString();
            return;
        }
        normalizeCardsAssetNode(value, baseUrl);
    });
}

let DATA = null;
let cardIndex = {};
let selectedId = null;
let currentMode = null;
const BASE_DROP_QUANTITY = 0;
let currentDr = BASE_DROP_QUANTITY;
let currentStars = 0;
let maxStars = 0;
let isInitialLoad = true;
let activeFilters = new Set();
let initPromise = null;
let currentTab = 'browse';
let mobileFilterSheet = null;
let mobileCalculationSheet = null;
let mobileAdopted = false;
let hostApi = null;
let hostContainer = null;
let dynamicStyleSheet = null;
const dynamicClassRegistry = new Map();
let atlasSpriteClipPathSequence = 0;

const TAB_ORDER = ['card', 'drops', 'browse'];

function resolveMobileTab(routeTab) {
    return TAB_ORDER.includes(routeTab) ? routeTab : 'browse';
}

function resolveMobileTabScrollLeft(tab, clientWidth) {
    const tabIndex = TAB_ORDER.indexOf(resolveMobileTab(tab));
    return Math.max(0, tabIndex) * Math.max(0, clientWidth || 0);
}

function routeStateFromHost() {
    return normalizeCardsRouteState(hostApi.initialRouteState);
}

function updateHostRouteState() {
    const nextState = {
        card: selectedId ?? '',
        mode: currentMode ?? '',
        stars: currentStars ? String(currentStars) : '',
        filter: activeFilters.size ? [...activeFilters].join(',') : '',
        tab: isMobile() || routeStateFromHost().tab ? currentTab : ''
    };

    if (hostApi.onRouteChange) {
        hostApi.initialRouteState = nextState;
        hostApi.onRouteChange(nextState);
        return;
    }

    const params = serializeCardsRouteState(nextState, {
        data: DATA,
        cardIndex
    });
    const legacy = '/cards?' + params.toString();
    const published = publishedLinkHref(legacy);
    history.replaceState(null, '', published === legacy ? preservePublishedHref(`?${params.toString()}`) : published);
    syncPublishedMetadata();
}

function isMobile() {
    if (matchMedia('(pointer: coarse)').matches) return true;
    if (matchMedia('(hover: none)').matches) return true;
    if (/Mobile|Android|iPhone|iPad/i.test(navigator.userAgent)) return true;
    return window.innerWidth < 980;
}

function adoptCardForMobile() {
    const card = document.getElementById('game-card');
    const slot = document.getElementById('m-card-slot');
    if (!card || !slot) return;
    if (isMobile() && card.parentElement.id !== 'm-card-slot') {
        slot.appendChild(card);
        mobileAdopted = true;
    } else if (!isMobile() && mobileAdopted) {
        const panel = document.querySelector('.card-panel');
        if (panel) {
            const starSel = document.getElementById('star-sel');
            panel.insertBefore(card, starSel);
            mobileAdopted = false;
        }
    }
}

function getShellMobileInlineActionsHost() {
    return document.getElementById('shell-mobile-inline-actions');
}

function syncShellMobileModeMount() {
    const modeGroup = document.getElementById('m-mode-group');
    const shellHost = getShellMobileInlineActionsHost();
    if (!modeGroup) return;

    if (shellHost && isMobile()) {
        if (modeGroup.parentElement !== shellHost) {
            shellHost.replaceChildren(modeGroup);
        }
        return;
    }

    const cardTab = document.querySelector('.m-card-tab');
    if (!cardTab) return;

    if (modeGroup.parentElement !== cardTab) {
        cardTab.insertBefore(modeGroup, cardTab.firstChild);
    }
}

function getParams() {
    const state = decodeCardsRouteState(routeStateFromHost(), {
        data: DATA,
        cardIndex
    });
    return {
        card: state.card || null,
        mode: state.mode || null,
        stars: parseInt(state.stars ?? '0', 10) || 0,
        filter: state.filter ? state.filter.split(',').filter(Boolean) : [],
        tab: resolveMobileTab(state.tab)
    };
}

function pushParams() {
    updateHostRouteState();
}

function sc(n) {
    if (DATA.starColors?.[n]) return DATA.starColors[n];
    const m = { '0': '#c8a020', '1': '#3aaa44', '2': '#3a80dd', '3': '#9c44dd' };
    return { border: m[n] || '#c8a020', glow: `${m[n] || '#c8a020'}44` };
}

function mc(id) {
    return DATA.modes.find(m => m.id === id) || { id, label: `${id[0].toUpperCase()}${id.slice(1)}`, color: '#c8a020' };
}

function mkImg(src, alt) {
    const i = document.createElement('img');
    i.src = src;
    i.alt = alt || '';
    return i;
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function roundAtlasCropRect(rect, asset) {
    const maxX = asset.x + asset.width;
    const maxY = asset.y + asset.height;
    const x = clamp(Math.round(rect.x), asset.x, maxX);
    const y = clamp(Math.round(rect.y), asset.y, maxY);
    const right = clamp(Math.round(rect.x + rect.width), x, maxX);
    const bottom = clamp(Math.round(rect.y + rect.height), y, maxY);

    return {
        x,
        y,
        width: Math.max(1, right - x),
        height: Math.max(1, bottom - y)
    };
}

function resolveAtlasCropRect(asset, {
    targetAspectRatio = null,
    focusX = 50,
    focusY = 50
} = {}) {
    const rect = {
        x: asset.x,
        y: asset.y,
        width: asset.width,
        height: asset.height
    };

    if (!(targetAspectRatio > 0) || !(asset.width > 0) || !(asset.height > 0)) {
        return rect;
    }

    const assetAspectRatio = asset.width / asset.height;
    if (Math.abs(assetAspectRatio - targetAspectRatio) < 0.0001) {
        return rect;
    }

    if (assetAspectRatio > targetAspectRatio) {
        const cropWidth = asset.height * targetAspectRatio;
        const maxOffsetX = asset.width - cropWidth;
        const offsetX = maxOffsetX * clamp(focusX, 0, 100) / 100;
        return roundAtlasCropRect({
            x: asset.x + offsetX,
            y: asset.y,
            width: cropWidth,
            height: asset.height
        }, asset);
    }

    const cropHeight = asset.width / targetAspectRatio;
    const maxOffsetY = asset.height - cropHeight;
    const offsetY = maxOffsetY * clamp(focusY, 0, 100) / 100;
    return roundAtlasCropRect({
        x: asset.x,
        y: asset.y + offsetY,
        width: asset.width,
        height: cropHeight
    }, asset);
}

function createAtlasSprite(asset, alt, {
    className = '',
    preserveAspectRatio = 'xMidYMid meet',
    decorative = false,
    targetAspectRatio = null,
    focusX = 50,
    focusY = 50
} = {}) {
    const viewBox = resolveAtlasCropRect(asset, { targetAspectRatio, focusX, focusY });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    if (className) svg.setAttribute('class', className);
    svg.setAttribute('viewBox', `${asset.x} ${asset.y} ${asset.width} ${asset.height}`);
    svg.setAttribute('viewBox', `0 0 ${viewBox.width} ${viewBox.height}`);
    svg.setAttribute('overflow', 'hidden');
    svg.setAttribute('preserveAspectRatio', preserveAspectRatio);
    if (decorative) {
        svg.setAttribute('aria-hidden', 'true');
    } else {
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', alt || '');
    }

    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    const clipPathId = `cards-atlas-sprite-clip-${atlasSpriteClipPathSequence++}`;
    clipPath.setAttribute('id', clipPathId);
    clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');

    const clipRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    clipRect.setAttribute('width', String(viewBox.width));
    clipRect.setAttribute('height', String(viewBox.height));
    clipPath.appendChild(clipRect);
    defs.appendChild(clipPath);
    svg.appendChild(defs);

    const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    image.setAttribute('href', asset.url);
    image.setAttribute('x', '0');
    image.setAttribute('y', '0');
    image.setAttribute('clip-path', `url(#${clipPathId})`);
    image.setAttribute('x', String(-viewBox.x));
    image.setAttribute('y', String(-viewBox.y));
    image.setAttribute('width', String(asset.sheetWidth));
    image.setAttribute('height', String(asset.sheetHeight));
    image.setAttribute('image-rendering', 'pixelated');
    image.setAttribute('style', 'image-rendering: pixelated; shape-rendering: crispEdges;');
    image.setAttribute('preserveAspectRatio', 'none');
    svg.appendChild(image);
    return svg;
}

function createAtlasThumbSprite(asset, alt, {
    className = '',
    decorative = false,
    focusX = 50,
    focusY = 50,
    targetAspectRatio = 2 / 3,
    preserveAspectRatio = 'none'
} = {}) {
    const viewBox = resolveAtlasCropRect(asset, { targetAspectRatio, focusX, focusY });
    const svg = createAtlasSprite(asset, alt, {
        className,
        decorative,
        preserveAspectRatio,
        targetAspectRatio,
        focusX,
        focusY
    });
    return svg;
}

function createAssetNode(asset, alt, options = {}) {
    if (isAtlasImageAsset(asset)) {
        if (options.targetAspectRatio) {
            return createAtlasThumbSprite(asset, alt, options);
        }
        return createAtlasSprite(asset, alt, options);
    }

    const image = mkImg(asset, alt);
    if (options.className) image.className = options.className;
    return image;
}

function ensureDynamicStyleSheet() {
    if (dynamicStyleSheet) return dynamicStyleSheet;
    const styleEl = document.createElement('style');
    styleEl.id = 'cards-dynamic-styles';
    document.head.appendChild(styleEl);
    dynamicStyleSheet = styleEl.sheet;
    return dynamicStyleSheet;
}

function normalizeDynamicClassToken(value) {
    return String(value)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'value';
}

function ensureDynamicClass(prefix, key, declarations) {
    const registryKey = `${prefix}:${key}`;
    if (dynamicClassRegistry.has(registryKey)) return dynamicClassRegistry.get(registryKey);

    const className = `${prefix}-${normalizeDynamicClassToken(key)}`;
    const sheet = ensureDynamicStyleSheet();
    sheet.insertRule(`.${className} { ${declarations} }`, sheet.cssRules.length);
    dynamicClassRegistry.set(registryKey, className);
    return className;
}

function replaceDynamicClass(node, slot, className) {
    if (!node) return;
    const key = `cards${slot[0].toUpperCase()}${slot.slice(1)}Class`;
    const previousClass = node.dataset[key];
    if (previousClass) node.classList.remove(previousClass);
    if (className) {
        node.classList.add(className);
        node.dataset[key] = className;
        return;
    }
    delete node.dataset[key];
}

function createArtPlaceholder() {
    const wrapper = document.createElement('div');
    wrapper.className = 'art-ph';
    wrapper.innerHTML = `
        <svg class="art-ph-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/>
        </svg>
    `;
    return wrapper;
}

function showCardLoadError() {
    if (hostContainer) {
        hostContainer.innerHTML = '<p class="cards-load-error" data-i18n="cards.loadError">Could not load cards.json</p>';
        translateMarkup(hostContainer);
    }
}

function createFooterIconPlaceholder(color) {
    const placeholder = document.createElement('div');
    placeholder.className = 'footer-icon-ph';
    replaceDynamicClass(
        placeholder,
        'footerPlaceholder',
        ensureDynamicClass('cards-footer-placeholder', color || '#888', `background-color: ${color || '#888'};`)
    );
    return placeholder;
}

function resolve(field, md, card, cat) {
    return resolveCardField(field, md, card, cat, currentMode);
}

function resolveFooter(md, card, cat) {
    return resolveCardFooter(md, card, cat, currentMode);
}

function resolveItem(ref) {
    return resolveItemReference(DATA.items, ref);
}

function buildReportUrl() {
    const title = selectedId ? `[${selectedId}] Issue` : 'Issue';
    const body = `**Card:** ${selectedId ?? 'N/A'}\n**Mode:** ${currentMode}\n**Stars:** ${currentStars}\n\n**Description:**\n`;
    return `https://github.com/badbotexe/evi/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

function initAppNav() {
    const reportBtn = document.getElementById('m-report-btn');
    if (reportBtn) {
        reportBtn.addEventListener('click', ev => {
            ev.currentTarget.href = buildReportUrl();
        });
    }
}

function firstForMode(modeId) {
    if (isMobile()) {
        return findFirstCardForMode(DATA.categories, modeId,
            card => cardMatchesBrowserFilters(card, activeFilters, '', cardIndex[card.id]?.cat.id));
    }
    const selection = desktopCategorySelection(activeFilters);
    return findFirstCardForMode(DATA.categories, modeId,
        card => cardMatchesDesktopCategories(card, cardIndex[card.id]?.cat.id, selection));
}

function buildCategoryChips(chips, { reset = null, onChange = replaceCategoryFilters } = {}) {
    chips.querySelectorAll('[data-category]').forEach(button => button.remove());
    for (const { id, label } of desktopCardCategories) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ui-button-surface ui-button-compact';
        button.dataset.category = id;
        const text = label ? t(label) : DATA.categories.find(group => group.id === id)?.label;
        const count = document.createElement('span');
        count.className = 'ui-control-count';
        button.append(text, ' ', count);
        button.addEventListener('click', () => {
            const selection = desktopCategorySelection(activeFilters);
            if (selection.has(id)) selection.delete(id);
            else selection.add(id);
            onChange(selection);
        });
        chips.insertBefore(button, reset);
    }
}

function buildDesktopFilterUI() {
    buildCategoryChips(document.getElementById('cards-category-chips'), {
        reset: document.getElementById('cards-reset-catalog')
    });
}

function syncCategoryChips(container, query) {
    const selection = desktopCategorySelection(activeFilters);
    const counts = countDesktopCardCategories(DATA.categories, query);
    container.querySelectorAll('[data-category]').forEach(button => {
        const id = button.dataset.category;
        button.setAttribute('aria-pressed', String(selection.has(id)));
        button.querySelector('.ui-control-count').textContent = counts.get(id);
    });
}

function replaceCategoryFilters(selection) {
    for (const { id } of desktopCardCategories) activeFilters.delete(id);
    activeFilters.delete('monsters');
    for (const id of selection) activeFilters.add(id);
    onFilterChange();
}

function updateFilterBadge() {
    const badge = document.getElementById('m-filter-badge');
    const button = document.getElementById('m-filter-btn');
    const count = desktopCategorySelection(activeFilters).size || activeFilters.size;
    const title = t('cards.filter');
    badge.textContent = count ? String(count) : '';
    button.setAttribute('aria-pressed', String(count > 0));
    button.setAttribute('aria-label', count ? title + ' (' + count + ')' : title);
}

function onFilterChange() {
    updateFilterBadge();
    renderBrowser();
    renderMobileBrowse();
    pushParams();
}

function openCardsActionSheet(trigger, { title, resetLabel, onReset, onClose }) {
    const overlay = openOverlay(trigger, {
        title,
        closeLabel: t('catalog.close'),
        panelClass: 'ui-action-sheet',
        bodyClass: 'ui-action-sheet-body',
        mobileViewport: 'all',
        onClose
    });
    const reset = document.createElement('button');
    reset.className = 'ui-button-text ui-action-sheet-reset';
    reset.type = 'button';
    reset.textContent = t('catalog.reset');
    reset.setAttribute('aria-label', t(resetLabel));
    reset.addEventListener('click', onReset);
    overlay.closeButton.before(reset);
    return overlay;
}

function resetMobileCatalog() {
    document.getElementById('m-search-input-panel').value = '';
    activeFilters.clear();
    onFilterChange();
}

function openMobileFilter(event) {
    const overlay = openCardsActionSheet(event.currentTarget, {
        title: t('catalog.mobileFilters'),
        resetLabel: 'cards.resetCatalog',
        onReset: resetMobileCatalog,
        onClose: () => { mobileFilterSheet = null; }
    });
    const chips = document.createElement('div');
    chips.className = 'ui-action-sheet-chips';
    chips.setAttribute('role', 'group');
    chips.setAttribute('aria-label', t('cards.filterCategories'));
    buildCategoryChips(chips, {
        onChange: selection => {
            activeFilters.clear();
            replaceCategoryFilters(selection);
        }
    });
    const footer = document.createElement('div');
    footer.className = 'ui-action-sheet-footer';
    const show = document.createElement('button');
    show.className = 'ui-button-surface ui-button-action';
    show.type = 'button';
    show.addEventListener('click', () => overlay.close({ restoreFocus: true }));
    footer.append(show);
    overlay.body.append(chips, footer);
    mobileFilterSheet = { overlay, chips, show };
    renderMobileBrowse();
}

function openMobileCalculation(event) {
    if (!selectedId) return;
    renderMobileDrops();
    const storage = document.getElementById('m-calculation-storage');
    const content = document.getElementById('m-calculation-content');
    let subpage;
    mobileCalculationSheet = openCardsActionSheet(event.currentTarget, {
        title: t('cards.configureCalculation'),
        resetLabel: 'cards.resetCalculation',
        onReset: resetCalculation,
        onClose: () => {
            subpage?.back({ restoreFocus: false });
            storage.appendChild(content);
            mobileCalculationSheet = null;
            if (storage.isConnected) {
                renderDrops();
                updateCalculationStatus();
            }
        }
    });
    const { body, closeButton } = mobileCalculationSheet;
    const reset = closeButton.previousElementSibling;
    const help = document.createElement('section');
    help.className = 'cards-fishing-help';
    const text = document.createElement('p');
    text.className = 'drop-note';
    text.textContent = t('cards.fishingMechanics');
    const returnButton = document.createElement('button');
    returnButton.type = 'button';
    returnButton.className = 'ui-button-surface ui-button-action cards-fishing-help-return';
    returnButton.textContent = t('cards.returnToSettings');
    help.append(text, returnButton);
    body.append(content);

    subpage = createActionSheetSubpage(mobileCalculationSheet, {
        settings: content,
        content: help,
        reset,
        settingsTitle: () => t('cards.configureCalculation'),
        title: () => t('cards.fishingMechanicsTitle'),
        backLabel: () => t('catalog.back')
    });
    returnButton.addEventListener('click', () => subpage.back());
    body.addEventListener('click', event => {
        const trigger = event.target.closest('.cards-fishing-help-trigger');
        if (trigger) subpage.show(trigger);
    });
    updateCalculationStatus();
}

function updateModeBtns() {
    const desktopGroup = document.getElementById('mode-group');
    document.querySelectorAll('.gmode-btn').forEach(button => {
        const mode = mc(button.dataset.id);
        const hasMode = !selectedId || cardIndex[selectedId].card.modes[button.dataset.id];
        button.disabled = !hasMode;
        if (button.parentElement === desktopGroup) {
            button.setAttribute('aria-pressed', String(button.dataset.id === currentMode));
        }
        button.classList.toggle('active', button.dataset.id === currentMode);
        replaceDynamicClass(
            button,
            'modeColor',
            button.dataset.id === currentMode
                ? ensureDynamicClass('cards-mode-color', mode.color, `background: ${mode.color}; --cards-mode-color: ${mode.color};`)
                : null
        );
    });
}

function buildModeBar() {
    document.querySelectorAll('.mode-group').forEach(group => {
        group.innerHTML = '';
        for (const mode of DATA.modes || []) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = group.id === 'mode-group' ? 'gmode-btn ui-button-choice' : 'gmode-btn';
            button.textContent = mode.label;
            button.dataset.id = mode.id;
            button.addEventListener('click', () => setGlobalMode(mode.id));
            group.appendChild(button);
        }
    });
}

function setGlobalMode(id) {
    currentMode = id;
    if (selectedId) {
        const { card } = cardIndex[selectedId];
        if (!card.modes[currentMode]) {
            const firstCard = firstForMode(currentMode);
            if (firstCard) selectCard(firstCard.id);
            else {
                clearCard();
                pushParams();
            }
            return;
        }
    }
    renderStars();
    renderCard();
    renderDrops();
    renderMobileDrops();
    pushParams();
    updateModeBtns();
}

function cardNavigationHref(card) {
    const selectedMode = card.modes[currentMode] ? currentMode : Object.keys(card.modes)[0];
    const params = serializeCardsRouteState({ card: card.id, mode: selectedMode }, { data: DATA, cardIndex });
    const legacy = '/cards?' + params;
    const href = publishedLinkHref(legacy);
    return href === legacy ? null : href;
}

function selectCardFromLink(event, card, mobile = false) {
    if (event.currentTarget.tagName === 'A') {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
    }
    selectCard(card.id);
    if (mobile) switchTab('card');
}

function createDesktopThumbCard(entry) {
    const { card, isSelected } = entry;
    const colors = sc(0);
    const href = cardNavigationHref(card);
    const cardEl = document.createElement(href ? 'a' : 'button');
    if (href) cardEl.href = href;
    else cardEl.type = 'button';
    cardEl.className = `thumb-card${isSelected ? ' selected' : ''}`;
    cardEl.id = `thumb-${card.id}`;
    cardEl.setAttribute('aria-pressed', String(isSelected));
    applyDynamicNodeClass(cardEl, 'thumbBorder', 'cards-thumb-border', colors.border, `border-color: ${colors.border};`);

    const src = card.image_thumb || card.image_card;
    const name = card.short_name || card.name;
    const showPlaceholder = () => {
        const placeholder = document.createElement('span');
        placeholder.className = 'thumb-ph';
        placeholder.textContent = name;
        cardEl.prepend(placeholder);
    };
    if (src) {
        const focusX = card.thumb_x ?? 50;
        const assetNode = createAssetNode(src, '', {
            className: 'thumb-img',
            decorative: true,
            targetAspectRatio: 2 / 3,
            preserveAspectRatio: 'xMidYMid slice',
            focusX
        });
        if (!isAtlasImageAsset(src)) {
            applyDynamicNodeClass(assetNode, 'thumbPosition', 'cards-thumb-position', focusX,
                `object-position: ${focusX}% 50%;`);
            assetNode.onerror = () => {
                assetNode.remove();
                showPlaceholder();
            };
        }
        cardEl.appendChild(assetNode);
    } else {
        showPlaceholder();
    }

    const nameLabel = document.createElement('span');
    nameLabel.className = 'thumb-name-lbl';
    nameLabel.textContent = name;
    cardEl.appendChild(nameLabel);

    const allModes = Object.keys(card.modes || {});
    if (allModes.length === 1 && allModes[0] !== 'normal') {
        const badge = document.createElement('span');
        badge.className = 'mode-badge';
        const modeColor = mc(allModes[0]).color;
        applyDynamicNodeClass(badge, 'modeBadgeColor', 'cards-mode-badge-color', modeColor, `color: ${modeColor};`);
        badge.textContent = allModes[0].toUpperCase();
        cardEl.appendChild(badge);
    }

    cardEl.addEventListener('click', event => selectCardFromLink(event, card));
    return cardEl;
}

function createMobileThumbCard(entry) {
    const { card, isSelected } = entry;
    const colors = sc(0);
    const href = cardNavigationHref(card);
    const thumb = document.createElement(href ? 'a' : 'div');
    if (href) thumb.href = href;
    thumb.className = `m-thumb${isSelected ? ' selected' : ''}`;
    thumb.id = `m-thumb-${card.id}`;
    applyDynamicNodeClass(thumb, 'mobileThumbBorder', 'cards-mobile-thumb-border', colors.border, `border-color: ${colors.border};`);

    const src = card.image_thumb || card.image_card;
    const name = card.short_name || card.name;
    if (src) {
        const shiftX = card.thumb_x ?? 50;
        const assetNode = createAssetNode(src, name, {
            className: 'thumb-img',
            targetAspectRatio: 2 / 3,
            focusX: shiftX
        });
        if (!isAtlasImageAsset(src)) {
            applyDynamicNodeClass(assetNode, 'mobileThumbPosition', 'cards-mobile-thumb-position', shiftX, `object-position: ${shiftX}% 50%;`);
            assetNode.onerror = function onMobileThumbError() {
                this.remove();
                const ph = document.createElement('div');
                ph.className = 'm-thumb-ph';
                ph.textContent = name;
                thumb.prepend(ph);
            };
        }
        thumb.appendChild(assetNode);
    } else {
        const ph = document.createElement('div');
        ph.className = 'm-thumb-ph';
        ph.textContent = name;
        thumb.appendChild(ph);
    }

    const labelEl = document.createElement('div');
    labelEl.className = 'm-thumb-lbl';
    labelEl.textContent = name;
    thumb.appendChild(labelEl);

    thumb.addEventListener('click', event => selectCardFromLink(event, card, true));

    return thumb;
}

function renderBrowser() {
    const el = document.getElementById('browser');
    if (!el) return;
    el.innerHTML = '';
    const query = normalizeCardSearchQuery(document.getElementById('browser-search-input').value);
    syncCategoryChips(document.getElementById('cards-category-chips'), query);
    const browserState = buildDesktopBrowserSections(DATA.categories, {
        activeFilters,
        query,
        selectedId
    });

    for (const section of browserState.sections) {
        const block = document.createElement('div');
        block.className = 'cat-block';
        const label = document.createElement('h3');
        label.className = 'ui-section-heading ui-catalog-section-heading';
        label.textContent = section.label;
        block.appendChild(label);
        const grid = document.createElement('div');
        grid.className = 'thumb-grid';

        for (const entry of section.entries) {
            grid.appendChild(createDesktopThumbCard(entry));
        }

        block.appendChild(grid);
        el.appendChild(block);
    }

    if (browserState.showEmptyMessage) {
        const msg = document.createElement('div');
        msg.className = 'browser-empty-msg';
        msg.textContent = t('cards.noResults');
        el.appendChild(msg);
    }
}

function renderMobileBrowse() {
    const container = document.getElementById('m-browse-content');
    if (!container) return;
    container.innerHTML = '';
    const query = normalizeCardSearchQuery(document.getElementById('m-search-input-panel').value);
    const browserState = buildMobileBrowserSections(DATA.categories, {
        activeFilters,
        query,
        selectedId
    });

    const count = browserState.sections.reduce((total, section) => total + section.entries.length, 0);
    document.getElementById('m-cards-browse-count').textContent = t('cards.count', { count });
    if (mobileFilterSheet) {
        syncCategoryChips(mobileFilterSheet.chips, query);
        mobileFilterSheet.show.textContent = t('cards.showCards', { count });
    }

    for (const section of browserState.sections) {
        const block = document.createElement('div');
        block.className = 'm-cat-block';
        const label = document.createElement('h3');
        label.className = 'ui-section-heading ui-catalog-section-heading';
        label.textContent = section.label;
        block.appendChild(label);
        const row = document.createElement('div');
        row.className = 'm-card-row';

        for (const entry of section.entries) {
            row.appendChild(createMobileThumbCard(entry));
        }

        block.appendChild(row);
        container.appendChild(block);
    }

    if (browserState.showEmptyMessage) {
        const msg = document.createElement('div');
        msg.className = 'browser-empty-msg';
        msg.textContent = t('cards.noResults');
        container.appendChild(msg);
    }
}

function selectCard(id) {
    if (selectedId) {
        const previousDesktopThumb = document.getElementById(`thumb-${selectedId}`);
        if (previousDesktopThumb) previousDesktopThumb.classList.remove('selected');
        previousDesktopThumb?.setAttribute('aria-pressed', 'false');
        const previousMobileThumb = document.getElementById(`m-thumb-${selectedId}`);
        if (previousMobileThumb) previousMobileThumb.classList.remove('selected');
    }

    selectedId = id;
    const { card } = cardIndex[selectedId];

    if (!card.modes[currentMode]) currentMode = Object.keys(card.modes)[0];

    const desktopThumb = document.getElementById(`thumb-${id}`);
    if (desktopThumb) {
        desktopThumb.classList.add('selected');
        desktopThumb.setAttribute('aria-pressed', 'true');
        if (isInitialLoad) {
            desktopThumb.scrollIntoView({ block: 'center', behavior: 'smooth' });
            isInitialLoad = false;
        }
    }

    const mobileThumb = document.getElementById(`m-thumb-${id}`);
    if (mobileThumb) {
        mobileThumb.classList.add('selected');
    }

    renderStars();
    renderCard();
    renderDrops();
    renderMobileDrops();
    pushParams();
    updateModeBtns();
}

function clearCard() {
    closeShellTextPopover(false, hostContainer);
    selectedId = null;
    hostContainer.querySelectorAll('[data-fishing-field]').forEach(field => field.remove());
    const name = document.getElementById('card-name');
    if (name) name.textContent = t('cards.noCard');
    if (document.getElementById('drop-list')) document.getElementById('drop-list').innerHTML = '';
    if (document.getElementById('drop-footer')) document.getElementById('drop-footer').innerHTML = '';
    document.getElementById('star-sel').querySelectorAll('.star-btn').forEach(button => button.remove());
    renderMobileDrops();
    updateModeBtns();
    updateCalculationStatus();
    document.getElementById('cards-calculation-notes').replaceChildren();
}

function applyLayoutClass(layoutName) {
    if (!hostContainer) return;
    hostContainer.classList.toggle('cards-layout-desktop', layoutName === 'desktop');
    hostContainer.classList.toggle('cards-layout-mobile', layoutName === 'mobile');
}

function applyDynamicNodeClass(node, slot, prefix, key, declarations) {
    replaceDynamicClass(node, slot, ensureDynamicClass(prefix, key, declarations));
}

function renderDropRate(element, text = '') {
    const match = /^((?:1 \p{L}+ )?[\d\u00a0]{2,})(\.\d+)/u.exec(text);
    if (!match) {
        element.textContent = text;
        return;
    }
    const fraction = document.createElement('span');
    fraction.className = 'drop-rate-fraction';
    fraction.textContent = match[2];
    element.append(match[1], fraction, text.slice(match[0].length));
}

function appendDropRows(listEl, drops, { rateLabel } = {}) {
    for (const ref of drops ?? []) {
        const drop = resolveItem(ref);
        const row = document.createElement('div');
        row.className = 'drop-row';
        const iconWrap = document.createElement('div');
        iconWrap.className = 'drop-icon';
        if (drop.image) {
            const assetNode = createAssetNode(drop.image, drop.name, { className: 'atlas-sprite-fill', decorative: true });
            if (!isAtlasImageAsset(drop.image)) {
                assetNode.onerror = () => {
                    iconWrap.innerHTML = '<div class="icon-ph"></div>';
                };
            }
            iconWrap.appendChild(assetNode);
        } else {
            iconWrap.innerHTML = '<div class="icon-ph"></div>';
        }
        const name = document.createElement('div');
        name.className = 'drop-name';
        name.textContent = drop.name;
        const rate = document.createElement('div');
        rate.className = 'drop-rate';
        renderDropRate(rate, drop.baseRate == null ? drop.rate : formatDropRate(adjustedDropRate(drop, currentDr)));
        if (rateLabel) {
            const label = document.createElement('span');
            label.className = 'fish-selection-label';
            label.textContent = rateLabel;
            rate.prepend(label);
        }
        row.append(iconWrap, name, rate);
        listEl.appendChild(row);
    }
}

function appendFooterPills(footerEl, items) {
    for (const ref of items) {
        const item = resolveItem(ref);
        const pill = document.createElement('div');
        pill.className = 'footer-pill';
        const iconWrap = document.createElement('div');
        iconWrap.className = 'footer-icon';
        if (item.image) {
            const assetNode = createAssetNode(item.image, item.label || '', { className: 'atlas-sprite-fill', decorative: true });
            if (!isAtlasImageAsset(item.image)) {
                assetNode.onerror = () => {
                    iconWrap.replaceChildren(createFooterIconPlaceholder(item.color));
                };
            }
            iconWrap.appendChild(assetNode);
        } else {
            iconWrap.appendChild(createFooterIconPlaceholder(item.color));
        }
        const value = document.createElement('span');
        value.className = 'footer-val';
        value.textContent = formatDisplayNumber(item.value);
        pill.append(iconWrap, value);
        footerEl.appendChild(pill);
    }
}

function formatDisplayNumber(value) {
    const numeric = Number(String(value ?? '').replace(/,/g, ''));
    if (!Number.isFinite(numeric)) return value ?? '';
    const abs = Math.abs(numeric);
    const suffixes = [
        [1e33, 'Dc'],
        [1e30, 'No'],
        [1e27, 'Oc'],
        [1e24, 'Sp'],
        [1e21, 'Sx'],
        [1e18, 'Qi'],
        [1e15, 'Qa'],
        [1e12, 'T'],
        [1e9, 'B'],
        [1e6, 'M'],
        [1e3, 'K']
    ];
    for (const [threshold, suffix] of suffixes) {
        if (abs >= threshold) {
            const scaled = numeric / threshold;
            return `${Number(scaled.toFixed(scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2))}${suffix}`;
        }
    }
    return String(numeric);
}

function renderStars() {
    ['star-sel'].forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        sel.querySelectorAll('.star-btn').forEach(button => button.remove());
        if (!selectedId) return;

        const { card, cat } = cardIndex[selectedId];
        const md = card.modes[currentMode];
        maxStars = resolve('stars', md, card, cat) ?? 0;
        currentStars = Math.min(currentStars, maxStars);

        for (let i = 0; i <= maxStars; i++) {
            const button = document.createElement('button');
            button.className = `star-btn${i === currentStars ? ' active' : ''}`;
            button.innerHTML = i === 0 ? '0&#x2605;' : '&#x2605;'.repeat(i);
            const colors = sc(i);
            replaceDynamicClass(
                button,
                'starButtonTheme',
                i === currentStars
                    ? ensureDynamicClass(
                        'cards-star-button-theme',
                        colors.border,
                        `background: ${colors.border}; border-color: ${colors.border}; color: #1a1530;`
                    )
                    : null
            );
            button.addEventListener('click', () => {
                currentStars = i;
                renderStars();
                renderCard();
                pushParams();
            });
            sel.appendChild(button);
        }
    });
}

function renderCard() {
    if (!selectedId) return;
    const { card, cat } = cardIndex[selectedId];
    const md = card.modes[currentMode];
    if (!md) return;
    const colors = sc(currentStars);

    const gc = document.getElementById('game-card');
    if (!gc) return;
    applyDynamicNodeClass(
        gc,
        'cardTheme',
        'cards-card-theme',
        `${colors.border}-${colors.glow}`,
        `--cards-accent-color: ${colors.border}; --cards-accent-glow: ${colors.glow}; border-color: ${colors.border}; box-shadow: 0 0 30px 5px ${colors.glow};`
    );

    const divider = document.getElementById('divider');
    if (divider) divider.classList.add('card-divider-themed');

    const art = document.getElementById('card-art');
    if (art) {
        art.innerHTML = '';
        if (card.image_card) {
            const assetNode = createAssetNode(card.image_card, card.name, { className: 'card-art-image' });
            if (!isAtlasImageAsset(card.image_card)) {
                assetNode.onerror = () => {
                    art.replaceChildren(createArtPlaceholder());
                };
            }
            art.appendChild(assetNode);
        } else {
            art.appendChild(createArtPlaceholder());
        }
    }

    const name = document.getElementById('card-name');
    if (name) name.textContent = card.name;

    const modeLabel = document.getElementById('card-mode-lbl');
    if (modeLabel) {
        if (currentMode !== 'normal') {
            const mode = mc(currentMode);
            modeLabel.textContent = `(${mode.label})`;
            modeLabel.classList.remove('card-mode-lbl-empty');
            applyDynamicNodeClass(modeLabel, 'modeLabelColor', 'cards-mode-label-color', mode.color, `color: ${mode.color};`);
        } else {
            modeLabel.innerHTML = '&nbsp;';
            modeLabel.classList.add('card-mode-lbl-empty');
            replaceDynamicClass(modeLabel, 'modeLabelColor', null);
        }
    }

    const statsEl = document.getElementById('stats');
    if (statsEl) {
        statsEl.innerHTML = '';
        const stats = resolve('stats', md, card, cat) ?? {};
        const present = DATA.statDefs.filter(def => def.key in stats);
        present.forEach((def, i) => {
            const box = document.createElement('div');
            const isWide = def.wide || (present.length % 2 === 1 && i === present.length - 1);
            box.className = `stat-box${isWide ? ' wide' : ''}`;
            const sw = document.createElement('div');
            sw.className = 'stat-swatch';
            applyDynamicNodeClass(sw, 'statSwatchBg', 'cards-stat-swatch-bg', def.bg, `background: ${def.bg};`);
            if (def.icon) {
                sw.appendChild(createAssetNode(def.icon, def.label, { className: 'stat-swatch-icon', decorative: true }));
            }
            box.appendChild(sw);
            const text = document.createElement('div');
            text.innerHTML = `<span class="stat-val">${formatDisplayNumber(stats[def.key])}</span><span class="stat-lbl">${def.label}</span>`;
            box.appendChild(text);
            box.appendChild(document.createElement('div'));
            statsEl.appendChild(box);
        });
    }

    const bonuses = md.bonuses ?? card.bonuses ?? {};
    const bonusStars = document.getElementById('bonus-stars');
    if (bonusStars) {
        bonusStars.innerHTML = '';
        for (let i = 1; i <= maxStars; i++) {
            const star = document.createElement('span');
            star.className = `bstar${i <= currentStars ? '' : ' dim'}`;
            star.innerHTML = '&#x2605;';
            bonusStars.appendChild(star);
        }
    }

    const bonusText = document.getElementById('bonus-txt');
    if (bonusText) {
        const value = bonuses[String(currentStars)];
        bonusText.textContent = value || t('cards.noBonus');
        bonusText.className = `bonus-txt${value ? ' has-bonus' : ' none'}`;
    }

    const tiers = resolve('tiers', md, card, cat);
    const collected = document.getElementById('collected');
    const nextTier = document.getElementById('next-tier');
    if (collected && nextTier) {
        if (tiers && tiers.length > currentStars) {
            collected.textContent = tiers[currentStars] ?? '-';
            const next = tiers[currentStars + 1];
            nextTier.textContent = next != null ? String(next - tiers[currentStars]) : gameTerm('cardsUi', 'max');
        } else {
            collected.textContent = '-';
            nextTier.textContent = '-';
        }
    }

    const bonusArea = gc.querySelector('.bonus-area');
    if (bonusArea && !bonusArea.dataset.cycleAttached) {
        bonusArea.dataset.cycleAttached = '1';
        bonusArea.classList.add('bonus-area-cyclable');
        bonusArea.addEventListener('click', () => {
            currentStars = currentStars >= maxStars ? 0 : currentStars + 1;
            renderStars();
            renderCard();
            pushParams();
        });
    }

    if (isMobile()) showCycleBubble();
    document.title = `Evitania - ${card.name}`;
}

function renderDropList(list, card, category, drops, { controls, notes, mobileFishingHelp = false }) {
    notes.replaceChildren();
    closeShellTextPopover(false, controls);
    controls.querySelectorAll('[data-fishing-field]').forEach(field => field.remove());
    const pond = DATA.fishing?.ponds?.[card.id];
    if (pond) {
        appendFishingDrops(list, controls, DATA.fishing, pond, card.item_id, drops, currentMode, currentDr, appendDropRows, {
            notes,
            mobileFishingHelp,
            onCalculationChange: updateCalculationStatus
        });
        return;
    }
    const note = document.createElement('small');
    note.className = 'drop-note';
    const combatNote = category.id.startsWith('act') ? t('cards.combatNote') + ' ' : '';
    note.textContent = combatNote + t('cards.dropNote');
    notes.appendChild(note);
    appendDropRows(list, drops);
}

function selectedFishingPond() {
    return DATA.fishing?.ponds?.[selectedId];
}

function updateCalculationStatus() {
    const calculation = document.getElementById('cards-calculation');
    const personalized = currentDr !== BASE_DROP_QUANTITY ||
        (Boolean(selectedFishingPond()) && hasPersonalizedFishing());
    calculation.hidden = !selectedId;
    document.getElementById('cards-reset-calculation').hidden = !personalized;
    document.getElementById('m-calculation-trigger').hidden = !selectedId;
    const label = t(personalized ? 'cards.personalizedCalculation' : 'cards.baseDropChances');
    for (const [prefix, expanded] of [['cards-', calculation.open], ['m-', Boolean(mobileCalculationSheet)]]) {
        const status = document.getElementById(prefix + 'calculation-status');
        status.parentElement.hidden = !selectedId;
        if (status.textContent !== label) status.textContent = label;
        const list = document.getElementById(prefix === 'm-' ? 'm-drop-list' : 'drop-list');
        list.classList.toggle('show-personalized-fish', expanded || personalized);
    }
}

function dropQuantityInputs() {
    return document.querySelectorAll('#cards-calculation-controls [data-drop-dr], #m-calculation-controls [data-drop-dr]');
}

function setDropQuantity(value, source) {
    currentDr = value;
    for (const input of dropQuantityInputs()) {
        if (input !== source) input.value = String(value);
    }
    renderDrops();
    renderMobileDrops();
}

function resetCalculation() {
    if (selectedFishingPond()) resetFishingCalculation();
    setDropQuantity(BASE_DROP_QUANTITY);
}

function initCalculationControls() {
    document.getElementById('cards-calculation').addEventListener('toggle', event => {
        if (!event.currentTarget.open) closeShellTextPopover(false, event.currentTarget);
        updateCalculationStatus();
    });
    for (const input of dropQuantityInputs()) {
        input.value = String(currentDr);
        input.addEventListener('input', () => {
            const value = input.value === '' ? BASE_DROP_QUANTITY : input.valueAsNumber;
            if (Number.isFinite(value) && input.validity.valid) setDropQuantity(value, input);
        });
    }
    document.getElementById('cards-reset-calculation').addEventListener('click', event => {
        if (document.activeElement === event.currentTarget) {
            document.querySelector('#cards-calculation > summary').focus();
        }
        resetCalculation();
    });
    document.getElementById('m-calculation-trigger').addEventListener('click', openMobileCalculation);
    document.getElementById('m-calculation-show').addEventListener('click', () => {
        mobileCalculationSheet?.close({ restoreFocus: true });
    });
}

function initCatalogControls() {
    const search = document.getElementById('browser-search-input');
    search.addEventListener('input', renderBrowser);
    document.getElementById('cards-reset-catalog').addEventListener('click', () => {
        search.value = '';
        replaceCategoryFilters(new Set());
    });
    document.getElementById('m-filter-btn').addEventListener('click', openMobileFilter);
    document.getElementById('m-cards-reset-catalog').addEventListener('click', resetMobileCatalog);
}

function renderDrops() {
    if (!selectedId) return;
    const { card, cat } = cardIndex[selectedId];
    const md = card.modes[currentMode];
    const list = document.getElementById('drop-list');
    if (!list) return;
    list.innerHTML = '';
    renderDropList(list, card, cat, md.drops, {
        controls: document.getElementById('cards-calculation-controls'),
        notes: document.getElementById('cards-calculation-notes')
    });
    updateCalculationStatus();

    const footer = document.getElementById('drop-footer');
    if (footer) {
        footer.innerHTML = '';
        const footerItemsRef = resolveFooter(md, card, cat);
        appendFooterPills(footer, buildFooterItems(md, footerItemsRef));
    }
}

function renderMobileDrops() {
    const title = document.getElementById('m-drop-title');
    title.hidden = !selectedId;
    title.textContent = selectedId ? cardIndex[selectedId].card.name : '';
    const list = document.getElementById('m-drop-list');
    const footer = document.getElementById('m-drop-footer');
    const notes = document.getElementById('m-calculation-notes');
    list.replaceChildren();
    footer.replaceChildren();
    if (!selectedId) {
        mobileCalculationSheet?.close();
        notes.replaceChildren();
        updateCalculationStatus();
        return;
    }

    const { card, cat } = cardIndex[selectedId];
    const md = card.modes[currentMode];
    renderDropList(list, card, cat, md.drops, {
        controls: document.getElementById('m-calculation-controls'),
        notes,
        mobileFishingHelp: true
    });
    updateCalculationStatus();
    appendFooterPills(footer, buildFooterItems(md, resolveFooter(md, card, cat)));
}

function closeMobileSheetsOutside(tab) {
    if (tab !== 'browse') mobileFilterSheet?.overlay.close();
    if (tab !== 'drops') mobileCalculationSheet?.close();
}

function switchTab(tab) {
    currentTab = tab;

    document.querySelectorAll('.m-tab').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === tab);
    });

    document.querySelectorAll('.m-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.panel === tab);
    });

    syncMobilePanelPosition(tab, 'smooth');

    syncMobileChrome();

    closeMobileSheetsOutside(tab);

    pushParams();
}

function syncMobilePanelPosition(tab, behavior = 'auto', attempt = 0) {
    const wrap = document.querySelector('.mobile-panel-wrap');
    if (!wrap) return;

    const targetLeft = resolveMobileTabScrollLeft(tab, wrap.clientWidth);
    if (!targetLeft && wrap.clientWidth <= 0 && attempt < 2) {
        requestAnimationFrame(() => syncMobilePanelPosition(tab, behavior, attempt + 1));
        return;
    }

    wrap.scrollTo({ left: targetLeft, behavior });
}

function initMobileSwipe() {
    const wrap = document.querySelector('.mobile-panel-wrap');
    if (!wrap) return;

    let snapTimer = null;
    wrap.addEventListener('scroll', () => {
        clearTimeout(snapTimer);
        snapTimer = setTimeout(() => {
            if (!wrap.clientWidth) return;
            const idx = Math.round(wrap.scrollLeft / wrap.clientWidth);
            const tab = TAB_ORDER[Math.max(0, Math.min(idx, TAB_ORDER.length - 1))];
            if (tab === currentTab) return;
            currentTab = tab;

            document.querySelectorAll('.m-tab').forEach(button => {
                button.classList.toggle('active', button.dataset.tab === tab);
            });
            document.querySelectorAll('.m-panel').forEach(panel => {
                panel.classList.toggle('active', panel.dataset.panel === tab);
            });

            syncMobileChrome();
            closeMobileSheetsOutside(tab);

            pushParams();
        }, 80);
    });

    window.addEventListener('resize', () => {
        syncMobilePanelPosition(currentTab, 'auto');
    });
}

function initMobileTabs() {
    document.querySelectorAll('.m-tab').forEach(button => {
        button.addEventListener('click', () => switchTab(button.dataset.tab));
    });
}

function applyLayoutMode() {
    const desktopMode = !isMobile();
    applyLayoutClass(desktopMode ? 'desktop' : 'mobile');

    adoptCardForMobile();
}


function onResize() {
    if (!isMobile()) closeMobileSheetsOutside(null);
    applyLayoutMode();
    adoptCardForMobile();
    syncMobilePanelPosition(currentTab, 'auto');
    syncMobileChrome();
}

function showCycleBubble() {
    if (localStorage.getItem('cycle_hint_seen')) return;
    const bubble = document.getElementById('m-cycle-bubble');
    if (!bubble) return;
    bubble.classList.add('visible');
    bubble.addEventListener('click', e => {
        e.stopPropagation();
        localStorage.setItem('cycle_hint_seen', '1');
        bubble.classList.remove('visible');
    }, { once: true });
}

function syncMobileChrome() {
    syncShellMobileModeMount();

    const modeWrap = document.getElementById('m-mode-group');
    const shellHost = getShellMobileInlineActionsHost();
    const modeInShellHeader = Boolean(shellHost && modeWrap?.parentElement === shellHost && isMobile() && currentTab !== 'browse');
    if (modeWrap) {
        modeWrap.classList.toggle('shell-inline-mode-hidden', currentTab === 'browse' && !modeInShellHeader);
    }

    if (shellHost) {
        shellHost.classList.toggle('cards-shell-inline-actions-visible', modeInShellHeader);
        shellHost.classList.toggle('shell-hidden', !modeInShellHeader);
    }
}

function routeCardId(requestedCard, modeId) {
    const id = resolveSelectedCardId(DATA, cardIndex, requestedCard);
    const categoryFiltered = isMobile()
        ? [...cardFilterCategories, ...desktopCardCategories].some(({ id }) => activeFilters.has(id))
        : desktopCategorySelection(activeFilters).size > 0;
    if (!requestedCard && categoryFiltered) {
        const matchingCard = firstForMode(modeId);
        if (matchingCard) return matchingCard.id;
        const buildSections = isMobile() ? buildMobileBrowserSections : buildDesktopBrowserSections;
        return buildSections(DATA.categories, { activeFilters, query: '' }).sections[0]?.entries[0]?.card.id;
    }
    return id;
}

function applyRouteState(state) {
    hostApi.initialRouteState = normalizeCardsRouteState(state);
    if (!DATA) return;

    const params = getParams();
    activeFilters = new Set(params.filter);
    currentMode = resolveActiveModeId(DATA, params.mode);
    currentStars = params.stars;
    currentTab = params.tab;
    const nextSelected = routeCardId(params.card, currentMode);
    renderBrowser();
    renderMobileBrowse();
    if (nextSelected) selectCard(nextSelected);
    else clearCard();
    switchTab(currentTab);
    updateFilterBadge();
    syncMobileChrome();
}

let buildLocalizedCardsData;
let cardsLanguageDirty = false;

function refreshCardsLanguage() {
    if (!cardsLanguageDirty) return;
    cardsLanguageDirty = false;
    closeMobileSheetsOutside(null);
    DATA = buildLocalizedCardsData();
    cardIndex = buildCardIndex(DATA);
    translateMarkup(hostContainer);
    buildModeBar();
    updateModeBtns();
    buildDesktopFilterUI();
    updateFilterBadge();
    renderBrowser();
    renderMobileBrowse();
    if (selectedId) renderCard();
    else clearCard();
    renderDrops();
    renderMobileDrops();
}

async function init() {
    if (initPromise) return initPromise;

        initPromise = (async () => {
            initAppNav();
            try {
                await runWithGlobalShellLoader(async () => {
                    const [atlasManifest, cardsData] = await Promise.all([
                        fetch(resolveCardsAtlasManifestUrl(import.meta.url))
                            .then(result => result.ok ? result.json() : null)
                            .catch(() => null),
                        loadCardsData({
                            fetchImpl: fetch,
                            moduleUrl: import.meta.url
                        })
                    ]);
                    DATA = cardsData;
                    normalizeCardsAssetPaths(DATA, import.meta.url, atlasManifest);
                    const buildData = createLocalizedCardsData(cardsData);
                    buildLocalizedCardsData = () => normalizeCardsAssetPaths(buildData(), import.meta.url, atlasManifest);
                    DATA = buildLocalizedCardsData();
                    onLocaleChange(() => {
                        cardsLanguageDirty = true;
                        if (!hostContainer.classList.contains('shell-hidden')) refreshCardsLanguage();
                    });
                });
            } catch (error) {
                initPromise = null;
                showCardLoadError();
                throw new Error('Could not load cards.json', { cause: error });
            }

            cardIndex = buildCardIndex(DATA);

            const params = getParams();
            activeFilters = new Set(params.filter);

            applyLayoutMode();
            syncShellMobileModeMount();
            buildModeBar();
            buildDesktopFilterUI();
            initMobileTabs();
            initMobileSwipe();
            updateFilterBadge();

            initCatalogControls();
            initCalculationControls();
            document.getElementById('m-search-input-panel').addEventListener('input', renderMobileBrowse);

            window.addEventListener('resize', onResize);
        })();

    return initPromise;
}

export async function mountCardsApp({ container, initialRouteState, onRouteChange }) {
    hostContainer = container;
    hostApi = { initialRouteState: initialRouteState ?? {}, onRouteChange };

    container.classList.add('cards-root');

    if (!container.querySelector('.cards-desktop')) {
        container.innerHTML = TEMPLATE;
        translateMarkup(container);
    }

    await init();
    applyRouteState(initialRouteState ?? {});
    requestAnimationFrame(() => syncMobilePanelPosition(currentTab, 'auto'));

    return {
        updateRouteState(nextState) {
            applyRouteState(nextState ?? {});
        },
        restoreRoute() {
            updateHostRouteState();
        },
        syncShellMobileActions() {
            syncMobileChrome();
        },
        refresh() {
            refreshCardsLanguage();
            onResize();
            syncMobileChrome();
        }
    };
}


