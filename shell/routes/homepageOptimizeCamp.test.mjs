import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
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
    assert.match(goal, /^<header class="home-goal-heading">[\s\S]*?src="\/shell\/images\/mechanics\/camp\.png"[\s\S]*?data-i18n="home\.campGoal"[\s\S]*?<\/header>\s*<p data-i18n="home\.campGoalCopy"><\/p>\s*<button\b[^>]*data-home-detail="optimize-camp"[^>]*><\/button>\s*<div class="home-goal-pilot-divider" aria-hidden="true"><\/div>\s*<a class="home-text-link home-calculator-link" href="\/tools\?x=c"[\s\S]*?<\/a>$/);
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
            assert.deepEqual(panels.map(panel => [...panel.matchAll(/--bg-guide: #365746/g)].length), [1, 3]);
            assert.ok(panels.every(panel => [...panel.matchAll(/ui-guide-sprite-diagram/g)].length === 3));
            const recommendations = markup.split('home.optimizeCamp.huntingExample')[1].split('home.optimizeCamp.otherBuildings')[0];
            const rows = recommendations.split(/class="ui-panel-with-icon(?: ui-guide-divider)?"/).slice(1);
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
    assert.match(markup, /<h3 class="ui-guide-heading"><span><svg[^>]*data-arrow="rising"[^>]*stroke="var\(--guide-positive\)"[\s\S]*?<\/svg> <span data-i18n="home\.optimizeCamp\.performance"/);
    assert.match(markup, /<h3 class="ui-guide-heading"><span><img src="[^"]*camp-cat-[^"]+" width="15" height="15" alt=""> <span data-i18n="home\.optimizeCamp\.recruitment"/);
    const performance = markup.split('home.optimizeCamp.performance')[1].split('home.optimizeCamp.recruitment')[0];
    const factors = [...performance.matchAll(/class="ui-guide-panel ui-surface-pad-sm">([\s\S]*?<\/p>)\s*<\/div>/g)];
    assert.deepEqual(factors.map(([, panel]) => [...panel.matchAll(/data-i18n="home\.optimizeCamp\.([^"]+)"/g)].map(([, name]) => name)), [
        ['building', 'buildingLevel', 'fishUpgrades', 'assignedCats'],
        ['cats', 'catRarity', 'catLevel', 'catBonuses']
    ]);
    for (const [, panel] of factors) {
        assert.match(panel, /<b><img src="[^"]+" width="15" height="15" alt="">[\s\S]*?<\/b><hr style="margin-block: \.5em">/);
        assert.equal([...panel.matchAll(/<p style="margin-block: 1em"><svg width="12" height="10"[^>]*data-arrow="up"[^>]*margin-inline-end: 4\.125px"[^>]*stroke="var\(--guide-positive\)" stroke-width="2"[\s\S]*?<\/svg><span data-i18n=/g)].length, 3);
        assert.doesNotMatch(panel, /↑/);
    }
    const chain = markup.split('home.optimizeCamp.hallCopy')[1].split('home.optimizeCamp.hallLink')[0];
    assert.match(chain, /hall\.png[\s\S]*home\.optimizeCamp\.hallStep[\s\S]*tavern\.png[\s\S]*home\.optimizeCamp\.tavernStep[\s\S]*camp-cat-[\s\S]*home\.optimizeCamp\.catsStep/);
    assert.equal([...chain.matchAll(/data-arrow="right"[^>]*stroke="var\(--tool-link-accent\)" stroke-width="2"/g)].length, 2);
    assert.doesNotMatch(chain, /→/);
    assert.match(markup, /class="home-detail-tool">\s*<svg class="home-detail-icon"[\s\S]*?class="home-text-link home-calculator-link" href="\/tools\?x=c"/);
});

test('Storehouse shows one third production, two thirds idle, and continuous production', () => {
    const markup = render();
    const bars = [...markup.matchAll(/<svg width="100%" height="28" role="img"[\s\S]*?<\/svg>(?:[\s\S]*?<\/svg>)?/g)];
    assert.equal(bars.length, 2);
    assert.match(bars[0][0], /fill="#704344"[\s\S]*<svg width="33\.333%" height="100%" fill="#86d3a0">/);
    assert.match(bars[1][0], /<rect width="100%" height="100%" rx="5" fill="#86d3a0"/);
    assert.doesNotMatch(bars[1][0], /#704344/);
    const labels = [...markup.matchAll(/<text [^>]*font-size="([^"]+)"/g)].map(([, size]) => size);
    assert.deepEqual(labels, Array(3).fill('.95rem'));
});

test('Both cat comparisons keep their three equally sized cells in a single row', () => {
    const markup = render();
    const comparison = markup.split('home.optimizeCamp.characteristicsCopy')[1].split('home.optimizeCamp.recommended')[0];
    const rows = comparison.split('class="home-camp-flow" style="align-items: stretch; margin-block: 12px"').slice(1);
    assert.equal(rows.length, 2);
    assert.ok(rows.every(row => [...row.matchAll(/class="ui-guide-cell home-camp-step"/g)].length === 3));
    assert.doesNotMatch(comparison, /<table\b/);
});

test('The recommendations share columns and ordinary copy inherits the homepage font size', () => {
    const markup = render();
    assert.doesNotMatch(markup, /<small\b/);
    const recommendations = markup.split('home.optimizeCamp.huntingExample')[1].split('home.optimizeCamp.otherBuildings')[0];
    const rows = recommendations.split(/class="ui-panel-with-icon(?: ui-guide-divider)?"/).slice(1);
    assert.equal(rows.length, 3);
    assert.ok(rows.every(row => row.includes('flex: 0 0 min(108px, 40%)')));
    assert.ok(rows.every(row => row.includes('ui-diagram-text ui-guide-accent')));
    assert.doesNotMatch(recommendations, /home-camp-centered/);
    assert.doesNotMatch(recommendations, /<table\b/);
});
