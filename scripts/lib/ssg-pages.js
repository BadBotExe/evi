import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSearchIndex } from '../build-search-index.js';
import { BonusSourceResolver } from '../../bonuses/app/sourceResolver.js';
import { BonusDataLoader } from '../../bonuses/app/dataLoader.js';
import { buildItemUsage } from '../../items/itemUsage.js';
import { resourceBreakdownMethods } from '../../bonuses/app/resourceBreakdown.js';
import { buildCatalog } from '../../items/catalog.js';
import { buildCardIndex } from '../../cards/app/cardDataModel.js';
import { buildSmithData } from '../../smith/app/dataLoader.js';
import { SITE_LOCALES } from '../../i18n/locale.js';
import { TOP_LEVEL_ROUTES } from '../../shell/routing/routeResolver.js';
import { createPublishedRouteRegistry, legacyRouteKey } from '../../shell/routing/publishedRoutes.js';
import { homepageSections, homepageGoals } from '../../shell/routes/homepageContent.js';

export const siteOrigin = 'https://evitania-online.com';
export const siteLocales = Object.keys(SITE_LOCALES);
const root = new URL('../../', import.meta.url);
const sections = { item: 'items', stat: 'bonuses', monster: 'cards', resource: 'cards', pond: 'cards', card: 'cards', guide: 'guides', tool: 'tools' };
const sectionTitles = {
    about: 'home.title', bonuses: 'nav.bonus', catalog: 'nav.catalog', cards: 'nav:cards',
    smith: 'nav:smith', tools: 'nav.tools'
};

export function readSiteData(path) {
    return JSON.parse(readFileSync(new URL(path, root), 'utf8'));
}

export function publicSlug(id) {
    const slug = id.toLowerCase().replaceAll('_', '-');
    assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid public page ID: ' + id);
    return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug) ? slug + '-id' : slug;
}

export function buildPageCatalog(index = buildSearchIndex()) {
    const pages = Object.entries(TOP_LEVEL_ROUTES).map(([routeId, href]) => ({
        kind: 'section', id: routeId, routeId, path: href === '/' ? '/' : href + '/', href,
        titleKey: sectionTitles[routeId]
    }));
    for (const [kindIndex, id, en, ru, href, icon] of index.records) {
        const kind = index.kinds[kindIndex];
        const section = sections[kind];
        const routeId = section === 'items' ? 'catalog' : section === 'guides' ? 'about' : section;
        pages.push({ kind, id, routeId, path: `/${section}/${publicSlug(id)}/`, href, icon, names: { en, ru: ru ?? en } });
    }
    const byPath = new Map();
    const byLegacy = new Map();
    const byEntity = new Map();
    for (const page of pages) {
        assert(!byPath.has(page.path), 'Duplicate page path: ' + page.path);
        byPath.set(page.path, page);
        const key = legacyKey(page.href);
        assert(!byLegacy.has(key), 'Duplicate application destination: ' + key);
        byLegacy.set(key, page);
        byEntity.set(page.kind + ':' + page.id, page);
    }
    const registry = createPublishedRouteRegistry(pages.map(page => [page.path, page.href, page.names]));
    return { pages, byPath, byLegacy, byEntity, registry };
}

export function localizedPath(page, locale) {
    assert(siteLocales.includes(locale), 'Unsupported page locale: ' + locale);
    return '/' + locale + page.path;
}

export function legacyKey(href) {
    return legacyRouteKey(href);
}

export function loadPageData() {
    const bonuses = readSiteData('bonuses/bonuses.json');
    const items = readSiteData('items/items.json');
    const sourceData = readSiteData('items/item-sources.json');
    const cards = readSiteData('cards/cards.json');
    const context = {
        ...resourceBreakdownMethods,
        bonusesBaseUrl: siteOrigin + '/bonuses/',
        data: { ...bonuses, items: new Map(items.map(item => [item.id, item])),
            item_sources: new Map(sourceData.sources.map(source => [source.id, source])) }
    };
    const resolver = new BonusSourceResolver(context);
    context._sourceResolver = resolver;
    const files = bonuses.source_files.map(path => {
        const data = readSiteData('bonuses/' + path);
        return context._resolveSourceRefs(data);
    });
    const sources = files.flatMap(file => (Array.isArray(file) ? file : file.bonuses ?? []).map(source => ({
        ...source, type: source.type ?? file.type,
        bonuses: resolver.expandDerivedBonuses([...(source.bonuses ?? []), ...(source.ascension_bonuses ?? [])])
    })));
    const catalog = buildCatalog(items, sourceData, cards, sources);
    const smith = buildSmithData(readSiteData('smith/smith.json'), items, null, bonuses);
    const production = new BonusDataLoader(context).buildProductionRecipes(files.map(data => ({ data })));
    const usage = buildItemUsage(catalog, { recipes: smith.recipesByItemId, production, sources, cards: cards.categories });
    const guides = new Map([...homepageSections.flatMap(section => section.cards), ...homepageGoals]
        .filter(card => card.detail).map(card => [card.detail, card]));
    return {
        bonuses, files, sources, resolver, items: new Map(catalog.map(item => [item.id, item])),
        cardIndex: buildCardIndex(cards), cards, guides,
        smith, production, usage,
        stats: new Map(bonuses.bonus_types.map(stat => [stat.id, stat]))
    };
}
