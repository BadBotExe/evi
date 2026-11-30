import test from 'node:test';
import assert from 'node:assert/strict';
import { setLocale } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const classes = () => renderHomepageDetailMarkup(homepageDetails['classes-talents'], []);

test('classes and Combat have registered chips and reciprocal contextual overlay links', () => {
    const homepage = renderAboutSectionMarkup();
    const combat = renderHomepageDetailMarkup(homepageDetails.combat, []);
    for (const id of ['classes-talents', 'combat']) {
        assert.match(homepage, new RegExp(`data-home-detail="${id}"`));
        assert.equal(resolveHomepageDetail(`?detail=${id}`), id);
    }
    assert.match(combat, /<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">\s*<h3[^>]*><span data-i18n="home.progression"[\s\S]*?href="\/\?detail=classes-talents" data-home-overlay-detail="classes-talents"/);
    assert.match(classes(), /href="\/\?detail=combat" data-home-overlay-detail="combat"/);
});

test('class progression keeps its four routes and localized primary attributes', () => {
    try {
        for (const [locale, terms] of [
            ['en', ['Beginner', 'Strength', 'Dexterity', 'Intelligence']],
            ['ru', ['Новичок', 'Сила', 'Ловкость', 'Интеллект']]
        ]) {
            setLocale(locale);
            const markup = classes();
            assert.deepEqual([...markup.matchAll(/href="\/bonuses\?v=i&amp;iy=pr&amp;is=(\w+)"/g)].map(match => match[1]),
                ['pn', 'pwa', 'pr', 'pm']);
            for (const term of terms) assert.ok(markup.includes(`>${term}<`), term);
            for (const id of ['beginner', 'warrior', 'rogue', 'mage']) {
                assert.ok(markup.includes(`/shell/images/mechanics/class-${id}.png`));
            }
        }
    } finally {
        setLocale('en');
    }
});

test('active skill diagrams follow the approved platform and marker coordinates', () => {
    const diagrams = [...classes().matchAll(/<svg viewBox="0 0 120 80"[^>]*>(.*?)<\/svg>/g)];
    const coordinates = regex => diagrams.map(([, svg]) =>
        [...svg.matchAll(regex)].map(match => match.slice(1).map(Number)));
    assert.deepEqual(coordinates(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" rx="(\d+)"/g), [
        [[8, 64, 104, 5, 2]],
        [[8, 64, 104, 5, 2], [30, 34, 60, 5, 2]],
        [[8, 64, 104, 5, 2], [30, 39, 60, 5, 2], [8, 14, 35, 5, 2], [77, 14, 35, 5, 2]]
    ]);
    const bottom = [[28.8, 59, 4], [60, 59, 4], [91.2, 59, 4]];
    assert.deepEqual(coordinates(/<circle cx="([\d.]+)" cy="(\d+)" r="(\d+)"/g), [
        bottom,
        [...bottom, [42, 29, 4], [60, 29, 4], [78, 29, 4]],
        [...bottom, [42, 34, 4], [60, 34, 4], [78, 34, 4], [25.5, 9, 4], [94.5, 9, 4]]
    ]);
});
