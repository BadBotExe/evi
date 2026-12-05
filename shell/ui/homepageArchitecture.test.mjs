import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import {
    renderAboutSectionMarkup, renderHomepageDetailMarkup, renderMechanicsOverlayMarkup, hasHomepageOverlay
} from '../routes/aboutSection.js';
import { homepageDetails, homepageSections } from '../routes/homepageContent.js';
import {
    auditCss, auditJavaScript, auditMarkup, auditGuideRendering, buildThemeContract, formatDiagnostics,
    guideDefinitionLocations, loadTracedGuideRenderer
} from './homepageArchitecture.mjs';

const url = file => new URL('../../' + file, import.meta.url);
const read = file => readFileSync(url(file), 'utf8');
const themeFile = 'shell/app-theme.css';
const routeFile = 'shell/routes/aboutSection.js';
const contentFile = 'shell/routes/homepageContent.js';
const theme = buildThemeContract(read(themeFile));
const definitions = JSON.parse(read('bonuses/bonuses.json')).bonus_types;
const shared = readdirSync(url('shell/ui/')).filter(name => /\.(?:css|js)$/.test(name)).map(name => 'shell/ui/' + name);
const layouts = [themeFile, 'shell/style.css', ...shared.filter(name => name.endsWith('.css'))];
const scripts = [routeFile, contentFile, 'shell/routes/homepageCamp.js',
    ...shared.filter(name => name.endsWith('.js'))];

function assertClean(issues) {
    assert.equal(issues.length, 0, formatDiagnostics(issues));
}

test('homepage and shared UI sources comply with the architecture rules', () => {
    assertClean([
        ...layouts.flatMap(file => auditCss(file, read(file), theme)),
        ...scripts.flatMap(file => auditJavaScript(file, read(file), theme))
    ]);
});

test('rendered homepage and guide markup complies in both locales and data states', () => {
    const summaryCards = homepageSections.flatMap(section => section.cards).filter(card => !card.detail && hasHomepageOverlay(card));
    const issues = [];
    const locations = guideDefinitionLocations(read(contentFile));
    try {
        for (const locale of ['en', 'ru']) {
            setLocale(locale);
            for (const [state, data, failed] of [['loaded', definitions, false], ['loading', [], false], ['failed', [], true]]) {
                const context = ' (' + locale + ', ' + state + ')';
                issues.push(...auditMarkup(routeFile + ' homepage' + context, renderAboutSectionMarkup(data), theme));
                for (const [id, guide] of Object.entries(homepageDetails)) {
                    const rendered = auditMarkup(contentFile,
                        renderHomepageDetailMarkup(guide, data, failed), theme, { allowDialog: false });
                    issues.push(...rendered.map(issue => ({
                        ...issue, ...locations.get(id),
                        message: id + context + ' generated markup at ' + issue.line + ':' + issue.column + '. ' + issue.message
                    })));
                }
                for (const card of summaryCards) {
                    issues.push(...auditMarkup(routeFile + ' summary ' + card.label + context,
                        renderMechanicsOverlayMarkup(card, data, failed), theme, { allowArticle: false, allowDialog: false }));
                }
            }
        }
    } finally {
        setLocale('en');
    }
    assertClean(issues);
});

test('each mechanic and goal guide actually enters renderDetailPanel and renderDetailBlock', async () => {
    const renderer = await loadTracedGuideRenderer(read(routeFile), url(routeFile));
    assertClean(auditGuideRendering(renderer, homepageDetails, definitions, routeFile));
});

function expectRule(issues, rule, target) {
    const issue = issues.find(entry => entry.rule === rule && entry.message.includes(target));
    assert.ok(issue, 'Missing ' + rule + ' for ' + target + '\n' + formatDiagnostics(issues));
    assert.match(formatDiagnostics([issue]), /:\d+:\d+ \[[\w-]+\].* Expected .+\./);
    return issue;
}

