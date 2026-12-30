import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gameTerm, setLocale, t } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';
import { BonusUrlState } from '../../bonuses/app/urlState.js';
import { displayMethods } from '../../bonuses/app/display.js';
import { viewStateComputed } from '../../bonuses/app/viewState.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { bonus_types: definitions, types } = readJson('../../bonuses/bonuses.json');
const gemShop = readJson('../../bonuses/sources/gem_shop.json');

test('Hunter uses the homepage detail route and links to the exact bonus destinations', () => {
    assert.match(renderAboutSectionMarkup(definitions), /data-home-detail="hunter"[^>]*>\s*<span class="home-icon" aria-hidden="true"><img class="home-sprite" src="\/shell\/images\/mechanics\/hunter\.png(?:\?v=[a-f0-9]+)?" alt="">/);
    assert.equal(resolveHomepageDetail('?detail=hunter'), 'hunter');
    const markup = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
    const urls = [...markup.matchAll(/href="([^"]+)"/g)].map(([, href]) =>
        new URL(href.replaceAll('&amp;', '&'), 'https://evitania.local'));
    assert.deepEqual(urls.map(url => url.pathname), Array(7).fill('/bonuses'));
    const [hunter, max, cost, refund, calculatorUpgrades, calculatorCost, discount] = urls.map(url => url.searchParams);
    assert.equal(calculatorUpgrades.toString(), hunter.toString());
    assert.equal(calculatorCost.toString(), cost.toString());
    assert.equal(hunter.get('v'), 'i');
    assert.equal(hunter.get('iy'), types.hunter_upgrades.key);
    assert.equal(max.get('b'), definitions.find(stat => stat.id === 'hunter_max_level').key);
    const costKey = definitions.find(stat => stat.id === 'hunter_cost_reduction').key;
    assert.equal(cost.get('b'), costKey);
    assert.equal(refund.get('b'), definitions.find(stat => stat.id === 'hunter_upgrade_refund').key);
    const app = {
        data: {
            types,
            bonus_types: definitions,
            sources: gemShop.bonuses.map(source => ({ ...source, type: gemShop.type }))
        },
        parameters: [],
        calcEntries: [],
        resourceBreakdownModifierDefinitionsByKey() { return new Map(); },
        _bindMobileScroll() {},
        sourceName: displayMethods.sourceName,
        sourceSearchText: displayMethods.sourceSearchText
    };
    new BonusUrlState(app).apply(`?${discount}`);
    assert.equal(app.viewMode, 'item');
    assert.equal(app.itemSearch, 'Hunter Cost Cruncher');
    app.activeItemType = viewStateComputed.activeItemType.call(app);
    assert.equal(app.activeItemType, 'gem_shop');
    const sources = viewStateComputed.filteredItemSources.call(app);
    assert.deepEqual(sources.map(source => source.id), ['gem_shop_hunter_cost_cruncher']);
});

test('Hunter places each section icon before its label inside the shared heading', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
    const headings = [...markup.matchAll(/<h3 class="ui-guide-heading"><img class="home-detail-icon" src="([^"]+)" alt=""(?: data-guide-art style="[^"]+")?><span data-i18n="home\.hunter\.([^"]+)"/g)];
    assert.deepEqual(headings.map(([, icon, heading]) => [heading, icon.replace(/\?v=[a-f0-9]+$/, '')]), [
        ['upgrading', '/shell/images/mechanics/hunter.png'],
        ['reducingCosts', '/bonuses/images/hunter_upgrades/hunter_cost_reduction.png'],
        ['resourceRefund', '/bonuses/images/engineer_upgrades/hunter_tax_returns.png'],
        ['accumulatingDiscount', '/bonuses/images/gem_shop/hunter_cost_cruncher.png']
    ]);
});

