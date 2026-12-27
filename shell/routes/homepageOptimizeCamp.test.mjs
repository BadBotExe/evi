import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale, t, translateLabel } from '../../i18n/locale.js';
import { CAMP } from '../../tools/lib/campData.js';
import { campHiringGuide } from '../../tools/lib/campCalculator.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const render = () => renderHomepageDetailMarkup(homepageDetails['optimize-camp'], []);
const key = label => 'home.optimizeCamp.' + label;

test('Optimize Camp opens from its goal and keeps sections and contextual links in template order', () => {
    assert.equal(resolveHomepageDetail('?detail=optimize-camp'), 'optimize-camp');
    assert.equal(resolveHomepageDetail('?detail=camp'), 'camp');
    const goal = [...renderAboutSectionMarkup().matchAll(/<article class="home-goal home-goal-pilot[^"]*">([\s\S]*?)<\/article>/g)]
        .map(([, content]) => content.trim())
        .find(content => content.includes('data-i18n="home.campGoal"'));
    assert.ok(goal);
    assert.match(goal, /^<header class="home-goal-heading">[\s\S]*?src="\/shell\/images\/mechanics\/camp\.png(?:\?v=[a-f0-9]+)?"[\s\S]*?data-i18n="home\.campGoal"[\s\S]*?<\/header>\s*<p data-i18n="home\.campGoalCopy">[^<]+<\/p>\s*<button\b[^>]*data-home-detail="optimize-camp"[^>]*>[^<]+<\/button>\s*<div class="home-goal-pilot-divider" aria-hidden="true"><\/div>\s*<a class="ui-calculator-link" href="\/tools\?x=c"[\s\S]*?<\/a>$/);
    assert.doesNotMatch(goal, /<ul|<li|home\.campNote/);

    const markup = render();
    assert.deepEqual([...markup.matchAll(/<h3[^>]*>(?:(?!<\/h3>)[\s\S])*?data-i18n="home\.optimizeCamp\.([^"]+)"/g)].map(([, name]) => name),
        ['performance', 'recruitment', 'characteristics', 'workers', 'storage', 'planning']);
    const catalog = '/bonuses?v=i&iy=cp';
    assert.deepEqual([...markup.matchAll(/href="([^"]+)"/g)].map(([, href]) => href.replaceAll('&amp;', '&')), [
        catalog, catalog + '&is=cphall', catalog + '&is=cptavern', catalog,
        catalog + '&is=cphouse', '/bonuses?v=b&b=ccat&c=w', catalog + '&is=cpstore', '/tools?x=c'
    ]);
});

test('Optimize Camp uses game sprites, localized comparisons, and the calculator recommendations', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        try {
            const markup = render();
            for (const [, name] of markup.matchAll(/data-i18n="(home\.optimizeCamp\.[^"]+)"/g)) {
                assert.notEqual(t(name), name);
            }
            for (const [, src] of markup.matchAll(/<img [^>]*src="([^"]+)"/g)) {
                assert.ok(existsSync(new URL('../..' + src, import.meta.url)), src);
            }
            const comparison = markup.split('home.optimizeCamp.characteristicsCopy')[1].split('home.optimizeCamp.recommended')[0];
            const panels = comparison.split('class="ui-guide-panel').slice(1);
            assert.deepEqual(panels.map(panel => [...panel.matchAll(/ui-guide-cell-positive\b/g)].length), [1, 3]);
            assert.ok(panels.every(panel => [...panel.matchAll(/ui-guide-sprite-diagram/g)].length === 3));
            const recommendations = markup.split('home.optimizeCamp.huntingExample')[1].split('home.optimizeCamp.otherBuildings')[0];
            const rows = recommendations.split(/class="ui-panel-with-icon ui-guide-info-row ui-guide-info-row-roomy(?: ui-guide-divider)?"/).slice(1);
            const guide = campHiringGuide(CAMP.buildings.find(({ id }) => id === 'hunt'));
            assert.equal(rows.length, guide.length);
            guide.forEach(({ stars, crew }, index) => {
                assert.ok(rows[index].includes('★'.repeat(stars) + '</span><br>'));
                assert.equal([...rows[index].matchAll(/ui-guide-sprite-diagram/g)].length, stars);
                for (const { job, perk, count } of crew) {
                    assert.ok(rows[index].includes(count + ' ×'));
                    assert.ok(rows[index].includes(translateLabel(CAMP.perkNames[job])));
                    assert.ok(rows[index].includes(translateLabel(CAMP.perkNames[perk])));
                }
            });
            assert.ok(markup.includes(t(key('eightHoursDescription'))));
        } finally {
            setLocale('en');
        }
    }
});

