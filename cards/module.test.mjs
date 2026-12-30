import assert from 'node:assert/strict';
import fs from 'node:fs';
function createClassList(initial = []) {
    const names = new Set(initial);
    return {
        add(name) {
            names.add(name);
        },
        remove(name) {
            names.delete(name);
        },
        toggle(name, force) {
            if (force === undefined) {
                if (names.has(name)) {
                    names.delete(name);
                    return false;
                }
                names.add(name);
                return true;
            }
            if (force) {
                names.add(name);
                return true;
            }
            names.delete(name);
            return false;
        },
        contains(name) {
            return names.has(name);
        }
    };
}

function createElement(id, classNames = []) {
    return {
        id,
        parentElement: null,
        firstChild: null,
        classList: createClassList(classNames),
        replaceChildren(child) {
            child.parentElement = this;
            this.firstChild = child;
        },
        insertBefore(child) {
            child.parentElement = this;
            this.firstChild = child;
        }
    };
}

const moduleSource = fs.readFileSync(new URL('./module.js', import.meta.url), 'utf8');

assert.match(
    moduleSource,
    /import \{\s*loadCardsData\s*\} from '\.\/app\/cardsDataLoader\.js';/,
    'cards module should import the cards data loader adapter'
);

assert.match(
    moduleSource,
    /import \{ runWithGlobalShellLoader \} from '\.\.\/shell\/loading\/shellLoader\.js';/,
    'cards module should import the shared shell loader helper'
);

assert.match(
    moduleSource,
    /await runWithGlobalShellLoader\(async \(\) => \{\s*const cardsData = await loadCardsData\(\{\s*fetchImpl: fetch,\s*moduleUrl: import\.meta\.url\s*\}\);\s*DATA = normalizeCardsAssetPaths\(cardsData\);/,
    'cards module should wrap merged cards data loading in the shared loader'
);

function loadMobileChromeHelpers() {
    const start = moduleSource.indexOf('function getShellMobileInlineActionsHost() {');
    const end = moduleSource.indexOf('function applyRouteState(state) {');
    if (start < 0 || end < 0 || end <= start) {
        throw new Error('mobile chrome helpers were not found in cards/module.js');
    }
    const helperSource = moduleSource.slice(start, end);
    return Function(
        'document',
        'isMobile',
        'currentTab',
        `${helperSource}; return { syncShellMobileModeMount, syncMobileChrome };`
    );
}

const normalizer = moduleSource.slice(moduleSource.indexOf('export function normalizeCardsAssetPaths'), moduleSource.indexOf('let DATA = null;'));
const normalizeCardsAssetPaths = Function(normalizer.replace('export ', '').replace('import.meta.url', 'undefined') + '; return normalizeCardsAssetPaths;')();
const moduleUrl = 'https://example.com/tools/cards/module.js';

const sample = {
    image_card: 'images/cards/alpha.png',
    experience: '../cards/images/items/exp.png?v=123',
    equipment: '../bonuses/images/example.png?v=123',
    nested: {
        image: 'images/icons/beta.png',
        untouched: '../shared/icon.png'
    },
    array: [
        { image_thumb: 'images/thumbs/gamma.png' },
        'images/not-an-object.png'
    ]
};

normalizeCardsAssetPaths(sample, moduleUrl);

assert.equal(sample.image_card, 'https://example.com/tools/cards/images/cards/alpha.png');
assert.equal(sample.experience, 'https://example.com/tools/cards/images/items/exp.png?v=123');
assert.equal(sample.equipment, 'https://example.com/tools/bonuses/images/example.png?v=123');
assert.equal(sample.nested.image, 'https://example.com/tools/cards/images/icons/beta.png');
assert.equal(sample.nested.untouched, '../shared/icon.png');
assert.equal(sample.array[0].image_thumb, 'https://example.com/tools/cards/images/thumbs/gamma.png');
assert.equal(sample.array[1], 'images/not-an-object.png');

assert.match(moduleSource, /<img class="thumb-img" src=/);
assert.doesNotMatch(moduleSource, /\sstyle=/);
assert.doesNotMatch(moduleSource, /\.style\.cssText\s*=/);
assert.doesNotMatch(moduleSource, /\.style\./);

const shellHost = createElement('shell-mobile-inline-actions', ['shell-hidden']);
const modeGroup = createElement('m-mode-group', ['shell-inline-mode-hidden']);
const cardTab = createElement(null, ['m-card-tab']);
modeGroup.parentElement = cardTab;
cardTab.firstChild = modeGroup;

const documentMock = {
    getElementById(id) {
        if (id === 'shell-mobile-inline-actions') return shellHost;
        if (id === 'm-mode-group') return modeGroup;
        return null;
    },
    querySelector(selector) {
        if (selector === '.m-card-tab') return cardTab;
        return null;
    }
};

let helpers = loadMobileChromeHelpers()(documentMock, () => true, 'browse');
helpers.syncMobileChrome();

assert.equal(modeGroup.parentElement, shellHost);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), true);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), false);
assert.equal(shellHost.classList.contains('shell-hidden'), true);

