import { expectedRu } from '../../i18n/fixtures-ru.js';
﻿import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import { buildSearchIndex } from '../../scripts/build-search-index.js';
import { formatVal, unitFor } from '../../bonuses/lib/utils.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup } from './aboutSection.js';
import { bonusDestination, homepageDetailHref, homepageDetails } from './homepageContent.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { bonus_types: definitions } = read('../../bonuses/bonuses.json');
const { bonuses } = read('../../bonuses/sources/lone_wolf.json');
const detail = homepageDetails['lone-wolf'];
const descendants = (node, tag) => [
    ...(node.tagName === tag ? [node] : []),
    ...(node.childNodes ?? []).flatMap(child => descendants(child, tag))
];

test('Lone Wolf has one homepage trigger, direct route and localized search record', () => {
    assert.equal(renderAboutSectionMarkup().match(/data-home-detail="lone-wolf"/g).length, 1);
    assert.equal(homepageDetailHref('lone-wolf'), '/#lw');
    const records = buildSearchIndex().records.filter(row => row.includes('/#lw'));
    assert.equal(records.length, 1);
    assert.ok(records[0].includes('Lone Wolf'));
    assert.ok(records[0].includes(expectedRu.homepageLoneWolftest1));
});

test('Lone Wolf renders each supplied bonus with its source link and formatted value', () => {
    const current = bonuses.flatMap(group => group.bonuses);
    const entries = [
        { ...current[0], value: current[0].value + 1 },
        ...current.slice(1),
        { bonus: 'attack', unit_type: 'multiplier', value: 2 }
    ];
    const article = parseFragment(renderHomepageDetailMarkup(detail, definitions, false, entries));
    const [comparison, table] = descendants(article, 'table');
    assert.equal(descendants(descendants(comparison, 'tbody')[0], 'tr').length, 4);
    const rows = descendants(descendants(table, 'tbody')[0], 'tr');
    assert.equal(rows.length, entries.length);
    assert.equal(descendants(article, 'a').length, entries.length);
    rows.forEach((row, index) => {
        const { bonus, value, unit_type } = entries[index];
        const [link] = descendants(row, 'a');
        const [cell] = descendants(row, 'td');
        assert.equal(link.attrs.find(attr => attr.name === 'href').value, bonusDestination(bonus, definitions).href);
        assert.equal(cell.childNodes[0].value, formatVal(value, unitFor(definitions, bonus, unit_type), unit_type));
    });
});
