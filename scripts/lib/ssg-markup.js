import assert from 'node:assert/strict';
import { parse, parseFragment, serialize } from 'parse5';
import { gameTerm, setLocale, t, translateLabel } from '../../i18n/locale.js';
import { escapeMarkup as escape } from '../../shell/lib/markup.js';
import { renderShellLayoutMarkup } from '../../shell/layout/shellLayout.js';
import { homepageMessage, renderAboutSectionMarkup, renderHomepageDetailMarkup } from '../../shell/routes/aboutSection.js';
import { homepageDetails, homepageGuideSections } from '../../shell/routes/homepageContent.js';
import { formatVal, unitFor, formatFixedNumber, formatFishQuantity } from '../../bonuses/lib/utils.js';
import { catalogSourceGroups, sourceLocation } from '../../items/catalog.js';
import { itemUsageDescriptions } from '../../items/itemUsageContent.js';
import { resolveCardField, resolveCardFooter } from '../../cards/app/cardDataModel.js';
import { formatDropRate } from '../../cards/app/dropRates.js';
import { fishingDropRows } from '../../cards/app/fishingOdds.js';
import { getShellRouteStyleHref } from '../../shell/loading/routeStyles.js';
import { publishedLinkHref, unprefixedPath } from '../../shell/routing/navigation.js';
import { siteOrigin, siteLocales, localizedPath, legacyKey } from './ssg-pages.js';
import { encodeCompact } from '../build-search-index.js';
import { bonusPageDescription } from './ssg-descriptions.js';

const panel = 'ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-md';
const text = value => escape(String(value ?? ''));
const term = key => {
    const [group, id] = key.split(':');
    return id === undefined ? t(key) : gameTerm(group, id);
};
const attr = (node, name) => node.attrs?.find(entry => entry.name === name)?.value;
function setAttr(node, name, value) {
    const entry = node.attrs.find(entry => entry.name === name);
    if (entry) entry.value = value;
    else node.attrs.push({ name, value });
}
function* walk(node) {
    yield node;
    for (const child of node.childNodes ?? []) yield* walk(child);
}
function replaceChildren(node, markup) {
    node.childNodes = parseFragment(markup).childNodes;
    for (const child of node.childNodes) child.parentNode = node;
}
function contents(node) {
    if (node.nodeName === '#text') return node.value;
    return (node.childNodes ?? []).map(contents).join('');
}

export function pageTitle(page, locale) {
    if (page.guideId) return page.names[locale] + ': ' + term(homepageGuideSections[page.guideId][page.sectionIndex].title);
    return page.names ? page.names[locale] : term(page.titleKey);
}

function link(page, label, locale) {
    if (!page) return text(label);
    return `<a class="ui-contextual-link" href="${text(localizedPath(page, locale))}">${text(label)}</a>`;
}
function list(rows) {
    return `<ul class="ui-bulleted-list">${rows.map(row => `<li>${row}</li>`).join('')}</ul>`;
}
function block(title, markup) {
    return markup ? `<section class="${panel}"><h2>${text(title)}</h2>${markup}</section>` : '';
}
function article(title, body) {
    return `<div class="layout about-view"><div class="content-center about-shell ui-guide-stack"><h1>${text(title)}</h1>${body}</div></div>`;
}
const siteName = 'Evitania Online';
const titleSuffix = {
    en: { smith: 'Smithing recipe', item: 'Item guide', stat: 'Bonus sources', 'bonus-source': 'Bonus catalog', monster: 'Monster card', resource: 'Resource card', pond: 'Fishing card', card: 'Card', guide: 'Game guide' },
    ru: { smith: 'Рецепт кузницы', 'bonus-source': 'Каталог бонусов', item: 'Предмет', stat: 'Источники бонуса', monster: 'Карточка монстра', resource: 'Карточка ресурса', pond: 'Карточка рыбалки', card: 'Карточка', guide: 'Игровое руководство' }
};
const homeTitles = {
    en: 'Evitania Online: game guides, item catalog and calculators',
    ru: 'Evitania Online: гайды, каталог предметов и калькуляторы'
};

