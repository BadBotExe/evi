import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gameTerm, setLocale } from '../../i18n/locale.js';
import { resolveToolsRouteState } from '../../tools/app/urlState.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { bonus_types: definitions, types } = readJson('../../bonuses/bonuses.json');
const items = readJson('../../items/items.json');
const render = id => renderHomepageDetailMarkup(homepageDetails[id], definitions);
const headings = markup => Array.from(markup.matchAll(/<h3[^>]*>(.*?)<\/h3>/gs), ([, body]) => body);

function destinations(markup) {
    return Array.from(markup.matchAll(/href="([^"]+)"/g), ([, href]) =>
        new URL(href.replaceAll('&amp;', '&'), 'https://evi.example'));
}

test('Engineer keeps the template sections, sprite chain, warning, and upgrade destinations', () => {
    const markup = render('engineer');
    const sections = headings(markup);
    assert.deepEqual(sections.map(heading => heading.match(/data-i18n="([^"]+)"/)[1]), [
        'home.engineering.production', 'home.engineering.speed', 'home.engineering.upgrades', 'home.pilot.tools'
    ]);
    for (const heading of sections.slice(0, 3)) assert.match(heading, /^<img class="home-detail-icon".*<span/);
    const ids = ['idea', 'blueprint', 'runic_blueprint', 'sun_scroll'];
    const chain = markup.match(/<ol class="ui-resource-chain"[^>]*>(.*?)<\/ol>/s)[1];
    assert.deepEqual(Array.from(chain.matchAll(/data-i18n="item:([^"]+)"/g), ([, id]) => id), ids);
    const sources = [...chain.matchAll(/src="([^"]+)"/g)]
        .map(([, src]) => src.split('?')[0]);
    for (const id of ids) {
        const sprite = items.find(item => item.id === id).icon.split('?')[0];
        assert.ok(sources.includes(`/items/${sprite}`), id);
    }
    assert.match(markup, /ui-resource-chain[\s\S]*home\.engineering\.consumption[\s\S]*ui-panel-with-icon[\s\S]*home\.engineering\.warningCopy/);
    assert.equal((markup.match(/<li data-i18n="home\.engineering\./g) ?? []).length, 4);
    assert.deepEqual(destinations(markup).filter(url => url.pathname === '/bonuses').map(url => [
        url.searchParams.get('v'), url.searchParams.get('iy')
    ]), [
        ['i', types.engineer_upgrades.key],
        ['i', types.engineering_production.key],
        ['i', types.engineer_upgrades.key]
    ]);
});

test('Improve engineering keeps the explicit negative balance and every calculator opens production mode', () => {
    for (const [locale, total] of [['en', '−20/hr'], ['ru', expectedRu.homepageEngineertest1]]) {
        setLocale(locale);
        try {
            const engineer = render('engineer');
            const guide = render('improve-engineering');
            const cards = renderAboutSectionMarkup(definitions);
            const compact = cards.match(/<article class="home-goal home-goal-pilot[^"]*">(?:(?!<\/article>)[\s\S])*?data-home-detail="improve-engineering"[\s\S]*?<\/article>/)[0];
            assert.match(compact, /home\.engineeringGoalCopy[\s\S]*home\.engineering\.guide[\s\S]*home-goal-pilot-divider[\s\S]*home\.engineering\.calculator/);
            assert.ok(engineer.includes(gameTerm('display', 'Engineer')));
            assert.deepEqual(headings(guide).map(heading => heading.match(/data-i18n="([^"]+)"/)[1]), [
                'home.engineering.speed', 'home.engineering.balance', 'home.engineering.planning', 'home.engineering.related'
            ]);
            assert.deepEqual(Array.from(guide.matchAll(/<dd[^>]*>([^<]+)<\/dd>/g), ([, value]) => value),
                ['+100', '−120', total]);
            const speedSection = guide.match(/<section[^>]*>(?:(?!<\/section>)[\s\S])*?data-i18n="home\.engineering\.speed"[\s\S]*?<\/section>/)[0];
            for (const id of ['idea', 'blueprint', 'runic_blueprint', 'sun_scroll']) {
                assert.ok(speedSection.includes(gameTerm('item', id)));
            }
            const [upgrades] = destinations(speedSection);
            assert.equal(upgrades.pathname, '/bonuses');
            assert.equal(upgrades.searchParams.get('v'), 'i');
            assert.equal(upgrades.searchParams.get('iy'), types.engineering_production.key);
            for (const markup of [engineer, guide, compact]) {
                const tools = destinations(markup).filter(url => url.pathname === '/tools');
                assert.equal(tools.length, 1);
                const state = resolveToolsRouteState(tools[0].search);
                assert.equal(state.calc, 'e');
                assert.equal(state.engineeringMode, 'throughput_calc');
            }
            for (const id of ['engineer', 'improve-engineering']) assert.equal(resolveHomepageDetail(`?detail=${id}`), id);
        } finally {
            setLocale('en');
        }
    }
});
