import { fileURLToPath } from 'node:url';
import { publicationRoot } from './lib/build-config.js';
import { compilePictures, pictureMarkup } from './lib/imageAtlas.js';
import assert from 'node:assert/strict';
import { statSync, utimesSync, mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parse } from 'parse5';
import { t } from '../i18n/locale.js';
import { buildPageCatalog, loadPageData, localizedPath, publicSlug, addressLocales, siteLocales, siteOrigin } from './lib/ssg-pages.js';
import { renderPage, pageMetadata } from './lib/ssg-markup.js';
import { sourceDescriptions, statDescriptions } from './lib/ssg-descriptions.js';
import { buildSsg, prepareOutputDirectory, writeLocalizedPages, publicationHeaders, serializePublishedRoutes, sitemap } from './build-ssg.js';
import { createPublishedRouteRegistry, publishedLinkHref } from '../shell/routing/navigation.js';
import { onRequest } from '../functions/_middleware.js';

const catalog = buildPageCatalog();
const data = loadPageData();
const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('SSG indexes preserve source order and all matching bonuses', () => {
    for (const [id, sources] of data.sourcesByItem) {
        assert.deepEqual(sources, data.sources.filter(source => (source.item_id ?? source.id) === id));
    }
    for (const [id, entries] of data.entriesByBonus) {
        assert.deepEqual(entries, data.sources.flatMap(source =>
            source.bonuses.filter(bonus => bonus.bonus === id).map(bonus => ({ source, bonus }))));
    }
});

test('the source shell leaves homepage content to the renderer', () => {
    assert.doesNotMatch(template, /home-hero|site-version/);
});
function* walk(node) {
    yield node;
    for (const child of node.childNodes ?? []) yield* walk(child);
}
const attr = (node, name) => node.attrs?.find(entry => entry.name === name)?.value;
const content = node => [...walk(node)].filter(child => child.nodeName === '#text').map(child => child.value.trim()).join(' ');
function documentFor(kind, id, locale) {
    const page = catalog.byEntity.get(kind + ':' + id);
    assert(page, kind + ':' + id);
    return [...walk(parse(renderPage(template, page, data, catalog, locale)))];
}

test('quest targets and rewards use localized card and item links', () => {
    for (const locale of siteLocales) {
        const nodes = ['quests', 'quests/act-2', 'quests/act-3'].flatMap(id => documentFor('guide', id, locale));
        const acts = nodes.filter(node => attr(node, 'class')?.split(' ').includes('home-quests'));
        assert.deepEqual(acts.map(act => [...walk(act)].filter(node => attr(node, 'class') === 'home-quest-row').length),
            [29, 16, 25], locale);
        const links = acts.flatMap(act => [...walk(act)].filter(node => node.tagName === 'a'));
        for (const link of links) {
            const href = attr(link, 'href');
            assert.ok(href.startsWith('/' + locale + '/'), href);
            const target = catalog.byPath.get(href.slice(3));
            assert.ok(target, href);
            assert.ok(['monster', 'item'].includes(target.kind), href);
        }
        for (const [ru, en, entity] of [['Кабанов', 'Boars', 'monster:boar'], ['Кость животного', 'Animal Bone', 'item:animal_bone'],
            ['Мясо кабана', 'Boar Meat', 'item:boar_meat'], ['Летучая мышь', 'Bat', 'item:pet_basic_bat']]) {
            const label = locale === 'ru' ? ru : en;
            const target = catalog.byEntity.get(entity);
            assert.ok(target, entity);
            const link = links.find(node => content(node) === label);
            assert.ok(link, label);
            assert.equal(attr(link, 'href'), localizedPath(target, locale));
        }
    }
});

