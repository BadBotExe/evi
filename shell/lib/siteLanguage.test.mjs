import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installSiteLanguage, resolveSiteLocale } from './siteLanguage.js';
import { onLocaleChange, setLocale } from '../../i18n/locale.js';
import { localeState } from '../../i18n/localeState.js';

const available = { en: 'English', ru: 'Russian', 'pt-BR': 'Portuguese', zh: 'Chinese', 'zh-Hant': 'Traditional Chinese' };

test('explicit URL locale takes priority over browser preferences', () => {
    assert.equal(resolveSiteLocale('ru', ['en-US'], available), 'ru');
    assert.equal(resolveSiteLocale('fr', ['fr-FR', 'RU-RU'], available), 'ru');
});

test('matches browser language variants and falls back to English', () => {
    assert.equal(resolveSiteLocale('', ['pt-PT'], available), 'pt-BR');
    assert.equal(resolveSiteLocale('', ['zh-Hant-TW'], available), 'zh-Hant');
    assert.equal(resolveSiteLocale('', ['ar', 'he'], available), 'en');
    assert.equal(resolveSiteLocale('', [], available), 'en');
});

test('desktop and mobile share one URL preference with a browser setting', () => {
    const controls = Array.from({ length: 2 }, () => ({
        addEventListener(event, listener) {
            assert.equal(event, 'change');
            this.change = listener;
        }
    }));
    const doc = { querySelectorAll: () => controls, documentElement: {} };
    const browser = { languages: ['ru-RU'] };

    installSiteLanguage(doc, browser);
    assert.equal(doc.documentElement.lang, 'ru');
    assert.deepEqual(controls.map(control => control.value), ['', '']);
    controls[0].value = 'en';
    controls[0].change();
    assert.deepEqual(controls.map(control => control.value), ['en', 'en']);
    assert.equal(doc.documentElement.lang, 'en');

    controls[1].value = '';
    controls[1].change();
    assert.deepEqual(controls.map(control => control.value), ['', '']);
    assert.equal(doc.documentElement.lang, 'ru');
});


test('changing the language of a public page navigates before changing the old interface', () => {
    const original = localeState.current;
    const changes = [];
    const stop = onLocaleChange(locale => changes.push(locale));
    const controls = [false, true].map(compact => ({
        hasAttribute: name => compact && name === 'data-site-language-resolved',
        addEventListener(event, listener) { this[event] = listener; }
    }));
    const location = new URL('https://evitania.local/ru/bonuses/?v=b&c=w');
    const navigations = [];
    const doc = { querySelectorAll: () => controls, documentElement: {}, defaultView: { location } };
    location.assign = href => navigations.push({ href, language: doc.documentElement.lang, locale: localeState.current });
    try {
        installSiteLanguage(doc, { languages: ['en-US'] }, { en: 'English', ru: 'Russian' });
        assert.equal(doc.documentElement.lang, 'ru');
        changes.length = 0;
        controls[0].value = 'en';
        controls[0].change();
        assert.deepEqual(navigations, [{ href: '/bonuses/?v=b&c=w', language: 'ru', locale: 'ru' }]);
        assert.deepEqual(changes, []);
        assert.equal(controls[1].value, 'ru');
        controls[0].value = '';
        controls[0].change();
        assert.deepEqual(navigations[1], { href: '/bonuses/?v=b&c=w', language: 'ru', locale: 'ru' });
        assert.deepEqual(changes, []);
    } finally { stop(); setLocale(original); }
});

test('opening a published URL preserves its prefix until a menu selection', async () => {
    const { configurePublishedRoutes, publishedLinkHref } = await import('../routing/navigation.js');
    configurePublishedRoutes([['/items/icy-needles/', '/items/?i=1']]);
    for (const prefix of ['/ru', '/en', '']) {
        const location = new URL('https://evitania.local' + prefix + '/items/icy-needles/?a=1#info');
        const destinations = [];
        location.assign = url => destinations.push(url);
        const menu = { addEventListener(event, listener) { this[event] = listener; } };
        const doc = {
            querySelectorAll: () => [menu],
            getElementById: () => ({ dataset: { pagePath: location.pathname } }),
            documentElement: {},
            defaultView: { location }
        };
        installSiteLanguage(doc, { languages: ['ru-RU'] }, { en: 'English', ru: 'Russian' });
        assert.equal(publishedLinkHref(location.pathname), location.pathname);
        assert.equal(menu.value, prefix.slice(1));
        assert.deepEqual(destinations, []);
        for (const choice of ['ru', '', 'en']) {
            menu.value = choice;
            menu.change();
            const target = (choice === 'en' ? '/en' : '') + '/items/icy-needles/?a=1#info';
            if (target !== location.pathname + location.search + location.hash) {
                assert.equal(destinations.pop(), target);
            }
            assert.deepEqual(destinations, []);
        }
    }
});
