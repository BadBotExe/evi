export const GLOBAL_SEARCH_MIN_LENGTH = 2;

export const attackSynonyms = {
    terms: ['ATK', 'Attack', 'АТК', 'атака'],
    pattern: /(?<![\p{L}\p{M}\p{N}])(?:atk|attack|атк|атака)(?![\p{L}\p{M}\p{N}])/giu
};

const statAbbreviations = new Map([
    ['реген оз', ['регенерация очков здоровья', 'регенерация оз', 'регенерация здоровья', 'восстановление очков здоровья', 'восстановление здоровья']],
    ['оз', ['очки здоровья', 'здоровье', 'хп']],
    ['hp', ['health points', 'hit points', 'health']],
    ['сил', ['сила']],
    ['лов', ['ловкость']],
    ['вын', ['выносливость']],
    ['инт', ['интеллект']],
    ['дух', ['сила духа', 'духовность']],
    ['str', ['strength']],
    ['dex', ['dexterity']],
    ['con', ['constitution', 'endurance']],
    ['int', ['intelligence']],
    ['men', ['mentality', 'spirit']],
    ['скор', ['скорость']],
    ['движ', ['движения']],
    ['возр', ['возрождения']],
    ['реген', ['регенерация', 'восстановление']],
    ['физ', ['физическая']],
    ['множ', ['множитель']],
    ['мульт', ['мультидобыча', 'мультидроп', 'мультилут']],
    ['доп', ['дополнительная']],
    ['кол во', ['количество']],
    ['крит шанс', ['критический шанс', 'шанс критического удара', 'шанс крита']],
    ['крит урон', ['критический урон', 'урон критического удара']],
    ['crit', ['critical']],
    ['phys', ['physical']],
    ['опыт', ['xp', 'exp']],
    ['xp', ['experience', 'experience points', 'exp']],
    ['горн дела', ['горного дела']],
    ['rp', ['resource points']],
    ['max', ['maximum']],
    ['макс', ['максимум', 'максимальный']],
    ['св валентина', ['святого валентина']]
]);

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
    return value.normalize('NFKC').toLowerCase().replaceAll('ё', 'е')
        .normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
        .replace(/[\p{P}\p{Z}\s]+/gu, ' ').trim();
}