test('Optimize Camp preserves the template heading marks, factor rows, recruitment chain, and calculator graphic', () => {
    const markup = render();
    assert.match(markup, /<h3 class="ui-guide-heading"><span><span class="[^"]*ui-diagram-arrow-rising ui-guide-positive" data-guide-icon="arrow-rising"[^>]*><\/span> <span data-i18n="home\.optimizeCamp\.performance"/);
    assert.match(markup, /<h3 class="ui-guide-heading"><span><img class="ui-guide-sprite ui-guide-sprite-mini" src="[^"]*camp-cat-[^"]+" alt=""(?: data-guide-art style="[^"]+")?> <span data-i18n="home\.optimizeCamp\.recruitment"/);
    const performance = markup.split('home.optimizeCamp.performance')[1].split('home.optimizeCamp.recruitment')[0];
    const factors = [...performance.matchAll(/class="ui-guide-panel ui-surface-pad-sm">([\s\S]*?<\/p>)\s*<\/div>/g)];
    assert.deepEqual(factors.map(([, panel]) => [...panel.matchAll(/data-i18n="home\.optimizeCamp\.([^"]+)"/g)].map(([, name]) => name)), [
        ['building', 'buildingLevel', 'fishUpgrades', 'assignedCats'],
        ['cats', 'catRarity', 'catLevel', 'catBonuses']
    ]);
    for (const [, panel] of factors) {
        assert.match(panel, /<b><img class="ui-guide-sprite ui-guide-sprite-mini" src="[^"]+" alt=""(?: data-guide-art style="[^"]+")?>[\s\S]*?<\/b><hr class="ui-guide-divider" style="margin-block: \.5em">/);
        assert.equal([...panel.matchAll(/<p style="margin-block: 1em"><span class="[^"]*ui-diagram-arrow-up ui-guide-positive ui-diagram-arrow-spaced" data-guide-icon="arrow-up"[^>]*><\/span><span data-i18n=/g)].length, 3);
        assert.doesNotMatch(panel, /↑/);
    }
    const chain = markup.split('home.optimizeCamp.hallCopy')[1].split('home.optimizeCamp.hallLink')[0];
    assert.match(chain, /hall\.png[\s\S]*home\.optimizeCamp\.hallStep[\s\S]*tavern\.png[\s\S]*home\.optimizeCamp\.tavernStep[\s\S]*camp-cat-[\s\S]*home\.optimizeCamp\.catsStep/);
    assert.equal([...chain.matchAll(/ui-diagram-arrow-right ui-guide-gold" data-guide-icon="arrow-right"/g)].length, 2);
    assert.doesNotMatch(chain, /→/);
    assert.match(markup, /<a class="ui-calculator-link" href="\/tools\?x=c" data-shell-link><span class="ui-guide-icon" data-guide-icon="calculator" aria-hidden="true"/);
});

test('Storehouse shows one third production, two thirds idle, and continuous production', () => {
    const markup = render();
    const bars = [...markup.matchAll(/<div class="ui-diagram-timeline" role="img"[\s\S]*?<\/div>/g)];
    assert.equal(bars.length, 2);
    assert.match(bars[0][0], /ui-diagram-timeline-positive" style="flex: 1"[^>]*>[^<]+<\/span><span[^>]+ui-diagram-timeline-critical" style="flex: 2"/);
    assert.match(bars[1][0], /ui-diagram-timeline-positive" style="flex: 1"[^>]*>[^<]+<\/span>\s*<\/div>/);
    assert.doesNotMatch(bars[1][0], /var\(--diagram-critical-fill\)/);
    const labels = bars.flatMap(([bar]) => [...bar.matchAll(/<span[^>]+>([^<]+)<\/span>/g)].map(([, label]) => label));
    assert.deepEqual(labels, ['Production', 'Idle', 'Continuous production']);
    const styles = readFileSync(new URL('../ui/surfaces.css', import.meta.url), 'utf8');
    assert.match(styles, /\.ui-diagram-timeline\s*\{[^}]*font: var\(--ui-guide-body\)/);
});

test('Both cat comparisons keep their three equally sized cells in a single row', () => {
    const markup = render();
    const comparison = markup.split('home.optimizeCamp.characteristicsCopy')[1].split('home.optimizeCamp.recommended')[0];
    const rows = comparison.split('class="ui-diagram-flow ui-diagram-flow-tight ui-diagram-flow-stretch ui-diagram-flow-spaced"').slice(1);
    assert.equal(rows.length, 2);
    assert.ok(rows.every(row => [...row.matchAll(/class="ui-diagram-step ui-diagram-step-wrap ui-guide-cell(?: ui-guide-cell-positive)?"/g)].length === 3));
    assert.doesNotMatch(comparison, /<table\b/);
});

test('The recommendations share columns and ordinary copy inherits the homepage font size', () => {
    const markup = render();
    assert.doesNotMatch(markup, /<small\b/);
    const recommendations = markup.split('home.optimizeCamp.huntingExample')[1].split('home.optimizeCamp.otherBuildings')[0];
    const rows = recommendations.split(/class="ui-panel-with-icon ui-guide-info-row ui-guide-info-row-roomy(?: ui-guide-divider)?"/).slice(1);
    assert.equal(rows.length, 3);
    assert.ok(rows.every(row => row.includes('flex: 0 0 min(108px, 40%)')));
    assert.ok(rows.every(row => row.includes('ui-diagram-text ui-guide-accent')));
    assert.doesNotMatch(recommendations, /ui-diagram-centered/);
    assert.doesNotMatch(recommendations, /<table\b/);
});