test('all public entities have stable, unique links and reciprocal localized sitemap entries', () => {
    assert.equal(catalog.pages.filter(page => page.kind !== 'bonus-source').length, 908);
    assert.equal(catalog.pages.filter(page => page.kind === 'bonus-source').length, 100);
    assert.ok(catalog.pages.some(page => page.kind === 'bonus-source' && page.path === '/mechanics/hourglass/awakening/'));
    const paths = new Set(catalog.pages.flatMap(page => addressLocales.map(locale => localizedPath(page, locale))));
    assert.equal(paths.size, catalog.pages.length * addressLocales.length);
    assert.equal(catalog.byEntity.get('stat:con').path, '/bonuses/con-id/');
    assert([...paths].every(path => !path.split('/').some(segment => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(segment))));
    const xml = sitemap(catalog);
    assert.equal(xml.match(/hreflang="x-default"/g).length, paths.size);
    for (const page of catalog.pages) {
        assert(xml.includes('hreflang="x-default" href="' + siteOrigin + page.path + '"'));
        for (const locale of addressLocales) {
            assert(xml.includes('<loc>' + siteOrigin + localizedPath(page, locale) + '</loc>'));
        }
    }
    assert.equal(xml.match(/<loc>/g).length, paths.size);
    assert(!xml.includes('curio-gacha'));
    assert(!/<loc>[^<]*\?/.test(xml));
});

test('live links use the same static routes while multiple item IDs retain the existing shared address', () => {
    const registry = createPublishedRouteRegistry(JSON.parse(serializePublishedRoutes(catalog, data)));
    assert.equal(publishedLinkHref('/items?i=bl', 'ru', registry), '/ru/items/blueprint/');
    assert.equal(publishedLinkHref('/items?i=bl,id', 'ru', registry), '/ru/items/?i=bl,id');
    assert.equal(publishedLinkHref('/items?i=bl&q=ore', 'en', registry), '/en/items/blueprint/?q=ore');
    assert.equal(publishedLinkHref('/cards?c=bo&t=d', 'en', registry), '/en/cards/boar/?t=d');
    const guides = {
        hh: ['hourglass', 'sand-generators', 'upgrades', 'timeline-engine', 'awakening', 'rifts',
            'hourglass-shop', 'restoration-of-eternity', 'dragons', 'secret-knowledge', 'rebirth'],
        fi: ['fishing', 'for-nerds/magic-find-choosing-an-outcome', 'for-nerds/trophy-record-weight-bonus',
            'for-nerds/fish-weight-calculation', 'for-nerds/trophy-probability', 'for-nerds/fishing-power-landing-probability',
            'for-nerds/fishing-multiloot', 'for-nerds/fishing-focus', 'for-nerds/manual-fishing-catch-limit',
            'for-nerds/fishing-xp-calculation']
    };
    for (const locale of siteLocales) {
        for (const [key, [guide, ...sections]] of Object.entries(guides)) {
            const base = '/' + locale + '/guides/' + guide + '/';
            assert.equal(publishedLinkHref('/#' + key, locale, registry), base);
            sections.forEach((slug, index) => {
                const path = base + slug + '/';
                assert.equal(publishedLinkHref('/#' + key + (index + 2), locale, registry), path);
                assert.equal(catalog.byPath.get(path.slice(3)).sectionIndex, index + 1);
            });
        }
    }
    assert.equal(catalog.byPath.has('/guides/account-progression/'), false);
    for (const [act, hash] of [[1, '/#ap'], [2, '/#ap2'], [3, '/#ap3']]) {
        const path = `/guides/account-progression/act-${act}/`;
        assert.equal(catalog.byPath.get(path).href, hash);
        for (const locale of ['', 'en', 'ru']) {
            assert.equal(publishedLinkHref(hash, locale, registry), (locale ? '/' + locale : '') + path);
        }
    }
    assert.equal(publishedLinkHref('/#q', '', registry), '/guides/quests/act-1/');
    assert.equal(publishedLinkHref('/items/?i=bl', '', registry), '/items/blueprint/');
    assert.equal(publishedLinkHref('/ru/smith/?i=bdg#recipe', '', registry), '/smith/bone-dagger/#recipe');
    assert.equal(publishedLinkHref('/#q', 'en', registry), '/en/guides/quests/act-1/');
    assert.equal(publishedLinkHref('/#q2', 'ru', registry), '/ru/guides/quests/act-2/');
    assert.equal(publishedLinkHref('/#q3', 'en', registry), '/en/guides/quests/act-3/');
    assert.equal(publishedLinkHref('/bonuses?v=i&iy=g', 'en', registry), '/en/mechanics/gear/');
    assert.equal(publishedLinkHref('/bonuses?v=i&iy=i&is=bs_character', 'ru', registry), '/ru/mechanics/base-stats/character/');
    assert.equal(publishedLinkHref('/bonuses?v=i&iy=g&is=px', 'en', registry), '/en/mechanics/gear/pickaxe/');
    assert.equal(publishedLinkHref('/bonuses?v=i', 'ru', registry), '/ru/mechanics/');
    assert.equal(publishedLinkHref('/ru/bonuses/?v=i&iy=g&ih=weapon', 'ru', registry), '/ru/mechanics/gear/?ih=weapon');
    assert.equal(publishedLinkHref('/bonuses?v=b&c=w', 'ru', registry), '/ru/bonuses/?v=b&c=w');
    assert.equal(publishedLinkHref('/ru/smith/?i=cbt&mc=0', 'ru', registry), '/ru/smith/copper-boots/?mc=0');
    for (const id of Object.keys(data.smith.recipesByItemId)) {
        const page = catalog.byEntity.get('smith:' + id);
        assert.ok(page, id);
        assert.equal(publishedLinkHref('/smith?i=' + data.smith.itemsById[id].key, 'ru', registry), '/ru' + page.path);
    }
    assert.equal(publishedLinkHref('/smith?a=sm', 'ru', registry), '/ru/smith/?a=sm');
});

