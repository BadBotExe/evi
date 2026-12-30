import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatVal } from '../../bonuses/lib/utils.js';
import { gameTerm, setLocale } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const render = () => renderHomepageDetailMarkup(homepageDetails.runes, []);
const { bonuses } = JSON.parse(readFileSync(new URL('../../bonuses/sources/runes.json', import.meta.url), 'utf8'));

test('Runes chip, direct URL, section order, and contextual links follow the template', () => {
    assert.match(renderAboutSectionMarkup(), /<button[^>]+data-home-detail="runes"[\s\S]*?\/shell\/images\/mechanics\/runes\.png/);
    assert.equal(resolveHomepageDetail('?detail=runes'), 'runes');
    try {
        for (const [locale, headings] of [
            ['en', ['Rune rarity', 'Combining runes', 'Runewords', 'Rune sockets']],
            ['ru', [expectedRu.homepageRunestest1, expectedRu.homepageRunestest2, expectedRu.homepageRunestest3, expectedRu.homepageRunestest4]]
        ]) {
            setLocale(locale);
            const markup = render();
            assert.deepEqual([...markup.matchAll(/<h2[^>]*>.*?<\/span>(.*?)<\/h2>/g)].map(match => match[1]), headings);
            const links = [...markup.matchAll(/<a class="ui-contextual-link" href="([^"]+)"[^>]*><span[^>]*>([^<]+)<\/span>/g)];
            assert.deepEqual(links.map(match => match[1].replaceAll('&amp;', '&')), [
                '/items?t=rn', '/bonuses?v=i&iy=ru', '/bonuses?v=i&iy=ru', '/bonuses?v=b&b=rs&c=w'
            ]);
            assert.equal(links[1][2], links[2][2]);
            const socketsHeading = markup.lastIndexOf('<h2');
            const socketsBody = markup.indexOf('</h2>', socketsHeading) + '</h2>'.length;
            assert.doesNotMatch(markup.slice(socketsBody), /<img|<svg|ui-guide-panel/);
        }
    } finally {
        setLocale('en');
    }
});

test('Runes progression and combination chances match the template', () => {
    const markup = render();
    assert.deepEqual([...markup.matchAll(/ui-diagram-step ui-diagram-step-captioned ui-rarity-(\w+)"><img[^>]+\/(\w+)\.png/g)]
        .map(match => match.slice(1)), [['common', 'rys'], ['rare', 'lum'], ['epic', 'ort'], ['legendary', 'vex']]);
    const rows = [...markup.matchAll(/<div class="home-runes-fusion(?: ui-guide-divider ui-guide-divider-before)?">([\s\S]*?home-runes-sure">100%)/g)];
    assert.equal(rows.length, 3);
    rows.forEach(([, row], index) => {
        const counts = [...row.matchAll(/home-runes-quantity">([369])<span[^>]*data-guide-icon="rune-arrow"[^>]*><\/span>1<\/strong>/g)];
        assert.deepEqual(counts.map(match => Number(match[1])), [3, index === 0 ? 6 : 9]);
        assert.ok(row.includes(index === 0 ? '50%' : '33%'));
    });
});

test('The comparison uses a valid runeword and the game data for all displayed bonuses', () => {
    const comparison = render().split('class="ui-guide-pair ui-guide-pair-tight">')[1].split('data-i18n="home.runes.statsLink"')[0];
    const [individual, word] = comparison.split('home-runes-examples is-word');
    const combination = bonuses.find(entry => entry.id === 'runes_rune_word_1');
    const items = JSON.parse(readFileSync(new URL('../../items/items.json', import.meta.url), 'utf8'));
    const findItem = entry => items.find(item => 'item:' + item.id === entry.$ref);
    const labels = { portal_kills: 'Portal Kills', all_experience: 'All Experience' };
    function assertBonuses(markup, entry) {
        for (const { bonus, value, unit_type } of entry.bonuses) {
            const label = labels[bonus] ? gameTerm('display', labels[bonus]) : gameTerm('stat', bonus);
            assert.ok(markup.includes(formatVal(value, unit_type === 'percent' ? '%' : '', unit_type) + ' ' + label));
        }
    }
    for (const id of combination.runes) {
        const entry = bonuses.find(bonus => bonus.id === id);
        const item = findItem(entry);
        const sprite = '/items/' + item.icon.split('?')[0];
        assert.ok(individual.includes(sprite) && word.includes(sprite));
        assert.ok(individual.includes(gameTerm('item', item.id)));
        assertBonuses(individual, entry);
    }
    assert.ok(word.includes(gameTerm('display', findItem(combination).name)));
    assertBonuses(word, combination);
});
