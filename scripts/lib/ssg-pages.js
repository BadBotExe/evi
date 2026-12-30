import { otherCategory } from '../../i18n/common-ru.js';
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
import { SITE_LOCALES, setLocale, translateLabel } from '../../i18n/locale.js';
import englishUi from '../../i18n/ui-en.js';
import englishGame from '../../i18n/game-en.js';
import { localeState } from '../../i18n/localeState.js';
import { viewStateComputed } from '../../bonuses/app/viewState.js';
import { resolveDisplayLabel } from '../../bonuses/app/display.js';
import { DEFAULT_ITEM_CATEGORY_KEY } from '../../bonuses/lib/utils.js';
import { TOP_LEVEL_ROUTES } from '../../shell/routing/routeResolver.js';
import { createPublishedRouteRegistry, legacyRouteKey, publicPath } from '../../shell/routing/navigation.js';
import { homepageSections, homepageGoals, homepageGuideSections, homepageDetailHref } from '../../shell/routes/homepageContent.js';

export const siteOrigin = 'https://evitania-online.com';
export const siteLocales = Object.keys(SITE_LOCALES);
export const addressLocales = ['', ...siteLocales];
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

function guideSectionSlug(title) {
    const [group, key] = title.split(':');
    const label = key ? englishGame[group][key] : englishUi[title];
    return publicSlug(label.replace(/[^a-zA-Z0-9]+/g, '-'));
}

function bonusSourcePages(data, pages) {
    const result = [];
    const itemIcons = new Map(pages.filter(page => page.kind === 'item').map(page => [page.id, page.icon]));
    const original = localeState.current;
    try {
        for (const [type, definition] of Object.entries(data.bonuses.types)) {
            const sources = data.sources.filter(source => source.type === type);
            if (!sources.length) continue;
            const mode = viewStateComputed.itemSubfilterMode.call({ data: { sources: data.sources }, activeItemType: type });
            const sections = mode ? [...new Set(sources.map(source => source[mode] ?? null))] : [];
            const guideIcon = pages.find(page => page.kind === 'guide' && page.id === publicSlug(type))?.icon;
            const categoryPrefix = ({ camp_production: 'camp', runes: 'rune', curios: 'curio' }[type] ?? type) + '_';
            const categoryPath = '/mechanics/' + publicSlug(type) + '/';
            for (const section of [undefined, ...sections]) {
                const filter = section === undefined ? null : (mode === 'category' ? data.bonuses.categories : data.bonuses.slot_types).find(entry => entry.id === section);
                if (section === null && mode !== 'category') continue;
                const params = new URLSearchParams({ v: 'i', iy: definition.key });
                if (section !== undefined) params.set('is', filter?.key ?? section ?? DEFAULT_ITEM_CATEGORY_KEY);
                const id = section === undefined ? type : section?.startsWith(type + '_')
                    ? section : type + '-' + (section ?? DEFAULT_ITEM_CATEGORY_KEY);
                const sectionId = section?.startsWith(categoryPrefix) ? section.slice(categoryPrefix.length) : section ?? DEFAULT_ITEM_CATEGORY_KEY;
                const path = section === undefined ? categoryPath : categoryPath + publicSlug(sectionId) + '/';
                const names = Object.fromEntries(siteLocales.map(locale => {
                    setLocale(locale);
                    const name = translateLabel(definition.label);
                    const label = section === undefined ? name : name + ': ' + (filter ? resolveDisplayLabel(filter, section, translateLabel) : (locale === 'ru' ? otherCategory : 'Other'));
                    return [locale, label];
                }));
                const sourceFilter = section === undefined ? null : { mode, section };
                const image = sources.filter(source => !sourceFilter || (source[mode] ?? null) === section)
                    .map(source => itemIcons.get(source.item_id ?? source.id) ?? source.image).find(Boolean);
                const icon = section === undefined ? guideIcon ?? image : image ?? guideIcon;
                result.push({
                    kind: 'bonus-source', id, routeId: 'bonuses', path,
                    href: '/bonuses?' + params, names, icon, sourceType: type, sourceFilter
                });
            }
        }
    } finally { setLocale(original); }
    return result;
}

export function buildPageCatalog(index = buildSearchIndex(), data = loadPageData()) {
    const pages = Object.entries(TOP_LEVEL_ROUTES).map(([routeId, href]) => ({
        kind: 'section', id: routeId, routeId, path: href === '/' ? '/' : href + '/', href,
        titleKey: sectionTitles[routeId]
    }));
    pages.push({ kind: 'section', id: 'mechanics', routeId: 'bonuses', path: '/mechanics/',
        href: '/bonuses?v=i', titleKey: 'nav.item' });
    for (const [kindIndex, id, en, ru, href, icon] of index.records) {
        const kind = index.kinds[kindIndex];
        const section = sections[kind];
        const routeId = section === 'items' ? 'catalog' : section === 'guides' ? 'about' : section;
        const page = { kind, id, routeId, path: `/${section}/${publicSlug(id)}/`, href, icon, names: { en, ru: ru ?? en } };
        pages.push(page);
        if (kind === 'item' && data.smith.recipesByItemId[id]) {
            pages.push({ ...page, kind: 'smith', routeId: 'smith', path: `/smith/${publicSlug(id)}/`,
                href: '/smith?i=' + data.smith.itemsById[id].key });
        }
    }
    for (const [guideId, sections] of Object.entries(homepageGuideSections)) {
        const guide = pages.find(page => page.kind === 'guide' && page.id === guideId);
        const basePath = guide.path;
        const acts = guideId === 'quests' || guideId === 'account-progression';
        if (acts) guide.path = basePath + 'act-1/';
        for (let index = 1; index < sections.length; index++) {
            const slug = acts ? 'act-' + (index + 1) : guideSectionSlug(sections[index].title);
            const directory = guideId === 'fishing' ? 'for-nerds/' : '';
            pages.push({ ...guide, guideId, sectionIndex: index, id: guideId + '/' + slug,
                path: basePath + directory + slug + '/', href: homepageDetailHref(guideId, index) });
        }
    }
    pages.push(...bonusSourcePages(data, pages));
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
    assert(addressLocales.includes(locale), 'Unsupported page locale: ' + locale);
    return publicPath(page.path, locale);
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
    const sourcesByItem = Map.groupBy(sources, source => source.item_id ?? source.id);
    const entriesByBonus = Map.groupBy(
        sources.flatMap(source => source.bonuses.map(bonus => ({ source, bonus }))),
        entry => entry.bonus.bonus
    );
    const catalog = buildCatalog(items, sourceData, cards, sources);
    const smith = buildSmithData(readSiteData('smith/smith.json'), items, null, bonuses);
    const production = new BonusDataLoader(context).buildProductionRecipes(files.map(data => ({ data })));
    const usage = buildItemUsage(catalog, { recipes: smith.recipesByItemId, production, sources, cards: cards.categories });
    const guides = new Map([...homepageSections.flatMap(section => section.cards), ...homepageGoals]
        .filter(card => card.detail).map(card => [card.detail, card]));
    return {
        bonuses, files, sources, sourcesByItem, entriesByBonus, resolver, items: new Map(catalog.map(item => [item.id, item])),
        cardIndex: buildCardIndex(cards), cards, guides,
        smith, production, usage,
        stats: new Map(bonuses.bonus_types.map(stat => [stat.id, stat]))
    };
}
