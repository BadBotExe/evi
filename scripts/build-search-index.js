import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, openSync, closeSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCardIndex } from '../cards/app/cardDataModel.js';
import { decodeCardsRouteState, resolveCardsRouteState, serializeCardsRouteState } from '../cards/app/urlState.js';
import { gameTerm, setLocale, t, translateLabel } from '../i18n/locale.js';
import { localeState } from '../i18n/localeState.js';
import { catalogHref, catalogRouteKeys, parseCatalogSearch } from '../items/catalog.js';
import { TOP_LEVEL_ROUTES } from '../shell/routing/routeResolver.js';
import { homepageDetailHref, homepageDetailKeys, homepageDetails, homepageGoals, homepageSections } from '../shell/routes/homepageContent.js';
import { buildSmithData } from '../smith/app/dataLoader.js';
import { decodeSmithRouteState, resolveSmithRouteState, serializeSmithRouteState } from '../smith/app/urlState.js';
import { publicCalculatorEntries } from '../tools/app/calculatorEntries.js';
import { resolveToolsRouteState } from '../tools/app/urlState.js';

const root = new URL('../', import.meta.url);
const origin = 'https://evitania.local';
const version = 1;
const kinds = ['item', 'stat', 'monster', 'resource', 'pond', 'card', 'guide', 'tool'];
const locationTypes = new Set(['zone', 'boss', 'vein', 'tree', 'fishing']);
const payloadName = /^index\.[0-9a-f]{64}\.json$/;

function readData(path) {
    return JSON.parse(readFileSync(new URL(path, root), 'utf8'));
}

function uniqueBy(entries, field, context) {
    const index = new Map();
    for (const entry of entries) {
        const value = entry[field];
        assert(typeof value === 'string' && value.trim(), context + ' is missing ' + field);
        assert(!index.has(value), 'Duplicate ' + context + ' ' + field + ': ' + value);
        index.set(value, entry);
    }
    return index;
}

function assetPath(value, base) {
    if (!value) return null;
    const url = new URL(value, origin + base);
    assert.equal(url.origin, origin, 'Expected a local artwork reference');
    return url.pathname + url.search;
}

function terms(render) {
    const original = localeState.current;
    try {
        return ['en', 'ru'].map(locale => {
            setLocale(locale);
            return render();
        });
    } finally {
        setLocale(original);
    }
}

function localizedTitle(key) {
    const [group, id] = key.split(':');
    return id === undefined ? t(key, {}, '') : gameTerm(group, id, '');
}

const searchSynonyms = [
    {
        terms: ['AFK', 'Offline', 'АФК', 'офлайн'],
        pattern: /(?<![\p{L}\p{M}\p{N}])(?:afk|offline|афк|офлайн)(?![\p{L}\p{M}\p{N}])/giu
    },
    {
        terms: ['ATK', 'Attack', 'АТК', 'атака'],
        pattern: /(?<![\p{L}\p{M}\p{N}])(?:atk|attack|атк|атака)(?![\p{L}\p{M}\p{N}])/giu
    },
    {
        terms: ['Curio', 'Curios', 'курио', 'диковинка', 'диковинки', 'диковинок'],
        pattern: /(?<![\p{L}\p{M}\p{N}])(?:curios?|курио|диковинк[аи]|диковинок)(?![\p{L}\p{M}\p{N}])/giu
    }
];

// Version 1 tuple: kind index, source ID, English, Russian, URL, artwork, aliases, metadata.
function record(kind, id, names, href, icon = null, aliases = [], metadata = null) {
    const [en, ru] = names;
    for (const name of names) {
        assert(typeof name === 'string' && name.trim(), 'Missing localized name for ' + kind + ':' + id);
    }
    const synonyms = names.flatMap(name => searchSynonyms.flatMap(({ terms, pattern }) =>
        terms.map(term => name.replace(pattern, term))));
    const uniqueAliases = [...new Set([...aliases, ...synonyms].filter(alias => alias && !names.includes(alias)))];
    return [kinds.indexOf(kind), id, en, ru === en ? null : ru, href, icon,
        uniqueAliases.length ? uniqueAliases : null, metadata];
}

function smithDestinations(rawSmith, items, bonuses) {
    const data = buildSmithData(rawSmith, items, null, bonuses);
    const destinations = new Map();
    for (const tab of data.tabs) {
        for (const id of tab.item_ids) {
            if (!Object.hasOwn(data.recipesByItemId, id)) continue;
            const params = serializeSmithRouteState({ act: tab.id, item: id }, { data });
            const decoded = decodeSmithRouteState(resolveSmithRouteState(params.toString()), { data });
            assert.equal(decoded.act, tab.id);
            assert.equal(decoded.item, id);
            const href = TOP_LEVEL_ROUTES.smith + '?' + params;
            const alternatives = destinations.get(id) ?? [];
            if (!alternatives.includes(href)) alternatives.push(href);
            destinations.set(id, alternatives);
        }
    }
    for (const id of Object.keys(data.recipesByItemId)) {
        assert(destinations.has(id), 'Smithing recipe has no tab destination: ' + id);
    }
    return destinations;
}