test('bonus source pages have indexable metadata and legacy URLs redirect to their static page', async () => {
    const manifest = serializePublishedRoutes(catalog, data);
    const registry = createPublishedRouteRegistry(JSON.parse(manifest));
    for (const page of catalog.pages.filter(page => page.kind === 'bonus-source')) {
        for (const locale of siteLocales) {
            assert.equal(publishedLinkHref(page.href, locale, registry), localizedPath(page, locale));
        }
    }
    const path = '/ru/mechanics/hourglass/';
    assert.equal(publishedLinkHref('/ru/bonuses/?v=i&iy=hg', 'ru', registry), path);
    assert.equal(publishedLinkHref('/bonuses?v=i&iy=hg&is=hr&iq=rift', 'ru', registry), '/ru/mechanics/hourglass/rift/?iq=rift');
    const page = documentFor('bonus-source', 'hourglass', 'ru');
    assert.match(content(page.find(node => node.tagName === 'title')), /Песочные часы/);
    assert.match(content(page.find(node => node.tagName === 'main')), /Рифт песков времени/);
    const response = await onRequest({
        request: new Request(siteOrigin + '/ru/bonuses/?v=i&iy=hg'),
        env: { ASSETS: { fetch: async request => {
            assert.equal(new URL(request.url).pathname, '/shell/routing/published-routes.json');
            return new Response(manifest);
        } } },
        next: async () => { throw new Error('Legacy URL should redirect'); }
    });
    assert.equal(response.status, 301);
    assert.equal(response.headers.get('Location'), siteOrigin + path);
    const neutral = await onRequest({
        request: new Request(siteOrigin + '/bonuses/?v=i&iy=hg&iq=rift'),
        env: { ASSETS: { fetch: async () => new Response(manifest) } },
        next: async () => { throw new Error('Legacy neutral URL should redirect'); }
    });
    assert.equal(neutral.headers.get('Location'), siteOrigin + '/mechanics/hourglass/?iq=rift');
    const rootResponse = await onRequest({
        request: new Request(siteOrigin + '/ru/bonuses/?v=i'),
        env: { ASSETS: { fetch: async () => new Response(manifest) } },
        next: async () => { throw new Error('Legacy mechanics URL should redirect'); }
    });
    assert.equal(rootResponse.status, 301);
    assert.equal(rootResponse.headers.get('Location'), siteOrigin + '/ru/mechanics/');
    const childResponse = await onRequest({
        request: new Request(siteOrigin + '/ru/bonuses/?v=i&iy=i&is=bs_character'),
        env: { ASSETS: { fetch: async () => new Response(manifest) } },
        next: async () => { throw new Error('Legacy mechanics filter URL should redirect'); }
    });
    assert.equal(childResponse.status, 301);
    assert.equal(childResponse.headers.get('Location'), siteOrigin + '/ru/mechanics/base-stats/character/');
    const mechanics = documentFor('section', 'mechanics', 'ru');
    const bonuses = documentFor('section', 'bonuses', 'ru');
    assert(mechanics.some(node => node.tagName === 'a' && attr(node, 'href') === path));
    assert(!bonuses.some(node => node.tagName === 'a' && attr(node, 'href') === path));
    assert.equal(catalog.byEntity.get('bonus-source:hourglass').routeId, 'bonuses');
    for (const page of catalog.pages.filter(page => page.kind === 'bonus-source' && page.sourceFilter)) {
        const parent = catalog.byEntity.get('bonus-source:' + page.sourceType);
        assert(page.path.startsWith(parent.path));
        assert.match(page.path.slice(parent.path.length), /^[^/]+\/$/);
        const metadata = pageMetadata(page, data, catalog, 'ru');
        assert.equal(metadata.trail.at(-2)[1], localizedPath(parent, 'ru'));
    }
});

