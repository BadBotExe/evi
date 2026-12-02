import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import { setLocale } from '../../i18n/locale.js';
import en from '../../i18n/ui-en.js';
import ru from '../../i18n/ui-ru.js';
import {
    hasHomepageOverlay, renderAboutSectionMarkup, renderHomepageDetailMarkup, renderMechanicsOverlayMarkup
} from './aboutSection.js';
import { homepageDetails, homepageSections } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const definitions = JSON.parse(read('../../bonuses/bonuses.json')).bonus_types;
const render = id => renderHomepageDetailMarkup(homepageDetails[id], definitions);
const attr = (node, key) => node.attrs?.find(attribute => attribute.name === key)?.value;
const hasClass = (node, name) => (attr(node, 'class') ?? '').split(/\s+/).includes(name);
const text = node => node.value ?? (node.childNodes ?? []).map(text).join('');

function descendants(node, predicate) {
    return (node.childNodes ?? []).flatMap(child =>
        [...(predicate(child) ? [child] : []), ...descendants(child, predicate)]);
}

test('every popover calculator and tool has a localized purpose while homepage cards remain compact', () => {
    const summaryCards = homepageSections.flatMap(section => section.cards)
        .filter(card => !card.detail && hasHomepageOverlay(card));
    try {
        for (const [locale, dictionary] of [['en', en], ['ru', ru]]) {
            setLocale(locale);
            const views = [
                ...Object.keys(homepageDetails).map(id => [id, render(id)]),
                ...summaryCards.map(card => [card.label, renderMechanicsOverlayMarkup(card, definitions)])
            ];
            let calculatorCount = 0;
            for (const [id, markup] of views) {
                const root = parseFragment(markup);
                const calculators = descendants(root, node => node.tagName === 'a' && attr(node, 'href')?.startsWith('/tools?'));
                calculatorCount += calculators.length;
                for (const link of calculators) {
                    const intro = link.parentNode.childNodes[0];
                    if (id === 'kill-faster' && attr(intro, 'data-i18n') === 'home.pilot.damageCheck') {
                        assert.equal(attr(link, 'href'), '/tools?x=a');
                        assert.ok(hasClass(link, 'ui-calculator-link'));
                        assert.equal(link.parentNode.tagName, 'p');
                        assert.equal(link.parentNode.childNodes.length, 3);
                        assert.equal(link.parentNode.childNodes[1], link);
                        assert.equal(text(link.parentNode.childNodes.at(-1)), '.');
                    } else if (id === 'improve-engineering' && attr(link, 'href') === '/tools?x=e&em=c') {
                        assert.ok(hasClass(link, 'ui-calculator-link'));
                        assert.equal(attr(link.childNodes.at(-1), 'data-i18n'), 'home.engineering.calculator');
                        assert.ok(text(link).trim());
                        const children = link.parentNode.childNodes.filter(node => node.tagName);
                        assert.equal(text(children.at(-2)).trim(), dictionary['home.engineering.planningCopy']);
                        assert.equal(children.at(-1), link);
                    } else if (['camp', 'optimize-camp'].includes(id) && attr(link, 'href') === '/tools?x=c') {
                        assert.ok(hasClass(link, 'ui-calculator-link'));
                        assert.equal(text(link).trim(), dictionary['home.camp.calculator']);
                        const section = link.parentNode;
                        const children = section.childNodes.filter(node => node.tagName);
                        const copy = children.at(-2);
                        const key = id === 'camp' ? 'home.camp.planningCopy' : 'home.optimizeCamp.planningCopy';
                        assert.equal(text(copy).trim(), dictionary[key]);
                        assert.equal(children.at(-1), link);
                    } else {
                        assert.ok(hasClass(link.parentNode, 'ui-guide-tool-calculator'), id);
                    }
                }
                for (const tool of descendants(root, node => hasClass(node, 'ui-guide-tool'))) {
                    const links = tool.childNodes.filter(node => node.tagName === 'a');
                    const notes = tool.childNodes.filter(node => hasClass(node, 'ui-guide-tool-description'));
                    assert.equal(links.length, 1, id);
                    assert.equal(notes.length, 1, id);
                    const key = attr(notes[0].childNodes[0], 'data-i18n');
                    assert.ok(dictionary[key]?.trim(), id + ' ' + key);
                    assert.equal(text(notes[0]).trim(), dictionary[key], id);
                }
            }
            assert.ok(calculatorCount > 0);
            assert.match(render('monster-loot'), /ui-guide-tool-with-icon[\s\S]*?home\.loot\.monstersNote/);
            assert.doesNotMatch(renderAboutSectionMarkup(definitions), /ui-guide-tool-description|ui-guide-tool\b/);
        }
    } finally {
        setLocale('en');
    }
});