function itemSources(item) {
    return [...new Set([...catalogSourceGroups(item).values()].flat().map(({ source, drop }) => {
        const name = drop ? gameTerm('card', drop.card.id, drop.name) : translateLabel(source?.name ?? source?.zone_name ?? source?.id ?? '');
        return [name, sourceLocation(source, drop), ...(source?.during ?? []).map(event => translateLabel(event.name))].filter(Boolean).join(', ');
    }).filter(Boolean))].slice(0, 3).join(' / ');
}

function description(page, data, locale) {
    const name = pageTitle(page, locale);
    const heading = /[.!?]$/.test(name) ? name : name + '.';
    const ru = locale === 'ru';
    if (page.kind === 'smith') {
        const ingredients = data.smith.recipesByItemId[page.id].ingredients.map(entry => {
            const id = entry.item ?? entry.item_id;
            return gameTerm('item', id, data.items.get(id)?.name ?? id);
        });
        return titleSuffix[locale].smith + ': ' + heading + ' ' + ingredients.join(', ') + '.';
    }
    if (page.kind === 'item') {
        const item = data.items.get(page.id);
        const sources = itemSources(item);
        const details = item.description ? translateLabel(item.description) : '';
        const acquisition = sources ? t('catalog.acquisition') + ': ' + sources + '.' : '';
        return [heading, acquisition, details].filter(Boolean).join(' ');
    }
    if (page.kind === 'stat' || page.kind === 'bonus-source') {
        const summary = bonusPageDescription(page, locale);
        assert(summary, 'Missing localized bonus page description: ' + page.path + ' (' + locale + ')');
        return summary;
    }
    if (page.kind === 'guide') {
        const nodes = [...walk(parseFragment(guideContent(page, data)))];
        const paragraph = nodes.filter(node => node.tagName === 'p').map(node => contents(node).replace(/\s+/g, ' ').trim()).find(value => value.length >= 35);
        return heading + ' ' + (paragraph ?? t('home.intro'));
    }
    if (page.kind === 'tool') return heading + ' ' + toolDescription(page);
    if (page.kind !== 'section') {
        const { card, cat } = data.cardIndex[page.id];
        const drops = [...new Set(Object.values(card.modes).flatMap(mode => (mode.drops ?? [])
            .filter(drop => (drop.rollChance ?? drop.baseRate) > 0).map(drop => gameTerm('item', drop.item, data.items.get(drop.item)?.name ?? drop.item))))].slice(0, 4);
        return [heading, translateLabel(cat.label) + '.', t('about.cards.copy'), drops.length ? (ru ? 'Добыча: ' : 'Drops: ') + drops.join(', ') + '.' : ''].filter(Boolean).join(' ');
    }
    const copy = { about: 'home.intro', bonuses: 'about.bonus.copy', cards: 'about.cards.copy',
        catalog: 'catalog.acquisition', smith: 'about.smith.copy', tools: 'about.tools.copy' };
    if (page.id === 'about') return homeTitles[locale] + '. ' + t('home.intro');
    if (page.id === 'catalog') return ru ? 'Каталог предметов Evitania Online: источники получения, характеристики, рецепты и применение.'
        : 'Evitania Online item catalog: acquisition sources, stats, recipes and item usage.';
    if (page.id === 'mechanics') return ru
        ? 'Справочник игровых механик Evitania Online. Базовые характеристики, таланты, снаряжение, улучшения и их эффекты.'
        : 'Evitania Online game mechanics reference. Base stats, talents, equipment, upgrades and their effects.';
    if (page.id === 'bonuses') return ru
        ? 'Справочник бонусов Evitania Online. Источники характеристик персонажа и игровых механик. Расчёт максимально достижимых значений с учётом класса и выбранных условий.'
        : 'Evitania Online bonus reference. Sources of character stats and game mechanics bonuses. Calculate maximum values for your class and selected conditions.';
    return heading + ' ' + t(copy[page.id]);
}

export function siteIcon(catalog) {
    return new URL(catalog.byEntity.get('guide:about-game').icon, siteOrigin).pathname;
}

