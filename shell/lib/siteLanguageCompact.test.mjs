import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderShellLayoutMarkup } from '../layout/shellLayout.js';
import { installSiteLanguage } from './siteLanguage.js';

test('shell renders the compact locale codes alongside the existing language controls', () => {
    const markup = renderShellLayoutMarkup();
    const compact = markup.match(/<select[^>]*data-site-language-resolved[^>]*>[\s\S]*?<\/select>/)?.[0];
    assert.ok(compact);
    assert.match(compact, /<option value="en" lang="en">EN<\/option>/);
    assert.match(compact, /<option value="ru" lang="ru">RU<\/option>/);
    assert.doesNotMatch(compact, /value=""/);
    assert.match(markup, /site-language-mobile" data-site-language/);
});

test('compact language control shows the resolved locale and shares the persisted preference', () => {
    const controls = [false, true].map(compact => ({
        hasAttribute: name => compact && name === 'data-site-language-resolved',
        addEventListener(event, listener) { this[event] = listener; }
    }));
    const [menu, header] = controls;
    const doc = { querySelectorAll: () => controls, documentElement: {} };
    let stored;
    const storage = () => ({
        getItem: () => stored,
        setItem: (key, value) => { stored = value; },
        removeItem: () => { stored = undefined; }
    });

    installSiteLanguage(doc, { languages: ['ru-RU'] }, storage, { en: 'English', ru: 'Russian' });
    assert.equal(header.value, 'ru');
    assert.equal(menu.value, '');

    header.value = 'en';
    header.change();
    assert.equal(menu.value, 'en');
    assert.equal(stored, 'en');

    menu.value = '';
    menu.change();
    assert.equal(header.value, 'ru');
    assert.equal(doc.documentElement.lang, 'ru');
    assert.equal(stored, undefined);
});
