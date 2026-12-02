export const GLOBAL_SEARCH_MIN_LENGTH = 2;

export function countSearchCharacters(value) {
    return value.match(/[\p{L}\p{N}\p{S}]/gu)?.length ?? 0;
}

export function isShortSearchQuery(value) {
    return countSearchCharacters(value) === GLOBAL_SEARCH_MIN_LENGTH;
}

export function normalizeSearchText(value) {
    return value.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
        .normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
        .replace(/[\p{P}\p{Z}\s]+/gu, ' ').trim();
}
