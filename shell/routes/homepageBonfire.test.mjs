import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BonusUrlState } from '../../bonuses/app/urlState.js';
import { gameTerm, setLocale } from '../../i18n/locale.js';
import { catalogRouteKeys, parseCatalogSearch } from '../../items/catalog.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const data = JSON.parse(readFileSync(new URL('../../bonuses/bonuses.json', import.meta.url), 'utf8'));
const render = () => renderHomepageDetailMarkup(homepageDetails.bonfire, data.bonus_types);

test('Bonfire chip opens a direct detail route with the existing section and panel layout', () => {
    assert.match(renderAboutSectionMarkup(data.bonus_types), /data-home-detail="bonfire"/);
    assert.equal(resolveHomepageDetail('?detail=bonfire'), 'bonfire');
    const markup = render();
    const headings = [...markup.matchAll(/<h3 class="ui-guide-heading">(?:<img[^>]+>)?<span data-i18n="([^"]+)"/g)]
        .map(([, label]) => label.replace('home.bonfire.', ''));
    assert.deepEqual(headings, [
        'acquisition', 'burning', 'kills', 'heatedZones', 'branches', 'display:Ash', 'sacrifice', 'refund'
    ]);
    assert.match(markup, /ui-guide-pair ui-guide-pair-spaced ui-guide-pair-collapse/);
    assert.match(markup, /ui-guide-pair/);
    assert.match(markup, /ui-guide-stack[^>]*>\s*<section class="ui-guide-panel /);
    assert.match(markup, /ui-guide-heading"><img class="home-detail-icon"[^>]+><span data-i18n="home.bonfire.heatedZones"/);
    assert.match(markup, /<strong data-i18n="home.bonfire.optimalHeat">[^<]*25%/);
});

test('Bonfire contextual links resolve to the intended categories, stats, and heated-zone condition', () => {
    const links = [...render().matchAll(/<a class="ui-contextual-link" href="([^"]+)"/g)]
        .map(([, href]) => new URL(href.replaceAll('&amp;', '&'), 'https://evitania.local'));
    assert.deepEqual(links.map(url => url.pathname), [
        '/bonuses', '/bonuses', '/bonuses', '/items', '/items',
        '/bonuses', '/bonuses', '/bonuses', '/bonuses', '/bonuses', '/bonuses'
    ]);
    const urls = links.filter(url => url.pathname === '/bonuses');
    const app = {
        data,
        parameters: [],
        calcEntries: [],
        itemTypeEntries: [],
        resourceBreakdownModifierDefinitionsByKey() { return new Map(); },
        _bindMobileScroll() {}
    };
    const state = new BonusUrlState(app);
    const destinations = urls.map(url => {
        state.apply(url.search);
        return app.viewMode === 'item' ? app.itemType : [app.selectedBonus, ...app.activeConditions];
    });
    assert.deepEqual(destinations, [
        'bonfire_bonuses',
        'bonfire_ash',
        'bonfire_sacrifice',
        ['ash_chance'],
        [null, 'bonfire'],
        'bonfire_ash',
        'bonfire_sacrifice',
        ['sacrifice_max_level'],
        ['sacrifices_upgrade_refund']
    ]);
});

test('The Bonfire fuel link opens both usable coals in the catalog', () => {
    const items = JSON.parse(readFileSync(new URL('../../items/items.json', import.meta.url), 'utf8'));
    const { idByKey } = catalogRouteKeys(items);
    const [, href] = render().match(/href="([^"]+)" data-shell-link><span data-i18n="home\.bonfire\.coal"/);
    const url = new URL(href, 'https://evitania.local');
    assert.equal(url.pathname, '/items');
    assert.deepEqual(parseCatalogSearch(url.search, idByKey), {
        shared: true,
        ids: ['chadcoal', 'palm_face']
    });
});

test('Bonfire detail renders localized terminology and complete copy in both languages', () => {
    try {
        for (const locale of ['en', 'ru']) {
            setLocale(locale);
            const localized = [...render().matchAll(/data-i18n="(home\.bonfire\.[^"]+)"[^>]*>([^<]*)</g)];
            assert.ok(localized.length >= 24);
            for (const [, key, copy] of localized) {
                assert.ok(copy.trim(), key);
                assert.notEqual(copy, key);
                assert.doesNotMatch(copy, /[{}]/, key);
                if (locale === 'ru') assert.doesNotMatch(copy.replaceAll('&quot;', ''), /[a-z]/i, key);
            }
            const copy = Object.fromEntries(localized.map(([, key, value]) => [key, value]));
            const expectedIntro = locale === 'ru'
                ? expectedRu.homepageBonfiretest1
                : `Bonfire is an ${gameTerm('display', 'Act 2')} mechanic. Bonfire is available in the Act 2 town.`;
            assert.ok(copy['home.bonfire.intro'].startsWith(expectedIntro));
            assert.match(render(), new RegExp(`href="/items\\?t=wd" data-shell-link><span[^>]*>${locale === 'ru' ? expectedRu.homepageBonfiretest2 : 'logs'}</span>`));
            assert.match(render(), new RegExp(`href="/items\\?i=chd,plf" data-shell-link><span[^>]*>${locale === 'ru' ? expectedRu.homepageBonfiretest3 : 'coal'}</span>`));
            if (locale === 'en') assert.ok(copy['home.bonfire.capSources'].includes(gameTerm('stat', 'sacrifice_max_level')));
            else assert.equal(copy['home.bonfire.capSources'], expectedRu.homepageBonfiretest4);
        }
    } finally {
        setLocale('en');
    }
});