export function pageMetadata(page, data, catalog, locale) {
    setLocale(locale);
    const name = pageTitle(page, locale);
    const suffix = titleSuffix[locale][page.kind];
    const duplicateItem = page.kind === 'item' && catalog.pages.some(entry => entry !== page && entry.kind === 'item' && entry.names[locale] === name);
    const events = duplicateItem ? [...new Set([...catalogSourceGroups(data.items.get(page.id)).values()].flat()
        .flatMap(({ source }) => (source?.during ?? []).map(event => translateLabel(event.name))))] : [];
    const qualifiedName = events.length ? name + ' (' + events.join(', ') + ')' : name;
    const title = page.id === 'about' && page.kind === 'section' ? homeTitles[locale]
        : [qualifiedName, suffix, siteName].filter(Boolean).join(' | ');
    const summary = description(page, data, locale);
    const image = new URL(page.icon ?? siteIcon(catalog), siteOrigin).href;
    const home = catalog.byEntity.get('section:about');
    const parent = catalog.byEntity.get('section:' + (page.path.startsWith('/mechanics/') ? 'mechanics' : page.routeId));
    const category = page.sourceFilter ? catalog.byEntity.get('bonus-source:' + page.sourceType) : null;
    const trail = [...new Set([home, parent, category, page].filter(Boolean))].map(entry => [pageTitle(entry, locale), localizedPath(entry, locale)]);
    return { title, description: summary, image, trail };
}

function toolDescription(page) {
    const key = new URL(page.href, siteOrigin).searchParams.get('x');
    if (key === 'e') return t('home.engineering.calculatorNote');
    if (key === 'f') return t('home.fishing.offlineCopy');
    return t('home.tool.' + key);
}

function sourceName(source, data) {
    const item = data.items.get(source.item_id ?? source.id);
    return item ? gameTerm('item', item.id, item.name) : translateLabel(source.name ?? source.id);
}
function statLink(id, data, catalog, locale) {
    const stat = data.stats.get(id);
    return link(catalog.byEntity.get('stat:' + id), gameTerm('stat', id, stat?.label ?? id), locale);
}
function describeBonus(bonus, data, catalog, locale) {
    const label = statLink(bonus.bonus, data, catalog, locale);
    const value = typeof bonus.value === 'number' && Number.isFinite(bonus.value)
        ? formatVal(bonus.value, unitFor(data.bonuses.bonus_types, bonus.bonus, bonus.unit_type), bonus.unit_type, locale)
        : '';
    return label + (value ? ' ' + text(value) : '');
}
function itemLink(id, data, catalog, locale) {
    const item = data.items.get(id);
    return link(catalog.byEntity.get('item:' + id), gameTerm('item', id, item?.name ?? (id === 'exp' ? translateLabel('Experience') : id)), locale);
}
function cardPage(id, catalog) {
    return ['monster', 'resource', 'pond', 'card'].map(kind => catalog.byEntity.get(kind + ':' + id)).find(Boolean);
}

