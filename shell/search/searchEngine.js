export const SEARCH_INDEX_VERSION = 1;

const MIN_FUZZY_TOKEN_LENGTH = 4;
const MATCH = Object.freeze({ name: 0, alias: 1, prefix: 2, substring: 3, fuzzy: 4 });

function normalizeSearchText(value) {
    return value.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
        .replace(/[\p{P}\p{Z}\s]+/gu, ' ').trim();
}

function normalizedFields(values) {
    return [...new Set(values.filter(Boolean).map(normalizeSearchText).filter(Boolean))];
}

function decodeRecords(index) {
    if (index?.v !== SEARCH_INDEX_VERSION || !Array.isArray(index.kinds) || !Array.isArray(index.records)) {
        throw new Error('Unsupported search index schema');
    }

    const records = new Map();
    for (const [kindIndex, id, nameEn, nameRu, href, icon, aliases, metadata] of index.records) {
        const kind = index.kinds[kindIndex];
        if (!kind || typeof id !== 'string' || !id || typeof nameEn !== 'string' || !nameEn.trim() ||
            (nameRu !== null && typeof nameRu !== 'string') || typeof href !== 'string' ||
            (aliases !== null && (!Array.isArray(aliases) || aliases.some(alias => typeof alias !== 'string')))) {
            throw new Error('Invalid search index record');
        }
        const identity = kind + ':' + id;
        if (records.has(identity)) continue;

        const names = normalizedFields([nameEn, nameRu]);
        const aliasTerms = normalizedFields(aliases ?? []);
        const fields = [...new Set([...names, ...aliasTerms])];
        records.set(identity, {
            identity, kind, id, nameEn, nameRu, href, icon, aliases, metadata,
            names, aliasTerms, fields, words: [...new Set(fields.flatMap(field => field.split(' ')))]
        });
    }
    return [...records.values()];
}

function hasSubstring(record, token) {
    return record.fields.some(field => field.includes(token));
}

function literalRank(record, query, tokens) {
    if (record.names.includes(query)) return MATCH.name;
    if (record.aliasTerms.includes(query)) return MATCH.alias;
    if (tokens.every(token => record.words.some(word => word.startsWith(token)))) return MATCH.prefix;
    if (tokens.every(token => hasSubstring(record, token))) return MATCH.substring;
    return null;
}

function fuzzyRank(record, tokens, matchesByToken) {
    let count = 0;
    let score = 0;
    for (const token of tokens) {
        if (hasSubstring(record, token)) continue;
        const match = matchesByToken.get(token)?.get(record.identity);
        if (match === undefined) return null;
        count += 1;
        score += match;
    }
    return { tier: MATCH.fuzzy, count, score: score / count };
}

function compareHits(left, right) {
    return left.tier - right.tier ||
        (left.count ?? 0) - (right.count ?? 0) ||
        (left.score ?? 0) - (right.score ?? 0) ||
        Number(left.record.identity > right.record.identity) - Number(left.record.identity < right.record.identity);
}

function groupHits(hits, locale) {
    const groups = new Map();
    for (const { record } of hits.sort(compareHits)) {
        const { kind, id, nameEn, nameRu, href, icon, aliases, metadata } = record;
        if (!groups.has(kind)) groups.set(kind, { kind, results: [] });
        groups.get(kind).results.push({
            kind, id, name: locale === 'ru' ? nameRu ?? nameEn : nameEn,
            nameEn, nameRu, href, icon, aliases, metadata
        });
    }
    return [...groups.values()];
}

export function createSearchEngine(index, Fuse) {
    const records = decodeRecords(index);
    const fuzzy = new Fuse(records, {
        keys: ['fields'],
        includeScore: true,
        ignoreLocation: true,
        ignoreFieldNorm: true,
        threshold: 0.32
    });

    return {
        search(input = '', { locale = 'en' } = {}) {
            const query = normalizeSearchText(input);
            if (!query) return [];

            const tokens = [...new Set(query.split(' '))];
            const hits = [];
            const candidates = [];
            for (const record of records) {
                const tier = literalRank(record, query, tokens);
                if (tier === null) candidates.push(record);
                else hits.push({ record, tier });
            }

            const matchesByToken = new Map();
            for (const token of tokens) {
                if (token.length < MIN_FUZZY_TOKEN_LENGTH || !/\p{L}/u.test(token)) continue;
                matchesByToken.set(token, new Map(fuzzy.search(token).map(({ item, score }) => [item.identity, score])));
            }
            if (matchesByToken.size) {
                for (const record of candidates) {
                    const rank = fuzzyRank(record, tokens, matchesByToken);
                    if (rank) hits.push({ record, ...rank });
                }
            }

            return groupHits(hits, locale);
        }
    };
}