test('pixel typography is rejected in CSS, responsive overrides, SVG and JavaScript styles', () => {
    const file = 'shell/style.css';
    const source = '.home-guide { --guide-type: 13px; font-size: var(--guide-type); }\n' +
        '@media (max-width: 480px) { .home-guide { font: 700 calc(8px + 1rem) / 1.5 system-ui; } }';
    const css = auditCss(file, source, theme);
    assert.equal(expectRule(css, 'font-px', 'font-size').line, 1);
    assert.equal(expectRule(css, 'font-px', 'font resolves').line, 2);
    expectRule(auditMarkup(routeFile, '<svg><text font-size="13">Caption</text></svg>', theme), 'font-px', 'SVG');
    expectRule(auditMarkup(routeFile, '<div style="font-size:12px"></div>', theme), 'font-px', 'font-size');
    const generated = 'const html = `<div style="font-size: ${size}px"></div>`;';
    expectRule(auditJavaScript(routeFile, generated, theme), 'font-px', 'font-size');
    expectRule(auditJavaScript(routeFile, 'node.style.fontSize = "12px";', theme), 'font-px', 'font-size');
    expectRule(auditJavaScript(routeFile, 'Object.assign(node.style, { fontSize: "12px" });', theme), 'font-px', 'font-size');
    expectRule(auditJavaScript(routeFile, 'node.style.setProperty("font-size", "12px");', theme), 'font-px', 'font-size');
});

test('obsolete classes and helper names are rejected in all relevant source types', () => {
    expectRule(auditCss('shell/style.css', '.home-card:is(.home-calculator-link) { color: gold; }', theme),
        'obsolete-ui', 'home-calculator-link');
    expectRule(auditMarkup(routeFile, '<a class="ui-contextual-link home-text-link">Guide</a>', theme),
        'obsolete-ui', 'home-text-link');
    expectRule(auditJavaScript('shell/routes/homepageCamp.js', 'function graphicArrow() { return ""; }', theme),
        'obsolete-ui', 'graphicArrow');
    expectRule(auditJavaScript(routeFile, 'const link = {href:"/items", plain:true};', theme),
        'obsolete-ui', 'plain link');
});

test('route overrides are rejected for each canonical primitive family', () => {
    for (const primitive of [
        'ui-contextual-link', 'ui-calculator-link', 'ui-stat-link', 'ui-guide-overlay', 'ui-guide-heading',
        'ui-guide-sprite', 'ui-guide-panel', 'ui-guide-divider', 'ui-guide-pair', 'ui-comparison-table'
    ]) {
        const css = '@media (max-width: 480px) { .home-guide :is(.' + primitive + ') { color: red; } }';
        expectRule(auditCss('shell/style.css', css, theme), 'canonical-css', primitive);
    }
    expectRule(auditCss('shell/style.css', '.home-detail-article a { text-decoration: none; }', theme),
        'canonical-css', 'link styling');
    expectRule(auditCss('shell/style.css', '.home-curio-detail h2 { font-weight: 300; }', theme),
        'canonical-css', 'heading presentation');
    expectRule(auditCss('shell/style.css', '.home-guide [class~="ui-guide-heading"] { color: red; }', theme),
        'canonical-css', 'ui-guide-heading');
    expectRule(auditCss('shell/ui/surfaces.css', '.home-guide .ui-guide-panel { color: red; }', theme),
        'canonical-css', 'ui-guide-panel');
    expectRule(auditMarkup(routeFile, '<a class="ui-contextual-link" style="text-decoration: none">Guide</a>', theme),
        'canonical-css', 'ui-contextual-link');
});

test('definition and visual code cannot supply an independent guide article or overlay', () => {
    const file = 'shell/routes/homepageContent.js';
    const source = 'export const homepageDetails = { camp: { blocks: [], render() { return "<article>Camp</article>"; } } };';
    const issues = auditJavaScript(file, source, theme);
    expectRule(issues, 'guide-path', 'camp has no declarative blocks');
    expectRule(issues, 'guide-bypass', 'independent render');
    expectRule(issues, 'guide-bypass', 'Independent article wrapper');
    expectRule(auditJavaScript('shell/routes/homepageCamp.js',
        'import { openOverlay as show } from "../ui/overlays.js"; show(trigger, { panelClass: "custom" });', theme),
    'guide-bypass', 'overlay controller');
    expectRule(auditJavaScript(routeFile, 'const panel = document.createElement("dialog");', theme),
        'guide-bypass', 'Direct creation');
    expectRule(auditMarkup(routeFile, '<div role="dialog"></div>', theme, { allowDialog: false }),
        'guide-bypass', 'Independent');
});

