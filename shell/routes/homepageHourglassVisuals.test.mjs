import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import { setLocale } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { hourglassSections } from './homepageHourglass.js';

const attrs = node => Object.fromEntries((node.attrs ?? []).map(({ name, value }) => [name, value]));
const select = (node, predicate) => [
    ...(predicate(node) ? [node] : []),
    ...(node.childNodes ?? []).flatMap(child => select(child, predicate))
];
const hasClass = name => node => attrs(node).class?.split(' ').includes(name);
const markup = index => renderHomepageDetailMarkup(hourglassSections[index], []);
const section = index => parseFragment(markup(index));

test('Hourglass cross-references render as localized controls for the correct sections', () => {
    const expected = [[3, 6], [3], [3], [], [], [6], [5], [], [7], [7], [7, 5]];
    try {
        for (const locale of ['en', 'ru']) {
            setLocale(locale);
            expected.forEach((targets, index) => {
                const controls = select(section(index), node => Object.hasOwn(attrs(node), 'data-guide-reference'));
                assert.deepEqual(controls.map(node => Number(attrs(node)['data-guide-reference'])), targets);
                assert.ok(controls.every(node => node.tagName === 'button' && node.childNodes[0].value.includes(locale === 'ru' ? expectedRu.homepageHourglassVisualstest1 : 'level')));
                assert.doesNotMatch(markup(index), /\{section:/);
                assert.ok(existsSync(new URL('../..' + hourglassSections[index].icon, import.meta.url)));
            });
        }
    } finally {
        setLocale('en');
    }
});

test('Hourglass diagrams preserve artwork, equal cells, and distinct panels', () => {
    const canvas = select(section(0), hasClass('home-hourglass-production-geometry'))[0];
    assert.equal(canvas.tagName, 'canvas');
    assert.deepEqual([attrs(canvas).width, attrs(canvas).height], ['640', '340']);
    const connectors = attrs(canvas)['data-guide-plot'].split('\n').filter(shape => shape.startsWith('path||--diagram-muted'));
    assert.equal(connectors.length, 2);
    assert.ok(connectors.every(shape => shape.split('|')[3] === '2'));
    assert.match(connectors[1], /M215 162v16.*M432 75h28.*M432 265h28/);
    const bars = select(section(1), hasClass('ui-bar-track'));
    assert.equal(bars.length, 4);
    assert.deepEqual(bars.map(node => attrs(node.childNodes[0]).style), ['width:1%', 'width:3%', 'width:12%', 'width:100%']);
    const tiers = select(section(2), hasClass('ui-guide-icon-tiles'));
    assert.deepEqual(tiers.map(node => select(node, hasClass('ui-guide-icon-tile')).length), [3, 3, 3]);
    const awakening = select(section(4), hasClass('ui-diagram-flow-equal'))[0];
    const gem = select(section(4), hasClass('ui-guide-panel-offset'))[0];
    assert.deepEqual(select(awakening, hasClass('ui-diagram-step')).length, 3);
    assert.ok(gem);
    assert.equal(select(section(5), node => attrs(node).src?.startsWith('/bonuses/images/hourglass/')).length, 7);
    assert.equal(select(section(6), node => attrs(node).src?.startsWith('/bonuses/images/hourglass/')).length, 3);
    const dragonPairs = select(section(8), hasClass('ui-guide-pair'));
    assert.ok(dragonPairs.every(pair => ['red', 'blue', 'green'].every(color =>
        select(pair, node => attrs(node).src?.split('?')[0].endsWith('/' + color + '.png')).length === 1)));
    assert.equal(select(section(9), hasClass('ui-guide-rarity-tile')).length, 6);
    assert.equal(select(section(9), hasClass('ui-guide-bonus-slot')).length, 6);
    const merges = select(section(10), hasClass('home-hourglass-merge'));
    assert.deepEqual(merges.map(node => select(node, hasClass('ui-guide-cell')).length), [4, 7]);
});