test('homepage and guides contain localized gameplay information and crawlable links without JavaScript', () => {
    for (const locale of siteLocales) {
        const home = documentFor('section', 'about', locale);
        assert.equal(attr(home.find(node => node.tagName === 'html'), 'lang'), locale);
        assert(home.some(node => node.tagName === 'a' && attr(node, 'href') === '/' + locale + '/guides/engineer/'));
        assert(!/\{[a-zA-Z]+\}/.test(content(home.find(node => node.tagName === 'main'))));
        for (const guide of catalog.pages.filter(page => page.kind === 'guide')) {
            const nodes = documentFor('guide', guide.id, locale);
            assert(nodes.some(node => node.tagName === 'h1'));
            const main = content(nodes.find(node => node.tagName === 'main'));
            assert(main.length > 100, guide.id);
            assert(!/\{[a-zA-Z]+\}/.test(main), guide.id);
        }
    }
});

test('item, bonus, card and calculator pages use current catalog data and original application destinations', () => {
    const blueprint = documentFor('item', 'blueprint', 'ru');
    const main = blueprint.find(node => node.tagName === 'main');
    assert.match(content(main), /Чертёж/);
    assert.match(content(main), /Инженер/);
    const root = blueprint.find(node => attr(node, 'id') === 'shell-root');
    assert.equal(attr(root, 'data-page-href'), '/items?i=bl');
    assert.equal(attr(root, 'data-page-path'), '/ru/items/blueprint/');
    assert.equal(attr(blueprint.find(node => attr(node, 'rel') === 'canonical'), 'href'), siteOrigin + '/ru/items/blueprint/');
    const bonus = documentFor('stat', 'attack_speed', 'en');
    assert.match(content(bonus.find(node => node.tagName === 'main')), /Bone Dagger/);
    const card = documentFor('monster', 'boar', 'en');
    assert.match(content(card.find(node => node.tagName === 'main')), /Boar Meat 1 in 4/);
    assert(card.some(node => attr(node, 'href') === '/en/items/boar-meat/'));
    const tool = documentFor('tool', 'engineering-planner', 'en');
    assert.match(content(tool.find(node => node.tagName === 'main')), /Calculate production rates/);
});

test('SEO metadata describes actual localized content and distinguishes seasonal item variants', () => {
    const registry = createPublishedRouteRegistry(JSON.parse(serializePublishedRoutes(catalog, data)));
    for (const locale of siteLocales) {
        const titles = new Set();
        const descriptions = new Set();
        for (const page of catalog.pages) {
            const metadata = pageMetadata(page, data, catalog, locale);
            assert(!titles.has(metadata.title), metadata.title);
            assert(!descriptions.has(metadata.description), metadata.description);
            titles.add(metadata.title);
            descriptions.add(metadata.description);
            assert(metadata.description.length > 25, page.path);
            assert.equal(registry.byPath.get(page.path).names[locale], metadata.title);
            assert.equal(registry.byPath.get(page.path).metadata[locale].description, metadata.description);
        }
        const blueprint = documentFor('item', 'blueprint', locale);
        const description = attr(blueprint.find(node => attr(node, 'name') === 'description'), 'content');
        assert.match(description, locale === 'ru' ? /Инженер.*Город акта 1/ : /Engineer.*Act 1 town/);
        assert(blueprint.some(node => node.tagName === 'a' && attr(node, 'href') === '/' + locale + '/guides/engineer/'));
        const home = documentFor('section', 'about', locale);
        const icons = home.filter(node => attr(node, 'rel') === 'icon');
        assert.deepEqual(icons.map(node => [attr(node, 'href'), attr(node, 'sizes')]), [
            ['/favicon.ico', 'any'],
            ['/favicon-32.png', '32x32'],
            ['/favicon-16.png', '16x16']
        ]);
        assert.equal(attr(home.find(node => attr(node, 'rel') === 'apple-touch-icon'), 'href'), '/apple-touch-icon.png');
        const schema = JSON.parse(content(home.find(node => attr(node, 'id') === 'page-structured-data')));
        assert.equal(schema['@graph'].find(node => node['@type'] === 'WebSite').url, siteOrigin + '/');
    }
});

