import { russianWord } from '../../i18n/search-ru.js';
import RussianStemmer from '../vendor/snowball/3.2.0/russian-stemmer.js';
import { isShortSearchQuery, normalizeSearchText } from './searchQuery.js';

export const SEARCH_INDEX_VERSION = 1;

const MIN_FUZZY_TOKEN_LENGTH = 5;
const MATCH = Object.freeze({ name: 0, alias: 1, prefix: 2, substring: 3, wordForm: 4, fuzzy: 5 });

function normalizedFields(values) {
    return [...new Set(values.filter(Boolean).map(normalizeSearchText).filter(Boolean))];
}

function russianWordStem(word, stemmer) {
    if (!russianWord.test(word)) return null;
    const stem = stemmer.stem(word);
    return stem.length >= 2 ? stem : null;
}

function decodeRecords(index, stemmer) {
    if (index?.v !== SEARCH_INDEX_VERSION || !Array.isArray(index.kinds) || !Array.isArray(index.records)) {
        throw new Error('Unsupported search index schema');
    }

    const records = new Map();
    const vocabulary = new Map();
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
        const words = [...new Set(fields.flatMap(field => field.split(' ')))];
        const wordStems = new Set();
        for (const word of words) {
            if (!vocabulary.has(word)) vocabulary.set(word, russianWordStem(word, stemmer));
            const stem = vocabulary.get(word);
            if (stem) wordStems.add(stem);
        }
        records.set(identity, {
            identity, kind, id, nameEn, nameRu, href, icon, aliases, metadata,
            names, aliasTerms, fields, words, wordStems
        });
    }
    return [...records.values()];
}

function indexShortNames(records) {
    const index = new Map();
    for (const record of records) {
        for (const field of record.fields) {
            if (!isShortSearchQuery(field)) continue;
            const tier = record.names.includes(field) ? MATCH.name : MATCH.alias;
            if (!index.has(field)) index.set(field, []);
            index.get(field).push({ record, tier });
        }
    }
    return index;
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

function matchesSubstringOrWordForm(record, token, stemsByToken) {
    return record.wordStems.has(stemsByToken.get(token)) || hasSubstring(record, token);
}

function fuzzyRank(record, tokens, stemsByToken, matchesByToken) {
    let count = 0;
    let score = 0;
    for (const token of tokens) {
        if (matchesSubstringOrWordForm(record, token, stemsByToken)) continue;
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
    const stemmer = new RussianStemmer();
    const records = decodeRecords(index, stemmer);
    const shortNames = indexShortNames(records);
    const fuzzy = new Fuse(records, {
        keys: ['fields'],
        includeScore: true,
        ignoreLocation: true,
        ignoreFieldNorm: true,
        threshold: 0.25
    });

    return {
        search(input = '', { locale = 'en' } = {}) {
            const query = normalizeSearchText(input);
            if (!query) return [];
            if (isShortSearchQuery(query)) {
                return groupHits(shortNames.get(query) ?? [], locale);
            }

            const tokens = [...new Set(query.split(' '))];
            const stemsByToken = new Map(tokens.map(token => [token, russianWordStem(token, stemmer)])
                .filter(([, stem]) => stem));
            const hits = [];
            const candidates = [];
            for (const record of records) {
                const tier = literalRank(record, query, tokens);
                if (tier !== null) {
                    hits.push({ record, tier });
                } else if (stemsByToken.size && tokens.every(token => matchesSubstringOrWordForm(record, token, stemsByToken))) {
                    hits.push({ record, tier: MATCH.wordForm });
                } else {
                    candidates.push(record);
                }
            }

            const matchesByToken = new Map();
            for (const token of tokens) {
                if (token.length < MIN_FUZZY_TOKEN_LENGTH || !/\p{L}/u.test(token)) continue;
                matchesByToken.set(token, new Map(fuzzy.search(token).map(({ item, score }) => [item.identity, score])));
            }
            if (matchesByToken.size) {
                for (const record of candidates) {
                    const rank = fuzzyRank(record, tokens, stemsByToken, matchesByToken);
                    if (rank) hits.push({ record, ...rank });
                }
            }

            return groupHits(hits, locale);
        }
    };
}
