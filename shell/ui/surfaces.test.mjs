import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readCss = file => readFile(new URL(file, import.meta.url), 'utf8');

function surfaceRules(css) {
    return [...css.matchAll(/^\s*(\.[^{]+?)\s*\{([^{}]*)\}/gm)].map(([, selectors, body]) => ({
        selectors: selectors.split(',').map(selector => selector.trim()),
        body
    }));
}

test('shell loads shared surfaces after the theme and controls', async () => {
    const css = await readCss('../style.css');
    const imports = [...css.matchAll(/^@import url\('([^']+)'\);/gm)].map(match => match[1]);
    assert.match(imports[0], /^\/shell\/app-theme\.css(?:\?|$)/);
    assert.match(imports[1], /^\/shell\/ui\/controls\.css(?:\?v=[a-f0-9]+)?$/);
    assert.match(imports[2], /^\/shell\/ui\/surfaces\.css(?:\?v=[a-f0-9]+)?$/);
});

test('surface variants share declarations with legacy selectors', async () => {
    const rules = surfaceRules(await readCss('./surfaces.css'));
    const cases = [
        ['background:', '.ui-surface-panel', '.source-section', '.item-card', '.item-section-panel',
            '.item-catalog', '.smith-detail-panel', '.smith-browser-panel', '.drop-panel', '.browser-panel'],
        ['background:', '.ui-surface-row', '.engineering-card', '.catalog-card', '.smith-item-card',
            '.tools-per-item-card'],
        ['border:', '.ui-surface-bordered', '.source-section', '.item-section-panel', '.catalog-card',
            '.smith-item-card', '.tools-per-item-card'],
        ['padding:', '.ui-surface-roomy', '.drop-panel', '.browser-panel'],
        ['border-left:', '.ui-surface-accented', '.source-section'],
        ['background:', '.ui-surface-inset', '.tools-result-card'],
        ['background:', '.ui-surface-link', '.about-card'],
        ['box-shadow:', '.ui-surface-link:hover', '.about-card:hover'],
        ['border-radius:', '.ui-surface-radius-lg', '.item-card', '.item-section-panel', '.smith-item-card']
    ];

    for (const [property, ...selectors] of cases) {
        assert.ok(rules.some(rule =>
            rule.body.includes(property) && selectors.every(selector => rule.selectors.includes(selector))
        ), selectors.join(', '));
    }

    const css = await readCss('./surfaces.css');
    assert.match(css, /@media \(max-width: 900px\)\s*\{\s*\.ui-surface-link,\s*\.about-card\s*\{\s*padding: 18px;\s*border-radius: var\(--surface-radius-lg\);/);
});

test('feature styles leave extracted surface chrome to the shared stylesheet', async () => {
    const targets = [
        ['../style.css', '.source-section', '.engineering-card', '.about-card', '.about-card:hover'],
        ['../../bonuses/style.css', '.item-card', '.item-section-panel', '.item-card.unavailable'],
        ['../../items/style.css', '.item-catalog', '.catalog-card'],
        ['../../smith/style.css', '.smith-detail-panel', '.smith-browser-panel', '.smith-item-card'],
        ['../../cards/style.css', '.drop-panel', '.browser-panel'],
        ['../../tools/style.css', '.tools-result-card', '.tools-per-item-card']
    ];
    const chrome = /^\s*(?:background|border(?:-left|-radius)?|box-shadow)\s*:/m;

    for (const [file, ...selectors] of targets) {
        const rules = surfaceRules(await readCss(file));
        for (const rule of rules) {
            for (const selector of selectors) {
                if (rule.selectors.includes(selector)) {
                    assert.doesNotMatch(rule.body, chrome, file + ' ' + selector);
                }
            }
        }
    }
});

