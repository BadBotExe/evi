import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installSiteLanguage, resolveSiteLocale } from './siteLanguage.js';
import { onLocaleChange, setLocale } from '../../i18n/locale.js';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';

const available = { en: 'English', ru: 'Russian', 'pt-BR': 'Portuguese', zh: 'Chinese', 'zh-Hant': 'Traditional Chinese' };

test('stored locale takes priority over browser preferences', () => {
    assert.equal(resolveSiteLocale('ru', ['en-US'], available), 'ru');
    assert.equal(resolveSiteLocale('fr', ['fr-FR', 'RU-RU'], available), 'ru');
});

test('matches browser language variants and falls back to English', () => {
    assert.equal(resolveSiteLocale('', ['pt-PT'], available), 'pt-BR');
    assert.equal(resolveSiteLocale('', ['zh-Hant-TW'], available), 'zh-Hant');
    assert.equal(resolveSiteLocale('', ['ar', 'he'], available), 'en');
});

test('desktop and mobile share one persisted preference with a browser setting', () => {
    const controls = Array.from({ length: 2 }, () => ({
        addEventListener(event, listener) {
            assert.equal(event, 'change');
            this.change = listener;
        }
    }));
    const doc = { querySelectorAll: () => controls, documentElement: {} };
    const browser = { languages: ['ru-RU'] };
    const values = new Map();
    const storage = () => ({
        getItem: key => values.get(key),
        setItem: (key, value) => values.set(key, value),
        removeItem: key => values.delete(key)
    });

    installSiteLanguage(doc, browser, storage);
    assert.equal(doc.documentElement.lang, 'en');
    assert.deepEqual(controls.map(control => control.value), ['', '']);
    controls[0].value = 'en';
    controls[0].change();
    assert.deepEqual(controls.map(control => control.value), ['en', 'en']);
    assert.deepEqual([...values.values()], ['en']);

    controls[1].value = '';
    controls[1].change();
    assert.deepEqual(controls.map(control => control.value), ['', '']);
    assert.equal(values.size, 0);
});


test('changing the language of a public page navigates before changing the old interface', () => {
    const original = localeState.current;
    const changes = [];
    const stop = onLocaleChange(locale => changes.push(locale));
    const controls = [false, true].map(compact => ({
        hasAttribute: name => compact && name === 'data-site-language-resolved',
        addEventListener(event, listener) { this[event] = listener; }
    }));
    const values = new Map();
    const storage = () => ({ getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) });
    const location = new URL('https://evitania.local/ru/bonuses/?v=b&c=w');
    const navigations = [];
    const doc = { querySelectorAll: () => controls, documentElement: {}, defaultView: { location } };
    location.assign = href => navigations.push({ href, language: doc.documentElement.lang, locale: localeState.current, preference: values.get('evitania_site_locale') });
    try {
        installSiteLanguage(doc, { languages: ['en-US'] }, storage, { en: 'English', ru: 'Russian' });
        assert.equal(doc.documentElement.lang, 'ru');
        changes.length = 0;
        controls[0].value = 'en';
        controls[0].change();
        assert.deepEqual(navigations, [{ href: '/en/bonuses/?v=b&c=w', language: 'ru', locale: 'ru', preference: 'en' }]);
        assert.deepEqual(changes, []);
        assert.equal(controls[1].value, 'ru');
        controls[0].value = '';
        controls[0].change();
        assert.deepEqual(navigations[1], { href: '/en/bonuses/?v=b&c=w', language: 'ru', locale: 'ru', preference: undefined });
        assert.deepEqual(changes, []);
    } finally { stop(); setLocale(original); }
});
