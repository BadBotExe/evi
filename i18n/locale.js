import en from './ui-en.js?v=9862a9ac80';
import ru from './ui-ru.js?v=d7a179bf76';
import gameEn from './game-en.js?v=db2edad2ae';
import gameRu from './game-ru.js?v=76e8a2b500';
import sectionRu, { petDisplayNames } from './section-ru.js?v=18ff3c55db';
import { localeState } from './localeState.js?v=4b16b5aec1';

function classGuideTerms(messages) {
    const keys = ['beginner', 'strength', 'dexterity', 'intelligence'];
    return Object.fromEntries(keys.map(key => [key, messages[`home.classes.${key}`]]));
}

const catalog = {
    en: {
        label: 'English', messages: en,
        game: { ...gameEn, classGuide: classGuideTerms(en), mechanic: { hunter: en['home.hunter'], bonfire: en['home.bonfire'], gem_shop: 'Gem Shop' } }
    },
    ru: {
        label: 'Русский', messages: ru, sectionLabels: sectionRu, petDisplayNames,
        game: { ...gameRu, classGuide: classGuideTerms(ru), mechanic: { hunter: ru['home.hunter'], bonfire: ru['home.bonfire'], gem_shop: sectionRu['Gem Shop'] } }
    }
};
export const SITE_LOCALES = Object.freeze(
    Object.fromEntries(Object.entries(catalog).map(([id, entry]) => [id, entry.label]))
);

function displayLabels(entry) {
    if (entry === catalog.en) return new Map();
    return new Map([
        ...Object.entries(en)
            .filter(([key]) => !key.startsWith('bonuses.itemNav.'))
            .map(([key, value]) => [value, entry.messages[key]]),
        ...Object.entries(entry.sectionLabels ?? {}),
        ...Object.entries(entry.game.display ?? {}),
        ...Object.entries(entry.petDisplayNames ?? {}),
        ...Object.entries(gameEn.nav).map(([id, value]) => [value, entry.game.nav[id]])
    ]);
}

const displayLabelsByLocale = Object.fromEntries(
    Object.entries(catalog).map(([id, entry]) => [id, displayLabels(entry)])
);
const knownDisplayLabels = new Set(Object.values(displayLabelsByLocale).flatMap(labels => [...labels.keys()]));
const numberedLabel = /^(Node|Nodes|Tier|Tiers|Level|Levels|Lvl|Act|Purchase|Points added) ([0-9]+(?:-[0-9]+)?)$/;
const durationLabel = /^(.+) \((\d+) hours\)$/;
const combinedLabel = / \u00d7 /;
const sourceLabels = [
    [/^(\d+)h (\d+)m (\d+)s$/, '{0}h {1}m {2}s'],
    [/^(\d+)m (\d+)s$/, '{0}m {1}s'],
    [/^(\d+(?:\.\d+)?)s$/, '{0}s'],
    [/^Totals grouped by (.+) levels\.$/, 'Totals grouped by {0} levels.'],
    [/^(\d+) \((\d+) main \+ (\d+) additional\)$/, '{0} ({1} main + {2} additional)'],
    [/^(\d+) perks per cat at every rarity\. Levels increase Base Power\. Base training rate (.+) XP\/h\. Housing upgrades and the XP perk increase this rate\.$/, '{0} perks per cat at every rarity. Levels increase Base Power. Base training rate {1} XP/h. Housing upgrades and the XP perk increase this rate.'],
    [/^Act (\d+) Zone (\d+) \((.+)\)$/, 'Act {0} Zone {1} ({2})'],
    [/^Act (\d+) Zones ([\d, -]+) \((.+)\)$/, 'Act {0} Zones {1} ({2})'],
    [/^Act (\d+) Zone (\d+)$/, 'Act {0} Zone {1}'],
    [/^Act (\d+) Zones (\d+-\d+)$/, 'Act {0} Zones {1}'],
    [/^Act (\d+) (Town Shop|Smith|Egg|All Zones|All Zones \(with bosses\)|All Bosses)$/, 'Act {0} {1}'],
    [/^(.+) \(Act (\d+) Boss\)$/, '{0} (Act {1} Boss)'],
    [/^(.+) Event (\d{4}) \(Part (\d+)\)$/, '{0} Event {1} (Part {2})'],
    [/^(.+) Event (\d{4})$/, '{0} Event {1}'],
    [/^Monthly Rewards (\w+) (\d{4})$/, 'Monthly Rewards {0} {1}'],
    [/^(Timeline|Sand) T(\d+)$/, '{0} T{1}'],
    [/^(Timeline|Sand) T(\d+), already built$/, '{0} T{1}, already built'],
    [/^free now: (\d+)$/, 'free now: {0}'],
    [/^Spawn (\d+) × ([A-Z]+1)$/, 'Spawn {0} × {1}'],
    [/^Merge (.+) \((\d+) times\)$/, 'Merge {0} ({1} times)'],
    [/^Merge (.+)$/, 'Merge {0}'],
    [/^Decrease: (.+)$/, 'Decrease: {0}'],
    [/^Increase: (.+)$/, 'Increase: {0}'],
    [/^Board, (\d+) of (\d+) cells occupied$/, 'Board, {0} of {1} cells occupied'],
    [/^Show exact quantity for (.+)$/, 'Show exact quantity for {0}'],
    [/^Show exact (.+) value for (.+)$/, 'Show exact {0} value for {1}']
];

