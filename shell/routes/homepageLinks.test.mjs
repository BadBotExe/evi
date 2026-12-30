import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import {
    hasHomepageOverlay, renderAboutSectionMarkup, renderHomepageDetailMarkup, renderMechanicsOverlayMarkup
} from './aboutSection.js';
import { homepageDetails, homepageSections } from './homepageContent.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const definitions = JSON.parse(read('../../bonuses/bonuses.json')).bonus_types;
const canonical = ['ui-contextual-link', 'ui-stat-link', 'ui-calculator-link'];
const obsolete = /\b(?:home-text-link|home-stat-link|home-calculator-link|home-calculator-icon|ui-contextual-link-plain|ui-link-arrow)\b/;

function renderHomepageLinks() {
    const overlays = homepageSections.flatMap(section => section.cards)
        .filter(card => !card.detail && hasHomepageOverlay(card))
        .map(card => [card.label, renderMechanicsOverlayMarkup(card, definitions)]);
    const details = Object.entries(homepageDetails)
        .map(([id, detail]) => [id, renderHomepageDetailMarkup(detail, definitions)]);
    return [['homepage', renderAboutSectionMarkup(definitions)], ...overlays, ...details];
}

test('homepage ends with a localized catalog license link', () => {
    for (const [locale, label] of [['ru', expectedRu.homepageLinkstest1], ['en', 'Data license']]) {
        setLocale(locale);
        const markup = renderAboutSectionMarkup(definitions);
        const footer = markup.slice(markup.lastIndexOf('</section>') + '</section>'.length).replace(/>\s+</g, '><').trim();
        assert.ok(footer.startsWith('<footer class="home-hero"><p><span><a class="ui-contextual-link ui-link-with-icon"'));
        assert.ok(footer.includes('data-contextual-link="plain"'));
        assert.ok(footer.includes('data-guide-icon="document" aria-hidden="true"'));
        assert.ok(footer.includes('href="https://github.com/badbotexe/evi/blob/main/LICENSE.md"'));
        assert.ok(footer.includes('>' + label + '</span></a></span></p></footer>'));
    }
});

test('every homepage anchor and text popover trigger uses a canonical link class', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        for (const [id, markup] of renderHomepageLinks()) {
            assert.doesNotMatch(markup, obsolete, id);
            for (const [tag] of markup.matchAll(/<a\b[^>]*>/g)) {
                const classes = tag.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/) ?? [];
                const href = tag.match(/\bhref="([^"]+)"/)?.[1];
                const styles = canonical.filter(style => classes.includes(style));
                assert.ok(href, id);
                assert.equal(styles.length, 1, id + ' ' + href);
                assert.equal(styles[0] === 'ui-calculator-link', href.startsWith('/tools?'), id + ' ' + href);
            }
            for (const [tag] of markup.matchAll(/<button\b[^>]*\bclass="[^"]*\bui-button-text\b[^"]*"[^>]*>/g)) {
                assert.match(tag, /\bui-contextual-link\b/, id);
                assert.match(tag, /\baria-haspopup="dialog"/, id);
            }
        }
    }
});

test('every calculator link uses identical leading icon and anchor markup', () => {
    for (const locale of ['en', 'ru']) {
        setLocale(locale);
        const renderedLinks = renderHomepageLinks().flatMap(([id, markup]) =>
            [...markup.matchAll(/<a\b[^>]*\bhref="\/tools\?[^"]+"[^>]*>[\s\S]*?<\/a>/g)]
                .map(([link]) => ({ id, link })));
        assert.ok(renderedLinks.length > 0);
        const normalizedLinks = new Set();
        for (const { id, link } of renderedLinks) {
            const normalized = link.replace(/href="[^"]+"/, 'href="DESTINATION"')
                .replace(/<span data-(?:i18n|home-display)="[^"]+">[^<]*<\/span>/, 'LABEL');
            assert.match(normalized,
                /^<a class="ui-calculator-link" href="DESTINATION" data-shell-link><span class="ui-guide-icon" data-guide-icon="calculator" aria-hidden="true"><\/span>LABEL<\/a>$/,
                id);
            normalizedLinks.add(normalized);
        }
        assert.equal(normalizedLinks.size, 1);
    }
});

test('shared link states and decorations apply without mechanic overrides', () => {
    const controls = read('../ui/controls.css');
    const homepageStyles = read('../style.css');
    const group = /:is\(a, button\):is\(\.ui-contextual-link, \.ui-stat-link, \.ui-calculator-link\)/.source;
    assert.match(controls, new RegExp(group + /\s*\{\s*color: var\(--link-accent\)/.source));
    assert.match(controls, new RegExp(group + /:is\(:hover, :focus-visible\)\s*\{\s*text-decoration: underline/.source));
    assert.match(controls, new RegExp(group + /:focus-visible\s*\{\s*outline:/.source));
    assert.match(controls, /\.ui-calculator-link\s*\{\s*color: var\(--tool-link-accent\)/);
    assert.match(controls, /\.ui-calculator-link\s*>\s*:is\(svg, \.ui-guide-icon\)\s*\{/);
    assert.deepEqual([...controls.matchAll(/\.(ui-[\w-]+-link)::after\b/g)].map(match => match[1]),
        ['ui-contextual-link']);
    assert.doesNotMatch(homepageStyles, /\.(?:ui-contextual-link|ui-stat-link|ui-calculator-link)\b/);
    assert.doesNotMatch(homepageStyles, /\.home-detail-article[^{}]*\ba\s*\{/);
    assert.doesNotMatch(homepageStyles, obsolete);
    assert.doesNotMatch(controls, obsolete);
});
