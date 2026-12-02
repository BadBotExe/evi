import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseFragment } from 'parse5';
import en from '../../i18n/ui-en.js';
import ru from '../../i18n/ui-ru.js';
import { renderShellLayoutMarkup } from '../layout/shellLayout.js';

function elements(root, predicate) {
    return [
        ...(predicate(root) ? [root] : []),
        ...(root.childNodes ?? []).flatMap(node => elements(node, predicate))
    ];
}

test('shell renders separate global search buttons for desktop and mobile', () => {
    const markup = parseFragment(renderShellLayoutMarkup());
    const attr = (node, name) => node.attrs?.find(entry => entry.name === name)?.value;
    const buttons = elements(markup, node => attr(node, 'data-global-search') !== undefined);
    assert.equal(buttons.length, 2);
    for (const button of buttons) {
        assert.equal(button.tagName, 'button');
        assert.equal(attr(button, 'aria-haspopup'), 'dialog');
        assert.equal(attr(button, 'aria-expanded'), 'false');
        assert.equal(attr(button, 'data-i18n-aria-label'), 'search.label');
    }
    const routeFilter = elements(markup, node => attr(node, 'id') === 'shell-mobile-search');
    assert.equal(routeFilter.length, 1);
    assert.equal(attr(routeFilter[0], 'data-global-search'), undefined);
});

test('each search-specific UI label is available in both shell locales', async () => {
    const source = await readFile(new URL('./searchPanel.js', import.meta.url), 'utf8');
    const keys = new Set([...source.matchAll(/'search\.(\w+)'/g)].map(([, key]) => key));
    for (const key of ['prompt', 'loading', 'empty', 'error']) keys.add(key);
    for (const key of keys) {
        assert(en['search.' + key], 'English ' + key);
        assert(ru['search.' + key], 'Russian ' + key);
    }
});