helpers = loadMobileChromeHelpers()(documentMock, () => true, 'card');
helpers.syncMobileChrome();

assert.equal(modeGroup.parentElement, shellHost);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), false);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), true);
assert.equal(shellHost.classList.contains('shell-hidden'), false);

helpers = loadMobileChromeHelpers()(documentMock, () => true, 'drops');
helpers.syncMobileChrome();

assert.equal(modeGroup.parentElement, shellHost);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), false);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), true);
assert.equal(shellHost.classList.contains('shell-hidden'), false);

helpers = loadMobileChromeHelpers()(documentMock, () => false, 'browse');
helpers.syncMobileChrome();

assert.equal(modeGroup.parentElement, cardTab);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), true);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), false);
assert.equal(shellHost.classList.contains('shell-hidden'), true);

helpers = loadMobileChromeHelpers()(documentMock, () => true, 'card');
helpers.syncMobileChrome();
helpers = loadMobileChromeHelpers()(documentMock, () => true, 'browse');
helpers.syncMobileChrome();

assert.equal(modeGroup.parentElement, shellHost);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), true);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), false);
assert.equal(shellHost.classList.contains('shell-hidden'), true);

helpers = loadMobileChromeHelpers()(documentMock, () => true, 'drops');
helpers.syncMobileChrome();
helpers = loadMobileChromeHelpers()(documentMock, () => true, 'browse');
helpers.syncMobileChrome();

assert.equal(
    modeGroup.parentElement,
    shellHost,
    'mobile browse should keep the mode group mounted in the shell host'
);
assert.equal(modeGroup.classList.contains('shell-inline-mode-hidden'), true);
assert.equal(shellHost.classList.contains('cards-shell-inline-actions-visible'), false);
assert.equal(shellHost.classList.contains('shell-hidden'), true);

assert.match(
    moduleSource,
    /<div class="m-panel m-card-tab" data-panel="card">\s*<div class="mode-group shell-inline-mode-hidden" id="m-mode-group"><\/div>\s*<div id="m-card-slot"><\/div>/s
);
assert.match(moduleSource, /let currentTab = 'browse';/);
assert.match(moduleSource, /function resolveMobileTab\(routeTab\)\s*{\s*return TAB_ORDER\.includes\(routeTab\) \? routeTab : 'browse';\s*}/);
assert.match(moduleSource, /requestAnimationFrame\(\(\) => syncMobilePanelPosition\(currentTab, 'auto'\)\);/);
assert.match(moduleSource, /const previousDesktopThumb = document\.getElementById\(`thumb-\$\{selectedId\}`\);\s*if \(previousDesktopThumb\) previousDesktopThumb\.classList\.remove\('selected'\);/);
assert.match(moduleSource, /const previousMobileThumb = document\.getElementById\(`m-thumb-\$\{selectedId\}`\);\s*if \(previousMobileThumb\) previousMobileThumb\.classList\.remove\('selected'\);/);
assert.doesNotMatch(moduleSource, /<header class="mobile-header">/);
assert.match(moduleSource, /<div class="ui-mobile-browse-search">\s*<div class="ui-mobile-catalog-toolbar">\s*<div class="global-search-field">[\s\S]*?<input[\s\S]*?id="m-search-input-panel"[\s\S]*?class="ui-button-surface ui-button-compact ui-mobile-catalog-filter"[\s\S]*?id="m-filter-btn"/s);
assert.match(moduleSource, /document\.getElementById\('m-search-input-panel'\)\.addEventListener\('input', renderMobileBrowse\);/);

console.log('cards/module.test.mjs passed');
