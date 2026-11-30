import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generate, parse, walk } from 'css-tree';

test('homepage guide documents use one shared adjacent paragraph rule for infographic spacing', () => {
    const css = readFileSync(new URL('../ui/surfaces.css', import.meta.url), 'utf8');
    const rules = [];
    walk(parse(css), {
        visit: 'Rule',
        enter(rule) {
            const selector = generate(rule.prelude);
            if (selector.startsWith('.ui-guide-document ')) rules.push([selector, generate(rule.block)]);
        }
    });
    assert.equal(rules.length, 1);
    const [[selector, declarations]] = rules;
    assert.ok(selector.endsWith('+p'));
    assert.match(declarations, /^\{margin-block-start:8px\}$/);
    for (const primitive of ['.ui-diagram-flow', '.ui-diagram-scroll', '.ui-comparison-table', '.ui-guide-sprite-portrait']) {
        assert.ok(selector.includes(primitive), primitive);
    }
    const route = readFileSync(new URL('./aboutSection.js', import.meta.url), 'utf8');
    assert.match(route, /if \(entry\.detail\) overlay\.panel\.classList\.add\('ui-guide-document'\)/);
});
