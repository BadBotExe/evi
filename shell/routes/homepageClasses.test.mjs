import { expectedRu } from '../../i18n/fixtures-ru.js';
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
    assert.match(combat, /<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">\s*<h3[^>]*><span data-i18n="home.progression"[\s\S]*?href="\/#ct" data-home-overlay-detail="classes-talents"/);
    assert.match(classes(), /href="\/#co" data-home-overlay-detail="combat"/);
});

test('class progression keeps its four routes and localized primary attributes', () => {
    try {
        for (const [locale, terms] of [
            ['en', ['Novice', 'Strength', 'Dexterity', 'Intelligence']],
            ['ru', [expectedRu.homepageClassestest1, expectedRu.homepageClassestest2, expectedRu.homepageClassestest3, expectedRu.homepageClassestest4]]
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
    const diagrams = [...classes().matchAll(/<div class="home-class-location"[^>]*>(.*?)<\/div>/g)];
    const coordinates = (kind, marker) => diagrams.map(([, diagram]) => [...diagram.matchAll(
        /<span class="home-class-(platform|location-dot)" style="--location-x:([\d.]+)%;--location-y:([\d.]+)%;--location-width:([\d.]+)%;--location-height:([\d.]+)%"/g
    )].filter(match => match[1] === kind).map(([, , x, y, width, height]) => {
        const round = value => Math.round(value * 10) / 10;
        return marker ? [round(Number(x) * 1.2 + 4), round(Number(y) * 0.8 + 4), round(Number(width) * .6)]
            : [round(Number(x) * 1.2), round(Number(y) * 0.8), round(Number(width) * 1.2), round(Number(height) * 0.8)];
    }));
    assert.deepEqual(coordinates('platform'), [
        [[8, 64, 104, 5]],
        [[8, 64, 104, 5], [30, 34, 60, 5]],
        [[8, 64, 104, 5], [30, 39, 60, 5], [8, 14, 35, 5], [77, 14, 35, 5]]
    ]);
    const bottom = [[28.8, 59, 4], [60, 59, 4], [91.2, 59, 4]];
    assert.deepEqual(coordinates('location-dot', true), [
        bottom,
        [...bottom, [42, 29, 4], [60, 29, 4], [78, 29, 4]],
        [...bottom, [42, 34, 4], [60, 34, 4], [78, 34, 4], [25.5, 9, 4], [94.5, 9, 4]]
    ]);
});
