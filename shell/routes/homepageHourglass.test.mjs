import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { auditGuideRendering, formatDiagnostics, loadTracedGuideRenderer } from '../ui/homepageArchitecture.mjs';
import { readFile } from 'node:fs/promises';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails, homepageGuideSections } from './homepageContent.js';

const sections = homepageGuideSections.hourglass;
const expectations = [
    [/unlocks in Act 3/, expectedRu.homepageHourglasstest1],
    [/30 generators/, expectedRu.homepageHourglasstest2],
    [/42 upgrade tiers/, expectedRu.homepageHourglasstest3],
    [/When to reset the Timeline/, expectedRu.homepageHourglasstest4],
    [/no level cap/, expectedRu.homepageHourglasstest5],
    [/Highest priority/, expectedRu.homepageHourglasstest6],
    [/10 Curio Rolls per week/, expectedRu.homepageHourglasstest7],
    [/every 50 levels/, expectedRu.homepageHourglasstest8],
    [/gains 150%/, expectedRu.homepageHourglasstest9],
    [/All-generator bonus/, expectedRu.homepageHourglasstest10],
    [/3 × 3.*5 × 5/, /3 × 3.*5 × 5/]
];

test('the Hourglass guide preserves all eleven localized sections and their visual content', () => {
    assert.equal(sections.length, 11);
    assert.deepEqual(homepageDetails.hourglass.blocks, sections[0].blocks);
    for (const [index, locale] of ['en', 'ru'].entries()) {
        setLocale(locale);
        try {
            const markup = sections.map(section => renderHomepageDetailMarkup(section, [], true));
            markup.forEach((section, number) => {
                assert.match(section, expectations[number][index]);
                assert.doesNotMatch(section, /statsUnavailable|\u2014|&mdash;|undefined/);
                assert.equal(section.match(/<article\b/g)?.length, 1);
            });
            assert.match(markup[0], /href="\/bonuses\?v=i&amp;iy=hg"/);
            assert.match(markup[0], /class="home-hourglass-production-geometry"/);
            assert.equal(markup[1].match(/class="ui-bar\b(?!-track)/g)?.length, 4);
            assert.equal(markup[5].match(/class="home-hourglass-row/g)?.length, 5);
            assert.equal(markup[9].match(/ui-knowledge-rarity-/g)?.length, 6);
            assert.equal(markup[10].match(/class="ui-guide-cell home-hourglass-field-cell/g)?.length, 25);
            assert.equal(markup[10].match(/home-hourglass-empty/g)?.length, 10);
            assert.match(markup[10], /href="\/tools\?x=h"/);
            assert.equal(markup.join('').match(/src="\/items\/images\/gem\.png(?:\?v=[a-f0-9]+)?"/g)?.length, 9);
            const sprites = new Set(markup.join('').matchAll(/src="(\/shell\/images\/mechanics\/hourglass\/[a-z]+\.png)(?:\?v=[a-f0-9]+)?"/g).map(match => match[1]));
            assert.equal(sprites.size, 9);
            for (const sprite of sprites) assert.ok(existsSync(new URL('../..' + sprite, import.meta.url)), sprite);
        } finally {
            setLocale('en');
        }
    }
});

test('each Hourglass section enters the shared detail panel and block renderers', async () => {
    const route = new URL('./aboutSection.js', import.meta.url);
    const renderer = await loadTracedGuideRenderer(await readFile(route, 'utf8'), route);
    const issues = auditGuideRendering(renderer, Object.fromEntries(sections.entries()), [], route.pathname);
    assert.equal(issues.length, 0, formatDiagnostics(issues));
});
