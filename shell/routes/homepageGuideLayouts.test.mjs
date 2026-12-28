import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const definitions = JSON.parse(read('../../bonuses/bonuses.json')).bonus_types;
const render = id => renderHomepageDetailMarkup(homepageDetails[id], definitions);
const obsolete = /\b(?:home-detail-(?:pair|stack|mode|section|mining)|home-camp-(?:pair|stack|section)|home-runes-comparison)(?![\w-])/;

test('guide popovers preserve panel and comparison counts with canonical containers', () => {
    const counts = {
        'about-game': [2, 1], 'account-progression': [0, 0],
        'optimize-camp': [8, 2], camp: [16, 3], runes: [4, 1], pets: [7, 1], curio: [5, 1], guild: [8, 2],
        engineer: [2, 0], 'improve-engineering': [1, 0], quests: [0, 0], bonfire: [4, 1], hunter: [2, 0], hourglass: [3, 1],
        fishing: [12, 2], smithing: [0, 0], craft: [0, 0], mining: [2, 1], 'mine-more-ore': [3, 0],
        woodcutting: [2, 1], 'gather-more-wood': [3, 0], 'catch-more-fish': [6, 3], 'classes-talents': [8, 0],
        'lone-wolf': [4, 1], difficulties: [2, 0], combat: [4, 2], 'kill-faster': [0, 0], 'monster-loot': [3, 0]
    };
    assert.deepEqual(Object.keys(counts).sort(), Object.keys(homepageDetails).sort());
    for (const [id, [panels, pairs]] of Object.entries(counts)) {
        const markup = render(id);
        assert.doesNotMatch(markup, obsolete, id);
        assert.equal([...markup.matchAll(/class="ui-guide-panel[ "]/g)].length, panels, id);
        assert.equal([...markup.matchAll(/class="ui-guide-pair[ "]/g)].length, pairs, id);
        assert.match(markup, /<section class="ui-guide-section\b/, id);
    }
    assert.match(render('camp'), /class="ui-guide-panel ui-surface-pad-sm ui-guide-stack ui-guide-stack-tight"/);
    assert.match(render('runes'), /class="ui-guide-panel [^"]*\bui-guide-panel-flush"/);
    assert.match(render('pets'), /class="ui-guide-panel ui-guide-panel-block ui-guide-panel-compact ui-guide-panel-mobile-snug"/);
});

test('shared CSS preserves the comparison breakpoints and panel spacing', () => {
    const shared = read('../ui/surfaces.css');
    assert.match(shared, /\.ui-guide-pair\s*\{\s*display: grid;\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
    assert.match(shared, /@media \(max-width: 480px\)\s*\{[^@]*\.ui-guide-pair-collapse\s*\{\s*grid-template-columns: 1fr/);
    assert.match(shared, /@media \(max-width: 420px\)\s*\{\s*\.ui-guide-pair-mobile-tight\s*\{\s*gap: 6px/);
    assert.match(shared, /\.ui-guide-panel-mobile-compact\s*\{\s*--guide-panel-padding: 8px/);
    assert.match(shared, /\.ui-guide-panel-mobile-snug\s*\{\s*--guide-panel-padding: 9px/);
    assert.match(shared, /\.ui-guide-stack-tight\s*\{\s*grid-template-columns: minmax\(0, 1fr\);\s*align-content: start;\s*gap: 8px/);
    assert.match(shared, /\.ui-guide-section\s*\{\s*margin-block-start: 16px;\s*padding-block-start: 16px/);

    const collapsing = new Set(['about-game', 'mining', 'woodcutting', 'bonfire', 'curio', 'catch-more-fish']);
    for (const id of Object.keys(homepageDetails)) {
        for (const [classes] of render(id).matchAll(/class="ui-guide-pair [^"]+"/g)) {
            assert.equal(classes.includes('ui-guide-pair-collapse'), collapsing.has(id), id);
        }
    }
});

test('homepage routes delegate panel rendering to one shared helper', () => {
    const css = read('../style.css');
    const homepage = read('./aboutSection.js');
    const camp = read('./homepageCamp.js');
    for (const source of [css, homepage, camp]) assert.doesNotMatch(source, obsolete);
    assert.doesNotMatch(css, /\.home-[\w-]+\s+\.ui-guide-(?:panel|pair|stack|section)\b/);
    assert.equal([...homepage.matchAll(/class="ui-guide-panel[ "]/g)].length, 1);
    assert.doesNotMatch(camp, /class="ui-guide-panel[ "]/);
    assert.doesNotMatch(camp, /renderDetailPanel\(/);
    assert.match(read('./homepageContent.js'), /panelBlock\(campPanel,/);
});