export function hasDisplayLabel(source) {
    return typeof source === 'string' && Boolean(source.trim()) && knownDisplayLabels.has(source);
}

export function translateLabel(source, values = []) {
    if (typeof source !== 'string' || !source.trim()) return source;
    const labels = displayLabelsByLocale[localeState.current];
    if (!labels.size) return values.length ? interpolate(source, values) : source;
    const direct = labels.get(source.trim());
    if (direct !== undefined) return values.length ? interpolate(direct, values.map(value => translateLabel(value))) : direct;
    const hourly = /^(.+?)(?: \(per hour\)| \/ Hour)$/i.exec(source);
    if (hourly) {
        const label = labels.get(`${hourly[1]} / Hour`);
        if (label !== undefined) return label;
        if (labels.has(hourly[1])) return translateLabel('{0} / Hour', [hourly[1]]);
    }
    const modeSuffix = /^(.*) \[([\w, ]+)\]$/.exec(source);
    if (modeSuffix) {
        const modes = modeSuffix[2].split(', ').map(mode => translateLabel(mode));
        return `${translateLabel(modeSuffix[1])} [${modes.join(', ')}]`;
    }
    const during = /^(.+) during (.+)$/.exec(source);
    if (during) {
        const events = during[2].split(', ').map(event => translateLabel(event));
        return interpolate(labels.get('{0} during {1}'), [translateLabel(during[1]), events.join('; ')]);
    }
    const numbered = numberedLabel.exec(source);
    if (numbered) return interpolate(labels.get(`${numbered[1]} {0}`) ?? `${numbered[1]} {0}`, [numbered[2]]);
    const duration = durationLabel.exec(source);
    if (duration) return interpolate(labels.get('{0} ({1} hours)') ?? '{0} ({1} hours)', [
        translateLabel(duration[1]),
        duration[2]
    ]);
    if (combinedLabel.test(source)) {
        return source.split(/( \u00d7 )/).map((part, index) => index % 2 ? part : translateLabel(part)).join('');
    }
    for (const [pattern, key] of sourceLabels) {
        const match = pattern.exec(source);
        if (match && labels.has(key)) return translateLabel(key, match.slice(1));
    }
    const qualifiedResource = /^(.+ (?:Vein|Tree)) \((.+)\)$/.exec(source);
    if (qualifiedResource) return `${translateLabel(qualifiedResource[1])} (${translateLabel(qualifiedResource[2])})`;
    if (source.includes(' - ')) return source.split(' - ').map(part => translateLabel(part)).join(' - ');
    return source;
}

function interpolate(label, values) {
    return label.replace(/\{(\d+)\}/g, (_, index) => values[index] ?? '');
}

export function setLocale(next) {
    if (!Object.hasOwn(catalog, next) || next === localeState.current) return;
    localeState.current = next;
    localeState.listeners.forEach(listener => listener(next));
}

export function onLocaleChange(listener) {
    localeState.listeners.add(listener);
    return () => localeState.listeners.delete(listener);
}

export function t(key, params = {}, fallback = key) {
    const message = catalog[localeState.current].messages[key] ?? en[key] ?? fallback;
    return message.replace(/\{(\w+)\}/g, (token, name) => params[name] ?? token);
}

export function gameTerm(group, id, fallback = id) {
    return catalog[localeState.current].game[group]?.[id] || gameEn[group]?.[id] || fallback;
}

export function domMessage(key, fallback) {
    const [group, id] = key.split(':');
    return id === undefined ? t(key, {}, fallback) : gameTerm(group, id, fallback);
}

export function translateMarkup(root) {
    for (const node of root.querySelectorAll('[data-i18n]')) {
        node.textContent = domMessage(node.dataset.i18n, node.textContent || undefined);
    }
    for (const attr of ['title', 'placeholder', 'aria-label']) {
        for (const node of root.querySelectorAll(`[data-i18n-${attr}]`)) {
            node.setAttribute(attr, domMessage(node.getAttribute(`data-i18n-${attr}`), node.getAttribute(attr) || undefined));
        }
    }
}