function quantityLabel(value, item, locale) {
    return item?.category === 'fish' ? formatFishQuantity(value, locale) : formatFixedNumber(value);
}
function usageContent(item, data, catalog, locale) {
    const usage = data.usage.get(item.id);
    const entries = [...(usage?.crafting ?? []), ...(usage?.other ?? [])];
    const notes = itemUsageDescriptions(item).flatMap(description => {
        const blocks = description.productionBlocks && entries.some(entry => entry.kind === 'production')
            ? description.productionBlocks : description.blocks;
        return blocks.map(block => {
            if (block.type === 'description') return `<p>${text(translateLabel(item.description))}</p>`;
            const parts = block.parts ?? [];
            return `<p>${parts.map(part => {
                if (part.inlineLink) {
                    const [before, after] = t(part.key).split('{link}');
                    const target = catalog.byLegacy.get(legacyKey(part.inlineLink.href));
                    return text(before) + link(target, t(part.inlineLink.label), locale) + text(after);
                }
                return text(t(part.key));
            }).join('')}</p>`;
        });
    });
    const targets = entries.filter(entry => entry.target && entry.target !== item.id).map(entry => {
        const label = itemLink(entry.target, data, catalog, locale);
        return label + (entry.quantity ? ' × ' + text(quantityLabel(entry.quantity, item, locale)) : '');
    });
    return notes.join('') + (targets.length ? list([...new Set(targets)]) : '');
}
function itemContent(page, data, catalog, locale) {
    const item = data.items.get(page.id);
    assert(item, 'Missing item: ' + page.id);
    const sources = [...catalogSourceGroups(item).values()].flat().map(({ source, modes, drop }) => {
        const name = source ? translateLabel(source.name ?? source.zone_name ?? source.id) : '';
        const card = drop && cardPage(drop.card.id, catalog);
        const guide = source?.type === 'engineer' ? catalog.byEntity.get('guide:engineer') : null;
        const label = drop ? link(card, gameTerm('card', drop.card.id, drop.name), locale) : link(guide, name, locale);
        const details = [sourceLocation(source, drop), source?.description && translateLabel(source.description),
            ...(source?.during ?? []).map(event => translateLabel(event.name)),
            modes.length ? t('catalog.difficulty', { modes: modes.map(mode => gameTerm('difficulty', mode)).join(', ') }) : ''].filter(Boolean);
        const recipes = (source?.recipes ?? []).flatMap(recipe => (recipe.ingredients ?? []).map(ingredient => {
            const id = typeof ingredient === 'string' ? ingredient : ingredient.item ?? ingredient.id;
            return id ? itemLink(id, data, catalog, locale) + (ingredient.quantity ? ' × ' + text(quantityLabel(ingredient.quantity, data.items.get(id), locale)) : '') : '';
        })).filter(Boolean);
        return label + (details.length ? ' ' + text(details.join(', ')) : '') + (recipes.length ? list(recipes) : '');
    });
    const recipe = data.smith.recipesByItemId[item.id];
    const ingredients = ((page.kind === 'smith' ? recipe.ingredients : data.production.get(item.id)) ?? recipe?.ingredients ?? []).map(entry => {
        const id = entry.item ?? entry.item_id;
        return itemLink(id, data, catalog, locale) + ' × ' + text(quantityLabel(entry.quantity, data.items.get(id), locale));
    });
    const stats = (data.sourcesByItem.get(item.id) ?? [])
        .flatMap(source => source.bonuses.map(bonus => describeBonus(bonus, data, catalog, locale)));
    return (page.icon ? `<img class="ui-guide-sprite" src="${text(page.icon)}" alt="">` : '') +
        (item.description ? `<p>${text(translateLabel(item.description))}</p>` : '') +
        block(t('catalog.characteristics'), stats.length ? list([...new Set(stats)]) : '') +
        block(t('catalog.acquisition'), sources.length ? list(sources) : '') +
        block(t('catalog.recipe'), ingredients.length ? list(ingredients) : '') +
        block(t('catalog.usedIn'), usageContent(item, data, catalog, locale));
}
function bonusSourceEntries(page, data) {
    return data.sources.filter(source => source.type === page.sourceType && (!page.sourceFilter ||
        (source[page.sourceFilter.mode] ?? null) === page.sourceFilter.section));
}
function bonusSourceContent(page, data, catalog, locale) {
    const rows = bonusSourceEntries(page, data).map(source => {
        const item = data.items.get(source.item_id ?? source.id);
        const name = item ? itemLink(item.id, data, catalog, locale) : text(sourceName(source, data));
        const bonuses = source.bonuses.map(bonus => describeBonus(bonus, data, catalog, locale));
        return name + (bonuses.length ? list([...new Set(bonuses)]) : '');
    });
    return block(t('about.bonus.title'), list(rows));
}
function bonusContent(page, data, catalog, locale) {
    const rows = (data.entriesByBonus.get(page.id) ?? []).map(({ source, bonus }) => {
        const item = data.items.get(source.item_id ?? source.id);
        const name = sourceName(source, data);
        const label = item ? itemLink(item.id, data, catalog, locale) : text(name);
        const value = typeof bonus.value === 'number' && Number.isFinite(bonus.value)
            ? formatVal(bonus.value, unitFor(data.bonuses.bonus_types, bonus.bonus, bonus.unit_type), bonus.unit_type, locale) : '';
        return label + (value ? ' ' + text(value) : '');
    });
    return block(t('about.bonus.title'), list([...new Set(rows)]));
}
function cardContent(page, data, catalog, locale) {
    const { card, cat } = data.cardIndex[page.id];
    const pond = data.cards.fishing?.ponds?.[card.id];
    const sections = data.cards.modes.filter(mode => card.modes[mode.id]).map(mode => {
        const entry = card.modes[mode.id];
        const stats = resolveCardField('stats', entry, card, cat, mode.id) ?? {};
        const statsRows = data.cards.statDefs.filter(stat => stats[stat.key] != null)
            .map(stat => text(translateLabel(stat.label)) + ' ' + text(stats[stat.key]));
        const footer = resolveCardFooter(entry, card, cat, mode.id)
            .map(row => itemLink(row.item, data, catalog, locale) + ' ' + text(row.value));
        const drops = pond ? fishingDropRows(data.cards.fishing.settings, pond, card.item_id, entry.drops ?? []) : entry.drops ?? [];
        const dropRows = drops.filter(drop => (drop.rollChance ?? drop.baseRate) > 0)
            .map(drop => itemLink(drop.item, data, catalog, locale) + ' ' + text(formatDropRate(drop.rollChance ?? drop.baseRate)));
        return block(gameTerm('difficulty', mode.id, mode.label), (statsRows.length ? list(statsRows) : '') +
            (footer.length ? list(footer) : '') + (dropRows.length ? `<h3>${text(t('cards.baseDropChances'))}</h3>${list(dropRows)}` : ''));
    });
    return itemLink(card.item_id, data, catalog, locale) + sections.join('');
}
function guideContent(page, data) {
    const definitions = data.bonuses.bonus_types;
    const guideId = page.guideId ?? page.id;
    const guide = homepageDetails[guideId];
    const trigger = data.guides.get(guideId);
    const bonusRows = trigger?.bonusSource ? data.files.find(file => file.type === trigger.bonusSource)?.bonuses
        .flatMap(group => group.bonuses) : undefined;
    const sections = homepageGuideSections[guideId]?.slice(page.sectionIndex ?? 0, (page.sectionIndex ?? 0) + 1);
    return sections ? sections.map(section => `<section class="ui-guide-stack">${term(section.title) === term(guide.title) ? '' : `<h2>${text(term(section.title))}</h2>`}${renderHomepageDetailMarkup(section, definitions, false, bonusRows)}</section>`).join('')
        : renderHomepageDetailMarkup(guide, definitions, false, bonusRows);
}
function sectionContent(page, data, catalog, locale) {
    if (page.id === 'about') return renderAboutSectionMarkup(data.bonuses.bonus_types, data.buildDate);
    const entries = catalog.pages.filter(entry => {
        if (entry.kind === 'section') return false;
        if (page.id === 'mechanics') return entry.kind === 'bonus-source';
        if (page.id === 'bonuses') return entry.kind === 'stat';
        return entry.routeId === page.routeId;
    });
    const rows = entries.map(entry => {
        const name = pageTitle(entry, locale);
        const icon = entry.kind === 'item' && entry.icon
            ? `<img class="catalog-item-icon" src="${text(entry.icon)}" alt="${text(name)}" loading="lazy">`
            : '';
        return icon + link(entry, name, locale);
    });
    return article(pageTitle(page, locale), block(pageTitle(page, locale), list(rows)));
}
function renderContent(page, data, catalog, locale) {
    if (page.kind === 'section') return sectionContent(page, data, catalog, locale);
    const renderers = { smith: itemContent, item: itemContent, stat: bonusContent, 'bonus-source': bonusSourceContent, guide: guideContent, tool: () => `<p>${text(toolDescription(page))}</p>` };
    return article(pageTitle(page, locale), (renderers[page.kind] ?? cardContent)(page, data, catalog, locale));
}