test('guide section alignment, tool indentation and visual roles are shared', () => {
    const theme = read('../app-theme.css');
    const surfaces = read('../ui/surfaces.css');
    const controls = read('../ui/controls.css');
    const homepage = read('../style.css');
    for (const [role, size] of [['inline', 16], ['heading', 20], ['info', 24], ['diagram', 36]]) {
        assert.ok(theme.includes('--guide-' + role + '-icon-size: ' + size + 'px;'), role);
    }
    assert.match(surfaces, /\.ui-diagram-arrow-down\s*\{[^}]*margin-block:\s*6px;/);
    assert.match(theme, /--ui-diagram-text-size:\s*1rem/);
    assert.match(theme, /--ui-min-text-size:\s*0\.95rem/);
    assert.match(controls, /\.ui-calculator-link\s*\{[^}]*grid-template-columns: var\(--guide-inline-icon-size\)/);
    assert.match(surfaces, /\.ui-guide-tool-calculator > \.ui-guide-tool-description\s*\{\s*margin-inline-start: calc\(var\(--guide-inline-icon-size\) \+ var\(--guide-inline-icon-gap\)\)/);
    assert.match(surfaces, /\.ui-guide-heading[\s\S]*?margin-block-start: calc\(\(1lh - var\(--guide-heading-icon-size\)\) \/ 2\)/);
    assert.doesNotMatch(surfaces, /margin-inline-start: calc\(var\(--guide-heading-icon-size\)/);
    assert.match(surfaces, /\.ui-guide-info-row\s*\{\s*align-items: start/);
    assert.match(surfaces, /img\[data-guide-art\][\s\S]*?transform: scale\(var\(--guide-art-scale\)\) translate\(var\(--guide-art-x\), var\(--guide-art-y\)\)/);
    assert.doesNotMatch(homepage, /(?:\.home-detail-with-icon\s*>|\.home-detail-tool(?:-inline)?\s*\{)/);
});

test('chart labels are unscaled and their original graphics keep their coordinates', () => {
    const hit = parseFragment(render('mine-more-ore'));
    const charts = descendants(hit, node => hasClass(node, 'home-detail-hit-chart'));
    assert.deepEqual(charts.map(node => attr(node, 'style')), ['--hit-chart-height:126', '--hit-chart-height:90']);
    assert.deepEqual(charts.map((node, index) => {
        const [threshold] = descendants(node, child => hasClass(child, 'home-detail-threshold'));
        return Math.round(Number(attr(threshold, 'style').match(/[\d.]+/)[0]) * [126, 90][index] / 100);
    }), [50, 20]);
    assert.equal(charts.flatMap(chart => descendants(chart, node => node.tagName === 'text')).length, 0);
    assert.equal(descendants(hit, node => hasClass(node, 'ui-diagram-label')).length, 12);
    const pets = parseFragment(render('pets'));
    const cycle = descendants(pets, node => hasClass(node, 'home-pets-cycle'))[0];
    const css = read('../style.css');
    assert.match(css, /\.home-pets-cycle\s*\{[^}]*grid-template-columns: repeat\(2, 94fr 18fr\) 94fr;[^}]*aspect-ratio: 320 \/ 68/);
    assert.deepEqual(cycle.childNodes.filter(node => node.tagName)
        .map(node => hasClass(node, 'home-pets-cycle-panel') ? 'panel' : attr(node, 'data-guide-icon')),
        ['panel', 'arrow-right', 'panel', 'arrow-right', 'panel']);
    assert.equal(descendants(cycle, node => node.tagName === 'text').length, 0);
    assert.equal(descendants(pets, node => hasClass(node, 'ui-diagram-label-wide')).length, 6);
    const styles = read('../ui/surfaces.css');
    assert.match(styles, /\.ui-diagram-scroll\s*\{[^}]*overflow-x: auto/);
    assert.match(styles, /\.ui-diagram-canvas\s*\{[^}]*min-inline-size: 20rem/);
});

test('Guild preserves the localized activity panels, reward rows, diagrams and research table', () => {
    for (const [locale, messages] of [['en', en], ['ru', ru]]) {
        setLocale(locale);
        try {
            const markup = render('guild');
            const guide = parseFragment(markup);
            const label = key => messages['home.guild.' + key];
            if (locale === 'ru') {
                for (const [key, copy] of Object.entries(messages).filter(([key]) => key.startsWith('home.guild.'))) {
                    assert.match(copy, /\p{Script=Cyrillic}/u, key);
                    assert.doesNotMatch(copy, /\?(?!$)/u, key);
                }
                assert.doesNotMatch(text(guide), /\?{2,}/u);
            }
            const find = (root, tag) => descendants(root, node => node.tagName === tag);
            const byClass = (root, name) => descendants(root, node => hasClass(node, name));
            assert.deepEqual(find(guide, 'h2').map(text), ['benefit', 'stayActive', 'memberActivity', 'weeklyChest', 'research'].map(label));
            const lists = find(guide, 'ul');
            assert.deepEqual(find(guide, 'h3').map(text), ['personalBenefit', 'collectiveBenefit', 'daily', 'weekly'].map(label));
            const comparison = byClass(guide, 'ui-guide-pair')[0];
            const panels = byClass(comparison, 'ui-guide-panel');
            assert.deepEqual(panels.map(panel => [text(find(panel, 'h3')[0]), text(find(panel, 'p')[0])]), [
                ['personalBenefit', 'personalBenefitCopy'].map(label),
                ['collectiveBenefit', 'collectiveBenefitCopy'].map(label)
            ]);
            assert.deepEqual(lists.map(list => find(list, 'li').map(item => messages[attr(item, 'data-i18n')])), [
                ['login', 'donate', 'support'].map(label),
                ['kill', 'boss', 'mine', 'wood'].map(label)
            ]);
            const diagrams = byClass(guide, 'ui-diagram-flow');
            assert.deepEqual(diagrams.map(diagram => byClass(diagram, 'ui-diagram-step').map(text)), [
                ['activity', 'seals', 'items'].map(label), ['members', 'total', 'chest'].map(label)
            ]);
            assert.deepEqual(diagrams.map(diagram => byClass(diagram, 'ui-diagram-arrow-right').length), [2, 2]);
            assert.deepEqual(find(guide, 'strong').slice(0, 3).map(text), ['funds', 'xp', 'seals'].map(label));
            const rows = find(find(guide, 'table')[0], 'tr');
            assert.deepEqual(rows.map(row => text(find(row, 'th')[0])),
                ['heights', 'growth', 'stock', 'sealRewards', 'contribution', 'efficiency'].map(label));
            for (const row of rows) {
                const name = byClass(row, 'ui-guide-info-row')[0];
                assert.equal(name.childNodes[0].tagName, 'img');
                assert.equal(name.childNodes[1].tagName, 'strong');
                assert.equal(byClass(row, 'ui-diagram-arrow-right').length, 1);
            }
            assert.equal(new Set(rows.map(row => attr(find(row, 'img')[0], 'src'))).size, 6);
            assert.doesNotMatch(markup, /\u2014|&m[d]ash;|\u2192/u);
        } finally {
            setLocale('en');
        }
    }
});