function itemRecords(items, bonuses, smith) {
    uniqueBy(items, 'id', 'item');
    uniqueBy(items, 'key', 'item');
    const { keyById, idByKey } = catalogRouteKeys(items);
    const destinations = smithDestinations(smith, items, bonuses);
    return items.map(item => {
        const href = catalogHref([item.id], keyById);
        assert.deepEqual(parseCatalogSearch(new URL(href, origin).search, idByKey).ids, [item.id]);
        const names = terms(() => gameTerm('item', item.id, translateLabel(item.name)));
        const smithLinks = destinations.get(item.id);
        return record('item', item.id, names, href, assetPath(item.icon ?? item.image, '/items/'),
            [item.name], smithLinks ? { smith: smithLinks } : null);
    });
}

function statRecords(stats) {
    uniqueBy(stats, 'id', 'stat');
    const counts = new Map();
    for (const { key } of stats) {
        if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return stats.map(stat => {
        const routeValue = counts.get(stat.key) === 1 ? stat.key : stat.id;
        const href = TOP_LEVEL_ROUTES.bonuses + '?' + new URLSearchParams({ b: routeValue });
        const value = new URL(href, origin).searchParams.get('b');
        // BonusUrlState resolves a short key before falling back to the full ID.
        assert.equal(stats.find(entry => entry.key === value)?.id ?? value, stat.id);
        return record('stat', stat.id, terms(() => gameTerm('stat', stat.id, translateLabel(stat.label))),
            href, null, terms(() => translateLabel(stat.label)));
    });
}

function cardKind(category, source) {
    if (category === 'modes') return 'card';
    if (source?.type === 'fishing') return 'pond';
    if (source?.type === 'tree' || source?.type === 'vein') return 'resource';
    return 'monster';
}

function cardRecords(data, items, sources) {
    const itemsById = uniqueBy(items, 'id', 'item');
    const locations = uniqueBy(sources.filter(source => locationTypes.has(source.type)), 'id', 'location');
    const cards = data.categories.flatMap(category => category.cards);
    uniqueBy(cards, 'id', 'card');
    uniqueBy(cards.filter(card => !card.placeholder), 'key', 'card');
    const cardIndex = buildCardIndex(data);
    const options = { data, cardIndex };

    return cards.filter(card => !card.placeholder).map(card => {
        const category = cardIndex[card.id].cat.id;
        const item = itemsById.get(card.item_id);
        assert(item, 'No catalog item for card ' + card.id);
        const sourcesForCard = (item.source_refs ?? [])
            .map(ref => locations.get(typeof ref === 'string' ? ref : ref.ref))
            .filter(Boolean);
        if (category !== 'modes') {
            assert(sourcesForCard.length >= 1, 'No verified location for card ' + card.id);
        }
        const source = sourcesForCard[0];
        const mode = data.modes.find(entry => Object.hasOwn(card.modes, entry.id))?.id;
        assert(mode, 'Card without a supported mode: ' + card.id);
        const routeMode = mode === data.modes[0].id ? '' : mode;
        const params = serializeCardsRouteState({ card: card.id, mode: routeMode }, options);
        const decoded = decodeCardsRouteState(resolveCardsRouteState(params.toString()), options);
        assert.equal(decoded.card, card.id);
        assert.equal(decoded.mode, routeMode);

        const aliases = sourcesForCard.flatMap(location => [location.name, location.zone_name]
            .filter(Boolean).flatMap(name => terms(() => translateLabel(name))));
        const names = terms(() => gameTerm('card', card.id, card.name ?? ''));
        if (card.short_name) aliases.push(...names.map(name => name.split(',')[0]));
        const metadata = { itemId: item.id };
        if (source) metadata.sourceIds = [...new Set(sourcesForCard.map(location => location.id))];
        if (source?.act != null) metadata.act = source.act;
        if (source?.zone != null) metadata.zone = source.zone;
        if (card.thumb_x != null) metadata.thumbX = card.thumb_x;
        return record(cardKind(category, source), card.id, names, TOP_LEVEL_ROUTES.cards + '?' + params,
            assetPath(card.image_thumb ?? card.image_card, '/cards/'), [...aliases, card.name, card.short_name], metadata);
    });
}

function guideRecords(classes) {
    const triggers = [...homepageSections.flatMap(section => section.cards), ...homepageGoals];
    const triggerByDetail = uniqueBy(triggers.filter(trigger => trigger.detail), 'detail', 'guide trigger');
    assert.equal(new Set(Object.values(homepageDetailKeys)).size, Object.keys(homepageDetailKeys).length);
    return Object.entries(homepageDetails).map(([id, detail]) => {
        assert(Object.hasOwn(homepageDetailKeys, id), 'Guide has no route key: ' + id);
        const trigger = triggerByDetail.get(id);
        assert(trigger, 'Guide has no homepage trigger: ' + id);
        const names = terms(() => localizedTitle(detail.title));
        const aliases = terms(() => localizedTitle(trigger.label));
        if (id === 'classes-talents') {
            aliases.push(...classes.flatMap(({ label }) => terms(() => translateLabel(label))));
        }
        return record('guide', id, names, homepageDetailHref(id), assetPath(trigger.icon?.[2], '/'), aliases);
    });
}

function mechanicRecords(types) {
    const mechanic = types.lone_wolf;
    assert(mechanic?.key && mechanic.label, 'Missing Lone Wolf bonus type');
    const params = new URLSearchParams({ v: 'i', iy: mechanic.key });
    return [record('guide', 'lone_wolf', terms(() => translateLabel(mechanic.label)),
        TOP_LEVEL_ROUTES.bonuses + '?' + params)];
}

function toolRecords() {
    uniqueBy(publicCalculatorEntries, 'id', 'tool');
    uniqueBy(publicCalculatorEntries, 'key', 'tool');
    return publicCalculatorEntries.map(tool => {
        const href = TOP_LEVEL_ROUTES.tools + '?' + new URLSearchParams({ x: tool.key });
        assert.equal(resolveToolsRouteState(new URL(href, origin).search).calc, tool.key);
        const aliases = tool.id === 'afk-combat' ? terms(() => t('search.home.afkCombat')) : [];
        return record('tool', tool.id, terms(() => translateLabel(tool.label)), href, null, aliases);
    });
}

export function buildSearchIndex() {
    const items = readData('items/items.json');
    const bonuses = readData('bonuses/bonuses.json');
    const records = [
        ...itemRecords(items, bonuses, readData('smith/smith.json')),
        ...statRecords(bonuses.bonus_types),
        ...cardRecords(readData('cards/cards.json'), items, readData('items/item-sources.json').sources),
        ...guideRecords(bonuses.classes),
        ...mechanicRecords(bonuses.types),
        ...toolRecords()
    ];
    records.sort((left, right) => left[0] - right[0] || Number(left[1] > right[1]) - Number(left[1] < right[1]));
    return { v: version, kinds, records };
}

// The repository has no compact serializer suitable for this schema.
const escapes = { '"': '\\"', '\\': '\\\\' };

function encodeCompact(value) {
    if (typeof value === 'string') {
        return '"' + value.replace(/["\\\u0000-\u001f\ud800-\udfff]/gu,
            char => escapes[char] ?? '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
    }
    if (value === null || Number.isFinite(value)) return String(value);
    if (Array.isArray(value)) return '[' + value.map(encodeCompact).join(',') + ']';
    return '{' + Object.entries(value).map(([key, entry]) => encodeCompact(key) + ':' + encodeCompact(entry)).join(',') + '}';
}

export function serializeSearchIndex(index = buildSearchIndex()) {
    // Keep fingerprinted bytes identical across Git line-ending settings.
    const payload = encodeCompact(index);
    const hash = createHash('sha256').update(payload, 'utf8').digest('hex');
    const filename = 'index.' + hash + '.json';
    return { filename, payload, manifest: encodeCompact({ v: index.v, file: filename }) };
}

function publishFile(directory, name, content) {
    const temporary = join(directory, '.' + randomUUID() + '.tmp');
    writeFileSync(temporary, content, { encoding: 'utf8', flag: 'wx' });
    try {
        renameSync(temporary, join(directory, name));
    } catch (error) {
        unlinkSync(temporary);
        throw error;
    }
}

export function publishSearchIndex(directory, artifact = serializeSearchIndex()) {
    mkdirSync(directory, { recursive: true });
    const lockPath = join(directory, '.publish.lock');
    const lock = openSync(lockPath, 'wx');
    try {
        assert(payloadName.test(artifact.filename), 'Invalid search payload filename');
        assert.equal(JSON.parse(artifact.manifest).file, artifact.filename);
        publishFile(directory, artifact.filename, artifact.payload);
        publishFile(directory, 'manifest.json', artifact.manifest);
        for (const entry of readdirSync(directory, { withFileTypes: true, encoding: 'utf8' })) {
            if (entry.isFile() && payloadName.test(entry.name) && entry.name !== artifact.filename) {
                unlinkSync(join(directory, entry.name));
            }
        }
    } finally {
        closeSync(lock);
        unlinkSync(lockPath);
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const index = buildSearchIndex();
    const artifact = serializeSearchIndex(index);
    publishSearchIndex(fileURLToPath(new URL('generated/search/', root)), artifact);
    console.log('Generated ' + index.records.length + ' search records in ' + artifact.filename);
}