test('Hunter places the resource refund section between the two discount sections', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
    const refundKey = definitions.find(stat => stat.id === 'hunter_upgrade_refund').key;
    const sections = [...markup.matchAll(/<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">[\s\S]*?<\/section>/g)]
        .map(([section]) => section);
    const refundIndex = sections.findIndex(section => section.includes('data-i18n="home.hunter.resourceRefund"'));
    assert.ok(refundIndex > 0);
    assert.match(sections[refundIndex - 1], /data-i18n="home.hunter.reducingCosts"/);
    assert.match(sections[refundIndex + 1], /data-i18n="home.hunter.accumulatingDiscount"/);
    const refund = sections[refundIndex];
    assert.ok(refund.includes('data-i18n="home.hunter.resourceRefundCopy"'));
    assert.ok(refund.includes(`class="ui-contextual-link" href="/bonuses?b=${refundKey}"`));
    assert.ok(refund.includes('data-i18n="home.hunter.refundSources"'));
});

test('Hunter uses the Drop Quantity chart structure and places the warning before the calculator paragraph', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
    const loot = renderHomepageDetailMarkup(homepageDetails['monster-loot'], definitions);
    assert.match(loot, /<span>300<\/span>\s*<div class="ui-bar" aria-hidden="true" style="width: 100%"><\/div>\s*<span>×4<\/span>/);
    const rows = [...markup.matchAll(/class="home-detail-frequency-row">\s*<span data-home-hunter-day="(\d+)"><\/span>\s*<div class="ui-bar" aria-hidden="true" style="width: (\d+)%"><\/div>\s*<span>(\d+)%<\/span>/g)];
    const costs = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 1];
    assert.deepEqual(rows.map(([, day, width, value]) => [Number(day), Number(width), Number(value)]),
        costs.map((cost, day) => [day, cost, cost]));
    const sections = [
        'home.hunter.intro', 'home.hunter.upgrading', 'home.hunter.reducingCosts',
        'home.hunter.accumulatingDiscount', 'home-detail-frequencies', 'home.hunter.warning',
        'home.hunter.reset', 'home.hunter.calculatorStart', 'home.hunter.calculatorUpgrades',
        'home.hunter.calculatorDetails', 'home.hunter.calculatorCost', 'home.hunter.calculatorDiscount'
    ];
    let previous = -1;
    for (const section of sections) {
        const position = markup.indexOf(section);
        assert.ok(position > previous, section);
        previous = position;
    }
    assert.match(markup, /<\/section><section class="ui-guide-panel ui-guide-panel-flow"><p>\s*<span[^>]*>⚠<\/span>\s*<strong data-i18n="home.hunter.warning"/);
});

test('Hunter copy uses the game terminology in both languages', () => {
    try {
        for (const locale of ['en', 'ru']) {
            setLocale(locale);
            const terms = {
                hunter: gameTerm('mechanic', 'hunter'),
                act: gameTerm('display', 'Act 1'),
                gemShop: gameTerm('mechanic', 'gem_shop')
            };
            const markup = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
            for (const [, key] of markup.matchAll(/data-i18n="(home\.hunter\.[^"]+)"/g)) {
                const copy = t(key, terms);
                assert.notEqual(copy, key);
                assert.doesNotMatch(copy, /[{}]/);
                if (locale === 'ru') assert.doesNotMatch(copy, /[a-z]/i);
            }
            const intro = t('home.hunter.intro', terms);
            assert.ok(intro.includes(terms.hunter));
            assert.ok(intro.includes(locale === 'ru' ? expectedRu.homepageHuntertest1 : `${terms.act} mechanic`));
            assert.ok(intro.includes(locale === 'ru' ? expectedRu.homepageHuntertest2 : `in the ${terms.act} town`));
            assert.ok(t('home.hunter.discountCopy', terms).includes(terms.gemShop));
            assert.equal(t('home.hunter.day', { day: 10 }), locale === 'ru' ? expectedRu.homepageHuntertest3 : 'Day 10');
        }
    } finally {
        setLocale('en');
    }
});
