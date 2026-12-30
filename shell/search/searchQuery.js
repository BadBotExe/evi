import { attackSynonyms, statAbbreviations, searchFold } from '../../i18n/search-ru.js';
export { attackSynonyms };
export const GLOBAL_SEARCH_MIN_LENGTH = 2;



const abbreviationPattern = new RegExp(
    String.raw`(?<![\p{L}\p{M}\p{N}])(?:${[...statAbbreviations.keys()].join('|')})(?![\p{L}\p{M}\p{N}])`, 'gu'
);

export function expandSearchAbbreviations(text) {
    const name = normalizeSearchText(text);
    const matches = [...name.matchAll(abbreviationPattern)];
    if (!matches.length) return [];

    // Expand compound labels together, then vary one abbreviation at a time.
    const expanded = name.replace(abbreviationPattern, key => statAbbreviations.get(key)[0]);
    const aliases = new Set([expanded]);
    for (const match of matches) {
        const [key] = match;
        const [, ...alternatives] = statAbbreviations.get(key);
        for (const full of alternatives) {
            aliases.add(name.replace(abbreviationPattern, (word, offset) =>
                offset === match.index ? full : statAbbreviations.get(word)[0]));
        }
    }
    return [...aliases];
}

export function countSearchCharacters(value) {
    return value.match(/[\p{L}\p{N}\p{S}]/gu)?.length ?? 0;
}

export function isShortSearchQuery(value) {
    return countSearchCharacters(value) === GLOBAL_SEARCH_MIN_LENGTH;
}

export function normalizeSearchText(value) {
    return value.normalize('NFKC').toLowerCase().replaceAll(...searchFold)
        .normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
        .replace(/[\p{P}\p{Z}\s]+/gu, ' ').trim();
}
