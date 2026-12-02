import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { gameTerm, setLocale, translateLabel } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails, homepageGoals, homepageSections } from './homepageContent.js';

const render = () => renderHomepageDetailMarkup(homepageDetails.camp, []);
const hrefs = markup => [...markup.matchAll(/href="([^"]+)"/g)].map(([, value]) => value.replaceAll('&amp;', '&'));

test('Camp opens from its mechanics card and preserves the template section and link order', () => {
    assert.equal(resolveHomepageDetail('?detail=camp'), 'camp');
    const card = homepageSections.flatMap(section => section.cards).find(card => card.detail === 'camp');
    const goal = homepageGoals.find(goal => goal.label === 'home.campGoal');
    assert.match(renderAboutSectionMarkup(), /data-home-detail="camp"/);
    assert.deepEqual(card.stats, [
        'camp_ore_production', 'camp_wood_production', 'camp_fish_production', 'camp_rp_cap', 'camp_squad_size'
    ]);
    assert.ok(goal.links.some(link => link.href === card.primary.href));

    const markup = render();
    assert.deepEqual([...markup.matchAll(/<h3[^>]*>.*?data-i18n="home\.camp\.([^"]+)"/g)].map(([, key]) => key),
        ['core', 'production', 'recruitment', 'assignment', 'upgrades', 'fish', 'storage', 'planning']);
    const reference = '/bonuses?v=i&iy=cp';
    const buildings = ['cphall', 'cptavern', 'cpstore', 'cphouse', 'cphunt', 'cppier', 'cplumber', 'cpmine'];
    assert.deepEqual(hrefs(markup), [
        reference, ...buildings.map(id => reference + '&is=' + id), reference,
        '/bonuses?v=b&b=ccat&c=w', reference, reference, reference + '&is=cpstore', '/tools?x=c'
    ]);
    assert.equal((markup.match(/class="ui-contextual-link"/g) ?? []).length, 14);
    assert.match(markup, /class="ui-calculator-link" href="\/tools\?x=c" data-shell-link><span class="ui-guide-icon" data-guide-icon="calculator"/);
});

