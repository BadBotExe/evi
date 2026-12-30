import { expectedRu } from '../../i18n/fixtures-ru.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { setLocale } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const render = () => renderHomepageDetailMarkup(homepageDetails.difficulties, []);

test('the Difficulties chip uses the original column and resolves its direct URL', () => {
    assert.match(renderAboutSectionMarkup(), /data-home-detail="difficulties"[^>]*>\s*<span[^>]*><img[^>]*src="\/shell\/images\/mechanics\/difficulties\.png(?:\?v=[a-f0-9]+)?"/);
    assert.equal(resolveHomepageDetail('?detail=difficulties'), 'difficulties');
});

test('the localized matrix and chart share the same difficulty order', () => {
    try {
        for (const [locale, names] of [
            ['en', ['Normal', 'Hard', 'Nightmare']],
            ['ru', [expectedRu.homepageDifficultiestest1, expectedRu.homepageDifficultiestest2, expectedRu.homepageDifficultiestest3]]
        ]) {
            setLocale(locale);
            const markup = render();
            const header = markup.match(/<thead>(.*?)<\/thead>/s)[1];
            const body = markup.match(/<tbody>(.*?)<\/tbody>/s)[1];
            assert.deepEqual([...header.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(match => match[1]), names);
            assert.deepEqual([...body.matchAll(/<tr>(.*?)<\/tr>/gs)].map(([_, row]) =>
                [...row.matchAll(/<td class="is-(available|unavailable)"/g)].map(match => match[1] === 'available')),
            [[true, true, true], [true, true, true], [true, true, false], [true, false, false]]);
            assert.deepEqual([...markup.matchAll(/class="home-difficulty-label"><span>([^<]+)<\/span><strong>×(\d+)<\/strong>[\s\S]*?style="width:([\d.]+)%"/g)]
                .map(([, name, multiplier, width]) => [name, Number(multiplier), Number(width)]),
            names.map((name, index) => [name, [1, 16, 64][index], [1.5625, 25, 100][index]]));
        }
    } finally {
        setLocale('en');
    }
});

test('the popover keeps the template section order and ends with both contextual links', () => {
    const markup = render();
    const sections = [...markup.matchAll(/<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">(.*?)<\/section>/gs)].map(match => match[1]);
    assert.deepEqual(sections.map(section => section.match(/data-i18n="home\.difficulties\.(\w+)"/)[1]),
        ['quantity', 'unique', 'selection']);
    assert.match(sections[0], /quantityCopy[\s\S]*?home-difficulty-bar[\s\S]*?otherLoot/);
    assert.match(sections[1], /uniqueCopy[\s\S]*?bossLoot/);
    assert.deepEqual([...sections[2].matchAll(/href="([^"]+)"/g)].map(match => match[1]), ['/cards?f=act1-act2-act3-act4', '/tools?x=a']);
    assert.equal([...markup.matchAll(/href=/g)].length, 2);
});