test('bonus and mechanic pages have individually written localized previews covering their public routes', () => {
    const sources = catalog.pages.filter(page => page.kind === 'bonus-source');
    const stats = catalog.pages.filter(page => page.kind === 'stat');
    assert.deepEqual(new Set(Object.keys(sourceDescriptions)), new Set(sources.map(page => publicSlug(page.id))));
    assert.deepEqual(new Set(Object.keys(statDescriptions)), new Set(stats.map(page => page.id)));
    for (const locale of siteLocales) {
        for (const page of [...sources, ...stats]) {
            const { description } = pageMetadata(page, data, catalog, locale);
            assert(!description.includes(t('about.bonus.copy')));
            assert(!description.includes('\u2014'));
        }
        for (const page of stats) {
            assert.match(pageMetadata(page, data, catalog, locale).description, locale === 'ru'
                ? /Расчёт (?:максимальн|минимальн)/ : /Calculate the maximum|Calculate maximum|Calculate the minimum/);
        }
    }
    const ru = page => pageMetadata(page, data, catalog, 'ru').description;
    assert.equal(ru(catalog.byEntity.get('bonus-source:hourglass')), 'Бонусы линии времени к боевым характеристикам, профессиям, опыту, золоту, добыче и офлайн-доходу. Таблицы дохода и прокачки рифтов. Цены диковинок в магазине.');
    assert.equal(ru(catalog.byEntity.get('bonus-source:base_stats')), 'Базовые характеристики Evitania Online. Начальные значения здоровья, атаки, маны, скорости добычи ресурсов, вместимости хранилищ и других игровых параметров.');
    assert.equal(ru(catalog.byEntity.get('stat:attack_speed')), 'Источники бонусов к скорости атаки от оружия, талантов, улучшений охотника, питомцев и диковинок. Расчёт максимальной скорости атаки.');
});

test('publication preserves existing asset policies and makes all generated HTML revalidate', () => {
    const old = readFileSync(new URL('../_headers', import.meta.url), 'utf8');
    const headers = publicationHeaders(old);
    assert(headers.startsWith(old.trimEnd()));
    for (const path of ['/en/*', '/ru/*', '/smith/', '/robots.txt', '/sitemap.xml']) {
        assert(headers.includes(path + '\n  Cache-Control: no-cache, no-store, must-revalidate'));
    }
    assert(headers.includes('https://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex'));
    assert(headers.includes('/shell/routing/published-routes.json\n  Cache-Control: public, max-age=0, must-revalidate'));
});

test('published static assets use immutable browser caching across applications', () => {
    const headers = publicationHeaders(readFileSync(new URL('../_headers', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
    const rules = headers.split('\n\n').filter(rule => rule.includes('max-age=31536000, immutable'))
        .map(rule => new RegExp('^' + rule.split('\n')[0].replaceAll('.', '\\.').replaceAll('*', '.*') + '$'));
    for (const path of ['/shell/app.js', '/bonuses/app/dataLoader.js', '/bonuses/bonuses.json',
        '/bonuses/sources/hourglass.json', '/tools/style.css', '/images/icon.png', '/cards/cards.json']) {
        assert.equal(rules.filter(rule => rule.test(path)).length, 1, path);
    }
    for (const path of ['/ru/mechanics/hourglass/', '/index.html', '/shell/routing/published-routes.json']) {
        assert.equal(rules.some(rule => rule.test(path)), false, path);
    }
});

test('Cloudflare Pages include rules do not overlap', () => {
    const { include } = JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url), 'utf8'));
    for (const [index, rule] of include.entries()) {
        const prefix = rule.replace(/\*$/, '');
        for (const [otherIndex, other] of include.entries()) {
            if (index === otherIndex) continue;
            const overlaps = rule.endsWith('*') ? other.startsWith(prefix) : other === rule;
            assert(!overlaps, rule + ' overlaps ' + other);
        }
    }
});

