import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import en from '../../i18n/ui-en.js';
import ru from '../../i18n/ui-ru.js';
import gameEn from '../../i18n/game-en.js';
import gameRu from '../../i18n/game-ru.js';
import { hasDisplayLabel, setLocale, translateLabel } from '../../i18n/locale.js';
import { buildCatalog, catalogFilterTypes, filterCatalog, parseCatalogFilters } from '../../items/catalog.js';
import { resolveTopLevelRoute } from '../routing/routeResolver.js';
import { buildCardsData } from '../../cards/app/cardsDataLoader.js';
import { buildDesktopBrowserSections, buildMobileBrowserSections } from '../../cards/app/browserModel.js';
import { decodeCardsRouteState, resolveCardsRouteState } from '../../cards/app/urlState.js';
import { resolveToolsRouteState } from '../../tools/app/urlState.js';
import { hasHomepageOverlay, renderAboutSectionMarkup, renderMechanicsOverlayMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { bonusDestination, homepageDetailHref, homepageDetails, homepageGuideNavigation, homepageGuideSections, homepageGoals, homepageGuides, homepageSections } from './homepageContent.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const definitions = readJson('../../bonuses/bonuses.json').bonus_types;
const itemData = readJson('../../items/items.json');
const itemSources = readJson('../../items/item-sources.json');
const cardData = readJson('../../cards/cards.json');
const mechanicsCards = homepageSections.flatMap(section => section.cards);
const cards = [...homepageGoals, ...mechanicsCards];
const destinations = [
    ...cards.flatMap(card => [card.primary, ...(card.related ?? [])].filter(Boolean)),
    ...homepageGoals.flatMap(card => card.links)
];

test('homepage mechanics and related goals use the game menu icons', () => {
    const markup = renderAboutSectionMarkup(definitions);
    const icons = [...markup.matchAll(/<img class="home-sprite" src="\/shell\/images\/mechanics\/([^"]+)" alt="">/g)]
        .map(([, filename]) => filename.replace(/\?v=[a-f0-9]+$/, ''));
    assert.deepEqual(icons, [
        'evitania-online.png',
        'account-progression.png',
        'talents.png',
        'difficulties.png',
        'smithing.png',
        'hunter.png',
        'quests.png',
        'bonfire.png',
        'engineer.png',
        'runes.png',
        'curios.png',
        'pets.png',
        'lone-wolf.png',
        'guild/guild.png',
        'camp.png',
        'hourglass.png',
        'smithing.png',
        'engineer.png',
        'camp.png'
    ]);
});

test('About the game opens from the first homepage card and uses responsive comparison panels', () => {
    setLocale('ru');
    try {
        const homepage = renderAboutSectionMarkup(definitions);
        assert.equal(homepage.match(/data-home-card="0:0" data-home-detail="([^"]+)"/)?.[1], 'about-game');
        assert.match(homepage, /<img class="home-sprite" src="\/shell\/images\/mechanics\/evitania-online\.png\?v=[0-9a-f]{10}" alt="">/);
        assert.match(homepage, />Об игре<\/strong>/);
        assert.equal(resolveHomepageDetail('#ag'), 'about-game');
        const detail = homepageDetails['about-game'];
        assert.equal(ru[detail.title], 'Что такое Evitania Online?');
        const markup = renderHomepageDetailMarkup(detail, definitions);
        assert.match(markup, /<strong[^>]*>Evitania Online<\/strong> <span[^>]*>представляет собой/);
        assert.deepEqual([...markup.matchAll(/<h2[^>]*>(?:<span[^>]*data-guide-icon="[^"]+"[^>]*><\/span>)?<span[^>]*>([^<]+)<\/span><\/h2>/g)].map(([, heading]) => heading), [
            'Одиночная игра и социальные механики',
            'Неспешный и долгосрочный прогресс',
            'Ранний доступ и монетизация',
            'Кому подойдёт эта игра?'
        ]);
        assert.deepEqual([...markup.matchAll(/data-guide-icon="([^"]+)"/g)].map(([, icon]) => icon),
            ['people', 'clock', 'cart', 'check-circle', 'alert-circle']);
        assert.match(markup, /class="ui-guide-pair ui-guide-pair-tight ui-guide-pair-collapse"/);
        assert.match(markup, /<h3 class="ui-guide-heading ui-guide-positive">/);
        assert.match(markup, /<h3 class="ui-guide-heading ui-guide-critical">/);
        const lists = [...markup.matchAll(/<ul class="ui-bulleted-list">([\s\S]*?)<\/ul>/g)];
        assert.deepEqual(lists.map(([, list]) => [...list.matchAll(/<li data-i18n="([^"]+)"/g)].map(([, key]) => ru[key])), [
            ['Неспешное и долгосрочное развитие персонажей.', 'Оптимизация характеристик и добычи ресурсов.',
                'Управление несколькими персонажами.', 'Игры для второго монитора или телефона.'],
            ['Полноценную MMORPG.', 'Глубокое социальное взаимодействие.',
                'Развитый сюжет и активный экшен.', 'Быстрое прохождение игрового контента.']
        ]);
    } finally {
        setLocale('en');
    }
});

test('compact gameplay goals preserve direct links and expose only the intended detail URLs', () => {
    const markup = renderAboutSectionMarkup(definitions);
    const search = markup.indexOf('id="home-search-slot"');
    const start = markup.indexOf('home-section-startHere');
    const mechanics = markup.indexOf('home-section-mechanics');
    const gameplay = markup.indexOf('home-section-goals');
    assert.ok(search >= 0 && search < start && start < mechanics && mechanics < gameplay);
    assert.deepEqual(homepageSections[0].cards.map(card => card.detail), ['about-game', 'account-progression']);
    assert.equal(homepageSections[1].id, 'mechanics');
    assert.equal(homepageSections[1].cards.length, 18);
    const goals = markup.slice(gameplay);
    assert.equal(homepageGoals.length, 8);
    assert.equal(mechanicsCards.length, 20);
    assert.ok(mechanicsCards.every(hasHomepageOverlay));
    assert.equal((markup.match(/aria-haspopup="dialog"/g) ?? []).length, 28);
    assert.equal((goals.match(/<article class="home-goal /g) ?? []).length, 8);
    assert.equal((goals.match(/class="home-goal-stats"/g) ?? []).length, 0);
    const statLists = [...goals.matchAll(/<ul class="home-goal-stats"[^>]*>(.*?)<\/ul>/gs)];
    const goalsWithStats = homepageGoals.filter(card => !card.detail && card.stats?.length);
    assert.equal(statLists.length, goalsWithStats.length);
    statLists.forEach(([, markup], index) => {
        assert.equal((markup.match(/<li><a class="ui-stat-link"/g) ?? []).length,
            goalsWithStats[index].stats.length);
        assert.doesNotMatch(markup, /<\/li>\s*,|<button/);
    });
    assert.match(goals, /href="\/tools\?x=a"/);
    assert.doesNotMatch(goals, /home\.rebirthGoal|href="\/tools\?x=h"/);
    assert.match(goals, /href="\/tools\?x=e&amp;em=c"/);
    assert.equal((goals.match(/<button/g) ?? []).length, 8);
    assert.deepEqual([...goals.matchAll(/data-home-detail="([^"]+)"/g)].map(([, id]) => id),
        ['kill-faster', 'monster-loot', 'mine-more-ore', 'gather-more-wood', 'catch-more-fish', 'craft',
            'improve-engineering', 'optimize-camp']);
    assert.match(markup.slice(mechanics, gameplay), /data-home-detail="combat"/);
    assert.match(markup.slice(mechanics, gameplay), /data-home-detail="mining"/);
    assert.match(markup.slice(mechanics, gameplay), /data-home-detail="difficulties"/);
    assert.match(markup.slice(mechanics, gameplay), /data-home-detail="guild"/);
    assert.match(markup.slice(mechanics, gameplay), /data-home-detail="lone-wolf"/);
    assert.match(goals, /href="\/tools\?x=c"/);
    assert.match(markup, /id="home-search-slot"/);
    assert.doesNotMatch(markup, /<input|home\.(guides|questions|database|tools)"/);
    assert.equal(homepageGuides.length, 0);
});

test('Kill faster keeps the compact reference order and separate detail and calculator actions', () => {
    const markup = renderAboutSectionMarkup(definitions);
    const card = markup.match(/<article class="home-goal home-goal-pilot[^"]*">([\s\S]*?)<\/article>/)?.[1].trim();
    assert.ok(card);
    assert.match(card, /^<header class="home-goal-heading">[\s\S]*?<\/header>\s*<p data-i18n="home.killCopy">[^<]+<\/p>\s*<button\b[\s\S]*?data-home-detail="kill-faster"[\s\S]*?<\/button>\s*<div class="home-goal-pilot-divider" aria-hidden="true"><\/div>\s*<a class="ui-calculator-link" href="\/tools\?x=a"[\s\S]*?<\/a>$/);
    assert.doesNotMatch(card, /<ul|<li|home-goal-links/);
    assert.equal(en['home.pilot.details'], 'How to improve efficiency');
    assert.equal(ru['home.pilot.details'], 'Как повысить эффективность');
});

test('all mechanics overlays render their destinations as compact text links', () => {
    const fishing = mechanicsCards.find(card => card.detail === 'fishing');
    const compactFixture = { ...fishing, detail: undefined };
    for (const card of [compactFixture, ...mechanicsCards.filter(card => !card.detail)]) {
        const markup = renderMechanicsOverlayMarkup(card, definitions);
        const expectedStats = card.stats.map(id => bonusDestination(id, definitions));
        const expectedTools = [card.primary, ...(card.related ?? [])].filter(Boolean);
        const links = Array.from(markup.matchAll(/<li>(?:<div class="ui-guide-tool ui-guide-tool-calculator">)?<a class="([^"]+)" href="([^"]+)"/g),
            ([, classes, href]) => [classes, href.replaceAll('&amp;', '&')]);
        assert.deepEqual(links, [
            ...expectedStats.map(link => ['ui-stat-link', link.href]),
            ...expectedTools.map(link => [
                link.href.startsWith('/tools?') ? 'ui-calculator-link' : 'ui-contextual-link',
                link.href
            ])
        ], card.label);
        assert.equal(markup.includes('class="home-overlay-links"'), expectedTools.length > 0, card.label);
        assert.match(markup, /class="home-overlay-stats"/, card.label);
        assert.doesNotMatch(markup, /<p\b|<button|ui-button|overlaySummary/, card.label);
    }
    const unavailable = renderMechanicsOverlayMarkup(compactFixture, [], true);
    assert.match(unavailable, /href="\/bonuses" data-shell-link><span data-i18n="home.statsUnavailable"/);
});

test('homepage contextual links share a decorative arrow and preserve distinct link types', () => {
    const contextualClass = 'ui-contextual-link';
    const controls = readFileSync(new URL('../ui/controls.css', import.meta.url), 'utf8');
    assert.match(controls, /\.ui-contextual-link::after\s*\{\s*content: "\\00a0\\2192" \/ "";/);

    const homepage = renderAboutSectionMarkup(definitions);
    assert.match(homepage, new RegExp(`class="home-detail-trigger ${contextualClass} ui-button-text"`));
    for (const [id, detail] of Object.entries(homepageDetails)) {
        const markup = renderHomepageDetailMarkup(detail, definitions);
        assert.doesNotMatch(markup, /\u2192|&rarr;|&#(?:8594|x2192);/i, id);
        assert.doesNotMatch(markup, /class="[^"]*(?:ui-stat-link|ui-calculator-link)[^"]*ui-contextual-link/, id);
        for (const block of detail.blocks) {
            for (const resource of [block.resource, ...(block.resources ?? [])].filter(Boolean)) {
                if (resource.href.startsWith('/tools?')) continue;
                const href = resource.href.replaceAll('&', '&amp;');
                assert.ok(markup.includes(`class="${contextualClass}" href="${href}"`), resource.label);
            }
        }
    }

    const hunter = renderHomepageDetailMarkup(homepageDetails.hunter, definitions);
    assert.equal((hunter.match(/class="ui-contextual-link"/g) ?? []).length, 7);
    assert.match(hunter, /class="ui-contextual-link" href="\/bonuses\?v=i&amp;iy=h"[^>]*><span data-i18n="home.hunter.calculatorUpgrades"/);

    for (const dictionary of [en, ru]) {
        for (const [key, label] of Object.entries(dictionary).filter(([key]) => key.startsWith('home.'))) {
            assert.doesNotMatch(label, /\u2192\s*$/, key);
        }
    }
});

test('pilot articles keep the reference structure, localized copy, and exact destinations', () => {
    for (const [id, detail] of Object.entries(homepageDetails)) {
        assert.equal(resolveHomepageDetail(`?other=1&detail=${id}`), id);
        const markup = renderHomepageDetailMarkup(detail, definitions);
        for (const [, label] of markup.matchAll(/data-i18n="([^"]+)"/g)) {
            if (label.includes(':')) {
                const [group, term] = label.split(':');
                assert.ok(gameEn[group]?.[term] && gameRu[group]?.[term], label);
            } else {
                assert.ok(en[label]?.trim() && ru[label]?.trim(), label);
            }
        }
        for (const block of detail.blocks) {
            const stats = [
                ...(block.stats ?? []),
                ...(block.groups ?? []).flatMap(group => group.stats),
                ...(block.inline?.stat ? [block.inline.stat] : [])
            ];
            for (const stat of stats) {
                const { id, label = `stat:${id}` } = typeof stat === 'string' ? { id: stat } : stat;
                assert.ok(markup.includes(`href="${bonusDestination(id, definitions).href}"`), id);
                assert.ok(markup.includes(`data-i18n="${label}"`), id);
            }
            for (const paragraph of block.paragraphs ?? []) {
                assert.ok(markup.includes(`<p data-i18n="${paragraph}"`), paragraph);
            }
        }
        if (['combat', 'kill-faster', 'monster-loot'].includes(id)) {
            assert.ok(markup.lastIndexOf('home.pilot.tools') > markup.lastIndexOf('home-detail-stat-links'));
            assert.match(markup, /class="ui-guide-tool ui-guide-tool-calculator"[\s\S]*?class="ui-calculator-link" href="\/tools\?x=a"/);
        }
    }
    const anchors = Object.keys(homepageDetails).map(id => {
        const href = homepageDetailHref(id);
        assert.match(href, /^\/#(?:[a-z]{1,2})$/);
        assert.equal(resolveHomepageDetail(href.slice(1)), id);
        return href;
    });
    assert.equal(new Set(anchors).size, anchors.length);
    assert.equal(resolveHomepageDetail('#hh11'), 'hourglass');
    assert.equal(resolveHomepageDetail('#fi2'), 'fishing');
    assert.equal(resolveHomepageDetail('#q2'), 'quests');
    assert.equal(resolveHomepageDetail('#q3'), 'quests');
    assert.equal(resolveHomepageDetail('#q4'), null);
    assert.equal(resolveHomepageDetail('#hh12'), null);
    assert.equal(resolveHomepageDetail('#mi2'), null);
    assert.equal(resolveHomepageDetail('?detail=constructor'), null);
    assert.equal(resolveHomepageDetail('?detail=mining'), 'mining');
    assert.equal(resolveHomepageDetail(''), null);

    const combat = renderHomepageDetailMarkup(homepageDetails.combat, definitions);
    assert.match(combat, /href="\/cards\?f=act1-act2-act3-act4"[^>]*><span data-i18n="home.pilot.monsters"/);
    assert.equal((combat.match(/class="ui-guide-pair ui-guide-pair-spaced"/g) ?? []).length, 2);
    assert.equal((combat.match(/class="ui-guide-panel ui-guide-panel-flow"/g) ?? []).length, 4);
    assert.equal((combat.match(/class="home-detail-checks"/g) ?? []).length, 2);
    assert.equal((combat.match(/class="ui-guide-icon ui-guide-positive"/g) ?? []).length, 2);
    assert.equal((combat.match(/class="ui-guide-icon ui-guide-critical"/g) ?? []).length, 2);
    assert.match(combat, /<p><a [^>]*href="\/bonuses\?b=caf"[^>]*>[\s\S]*?home.pilot.afkRoleCopy/);

    const kill = renderHomepageDetailMarkup(homepageDetails['kill-faster'], definitions);
    assert.equal((kill.match(/class="ui-guide-section home-detail-with-icon ui-guide-divider ui-guide-divider-before"/g) ?? []).length, 4);
    const headingsWithIcons = markup => [...markup.matchAll(
        /<h3 class="ui-guide-heading"><img class="home-detail-icon"[^>]*><span data-i18n="([^"]+)"/g
    )].map(([, label]) => label);
    assert.deepEqual(headingsWithIcons(combat), [
        'home.pilot.online', 'home.pilot.offline', 'home.timeSkip',
        'home.pilot.survival', 'home.pilot.online', 'home.pilot.offline'
    ]);
    assert.deepEqual(headingsWithIcons(kill), [
        'home.pilot.moreDamage', 'home.pilot.lessDowntime', 'home.pilot.improveSurvival', 'home.pilot.moreAfk'
    ]);
    assert.match(combat, /<h3 class="ui-guide-heading"><span data-i18n="home.pilot.afkRole">[^<]+<\/span><\/h3>/);
    assert.equal((kill.match(/href="\/tools\?x=a"/g) ?? []).length, 2);
    assert.match(kill, /<p><span data-i18n="home.pilot.damageCheck">[^<]+<\/span><a class="ui-calculator-link" href="\/tools\?x=a"[^>]*>[\s\S]*?<\/a>\.<\/p>/);
});

test('homepage stat references resolve to exact bonus definitions, including duplicate compact keys', () => {
    for (const id of new Set([...cards.flatMap(card => card.stats ?? []), 'rift_worker', 'sand_income'])) {
        const destination = bonusDestination(id, definitions);
        assert.ok(destination, id);
        const value = new URL(destination.href, 'https://evitania.local').searchParams.get('b');
        assert.equal(definitions.find(entry => entry.key === value)?.id ?? value, id);
        assert.ok(hasDisplayLabel(destination.label), destination.label);
    }
});

test('homepage links use supported routes, visible catalog filters, and supported tool selections', () => {
    const catalog = buildCatalog(itemData, itemSources, cardData);
    const types = catalogFilterTypes(catalog).filter(type => !itemSources.hidden_type_filters.includes(type));
    const mechanics = [...new Set(catalog.flatMap(item => [...item.mechanics]))]
        .filter(mechanic => !itemSources.hidden_mechanic_filters.includes(mechanic));
    for (const destination of new Set(destinations)) {
        const url = new URL(destination.href, 'https://evitania.local');
        const routeId = resolveTopLevelRoute(url.pathname);
        assert.notEqual(routeId, 'about', destination.href);
        if (routeId === 'catalog' && url.search) {
            const filters = parseCatalogFilters(url.search, types, mechanics, itemSources.filter_keys);
            assert.ok(filters.mechanic, destination.href);
            if (url.searchParams.has('t')) assert.ok(filters.type, destination.href);
            assert.ok(filterCatalog(catalog, filters).length, destination.href);
        }
        if (routeId === 'tools' && url.search) {
            const state = resolveToolsRouteState(url.search);
            assert.ok(['a', 's', 'e', 'c', 'h'].includes(state.calc), destination.href);
            if (url.searchParams.has('em')) assert.equal(state.engineeringMode, 'throughput_calc');
        }
    }
});

test('homepage sprite IDs exist and all custom copy has matching locale entries', () => {
    const itemIds = new Set(itemData.map(item => item.id));
    for (const card of cards) {
        assert.ok(card.icon[0], card.label);
        if (card.icon[1]) assert.ok(itemIds.has(card.icon[1]), card.icon[1]);
    }
    const keys = new Set([
        ...Object.keys(en).filter(key => key.startsWith('home.')),
        ...Object.keys(ru).filter(key => key.startsWith('home.')),
        ...cards.flatMap(card => [card.label, card.description, card.summary].filter(Boolean)),
        ...destinations.map(link => link.note).filter(Boolean),
        ...destinations.filter(link => !link.displayLabel).map(link => link.label)
    ]);
    for (const key of keys) {
        if (key.includes(':')) continue;
        assert.ok(en[key] && ru[key], key);
    }
    setLocale('ru');
    try {
        for (const destination of destinations.filter(link => link.displayLabel)) {
            assert.notEqual(translateLabel(destination.label), destination.label);
        }
    } finally {
        setLocale('en');
    }
});


test('Mining details keep the template order, example, and direct destinations', () => {
    const mining = renderHomepageDetailMarkup(homepageDetails.mining, definitions);
    const guide = renderHomepageDetailMarkup(homepageDetails['mine-more-ore'], definitions);
    const assertOrder = (markup, entries) => {
        let previous = -1;
        for (const entry of entries) {
            const current = markup.indexOf(entry, previous + 1);
            assert.ok(current > previous, entry);
            previous = current;
        }
    };
    const pickaxes = '/bonuses?v=i&amp;iy=g&amp;is=px';
    assertOrder(mining, [
        'home.mining.intro', '/cards?f=or', 'home.mining.toolCopy', pickaxes, 'ui-guide-pair',
        'home.mining.initialAfk', '/#mo', 'm=sm', 'home.mining.efficiency',
        'home.mining.rewards', 'stat:mining_experience'
    ]);
    assertOrder(guide, [
        'home.mining.morePower', 'home.mining.moreSpeed', 'home.mining.moreLoot',
        'home.mining.baseLoot', 'stat:mining_multiloot', 'home.mining.extraLoot', 'stat:drop_quantity',
        'home.mining.moreAfk', '/cards?f=or', pickaxes
    ]);
    assert.match(guide, /80 \+ 25% × 80 = 100/);
    assert.deepEqual([...guide.matchAll(/class="home-detail-threshold" style="--hit-y:([\d.]+)%"/g)].map(([, y]) => Math.round(Number(y) * 1e4) / 1e4),
        [39.6825, 22.2222]);
    assert.equal((guide.match(/class="home-detail-hit-bar is-sufficient"/g) ?? []).length, 5);
    assert.doesNotMatch(mining + guide, /href="\/tools/);
    for (const locale of [en, ru]) {
        for (const [, label] of guide.matchAll(/data-i18n-aria-label="([^"]+)"/g)) {
            assert.ok(locale[label]?.includes('100'), label);
        }
    }
});

test('Woodcutting entries keep the template order, sprites, charts, and filtered destinations', () => {
    const mechanic = renderHomepageDetailMarkup(homepageDetails.woodcutting, definitions);
    const guide = renderHomepageDetailMarkup(homepageDetails['gather-more-wood'], definitions);
    const compact = renderAboutSectionMarkup(definitions).match(
        /<article class="home-goal home-goal-pilot[^"]*">(?:(?!<\/article>)[\s\S])*?data-home-detail="gather-more-wood"[\s\S]*?<\/article>/
    )?.[0];
    assert.ok(compact);
    assert.match(compact, /data-home-sprite="copper_axe"[\s\S]*home.chopCopy[\s\S]*home.woodcutting.guide[\s\S]*home-goal-pilot-divider[\s\S]*href="\/cards\?f=tr" data-shell-link/);
    assert.match(mechanic, /home.woodcutting.intro[\s\S]*\/cards\?f=tr[\s\S]*home.woodcutting.toolCopy[\s\S]*is=axe[\s\S]*ui-guide-pair[\s\S]*home.woodcutting.initialAfk[\s\S]*#mw[\s\S]*home.woodcutting.processingCopy[\s\S]*\/items\?m=sm[\s\S]*home.woodcutting.efficiency[\s\S]*home.woodcutting.rewards[\s\S]*stat:woodcutting_experience/);
    assert.match(guide, /home.woodcutting.morePower[\s\S]*home.woodcutting.moreSpeed[\s\S]*stat:woodcutting_multiloot[\s\S]*stat:drop_quantity[\s\S]*home.woodcutting.moreAfk[\s\S]*\/cards\?f=tr[\s\S]*is=axe/);
    assert.match(guide, /80 \+ 25% × 80 = 100/);
    assert.deepEqual([...guide.matchAll(/class="home-detail-threshold" style="--hit-y:([\d.]+)%"/g)].map(([, y]) => Math.round(Number(y) * 1e4) / 1e4),
        [39.6825, 22.2222]);
    assert.equal((guide.match(/class="home-detail-hit-bar is-sufficient"/g) ?? []).length, 5);
    for (const sprite of ['copper_axe', 'woodcutting_speed', 'woodcutting_multiloot', 'woodcutting_offline_gains']) {
        assert.ok(guide.includes(`/${sprite}.png`), sprite);
    }
    for (const locale of [en, ru]) {
        assert.match(locale['home.woodcutting.initialAfk'], /50%/);
        for (const [, label] of guide.matchAll(/data-i18n-aria-label="([^"]+)"/g)) {
            assert.match(locale[label], /100/);
        }
    }
    assert.equal(gameRu.stat.woodcutting_speed, 'Скор. Рубки Леса');
    assert.equal(gameRu.stat.woodcutting_crit_damage, 'Крит. Урон Рубки леса');
    const data = buildCardsData(cardData, readJson('../../bonuses/sources/cards.json'),
        readJson('../../bonuses/bonuses.json'), itemData, itemSources);
    const { filter } = decodeCardsRouteState(resolveCardsRouteState('?f=tr'), { data });
    const state = { activeFilters: new Set([filter]), query: '', selectedId: null };
    for (const buildSections of [buildDesktopBrowserSections, buildMobileBrowserSections]) {
        const trees = buildSections(data.categories, state).sections.flatMap(section => section.entries)
            .map(({ card }) => card.id);
        assert.deepEqual(trees.sort(), ['ash_tree', 'goak_tree', 'ironwood_tree', 'palm_tree', 'pyrewood_tree']);
    }
});

test('homepage cards links apply their URL without restoring the last cards filter', () => {
    const markup = [
        renderAboutSectionMarkup(definitions),
        ...['combat', 'monster-loot', 'mining', 'mine-more-ore'].map(id =>
            renderHomepageDetailMarkup(homepageDetails[id], definitions))
    ].join('');
    const links = [...markup.matchAll(/<a\b[^>]*href="(\/cards\?f=(?:act1-act2-act3-act4|or))"[^>]*>/g)];
    assert.equal(links.filter(([, href]) => href === '/cards?f=act1-act2-act3-act4').length, 3);
    assert.equal(links.filter(([, href]) => href === '/cards?f=or').length, 3);
    for (const [tag] of links) {
        assert.match(tag, /data-shell-link/);
        assert.doesNotMatch(tag, /data-shell-route/);
    }
});

test('monster loot reuses the compact guide card with a direct cards link', () => {
    const markup = renderAboutSectionMarkup(definitions);
    const card = [...markup.matchAll(/<article class="home-goal home-goal-pilot[^"]*">([\s\S]*?)<\/article>/g)]
        .map(([, content]) => content)
        .find(content => content.includes('data-home-detail="monster-loot"'));
    assert.ok(card);
    assert.match(card, /data-i18n="home.loot"[\s\S]*data-i18n="home.lootCopy"[\s\S]*data-i18n="home.loot.details"[\s\S]*home-goal-pilot-divider[\s\S]*href="\/cards\?f=act1-act2-act3-act4"/);
    assert.doesNotMatch(card, /href="\/tools|home-goal-stats/);
    assert.equal(resolveHomepageDetail('?detail=monster-loot'), 'monster-loot');
});

test('monster loot links localized stats and shows four proportional drop-frequency bars', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails['monster-loot'], definitions);
    assert.match(markup, /href="\/#kf"/);
    assert.match(markup, /href="\/cards\?f=act1-act2-act3-act4"/);
    assert.match(markup, /href="\/tools\?x=a"/);
    const stats = [...markup.matchAll(/<a class="ui-stat-link" href="\/bonuses\?b=(\w+)"[^>]*><span data-i18n="stat:(\w+)"/g)]
        .map(([, key, stat]) => [key, stat]);
    assert.deepEqual(stats, [
        ['cm', 'combat_multiloot'],
        ['dq', 'drop_quantity'],
        ['cdc', 'card_drop_chance'],
        ['rdc', 'rune_drop_chance']
    ]);
    for (const [, stat] of stats) {
        assert.ok(gameEn.stat[stat]);
        assert.ok(gameRu.stat[stat]);
        assert.notEqual(gameRu.stat[stat], gameEn.stat[stat]);
    }
    assert.equal((markup.match(/class="ui-guide-panel ui-guide-panel-flow"/g) ?? []).length, 3);
    const rows = [...markup.matchAll(/<div class="home-detail-frequency-row">\s+<span>(\d+)<\/span>\s+<div class="ui-bar" aria-hidden="true" style="width: (\d+)%"><\/div>\s+<span>×(\d+)<\/span>/g)]
        .map(([, quantity, width, frequency]) => [Number(quantity), Number(width), Number(frequency)]);
    assert.deepEqual(rows, [[0, 25, 1], [100, 50, 2], [200, 75, 3], [300, 100, 4]]);
});

test('mechanic time skip sections use shared markup and link to the consumables', () => {
    for (const [mechanic, query, sprite] of [
        ['smithing', 'sofu', '/items/images/materials/act1/solid_fuel.png'],
        ['combat', '1hh,8hh,24hh', '/items/images/usables/1_hour_hourglass.png'],
        ['mining', '1hh,8hh,24hh', '/items/images/usables/1_hour_hourglass.png'],
        ['woodcutting', '1hh,8hh,24hh', '/items/images/usables/1_hour_hourglass.png']
    ]) {
        const markup = renderHomepageDetailMarkup(homepageDetails[mechanic], definitions);
        const section = [...markup.matchAll(/<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">([\s\S]*?)<\/section>/g)]
            .find(([, body]) => body.includes('data-i18n="home.timeSkip"'))?.[1];
        assert.ok(section, mechanic);
        assert.ok(section.includes('<h3 class="ui-guide-heading">'), mechanic);
        const images = [...section.matchAll(/src="([^"]+)"/g)];
        assert.ok(images.some(([, src]) => src.replace(/\?v=[a-f0-9]+$/, '') === sprite), mechanic);
        assert.ok(section.includes(`class="ui-contextual-link" href="/items?i=${query}"`), mechanic);
        assert.ok(section.includes(`data-i18n="home.timeSkip.${mechanic}"`), mechanic);
        assert.ok(en[`home.timeSkip.${mechanic}`]);
        assert.ok(ru[`home.timeSkip.${mechanic}`]);
    }
});

test('story quests preserve act totals, rewards and filters', async context => {
    context.after(() => setLocale('en'));
    setLocale('ru');
    const { acts, filterQuests, renderQuests } = await import('./homepageQuests.js');
    assert.deepEqual(acts.map(act => [act.rows.length, act.total, act.rewards]),
        [[29, 416100, 20], [16, 1200000, 8], [25, 23700000, 3]]);
    for (const act of acts) {
        assert.equal(filterQuests(act, true, '').length, act.rewards);
    }
    assert.equal(filterQuests(acts[0], true, 'АВТОБОЙ')[0].number, 1);
    assert.equal(filterQuests(acts[2], false, 'Кеприю')[0].number, 25);
    const sections = homepageGuideSections.quests;
    assert.deepEqual(homepageGuideNavigation.quests.labels, { navigation: 'home.quests.navigation' });
    assert.deepEqual(sections.map((_, index) => homepageDetailHref('quests', index)), ['/#q', '/#q2', '/#q3']);
    assert.deepEqual(homepageDetails.quests.blocks, sections[0].blocks);
    for (const [index, section] of sections.entries()) {
        const page = renderHomepageDetailMarkup(section, definitions);
        assert.equal(page.match(/class="home-quest-row"/g)?.length, acts[index].rows.length);
        assert.doesNotMatch(page, /data-acts/);
    }
    const markup = renderHomepageDetailMarkup(homepageDetails.quests, definitions);
    assert.match(markup, /href="\/cards\?c=bo"[^>]*>Кабанов<\/a> ×3/);
    assert.match(markup, /href="\/items\?i=anbo"[^>]*>Кость животного<\/a>, /);
    assert.match(markup, /href="\/items\?i=bome"[^>]*>Мясо кабана<\/a> ×5/);
    assert.match(markup, /Создай оружие<small/);
    assert.match(markup, /<div class="home-quest-reward">Карта<\/div>/);
    assert.match(markup, /href="\/items\?i=bd"[^>]*>Карта Вестника Смерти<\/a>/);
    assert.doesNotMatch(markup, /data-home-overlay-detail|<small class="ui-guide-caption"><a/);
    assert.match(markup, /Всего золота: 416,100/);
    assert.doesNotMatch(markup, /href="\/items\?i=go1"|<div class="home-quest-gold"><a/);
    assert.doesNotMatch(markup, /ui-contextual-link|data-contextual-link/);
    assert.equal(markup.match(/<a class="ui-stat-link"/g)?.length, markup.match(/<a /g)?.length);
    assert.equal(filterQuests(acts[0], true, 'Кость животного, Мясо кабана')[0].number, 2);
    for (const act of acts) {
        for (const row of act.rows) {
            assert.doesNotMatch(row.reward, /×1\b/);
            assert.doesNotMatch(row.reward, /\]\((?!\/items\?i=[a-z0-9]+\))/);
            assert.doesNotMatch(row.title, /\]\((?!\/(?:items\?i|cards\?c)=[a-z0-9]+\))/);
        }
    }
    assert.match(markup, /Предметные награды/);
    assert.match(markup, /<div class="global-search-field">\s*<svg[^>]*>.*?<\/svg>\s*<input type="search" class="global-search-input ui-input"/s);
    assert.doesNotMatch(markup, /data-road|data-number=/);
    assert.equal(markup.match(/<small class="ui-guide-caption">/g)?.length, acts[0].rows.length);
    const choices = [...markup.matchAll(/<button type="button" class="ui-button-choice ui-guide-overlay-section-button(?: active)?" aria-current="(true|false)"/g)];
    assert.deepEqual(choices.map(match => match[1]), ['true', 'false']);
    setLocale('en');
    for (const index of sections.keys()) {
        const html = renderQuests(index, label => label);
        assert.doesNotMatch(html, /\p{Script=Cyrillic}/u);
        assert.match(html, /Search quests or rewards/);
    }
    assert.match(renderQuests(0, label => label), /Kill Boars .*3/);
    assert.match(renderQuests(1, label => label), /Light the Bonfire in Act 2 Town/);
    assert.match(renderQuests(2, label => label), /Kill Kepria, the Mindbreaker/);
});