function localizeAndLink(doc, catalog, locale, prefix) {
    for (const node of walk(doc)) {
        if (!node.attrs) continue;
        // The shared renderer already fills parametric labels. Complete only the
        // empty labels that the browser normally fills when mounting.
        const key = attr(node, 'data-i18n');
        const message = key ? homepageMessage(key) : undefined;
        if (message !== undefined && message !== null) replaceChildren(node, text(message));
        else if (key && !contents(node).trim()) replaceChildren(node, text(term(key)));
        const hourly = attr(node, 'data-home-hourly-value');
        if (hourly !== undefined) replaceChildren(node, text(t('home.engineering.hourly', { value: hourly })));
        const day = attr(node, 'data-home-hunter-day');
        if (day !== undefined) replaceChildren(node, text(t('home.hunter.day', { day })));
        if (node.tagName === 'option' && attr(node, 'value') === locale) setAttr(node, 'selected', '');
        for (const name of ['title', 'placeholder', 'aria-label']) {
            const label = attr(node, 'data-i18n-' + name);
            if (label) setAttr(node, name, term(label));
        }
        const detail = attr(node, 'data-home-detail');
        if (detail && node.tagName === 'button') {
            const page = catalog.byEntity.get('guide:' + detail);
            if (page) {
                node.tagName = node.nodeName = 'a';
                node.attrs = node.attrs.filter(entry => !['type', 'aria-haspopup', 'aria-expanded'].includes(entry.name));
                setAttr(node, 'href', localizedPath(page, locale));
            }
        }
        const href = attr(node, 'href');
        if (node.tagName !== 'a' || !href?.startsWith('/')) continue;
        const published = publishedLinkHref(href, prefix, catalog.registry);
        if (published !== href) setAttr(node, 'href', published);
    }
}

