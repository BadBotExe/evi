import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const data = JSON.parse(read('../../bonuses/bonuses.json'));
const render = id => renderHomepageDetailMarkup(homepageDetails[id], data.bonus_types);
const shared = read('../ui/surfaces.css');

test('guide diagrams use the established five-tier rarity palette', () => {
    const theme = read('../app-theme.css');
    const rarities = data.categories.filter(entry => entry.id.startsWith('curio_'));
    assert.equal(rarities.length, 5);
    for (const { id, color } of rarities) {
        const rarity = id.slice('curio_'.length);
        assert.ok(theme.includes('--rarity-' + rarity + ': ' + color + ';'), id);
        assert.ok(shared.includes('.ui-rarity-' + rarity + ' { color: var(--rarity-' + rarity + '); }'), id);
        assert.ok(render('curio').includes('class="ui-rarity-' + rarity + '"'), id);
    }
    for (const id of ['camp', 'runes']) assert.match(render(id), /\bui-rarity-(?:common|rare)\b/);
});

test('shared arrows retain the original direction, stroke and geometry', () => {
    const cases = [
        ['optimize-camp', 'up', 'arrow-up', 'M6 8V2m-3 3 3-3 3 3', 2],
        ['optimize-camp', 'right', 'arrow-right', 'M2 5h8M7 2l3 3-3 3', 1.5],
        ['optimize-camp', 'rising', 'arrow-rising', 'm3 8 6-6M5 2h4v4', 2],
        ['runes', 'right', 'rune-arrow', 'M1 6h11m-4-4 4 4-4 4', 1.5],
        ['pets', 'right', 'arrow-right', 'M2 5h8M7 2l3 3-3 3', 1.5]
    ];
    for (const [id, direction, icon, path, stroke] of cases) {
        const arrows = [...render(id).matchAll(/<span class="ui-guide-icon ui-diagram-arrow [^"]+"[^>]*><\/span>/g)]
            .map(([arrow]) => arrow).filter(arrow => arrow.includes(`ui-diagram-arrow-${direction}`));
        assert.ok(arrows.length, id + ' ' + direction);
        for (const arrow of arrows) {
            assert.ok(arrow.includes(`data-guide-icon="${icon}"`));
            assert.match(arrow, /aria-hidden="true"/);
        }
        const rule = shared.slice(shared.indexOf(`[data-guide-icon="${icon}"]`)).split('}')[0];
        const drawing = decodeURIComponent(rule.split('data:image/svg+xml,')[1].split('"')[0]);
        assert.ok(drawing.includes(`<path d="${path}"/>`));
        assert.ok(drawing.includes(`stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"`));
    }
    for (const direction of ['up', 'right', 'down']) {
        assert.ok(render('camp').includes('ui-diagram-arrow ui-diagram-arrow-' + direction));
    }
});

test('shared flows and cells keep their step proportions and responsive gaps', () => {
    for (const id of ['camp', 'optimize-camp', 'runes', 'pets']) {
        assert.match(render(id), /\bui-diagram-flow\b/);
        assert.match(render(id), /\bui-diagram-step\b/);
    }
    assert.match(shared, /\.ui-diagram-step\s*\{\s*flex: 1 1 0;\s*min-inline-size: 0/);
    assert.match(shared, /\.ui-diagram-flow-stretch\s*\{\s*align-items: stretch/);
    assert.match(shared, /@media \(max-width: 420px\)\s*\{\s*\.ui-diagram-flow-wide\s*\{\s*gap: 5px;\s*}\s*\.ui-diagram-flow-mobile-tight\s*\{\s*gap: 4px/);
    assert.match(shared, /@media \(max-width: 420px\)\s*\{\s*\.ui-comparison-table-mobile-compact\s*\{\s*--comparison-cell-padding: 8px 4px/);
    assert.match(shared, /\.ui-guide-cell-slim\s*\{\s*padding-inline: 2px/);
    const obsolete = /\b(?:home-camp-(?:flow|step|centered)|home-pets-flow|home-runes-(?:progression|transition|rarity|arrow)|home-detail-frequency-bar|graphicArrow|factorArrow)\b/;
    for (const path of ['./aboutSection.js', './homepageCamp.js', '../style.css', '../ui/surfaces.css']) {
        assert.doesNotMatch(read(path), obsolete, path);
    }
});

test('tables and bars preserve numerical labels and scales in both locales', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        const difficulty = render('difficulties');
        assert.match(difficulty, /<table class="ui-comparison-table ui-comparison-table-mobile-compact"/);
        assert.deepEqual([...difficulty.matchAll(/<strong>\u00d7(\d+)<\/strong>[\s\S]*?class="home-difficulty-bar ui-bar" style="width:([\d.]+)%"/g)]
            .map(([, value, width]) => [Number(value), Number(width)]), [[1, 1.5625], [16, 25], [64, 100]]);
        assert.match(render('camp'), /class="ui-bar-track" role="meter"[^>]+aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"/);
        assert.match(render('optimize-camp'), /ui-diagram-timeline-positive" style="flex: 1"[^>]*>[^<]+<\/span><span[^>]+ui-diagram-timeline-critical" style="flex: 2"/);
        const engineer = render('engineer');
        assert.match(engineer, /<ol class="ui-resource-chain" role="list">/);
        assert.match(render('improve-engineering'), /<dl class="ui-numeric-rows">[\s\S]*?<div class="ui-numeric-total">/);
    }
});
