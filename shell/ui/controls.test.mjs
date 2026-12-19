import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readCss = relativePath => readFile(new URL(relativePath, import.meta.url), 'utf8');

function findRule(css, selector) {
    for (const [, selectorList, declarations] of css.matchAll(/^([^\s{}][^{}]*)\{([^{}]*)\}/gm)) {
        if (selectorList.split(',').some(part => part.trim() === selector)) {
            return { selectorList, declarations };
        }
    }
    return null;
}

test('shell loads the shared controls after the canonical theme', async () => {
    const css = await readCss('../style.css');
    const imports = [...css.matchAll(/^@import url\('([^']+)'\);/gm)].map(match => match[1]);
    assert.match(imports[0], /^\/shell\/app-theme\.css(?:\?|$)/);
    assert.match(imports[1], /^\/shell\/ui\/controls\.css(?:\?v=[a-f0-9]+)?$/);
});

test('shared controls keep neutral classes and compatibility aliases in the same rules', async () => {
    const css = await readCss('./controls.css');
    const aliases = [
        ['.ui-field', '.engineering-field'],
        ['.ui-field-label', '.engineering-field-label'],
        ['.ui-input', '.engineering-input'],
        ['.ui-input:focus', '.engineering-input:focus'],
        ['.ui-input-surface', '.tools-input-surface', '.tools-number-input'],
        ['.ui-input-filled', '.tools-input-filled', '.tools-number-input'],
        ['.ui-input-full', '.tools-input-full'],
        ['select.ui-input-filled option', 'select.tools-input-filled option'],
        ['.ui-button-choice.active', '.engineering-mode-btn.active'],
        ['.ui-button-help:focus-visible', '.engineering-planner-help-btn:focus-visible'],
        ['.ui-button-surface', '.smith-smeltery-calc-toggle', '.tools-smeltery-calc-toggle'],
        ['.ui-button-square', '.smith-smeltery-calc-toggle', '.tools-smeltery-calc-toggle'],
        ['.ui-button-action', '.tools-smeltery-calc-apply']
    ];

    for (const [neutral, ...legacy] of aliases) {
        const rule = findRule(css, neutral);
        assert.ok(rule, neutral);
        const selectors = rule.selectorList.split(',').map(selector => selector.trim());
        for (const selector of legacy) assert.ok(selectors.includes(selector), selector);
    }
});

test('filled inputs and select options share the same opaque background token', async () => {
    const [theme, css] = await Promise.all([
        readCss('../app-theme.css'),
        readCss('./controls.css')
    ]);
    assert.match(theme, /--control-filled-bg:\s*#[0-9a-f]{6};/i);
    for (const selector of ['.ui-input-filled', 'select.ui-input-filled option']) {
        assert.match(findRule(css, selector).declarations, /background:\s*var\(--control-filled-bg\)/);
    }
    assert.ok(findRule(css, '.ui-input-filled').selectorList.split(',').map(selector => selector.trim()).includes('.ui-number-input'));
    assert.equal(findRule(css, 'select.ui-input-filled'), null);
});

test('route styles do not redeclare the shared input and smeltery button rules', async () => {
    const [tools, smith] = await Promise.all([
        readCss('../../tools/style.css'),
        readCss('../../smith/style.css')
    ]);

    for (const selector of ['.tools-input-surface', '.tools-input-filled', '.tools-input-full']) {
        assert.equal(findRule(tools, selector), null, selector);
    }

    for (const [route, css] of [['tools', tools], ['smith', smith]]) {
        for (const variant of ['toggle', 'apply', 'close']) {
            const selector = '.' + route + '-smeltery-calc-' + variant;
            assert.equal(findRule(css, selector + ':hover'), null, selector);
            assert.doesNotMatch(findRule(css, selector)?.declarations ?? '', /(?:^|\n)\s*(?:border|background|font|padding|width|min-height)\s*:/);
        }
    }
});

test('catalog, cards and smith share panel stacks and filter layouts', async () => {
    const [controls, surfaces, cards, smith, catalog, cardsCss, smithCss, catalogCss] = await Promise.all([
        readCss('./controls.css'), readCss('./surfaces.css'),
        readCss('../../cards/module.js'), readCss('../../smith/module.js'), readCss('../../items/catalogDesktop.js'),
        readCss('../../cards/style.css'), readCss('../../smith/style.css'), readCss('../../items/style.css')
    ]);
    const chips = findRule(controls, '.ui-filter-chips');
    assert.match(chips.selectorList, /\.ui-filter-toolbar/);
    assert.match(chips.selectorList, /\.ui-action-sheet-chips/);
    assert.match(chips.selectorList, /\.catalog-mobile-filter-chips/);
    assert.match(findRule(surfaces, '.ui-panel-stack').declarations, /display:\s*flex/);
    assert.match(surfaces, /\.ui-scroll-panel\s*\{[^}]*scrollbar-width:\s*none/);
    for (const source of [cards, smith, catalog]) assert.match(source, /ui-panel-stack/);
    for (const source of [cards, smith]) {
        assert.match(source, /ui-filter-toolbar/);
        assert.match(source, /ui-calculation-fields-grid/);
        assert.match(source, /ui-calculation-status-row/);
    }
    assert.match(catalog, /catalog-desktop-chips ui-filter-chips/);
    for (const [css, selectors] of [
        [cardsCss, ['.cards-category-toolbar', '.cards-calculation-status']],
        [smithCss, ['.smith-tab-bar', '.smith-smeltery-control-row', '.smith-calculation-status-row']]
    ]) {
        for (const selector of selectors) assert.equal(findRule(css, selector), null, selector);
    }
    assert.doesNotMatch(catalogCss, /\.catalog-desktop-categories,\s*\.catalog-desktop-chips\s*\{[^}]*display\s*:/);
});