test('the rendering trace detects skipped guides and skipped declarative blocks', async () => {
    const fake = await loadTracedGuideRenderer([
        'function renderDetailPanel(guide) { return "<article>Panel only</article>"; }',
        'function renderDetailBlock(block) { return block.text; }',
        'export function renderHomepageDetailMarkup(guide) {',
        '    return guide.title === "Panel only" ? renderDetailPanel(guide) : "<article>Bypass</article>";',
        '}'
    ].join('\n'), url(routeFile));
    const issues = auditGuideRendering(fake, {
        camp: { title: 'Bypass', blocks: [{ text: 'home.camp.intro' }] },
        pets: { title: 'Panel only', blocks: [{ text: 'home.pets.intro' }] }
    }, definitions, routeFile);
    expectRule(issues, 'guide-path', 'camp skips renderDetailPanel');
    expectRule(issues, 'guide-path', 'pets skips renderDetailBlock');
});

test('hardcoded semantic colors are rejected in CSS and generated SVG', () => {
    const css = auditCss('shell/style.css', '.home-guide { color: rgb(134 211 160); }', theme);
    assert.match(expectRule(css, 'semantic-color', 'color').expected, /--guide-positive/);
    const semanticRole = auditCss('shell/style.css', '.home-guide .is-positive { color: green; }', theme);
    assert.match(expectRule(semanticRole, 'semantic-color', 'color').expected, /--guide-positive/);
    const svg = auditMarkup(routeFile, '<svg><path fill="#e2974a"></path></svg>', theme);
    assert.match(expectRule(svg, 'semantic-color', 'fill').expected, /--rarity-legendary/);
});

test('pixel geometry, owning feature layout and artwork remain valid', () => {
    assertClean(auditCss('shell/style.css', [
        '.home-pets-flow-position { gap: 12px; width: 24px; transform: translateX(8px); }',
        '.home-detail-article h3:not(:where(.ui-guide-panel-flow *)) { margin-bottom: 8px; }',
        '.home-class-tile a { margin-top: auto; }',
        '.home-guide { font: 700 1rem / 20px system-ui; color: var(--guide-positive); }',
        '.other-page { font-size: 13px; }'
    ].join('\n'), theme));
    assertClean(auditMarkup(routeFile,
        '<div class="ui-panel-with-icon ui-guide-divider" style="align-items:center;gap:16px;padding-block:12px"></div>', theme));
    assertClean(auditMarkup(routeFile,
        '<svg width="32" height="20" style="padding: 4px"><path fill="#697386"/><text font-size=".95rem">Caption</text></svg>', theme));
});


test('minimum typography rejects direct, inherited, token and calculated undersizing', () => {
    const examples = [
        'font-size:.9rem', 'font:700 .9rem/1.4 system-ui', 'font-size:.9em',
        'font-size:99%', 'font-size:smaller', 'font-size:calc(1rem - .1rem)',
        'font-size:calc(.95rem * .9)', 'font-size:min(1rem, .9rem)',
        'font-size:clamp(.8rem, 3vw, 1rem)', 'font-size:var(--missing, .9rem)',
        '--ui-guide-caption:400 .9rem/1.4 system-ui',
        '--guide-font-size:.9rem; font-size:var(--guide-font-size)'
    ];
    for (const declaration of examples) {
        const rule = '@media(max-width:480px){.home-guide{' + declaration + '}}';
        expectRule(auditCss('shell/style.css', rule, theme), 'font-min', 'below 0.95rem');
    }
    expectRule(auditMarkup(routeFile, '<svg><text font-size=".9rem">Caption</text></svg>', theme), 'font-min', 'font-size');
    expectRule(auditMarkup(routeFile, '<p style="font-size:calc(.95rem - .01rem)">Caption</p>', theme), 'font-min', 'font-size');
    expectRule(auditJavaScript(routeFile, 'node.style.fontSize="90%";', theme), 'font-min', 'font-size');
    expectRule(auditCss('shell/style.css', ':root{font-size:95%}', theme), 'font-min', 'below 1rem');
    assertClean(auditCss('shell/style.css', 'html{font-size:100%}', theme));
    assertClean(auditCss('shell/style.css',
        '.home-guide{font-size:clamp(.95rem,2vw,1.2rem)} .home-title{font:700 calc(1rem - .02rem)/1.4 system-ui}', theme));
});

