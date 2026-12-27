import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gameTerm, hasDisplayLabel, onLocaleChange, setLocale, translateLabel, translateMarkup } from './locale.js';

test('markup retains readable English text when a new key is absent from both dictionaries', () => {
    const node = { dataset: { i18n: 'home.futureLicense' }, textContent: 'Data license' };
    const root = { querySelectorAll: selector => selector === '[data-i18n]' ? [node] : [] };
    try {
        for (const locale of ['ru', 'en']) {
            setLocale(locale);
            translateMarkup(root);
            assert.equal(node.textContent, 'Data license');
        }
    } finally {
        setLocale('en');
    }
});

test('versioned imports use the same active locale', async () => {
    const otherEntry = await import('./locale.js?state-test');
    try {
        otherEntry.setLocale('ru');
        assert.equal(translateLabel('Recipe'), 'Рецепт');
        setLocale('en');
        assert.equal(otherEntry.translateLabel('Recipe'), 'Recipe');
    } finally {
        setLocale('en');
    }
});

test('section labels use the game catalog and preserve application values', () => {
    const changes = [];
    const unsubscribe = onLocaleChange(locale => changes.push(locale));
    try {
        setLocale('ru');
        assert.equal(translateLabel('Recipe'), 'Рецепт');
        assert.equal(translateLabel('Grey Bream'), gameTerm('item', 'grey_bream'));
        assert.equal(translateLabel('Act 1 Zone 2'), 'Акт 1, зона 2');
        assert.equal(translateLabel('Housing - Grey Bream'), `Жильё - ${gameTerm('item', 'grey_bream')}`);
        assert.equal(translateLabel('Tier {0}', [0]), 'Тир 0');
        assert.equal(translateLabel('Tiers 1-3'), 'Тиры 1-3');
        for (let i = 0; i <= 15; i++) {
            assert.equal(translateLabel('Tier ' + i), 'Тир ' + i);
            assert.equal(translateLabel('Level ' + i), 'Уровень ' + i);
        }
        assert.equal(translateLabel('Can {0} reach T6?', ['Sand']), 'Можно ли получить Песок T6?');
        assert.equal(translateLabel('Base Time'), 'Базовое время');
        assert.equal(translateLabel('Effective Time'), 'Эффективное время');
        assert.equal(translateLabel('5m 0s'), '5 м 0 с');
        assert.equal(translateLabel('2h 34m 5s'), '2 ч 34 м 5 с');
        assert.equal(translateLabel('0.7s'), '0.7 с');
        assert.deepEqual(['hh', 'mm', 'ss'].map(label => translateLabel(label)), ['чч', 'мм', 'сс']);
        assert.equal(translateLabel('RYS'), 'RYS');
        assert.equal(translateLabel(0), 0);
        assert.equal(translateLabel(undefined), undefined);
        assert.equal(translateLabel(''), '');
        assert.equal(translateLabel('\n    '), '\n    ');
        assert.equal(hasDisplayLabel(''), false);
        assert.equal(hasDisplayLabel('\n    '), false);
        assert.ok(hasDisplayLabel('Recipe'));

        setLocale('en');
        assert.equal(translateLabel('Recipe'), 'Recipe');
        assert.equal(translateLabel('Tier {0}', [3]), 'Tier 3');
        assert.equal(translateLabel('5m 0s'), '5m 0s');
        assert.deepEqual(changes, ['ru', 'en']);
    } finally {
        unsubscribe();
        setLocale('en');
    }
});
