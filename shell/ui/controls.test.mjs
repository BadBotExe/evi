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
        ['select.ui-input-filled', 'select.tools-input-filled'],
        ['select.ui-input-filled option', 'select.tools-input-filled option'],
        ['.ui-button-choice.active', '.engineering-mode-btn.active'],
        ['.ui-button-help:focus-visible', '.engineering-planner-help-btn:focus-visible'],
        ['.ui-button-surface', '.smith-smeltery-calc-toggle', '.tools-smeltery-calc-toggle'],
        ['.ui-button-square', '.smith-smeltery-calc-toggle', '.tools-smeltery-calc-toggle'],
        ['.ui-button-action', '.smith-smeltery-calc-apply', '.tools-smeltery-calc-apply']
    ];

    for (const [neutral, ...legacy] of aliases) {
        const rule = findRule(css, neutral);
        assert.ok(rule, neutral);
        const selectors = rule.selectorList.split(',').map(selector => selector.trim());
        for (const selector of legacy) assert.ok(selectors.includes(selector), selector);
    }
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