test('compact shared field labels must explicitly exclude guide overlays', () => {
    const file = 'shell/ui/controls.css';
    const outsideGuide = '.ui-field-label:not(.ui-guide-overlay *)';
    assertClean(auditCss(file, outsideGuide + '{font-size:.8rem}', theme));
    expectRule(auditCss(file, outsideGuide + '{font-size:12px}', theme), 'font-px', 'pixel');
    expectRule(auditCss(file, outsideGuide + ',.engineering-field-label{font-size:.8rem}', theme), 'font-min', 'below 0.95rem');
});

test('text scaling rejects direct CSS, nested SVG and responsive viewport shrinkage', () => {
    for (const declaration of ['scale:.9', 'zoom:80%', 'transform:translateX(1px) scaleX(.9)',
        'transform:matrix(.8,0,0,1,0,0)', 'text-size-adjust:90%', '-webkit-text-size-adjust:85%',
        'font-size-adjust:.4']) {
        expectRule(auditCss('shell/style.css', '.home-guide{' + declaration + '}', theme), 'font-scale', 'shrink');
    }
    expectRule(auditMarkup(routeFile,
        '<svg><g transform="scale(.8)"><text font-size="1rem">Value</text></g></svg>', theme), 'font-scale', 'transform');
    expectRule(auditMarkup(routeFile,
        '<svg viewBox="0 0 320 100" width="100%"><text font-size="1rem">Caption</text></svg>', theme), 'font-scale', 'viewport');
    expectRule(auditMarkup(routeFile,
        '<svg viewBox="0 0 320 100" width="320" height="100" style="width:100%"><text>Caption</text></svg>',
        theme), 'font-scale', 'viewport');
    expectRule(auditMarkup(routeFile, '<svg><text lengthAdjust="spacingAndGlyphs">Caption</text></svg>', theme), 'font-scale', 'lengthAdjust');
    assertClean(auditMarkup(routeFile, '<svg viewBox="0 0 36 36"><g transform="scale(.8)"><path d="M0 0h8"/></g></svg>', theme));
});

test('guide decoration comes from shared artwork and headings do not indent contents', () => {
    expectRule(auditCss('shell/style.css',
        '.ui-guide-section:has(.ui-guide-heading img) > p { padding-inline-start: 20px; }', theme),
    'guide-alignment', 'indentation');
    expectRule(auditJavaScript(routeFile, 'const titleIcon = entry.detail.icon;', theme),
        'guide-title-icon', 'independent guide icon');
    expectRule(auditJavaScript('shell/routes/homepageContent.js',
        'const homepageDetails = { camp: { icon: "hall.png", blocks: [{}] } };', theme),
    'guide-bypass', 'independent icon');
    expectRule(auditMarkup(routeFile, '<h2 class="ui-guide-heading"><span aria-hidden="true">\u25c7</span>Sockets</h2>', theme),
        'guide-heading-icon', 'Decorative Unicode');
    expectRule(auditMarkup(routeFile, '<img class="ui-guide-sprite" data-guide-optical-fit>', theme),
        'guide-icon-art', 'ignores artwork bounds');
    assertClean(auditMarkup(routeFile, '<h2 class="ui-guide-heading">2 \u00d7 bonus</h2>', theme));
});
