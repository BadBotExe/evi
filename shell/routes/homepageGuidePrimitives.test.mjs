import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale, t } from '../../i18n/locale.js';
import { renderHomepageDetailMarkup, renderMechanicsOverlayMarkup } from './aboutSection.js';
import { homepageDetails, homepageSections } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const definitions = JSON.parse(read('../../bonuses/bonuses.json')).bonus_types;
const render = id => renderHomepageDetailMarkup(homepageDetails[id], definitions);
const headingPattern = /<h([234])\b([^>]*)>([\s\S]*?)<\/h\1>/g;

test('homepage popovers share heading and divider markup in both locales', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        for (const id of Object.keys(homepageDetails)) {
            const markup = render(id);
            const headings = [...markup.matchAll(headingPattern)];
            if (id === 'quests') {
                assert.doesNotMatch(markup, /data-acts/);
                assert.match(markup, /<nav class="ui-guide-overlay-section-nav ui-guide-overlay-section-nav-stretch" data-filters>/);
                assert.equal(headings.length, 0);
            } else {
                assert.ok(headings.length, id);
            }
            for (const [, level, attributes, body] of headings) {
                if (id === 'about-game' && level === '3') {
                    const expected = body.includes('data-guide-icon="check-circle"') ? 'ui-guide-positive' : 'ui-guide-critical';
                    assert.equal(attributes.trim(), 'class="ui-guide-heading ' + expected + '"', id);
                } else {
                    assert.match(attributes, /\bclass="ui-guide-heading(?: ui-guide-subheading)?"/, id);
                }
            }
            for (const [section] of markup.matchAll(/<section class="ui-guide-section\b[^>]*>/g)) {
                if (section.includes('ui-guide-section-opening')) {
                    assert.doesNotMatch(section, /ui-guide-divider/, id);
                } else {
                    assert.match(section, /\bui-guide-divider ui-guide-divider-before\b/, id);
                }
            }
        }

        for (const id of ['curio', 'pets', 'runes', 'classes-talents']) {
            const headings = [...render(id).matchAll(headingPattern)];
            assert.equal(headings[0][1], '2', id);
            assert.match(headings[0][3], /^<span class="ui-guide-icon ui-guide-icon-heading ui-guide-heading-symbol" data-guide-icon="[^"]+" aria-hidden="true">/, id);
            for (const [, , attributes] of headings.filter(([, level]) => level === '3')) {
                assert.match(attributes, /\bui-guide-subheading\b/, id);
            }
        }

        const optimize = [...render('optimize-camp').matchAll(headingPattern)];
        assert.deepEqual(optimize.map(([, level]) => level), Array(6).fill('3'));
        assert.deepEqual(optimize.map(([, , , body]) => /<img\b|data-guide-icon=/.test(body)),
            [true, true, false, false, false, false]);
        const hourglass = homepageSections.flatMap(section => section.cards)
            .find(card => card.label === 'home.hourglass');
        const compact = renderMechanicsOverlayMarkup(hourglass, definitions);
        assert.deepEqual([...compact.matchAll(headingPattern)].map(([, level, attributes, content]) =>
            [level, attributes.trim(), content]), [
            ['4', 'class="ui-guide-heading"', `<span data-i18n="home.stats">${t('home.stats')}</span>`],
            ['4', 'class="ui-guide-heading"', `<span data-i18n="home.related">${t('home.related')}</span>`]
        ]);
        assert.match(compact, /<section class="ui-guide-divider ui-guide-divider-before">/);
    }
});

test('sprite variants use the canonical icon sizes and retain their paths', () => {
    const surfaces = read('../ui/surfaces.css');
    const theme = read('../app-theme.css');
    const variants = ['mini', 'compact', 'pixelated', 'fitted', 'standard', 'portrait', 'diagram'];
    assert.match(theme, /--guide-inline-icon-size:\s*16px/);
    assert.match(theme, /--guide-heading-icon-size:\s*20px/);
    assert.match(theme, /--guide-info-icon-size:\s*24px/);
    assert.match(theme, /--guide-diagram-icon-size:\s*36px/);
    const rules = [...surfaces.matchAll(/(\.ui-guide-sprite-[\w-]+(?:,\s*\.ui-guide-sprite-[\w-]+)*)\s*\{([^{}]*)\}/g)];
    for (const variant of variants) {
        const size = variant === 'mini' ? 'var(--guide-inline-icon-size)' : 'var(--guide-diagram-icon-size)';
        const selector = '.ui-guide-sprite-' + variant;
        const declarations = rules.filter(([, selectors]) => selectors.split(',').map(part => part.trim()).includes(selector))
            .map(([, , declarations]) => declarations).join('');
        assert.ok(declarations.includes('inline-size: ' + size + ';'), variant);
        assert.ok(declarations.includes('block-size: ' + size + ';'), variant);
    }

    const runes = render('runes');
    for (const variant of ['compact', 'standard', 'fitted']) {
        const marker = 'ui-guide-sprite-' + variant + '" src="/items/images/runes/';
        assert.ok(runes.includes(marker), variant);
    }
    assert.match(render('classes-talents'), /class="ui-guide-sprite ui-guide-sprite-portrait" src="[^"]+\.png(?:\?v=[a-f0-9]+)?" alt=""/);
    assert.match(render('pets'), /class="ui-guide-sprite ui-guide-sprite-pixelated" src="\/items\/images\/pets\/basic_bat\.png(?:\?v=[a-f0-9]+)?" alt=""/);
    assert.match(render('optimize-camp'), /class="ui-guide-sprite ui-guide-sprite-mini" src="[^"]*camp-cat-[^"]+\.png(?:\?v=[a-f0-9]+)?" alt=""/);
});

test('guide content delegates presentation to shared primitives', () => {
    const homepage = read('./aboutSection.js');
    const camp = read('./homepageCamp.js');
    const css = read('../style.css');
    const obsolete = /\b(?:home-detail-heading|home-class-section-icon|home-runes-heading-icon|home-curio-icon|home-(?:class|runes|pets)-sprite|home-detail-line)\b/;
    for (const source of [homepage, camp, css]) assert.doesNotMatch(source, obsolete);
    assert.doesNotMatch(camp, /<h[234]\b|<img\b/);
    assert.match(homepage, /function renderRuneSprite\([^)]*\) \{\s*return renderGuideSprite\(/);
    assert.match(homepage, /function renderClassSprite\([^)]*\) \{\s*return renderGuideSprite\(/);
    assert.doesNotMatch(css, /border-(?:top|block-start|block-end):[^;\n]*var\(--guide-divider\)/);
    const shared = read('../ui/surfaces.css');
    assert.match(shared, /border-block-start: 1px solid var\(--guide-divider\)/);
    assert.match(shared, /border-block-end: 1px solid var\(--guide-divider\)/);
});
