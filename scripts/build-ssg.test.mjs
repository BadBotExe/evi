import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parse } from 'parse5';
import { buildPageCatalog, loadPageData, localizedPath, siteLocales, siteOrigin } from './lib/ssg-pages.js';
import { renderPage, pageMetadata, siteIcon } from './lib/ssg-markup.js';
import { buildSsg, publicationHeaders, serializePublishedRoutes, sitemap } from './build-ssg.js';
import { createPublishedRouteRegistry, publishedLinkHref } from '../shell/routing/publishedRoutes.js';
import { onRequest } from '../functions/_middleware.js';

const catalog = buildPageCatalog();
const data = loadPageData();
const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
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

test('all public entities have stable, unique links and reciprocal localized sitemap entries', () => {
    assert.equal(catalog.pages.length, 764);
    const paths = new Set(catalog.pages.flatMap(page => siteLocales.map(locale => localizedPath(page, locale))));
    assert.equal(paths.size, catalog.pages.length * 2);
    assert.equal(catalog.byEntity.get('stat:con').path, '/bonuses/con-id/');
    assert([...paths].every(path => !path.split('/').some(segment => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(segment))));
    const xml = sitemap(catalog);
    for (const page of catalog.pages) {
        for (const locale of siteLocales) {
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
    assert.equal(publishedLinkHref('/#hh10', 'ru', registry), '/ru/guides/hourglass/#hh10');
    assert.equal(publishedLinkHref('/bonuses?v=i&iy=g', 'en', registry), '/en/bonuses/?v=i&iy=g');
    assert.equal(publishedLinkHref('/bonuses?v=b&c=w', 'ru', registry), '/ru/bonuses/?v=b&c=w');
    assert.equal(publishedLinkHref('/smith?a=sm', 'ru', registry), '/ru/smith/?a=sm');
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
    assert.equal(attr(root, 'data-ssg-href'), '/items?i=bl');
    assert.equal(attr(root, 'data-ssg-path'), '/ru/items/blueprint/');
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
        assert.equal(attr(home.find(node => attr(node, 'rel') === 'icon'), 'href'), siteIcon(catalog));
        const schema = JSON.parse(content(home.find(node => attr(node, 'id') === 'ssg-structured-data')));
        assert.equal(schema['@graph'].find(node => node['@type'] === 'WebSite').url, siteOrigin + '/');
    }
});

test('publication preserves existing asset policies and makes all generated HTML revalidate', () => {
    const old = readFileSync(new URL('../_headers', import.meta.url), 'utf8');
    const headers = publicationHeaders(old);
    assert(headers.startsWith(old.trimEnd()));
    for (const path of ['/en/*', '/ru/*', '/smith/', '/robots.txt', '/sitemap.xml']) {
        assert(headers.includes(path + '\n  Cache-Control: no-cache, no-store, must-revalidate'));
    }
    assert(headers.includes('https://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex'));
    assert(headers.includes('/generated/published-routes.json\n  Cache-Control: public, max-age=0, must-revalidate'));
});

test('private calculator requests and implementation files prohibit indexing without altering public pages', async () => {
    const routes = JSON.parse(readFileSync(new URL('../_routes.json', import.meta.url), 'utf8'));
    const matchesRoute = path => routes.include.some(rule => rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : path === rule);
    const hidden = ['/tools?x=g', '/tools/?x=curio-gacha', '/tools/index.html?x=g',
        '/en/tools/?x=g', '/ru/tools?x=g', '/ru/tools/camp/?x=c&x=g',
        '/bonuses?v=c&x=g', '/en/bonuses/?x=g&v=c', '/ru/bonuses/attack-speed/?v=c&x=g'];
    const publicPaths = ['/tools/?x=e', '/en/tools/', '/en/tools/camp/', '/ru/bonuses/attack-speed/', '/bonuses?v=b&x=g'];
    for (const [paths, expected] of [[hidden, 'noindex'], [publicPaths, null]]) {
        for (const path of paths) {
            const url = new URL(path, siteOrigin);
            assert(matchesRoute(url.pathname), 'Missing middleware route: ' + path);
            const response = await onRequest({ request: new Request(url), next: async () => new Response('page') });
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

test('complete output contains every sitemap page and deployable public assets', { timeout: 90000 }, () => {
    const work = mkdtempSync(join(tmpdir(), 'evi-ssg-test-'));
    try {
        const dest = join(work, 'site');
        const result = buildSsg(dest);
        assert.equal(result.pages, catalog.pages.length * 2);
        assert(result.files < 20000);
        const registry = createPublishedRouteRegistry(JSON.parse(readFileSync(join(dest, 'generated/published-routes.json'), 'utf8')));
        const byUrl = new Set(catalog.pages.flatMap(page => siteLocales.map(locale => localizedPath(page, locale))));
        for (const pagePath of byUrl) {
            const file = join(dest, pagePath, 'index.html');
            assert(existsSync(file), pagePath);
            const nodes = [...walk(parse(readFileSync(file, 'utf8')))];
            const main = nodes.find(node => node.tagName === 'main');
            assert(main && content(main).trim(), 'Missing visible HTML text: ' + pagePath);
            assert.equal(attr(nodes.find(node => attr(node, 'rel') === 'canonical'), 'href'), siteOrigin + pagePath);
            const locale = pagePath.split('/')[1];
            const entry = registry.byPath.get(pagePath.slice(3));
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
            const graph = JSON.parse(content(nodes.find(node => attr(node, 'id') === 'ssg-structured-data')))['@graph'];
            const webpage = graph.find(node => node['@type'] === 'WebPage');
            assert.equal(webpage.url, siteOrigin + pagePath);
            assert.equal(webpage.name, title);
            assert.equal(webpage.description, description);
            assert.equal(webpage.inLanguage, locale);
            const breadcrumbs = graph.find(node => node['@type'] === 'BreadcrumbList');
            if (breadcrumbs) for (const entry of breadcrumbs.itemListElement) {
                assert(byUrl.has(new URL(entry.item).pathname), entry.item);
            }

            assert.equal(attr(nodes.find(node => node.tagName === 'html'), 'lang'), pagePath.split('/')[1]);
            for (const node of nodes) {
                const href = attr(node, 'href');
                if (node.tagName !== 'a' || !/^\/(en|ru)\//.test(href ?? '')) continue;
                const url = new URL(href, siteOrigin);
                assert(byUrl.has(url.pathname), 'Broken published link: ' + pagePath + ' -> ' + href);
                assert.equal(url.pathname.split('/')[1], pagePath.split('/')[1], 'Link changes language: ' + pagePath + ' -> ' + href);
            }
        }
        for (const file of ['index.html', 'robots.txt', 'sitemap.xml', '404.html', '_headers', '_routes.json', 'shell/app.js', 'items/items.json', 'generated/search/index.json', 'generated/published-routes.json']) {
            assert(existsSync(join(dest, file)), file);
        }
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
        assert.equal(readFileSync(join(dest, 'items/items.json'), 'utf8'), readFileSync(new URL('../items/items.json', import.meta.url), 'utf8'));
        assert.equal(readFileSync(join(dest, 'shell/app.js'), 'utf8'), readFileSync(new URL('../shell/app.js', import.meta.url), 'utf8'));
    } finally { rmSync(work, { recursive: true, force: true }); }
});