test('private calculator requests and implementation files prohibit indexing without altering public pages', async () => {
    const routes = JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url), 'utf8'));
    const matchesRoute = path => routes.include.some(rule => rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : path === rule);
    const hidden = ['/tools/camp/?x=g', '/tools?x=g', '/tools/?x=curio-gacha', '/tools/index.html?x=g',
        '/en/tools/?x=g', '/ru/tools?x=g', '/ru/tools/camp/?x=c&x=g',
        '/bonuses/?v=c&x=g', '/bonuses/index.html?v=c&x=g', '/bonuses?v=c&x=g', '/en/bonuses/?x=g&v=c', '/ru/bonuses/attack-speed/?v=c&x=g'];
    const publicPaths = ['/mechanics/', '/tools/camp/', '/tools/?x=e', '/en/tools/', '/en/tools/camp/', '/ru/bonuses/attack-speed/', '/ru/mechanics/', '/en/mechanics/hourglass/', '/bonuses?v=b&x=g'];
    for (const [paths, expected] of [[hidden, 'noindex'], [publicPaths, null]]) {
        for (const path of paths) {
            const url = new URL(path, siteOrigin);
            assert(matchesRoute(url.pathname), 'Missing middleware route: ' + path);
            const response = await onRequest({ request: new Request(url), next: async () => new Response('page', { headers: { 'Content-Type': 'text/html' } }) });
            assert.equal(response.status, 200);
            assert.equal(response.headers.get('X-Robots-Tag'), expected, path);
            assert.equal(response.headers.get('Cache-Control'), 'no-cache, no-store, must-revalidate');
            assert.equal(await response.text(), 'page');
        }
    }
    const assets = ['/bonuses/app/saveMappings.js', '/tools/module.js', '/tools/app/calculatorEntries.js',
        '/tools/lib/curioGacha.js', '/tools/components/CurioGachaPanel.js', '/tools/section.html', '/tools/section'];
    const headers = publicationHeaders(readFileSync(new URL('../_headers', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
    for (const asset of assets) assert(headers.includes(asset + '\n  X-Robots-Tag: noindex'), asset);
    assert(!headers.includes('/en/tools/*\n  X-Robots-Tag: noindex'));
});

test('SSG clears a previous build before loading page data', t => {
    const dest = mkdtempSync(join(tmpdir(), 'evi-clean-'));
    t.after(() => rmSync(dest, { recursive: true, force: true }));
    mkdirSync(join(dest, 'en'));
    for (const file of ['sitemap.xml', 'en/index.html', 'obsolete.html']) {
        writeFileSync(join(dest, file), 'old', 'utf8');
    }
    const { previous } = prepareOutputDirectory(dest);
    assert.ok(previous.has(join(dest, 'en', 'index.html')));
    assert.ok(!existsSync(join(dest, 'sitemap.xml')));
    assert.ok(existsSync(dest));
    assert.ok(!existsSync(join(dest, 'obsolete.html')));
});

test('localized output removes obsolete pages and rewrites changed HTML', t => {
    const dest = mkdtempSync(join(tmpdir(), 'evi-pages-'));
    t.after(() => rmSync(dest, { recursive: true, force: true }));
    const homePath = join(dest, 'en', 'index.html');
    const stale = join(dest, 'en', 'obsolete', 'index.html');
    mkdirSync(join(dest, 'en', 'obsolete'), { recursive: true });
    writeFileSync(stale, 'obsolete', 'utf8');
    writeFileSync(join(dest, 'sitemap.xml'), 'old', 'utf8');
    const home = catalog.byPath.get('/');
    writeFileSync(homePath, renderPage(template, home, { ...data, buildDate: '2001-09-09' }, catalog, 'en'), 'utf8');
    utimesSync(homePath, 1000000000, 1000000000);
    const { previous } = prepareOutputDirectory(dest);
    const updated = { ...data, buildDate: '2001-09-10' };
    writeLocalizedPages(dest, { ...catalog, pages: [home] }, updated, previous, new Map(), { [home.routeId]: template });
    assert.equal(existsSync(stale), false);
    assert.notEqual(statSync(homePath).mtimeMs, 1000000000000);
    assert.equal(readFileSync(homePath, 'utf8'), renderPage(template, home, updated, catalog, 'en'));
});

test('complete output contains every sitemap page and deployable public assets', { timeout: 90000 }, () => {
    const dest = fileURLToPath(publicationRoot);
    const today = new Date().toISOString().slice(0, 10);
    const homePath = join(dest, 'en', 'index.html');
    const result = buildSsg();
    assert.ok(existsSync(join(dest, 'images/image-atlas-manifest.json')));
    const sourceApp = readFileSync(new URL('../shell/app.js', import.meta.url), 'utf8');
    assert.doesNotMatch(sourceApp, /publishedAssets/);
    assert.match(readFileSync(join(dest, 'shell/app.js'), 'utf8'), /import '\.\/lib\/publishedAssets\.js/);
    assert.doesNotMatch(readFileSync(join(dest, 'shell/lib/publishedAssets.js'), 'utf8'), /image-atlas-manifest/);
    const catalogHtml = readFileSync(join(dest, 'en/items/index.html'), 'utf8');
    assert.match(catalogHtml, /<picture [^>]+><source srcset="\/items\/images\/[^"]+__atlas\.png[^"]*"><img src="\/items\/images\/[^"]+\.png[^"]*" alt="[^"]+"/);
    assert.equal((catalogHtml.match(/<picture /g) ?? []).length, catalog.pages.filter(page => page.kind === 'item' && page.icon).length);
    assert.equal(existsSync(join(dest, 'generated')), false);
    assert.equal(existsSync(join(dest, '.build-in-progress')), false);
    assert.equal(existsSync(join(dest, 'bonuses/section.html')), false);
    assert.equal(readFileSync(join(dest, 'bonuses/section/index.html'), 'utf8').replace(/\?v=[a-f0-9]{10}/g, ''),
        readFileSync(new URL('../bonuses/section.html', import.meta.url), 'utf8'));
    const builtHome = readFileSync(homePath, 'utf8');
    const { sources } = compilePictures(JSON.parse(readFileSync(join(dest, 'images/image-atlas-manifest.json'), 'utf8')));
    assert.match(builtHome, /\?v=[a-f0-9]{10}/);
    const expectedHome = pictureMarkup(renderPage(template, catalog.byPath.get('/'), { ...data, buildDate: today }, catalog, 'en'), sources);
    const withoutVersions = html => html.replace(/[?]v=[a-f0-9]{10}/g, '');
    assert.equal(withoutVersions(builtHome), withoutVersions(expectedHome));
    for (const locale of siteLocales) {
        const home = readFileSync(join(dest, locale, 'index.html'), 'utf8');
        assert.equal(home.match(/<p class="site-version"><span>/g)?.length, 1);
        assert.match(home, /<p class="site-version"><span>\s*<span><svg[^]*?<\/strong><\/span>\s*<span><svg/);
        assert(home.includes('<time datetime="' + today + '">'));
        assert(home.includes('data-build-date="' + today + '"'));
        assert.match(home, /data-i18n="home.gameVersion"[^]*?<strong>\d+\.\d+\.\d+<\/strong>/);
        assert(home.includes(locale === 'ru' ? 'Последнее обновление сайта:' : 'Site last updated:'));
        assert(home.indexOf('home.intro') < home.indexOf('class="site-version"'));
    }
    assert.equal(result.pages, catalog.pages.length * addressLocales.length);
    assert(result.files < 20000);
    const published = readFileSync(join(dest, 'shell/routing/published-routes.json'), 'utf8');
    assert.equal(published === serializePublishedRoutes(buildPageCatalog(undefined, data), data), true);
    const registry = createPublishedRouteRegistry(JSON.parse(published));
    const byUrl = new Set(catalog.pages.flatMap(page => addressLocales.map(locale => localizedPath(page, locale))));
    for (const pagePath of byUrl) {
        const file = join(dest, pagePath, 'index.html');
        assert(existsSync(file), pagePath);
        const nodes = [...walk(parse(readFileSync(file, 'utf8')))];
        const main = nodes.find(node => node.tagName === 'main');
        assert(main && content(main).trim(), 'Missing visible HTML text: ' + pagePath);
        assert.equal(attr(nodes.find(node => attr(node, 'rel') === 'canonical'), 'href'), siteOrigin + pagePath);
        const prefix = pagePath.match(/^\/(en|ru)\//)?.[1];
        const locale = prefix || 'en';
        const neutral = prefix ? pagePath.slice(3) : pagePath;
        const entry = registry.byPath.get(neutral);
        for (const language of addressLocales) {
            const alternate = nodes.find(node => attr(node, 'hreflang') === (language || 'x-default'));
            assert.equal(attr(alternate, 'href'), siteOrigin + localizedPath(entry, language));
        }
        const meta = selector => attr(nodes.find(node => attr(node, 'property') === selector), 'content');
        const title = content(nodes.find(node => node.tagName === 'title'));
        const description = attr(nodes.find(node => attr(node, 'name') === 'description'), 'content');
        assert.equal(title, entry.names[locale]);
        assert.equal(description, entry.metadata[locale].description);
        assert.equal(meta('og:title'), title);
        assert.equal(meta('og:description'), description);
        assert.equal(meta('og:url'), siteOrigin + pagePath);
        const image = new URL(meta('og:image'));
        assert.equal(image.origin, siteOrigin);
        assert(existsSync(join(dest, image.pathname)), image.pathname);
        const icon = attr(nodes.find(node => attr(node, 'rel') === 'icon'), 'href');
        assert(existsSync(join(dest, icon)), icon);
        const graph = JSON.parse(content(nodes.find(node => attr(node, 'id') === 'page-structured-data')))['@graph'];
        const webpage = graph.find(node => node['@type'] === 'WebPage');
        assert.equal(webpage.url, siteOrigin + pagePath);
        assert.equal(webpage.name, title);
        assert.equal(webpage.description, description);
        assert.equal(webpage.inLanguage, locale);
        const breadcrumbs = graph.find(node => node['@type'] === 'BreadcrumbList');
        if (breadcrumbs) for (const entry of breadcrumbs.itemListElement) {
            assert(byUrl.has(new URL(entry.item).pathname), entry.item);
        }

        assert.equal(attr(nodes.find(node => node.tagName === 'html'), 'lang'), locale);
        for (const node of nodes) {
            const href = attr(node, 'href');
            if (node.tagName !== 'a' || !/^\/(en|ru)\//.test(href ?? '')) continue;
            const url = new URL(href, siteOrigin);
            assert(byUrl.has(url.pathname), 'Broken published link: ' + pagePath + ' -> ' + href);
            assert.equal(url.pathname.split('/')[1], prefix, 'Link changes language: ' + pagePath + ' -> ' + href);
        }
    }
    for (const file of ['index.html', 'robots.txt', 'sitemap.xml', '404.html', '_headers', '_routes.json', 'shell/app.js', 'items/items.json', 'shell/search/index.json', 'shell/routing/published-routes.json']) {
        assert(existsSync(join(dest, file)), file);
    }
    for (const [file, size] of [['favicon-32.png', 32], ['favicon-16.png', 16], ['apple-touch-icon.png', 180]]) {
        const png = Buffer.from(readFileSync(join(dest, file), 'base64'), 'base64');
        assert.equal(png.readUInt32BE(16), size);
        assert.equal(png.readUInt32BE(20), size);
    }
    const ico = Buffer.from(readFileSync(join(dest, 'favicon.ico'), 'base64'), 'base64');
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 1);
    assert.deepEqual([...ico.subarray(6, 8)], [48, 48]);
    assert.equal(ico.toString('base64'), readFileSync(new URL('../favicon.ico', import.meta.url), 'base64'));
    const verificationFile = 'yandex_5bc06d7e70b17065.html';
    const verification = readFileSync(join(dest, verificationFile), 'utf8');
    assert.equal(verification, readFileSync(new URL('../' + verificationFile, import.meta.url), 'utf8'));
    assert.match(verification, /<body>Verification: 5bc06d7e70b17065<\/body>/);
    assert.equal(readFileSync(join(dest, '_redirects'), 'utf8'), '/yandex_5bc06d7e70b17065.html /yandex_5bc06d7e70b17065 200\n');
    assert(!readFileSync(join(dest, 'sitemap.xml'), 'utf8').includes(verificationFile));
    assert(readFileSync(join(dest, '_headers'), 'utf8').includes('/' + verificationFile + '\n  Cache-Control: no-cache, no-store, must-revalidate'));
    assert(!existsSync(join(dest, 'fonts')), 'Build must not depend on the empty, untracked local fonts directory');
    assert(!existsSync(join(dest, 'node_modules')));
    assert(!existsSync(join(dest, 'shell/routing/routeResolver.test.mjs')));
    assert.match(readFileSync(join(dest, 'items/items.json'), 'utf8'), /\?v=[a-f0-9]{10}/);
    assert.match(readFileSync(join(dest, 'shell/app.js'), 'utf8'), /\?v=[a-f0-9]{10}/);
});