export function renderPage(template, page, data, catalog, prefix, preparedMetadata) {
    const locale = prefix || 'en';
    setLocale(locale);
    const { title, description: summary, image, trail } = preparedMetadata ?? pageMetadata(page, data, catalog, locale);
    const path = localizedPath(page, prefix);
    const canonical = siteOrigin + path;
    const schema = structuredPageData(siteOrigin, locale, path, title, summary, trail.map(([name, href]) => [name, prefix ? href : unprefixedPath(href)]));
    const doc = parse(template);
    const nodes = [...walk(doc)];
    const html = nodes.find(node => node.tagName === 'html');
    const head = nodes.find(node => node.tagName === 'head');
    const titleNode = nodes.find(node => node.tagName === 'title');
    const root = nodes.find(node => attr(node, 'id') === 'shell-root');
    assert(html && head && titleNode && root, 'Invalid application HTML template');
    setAttr(html, 'lang', locale);
    if (data.buildDate) setAttr(html, 'data-build-date', data.buildDate);
    replaceChildren(titleNode, text(title));
    root.attrs = root.attrs.filter(entry => entry.name !== 'data-shell-cloak');
    setAttr(root, 'data-page-rendered', '');
    setAttr(root, 'data-page-path', path);
    setAttr(root, 'data-page-href', page.href);
    setAttr(root, 'data-page-title', title);
    replaceChildren(root, renderShellLayoutMarkup(pageTitle(page, locale)));
    const host = [...walk(root)].find(node => attr(node, 'id') === 'shell-route-host');
    replaceChildren(host, renderContent(page, data, catalog, locale));
    localizeAndLink(root, catalog, locale, prefix);
    const alternates = [...siteLocales.map(language => `<link rel="alternate" hreflang="${language}" href="${siteOrigin + localizedPath(page, language)}">`),
        `<link rel="alternate" hreflang="x-default" href="${siteOrigin + page.path}">`].join('\n');
    const metadata = `<meta name="description" content="${text(summary)}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="canonical" href="${canonical}">${alternates}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${siteName}">
<meta property="og:title" content="${text(title)}">
<meta property="og:description" content="${text(summary)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${text(image)}">
<meta property="og:locale" content="${locale === 'ru' ? 'ru_RU' : 'en_US'}">
<meta property="og:locale:alternate" content="${locale === 'ru' ? 'en_US' : 'ru_RU'}">
<script id="page-structured-data" type="application/ld+json">${schema}</script>`;
    for (const child of parseFragment(metadata).childNodes) { child.parentNode = head; head.childNodes.push(child); }
    const routeStyle = getShellRouteStyleHref(page.routeId);
    if (routeStyle && !nodes.some(node => attr(node, 'id') === 'shell-route-style')) {
        const child = parseFragment(`<link id="shell-route-style" rel="stylesheet" href="${routeStyle}">`).childNodes[0];
        child.parentNode = head; head.childNodes.push(child);
    }
    return serialize(doc) + '\n';
}

export function structuredPageData(origin, locale, path, title, description, trail) {
    const canonical = origin + path;
    const website = { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: 'Evitania Online', inLanguage: ['en', 'ru'] };
    const webpage = { '@type': 'WebPage', '@id': canonical + '#webpage', url: canonical, name: title, description,
        inLanguage: locale, isPartOf: { '@id': website['@id'] } };
    const graph = [website, webpage];
    if (trail.length > 1) {
        const breadcrumb = { '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumb',
            itemListElement: trail.map(([name, href], index) => ({ '@type': 'ListItem', position: index + 1,
                name, item: origin + href })) };
        webpage.breadcrumb = { '@id': breadcrumb['@id'] };
        graph.push(breadcrumb);
    }
    return encodeCompact({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
}