test('Camp diagrams keep the independent constraints, valid sprites, and unlocked slot counts in both locales', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        try {
            const markup = render();
            for (const building of ['Town Hall', 'Housing', 'Mine', 'Storehouse']) {
                assert.ok(markup.includes(gameTerm('display', building)));
            }
            for (const rarity of ['Common', 'Uncommon', 'Rare', 'Epic']) {
                assert.match(markup, new RegExp('ui-rarity-' + rarity.toLowerCase() + '.*' + translateLabel(rarity)));
            }
            for (const [, src] of markup.matchAll(/src="([^"]+)"/g)) {
                assert.ok(existsSync(new URL('../..' + src, import.meta.url)), src);
            }
            const section = key => markup.split('data-i18n="home.camp.' + key + '"')[1].split(/<h3 /)[0];
            const assignment = section('assignment');
            assert.deepEqual([...assignment.matchAll(/act1\/([^"]+)\.png/g)].map(([, id]) => id),
                ['copper_ore', 'copper_ore', 'copper_ore', 'copper_ore', 'tin_ore', 'iron_ore']);
            assert.deepEqual([...assignment.matchAll(/<b data-i18n="home\.camp\.([^"]+)"/g)].map(([, id]) => id),
                ['housing', 'jobs', 'activeCats']);
            const progression = section('upgrades');
            const portraits = ['greya', 'goldy', 'tabi'];
            const groups = [...progression.matchAll(/class="home-camp-workers">([\s\S]*?)<br>/g)];
            assert.deepEqual(groups.map(([, cats]) =>
                [...cats.matchAll(/camp-cat-([a-z]+)\.png/g)].map(([, name]) => name)),
                portraits.map((_, index) => portraits.slice(0, index + 1)));
            const headings = [...markup.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(([, heading]) => heading);
            assert.ok(headings.every(heading => !heading.includes('ui-guide-sprite-diagram')));
            assert.ok(markup.includes('ui-guide-sprite-diagram'));
            assert.doesNotMatch(markup, /camp_active_cat\.png/);
            const fish = section('fish');
            assert.deepEqual([...fish.matchAll(/ui-guide-divider home-camp-fish">([\s\S]*?)(?=ui-guide-divider home-camp-fish"|fishDetails)/g)]
                .map(([, row]) => (row.match(/materials\/fishing/g) ?? []).length), [1, 2, 3]);
            assert.equal((fish.match(/role="img"/g) ?? []).length, 3);
            assert.match(section('storage'), /role="meter".*aria-valuenow="100"[\s\S]*home\.camp\.fullWarning/);
        } finally {
            setLocale('en');
        }
    }
});

test('Camp applies enlarged typography only to explicit diagram labels', () => {
    const markup = render();
    const labels = [...markup.matchAll(/<span class="ui-diagram-text[^"]*">(?:<span data-i18n="home\.camp\.([^"]+)">|([^<]+))/g)];
    assert.deepEqual(labels.map(([, key, text]) => key ?? text), [
        'Common', 'Uncommon', 'Rare', 'Epic',
        'work', 'levelGrowth', 'outputGrowth',
        'assignmentExample', 'sameResources', 'differentResources',
        '★', 'cats1', '★★', 'cats2', '★★★', 'cats3',
        '★', '★★', '★★★', '100%'
    ]);
    assert.equal((markup.match(/ui-diagram-text/g) ?? []).length, labels.length);
    assert.match(markup, /<p class="ui-guide-accent"><span aria-hidden="true">⚠<\/span>\s*<span data-i18n="home\.camp\.fullWarning"/);
});


test('Camp building effects use the optimization guide arrows and text spacing in both locales', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        try {
            const guide = renderHomepageDetailMarkup(homepageDetails['optimize-camp'], []);
            const marker = guide.match(/<span\b[^>]*data-guide-icon="arrow-up"[^>]*><\/span>(?=<span data-i18n="home\.optimizeCamp\.buildingLevel")/)?.[0];
            assert.ok(marker);

            const table = render().match(/<table class="ui-comparison-table ui-comparison-table-mobile-compact home-camp-effect">([\s\S]*?)<\/table>/)?.[1];
            assert.ok(table);
            const rows = [...table.matchAll(/<tr><th>([\s\S]*?)<\/th><td>([\s\S]*?)<\/td><\/tr>/g)];
            const buildings = ['Town Hall', 'Tavern', 'Storehouse', 'Housing', null];
            const effects = ['hall', 'tavern', 'store', 'house', 'hunt'];
            assert.equal(rows.length, buildings.length);
            rows.forEach(([, heading, effect], index) => {
                const building = buildings[index];
                assert.ok(heading.includes(building ? gameTerm('display', building) : 'data-i18n="home.camp.production"'));
                assert.ok(heading.includes('ui-guide-info-row'));
                assert.ok(effect.startsWith(marker + '<span data-i18n="home.camp.' + effects[index] + 'Effect">'));
            });
        } finally {
            setLocale('en');
        }
    }
});


test('Camp flow and assignment arrows reuse the optimization guide arrow in both locales', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        try {
            const guide = renderHomepageDetailMarkup(homepageDetails['optimize-camp'], []);
            const rightArrowPattern = /<span\b[^>]*data-guide-icon="arrow-right"[^>]*><\/span>/g;
            const rightArrow = guide.match(rightArrowPattern)?.[0];
            assert.ok(rightArrow);
            const downArrow = rightArrow
                .replace('ui-diagram-arrow-right', 'ui-diagram-arrow-down')
                .replace('data-guide-icon="arrow-right"', 'data-guide-icon="arrow-down"');
            const markup = render();
            assert.deepEqual(markup.match(rightArrowPattern), Array(4).fill(rightArrow));
            const assignments = [...markup.matchAll(/camp-cat-[a-z]+\.png(?:\?v=[a-f0-9]+)?"[^>]*>(<span\b[^>]*data-guide-icon="arrow-down"[^>]*><\/span>)<img[^>]*materials\/act1\//g)];
            assert.deepEqual(assignments.map(([, arrow]) => arrow), Array(6).fill(downArrow));
        } finally {
            setLocale('en');
        }
    }
});
