import { expectedRu } from './fixtures-ru.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SpriteImage } from '../bonuses/components/SpriteImage.js';
import { installVueLocale, localizeComponents } from './vueLocale.js';
import { setLocale } from './locale.js';

test('Vue can render localized components before section setup installs the root', () => {
    const cleanups = [];
    const app = { config: { globalProperties: {} }, onUnmount: cleanup => cleanups.push(cleanup) };
    installVueLocale(app);
    const label = app.config.globalProperties.$label;
    try {
        setLocale('ru');
        assert.equal(label('Recipe'), expectedRu.vueLocaletest1);
        installVueLocale(app, { childNodes: [] });
        assert.equal(app.config.globalProperties.$label, label);
        assert.equal(cleanups.length, 1);
    } finally {
        cleanups.forEach(cleanup => cleanup());
        setLocale('en');
    }
});

test('localizing a SpriteImage keeps the original source binding', () => {
    const originalDocument = globalThis.document;
    const templates = [];
    globalThis.document = {
        createElement() {
            return {
                content: { childNodes: [] },
                set innerHTML(source) { templates.push(source); },
                get innerHTML() { return templates.at(-1); }
            };
        }
    };
    try {
        const localized = localizeComponents({ SpriteImage }).SpriteImage;
        assert.doesNotMatch(templates[0], /<svg\b/);
        assert.match(localized.template, /:src="resolvedUrl"/);
        assert.match(localized.template, /:alt="alt"/);
    } finally {
        globalThis.document = originalDocument;
    }
});
