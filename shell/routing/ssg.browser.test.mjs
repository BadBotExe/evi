import { expectedRu } from '../../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { encodeProtocol, evaluate, startBrowser, until } from '../../scripts/browserTestRuntime.js';
import { localizeBrowserTestAssets, readBrowserTestAsset, siteRoot } from '../../scripts/browserTestAssets.js';
import { buildPageCatalog, loadPageData, localizedPath } from '../../scripts/lib/ssg-pages.js';
import { renderPage } from '../../scripts/lib/ssg-markup.js';
import { serializePublishedRoutes } from '../../scripts/build-ssg.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const catalog = buildPageCatalog();
const data = loadPageData();
const types = new Map([['.html', 'text/html'], ['.js', 'text/javascript'], ['.mjs', 'text/javascript'], ['.css', 'text/css'], ['.json', 'application/json'], ['.svg', 'image/svg+xml'], ['.png', 'image/png'], ['.webp', 'image/webp']]);

async function startServer(t, { publishedRoutesReady, failShellModule = false } = {}) {
    const pages = new Map(catalog.pages.flatMap(page => ['', 'en', 'ru'].map(locale => [localizedPath(page, locale), { page, locale }])));
    const template = await readBrowserTestAsset(resolve(root, 'index.html'), 'utf8');
    const manifest = serializePublishedRoutes(catalog, data);
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (failShellModule && pathname === '/shell/app.js') {
                response.writeHead(503);
                response.end();
                return;
            }
            if (pathname === '/shell/routing/published-routes.json') {
                await publishedRoutesReady;
                response.writeHead(200, { 'Content-Type': 'application/json' });
                response.end(manifest);
                return;
            }
            if (pathname === '/bonuses/section/') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(await readBrowserTestAsset(resolve(root, 'bonuses/section.html'), 'utf8'));
                return;
            }
            const published = pages.get(pathname);
            if (published) {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(localizeBrowserTestAssets(renderPage(template, published.page, data, catalog, published.locale)));
                return;
            }
            const legacy = catalog.byLegacy.get(pathname.replace(/\/$/, '') || '/');
            if (legacy?.kind === 'section') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(localizeBrowserTestAssets(renderPage(template, legacy, data, catalog, '')));
                return;
            }
            const base = pathname.startsWith('/node_modules/') || pathname.endsWith('.html') ? root : siteRoot;
            const file = resolve(base, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)));
            if (relative(base, file).startsWith('..')) throw new Error('Outside repository');
            const ext = extname(file);
            const type = types.get(ext);
            const body = await readBrowserTestAsset(file, ['.html', '.css', '.js', '.mjs', '.json', '.svg'].includes(ext) ? 'utf8' : undefined);
            response.writeHead(200, { 'Content-Type': type ?? 'application/octet-stream' });
            response.end(ext === '.html' ? localizeBrowserTestAssets(body) : body);
        } catch { response.writeHead(404); response.end(); }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); return new Promise(done => server.close(done)); });
    return 'http://127.0.0.1:' + server.address().port;
}

async function setLanguages(send, languages) {
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'Object.defineProperty(navigator, "languages", { value: [' + languages.map(encodeProtocol).join(',') + '] });'
    });
}

async function navigate(send, url, expected) {
    await send('Page.navigate', { url });
    await until(async () => {
        const state = await evaluate(send, expected);
        return state || null;
    }, 'published route ' + url, 400).catch(async error => { const state = await evaluate(send, '[location.href, document.readyState, document.documentElement.lang, document.querySelector("#shell-root")?.hasAttribute("data-page-rendered"), document.body?.innerText.slice(0, 1000)]'); throw new Error(error.message + '\n' + state.join(' | ') + '\n' + send.diagnostics.join('\n')); });
}

test('smith URLs follow the recipient browser and preserve the recipe on language changes', { timeout: 60000 }, async t => {
    const base = await startServer(t);
    const shared = '/smith/bone-dagger/';
    const ready = "document.querySelector('#smith-item-name')?.textContent.trim() && !document.querySelector('#shell-root').classList.contains('shell-loading-active')";
    for (const language of ['ru', 'en']) {
        const send = await startBrowser(t);
        await send('Runtime.enable');
        await setLanguages(send, [language === 'ru' ? 'ru-RU' : 'en-US']);
        await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
        await send('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.setItem("evitania_site_locale", "' + (language === 'ru' ? 'en' : 'ru') + '");' });
        await navigate(send, base + '/' + language + '/smith/?i=bdg', ready);
        assert.equal(await evaluate(send, 'location.pathname + location.search'), '/' + language + shared);
        await send('Page.navigate', { url: 'about:blank' });
        await navigate(send, base + shared, ready + ' && document.documentElement.lang === "' + language + '"');
        assert.equal(await evaluate(send, 'location.pathname + location.search'), shared);
        const recipe = await evaluate(send, 'document.querySelector("#smith-item-name").textContent');
        if (language === 'en') assert.match(recipe, /Bone Dagger/);
        assert.equal(await evaluate(send, 'new URL(document.querySelector("link[rel=canonical]").href).pathname'), shared);
        const other = language === 'ru' ? 'en' : 'ru';
        for (const choice of [other, language]) {
            await evaluate(send, '(() => { const select = document.querySelector(".site-language-desktop"); select.value = "' + choice + '"; select.dispatchEvent(new Event("change")); })()');
            const path = (choice === language ? '' : '/' + choice) + shared;
            await until(() => evaluate(send, 'location.pathname + location.search === "' + path + '" && document.documentElement?.lang === "' + choice + '" && ' + ready), 'smith ' + path);
            assert.equal(await evaluate(send, 'new URL(document.querySelector("link[hreflang=x-default]").href).pathname'), shared);
        }
        assert.equal(await evaluate(send, 'document.querySelector("#smith-item-name").textContent'), recipe);
        await navigate(send, base + '/smith/copper-boots/?mc=0', ready);
        for (const [slug, name] of [['copper-gloves', language === 'ru' ? expectedRu.ssgbrowsertest1 : 'Copper Gloves'],
            ['copper-boots', language === 'ru' ? expectedRu.ssgbrowsertest2 : 'Copper Boots']]) {
            const path = '/smith/' + slug + '/';
            const selected = 'document.querySelector("#smith-item-name")?.textContent.trim() === ' + encodeProtocol(name);
            await evaluate(send, '[...document.querySelectorAll(".smith-cell")].find(cell => cell.textContent.trim() === ' + encodeProtocol(name) + ').click()');
            await until(() => evaluate(send, selected), name);
            assert.equal(await evaluate(send, 'location.pathname + location.search'), path);
            await send('Page.navigate', { url: 'about:blank' });
            await navigate(send, base + path, ready + ' && ' + selected);
        }
        await navigate(send, base + '/items/blueprint/', "document.querySelector('#catalog-tab-blueprint') && location.pathname === '/items/blueprint/'");
        assert.equal(await evaluate(send, 'document.documentElement.lang'), language);
        assert.equal(await evaluate(send, 'document.querySelector("[data-catalog-item=blueprint]").getAttribute("href")'), '/items/blueprint/');
    }
});

test('published bonus pages show the loader before the application can start', { timeout: 60000 }, async t => {
    let releasePublishedRoutes;
    const publishedRoutesReady = new Promise(resolve => { releasePublishedRoutes = resolve; });
    const base = await startServer(t, { publishedRoutesReady });
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
    try {
        await navigate(send, base + '/ru/bonuses/attack/?c=w&t=a', `document.querySelector('#shell-root[data-page-rendered]') && document.querySelector('#shell-loader') && document.querySelector('#shell-route-host')`);
        await until(() => evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).position === 'fixed'`), 'shell stylesheet applied');
        assert.equal(await evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).visibility`), 'visible');
        assert.equal(await evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).opacity`), '1');
        assert.equal(await evaluate(send, `getComputedStyle(document.querySelector('#shell-route-host')).display`), 'none');
        assert.equal(await evaluate(send, `getComputedStyle(document.querySelector('#shell-shared-header')).display`), 'none');
    } finally {
        releasePublishedRoutes();
    }
    await until(() => evaluate(send, `document.querySelector('.bonus-navigation') && !document.querySelector('#shell-root').hasAttribute('data-page-rendered') && !document.querySelector('#shell-root').classList.contains('shell-loading-active')`), 'interactive bonuses');
    assert.notEqual(await evaluate(send, `getComputedStyle(document.querySelector('#shell-route-host')).display`), 'none');
});

test('published pages reveal their static content if the application module fails', { timeout: 60000 }, async t => {
    const base = await startServer(t, { failShellModule: true });
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await navigate(send, base + '/ru/bonuses/attack/?c=w&t=a', `document.querySelector('#shell-root[data-page-rendered][data-shell-startup-failed]') && document.querySelector('#shell-route-host')`);
    assert.notEqual(await evaluate(send, `getComputedStyle(document.querySelector('#shell-route-host')).display`), 'none');
    await until(() => evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).visibility === 'hidden'`), 'loader hidden after module failure');
});

test('published pages render without JavaScript and activate original routes with the requested language', { timeout: 90000 }, async t => {
    const base = await startServer(t);
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await navigate(send, base + '/items/blueprint/', "document.querySelector('main')?.textContent.includes('Blueprint') && document.documentElement.lang === 'en'");
    await navigate(send, base + '/ru/items/blueprint/', `document.querySelector('main')?.textContent.includes('${expectedRu.ssgbrowsertest3}') && document.querySelector('#shell-root')?.hasAttribute('data-page-rendered')`);
    assert.equal(await evaluate(send, 'document.documentElement.lang'), 'ru');
    await until(() => evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).position === 'fixed'`), 'shell stylesheet applied without JavaScript');
    assert.notEqual(await evaluate(send, `getComputedStyle(document.querySelector('#shell-route-host')).display`), 'none');
    assert.equal(await evaluate(send, `getComputedStyle(document.querySelector('#shell-loader')).visibility`), 'hidden');
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    await send('Page.navigate', { url: 'about:blank' });
    await navigate(send, base + '/ru/items/blueprint/', `document.querySelector('#catalog-desktop-details')?.innerText.includes('${expectedRu.ssgbrowsertest3}') && !document.querySelector('#shell-root')?.hasAttribute('data-page-rendered')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/ru/items/blueprint/');
    assert.equal(await evaluate(send, 'document.documentElement.lang'), 'ru');
    assert.equal(await evaluate(send, `document.querySelector('meta[property="og:locale"]').content`), 'ru_RU');
    assert.equal(await evaluate(send, `document.querySelector('[data-catalog-item="blueprint"]').getAttribute('href')`), '/ru/items/blueprint/');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('#catalog-desktop-details a[href="/ru/items/idea/"]').click()`);
    await until(() => evaluate(send, `document.querySelector('#catalog-tab-idea') && document.querySelector('#catalog-tab-blueprint') && location.pathname === '/ru/items/' && new URLSearchParams(location.search).get('i')?.includes('bl,id')`), 'linked item opens an additional tab and updates share URL');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/guides/hunter/', `document.querySelector('.ui-guide-overlay .shell-popover-title')?.textContent.includes('Hunter')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/guides/hunter/');
    assert.equal(await evaluate(send, 'document.documentElement.lang'), 'en');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('.ui-guide-overlay .ui-overlay-close').click()`);
    await until(() => evaluate(send, `location.pathname === '/' && !document.querySelector('.ui-guide-overlay')`), 'closing a guide stays inside SPA');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/cards/boar/', `document.querySelector('#card-name')?.textContent.includes('Boar')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/cards/boar/');
    assert.equal(await evaluate(send, `new URL(document.querySelector('#thumb-bat').href).pathname`), '/cards/bat/');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('#thumb-bat').click()`);
    await until(() => evaluate(send, `location.pathname === '/cards/bat/' && document.querySelector('#card-name').textContent.includes('Bat')`), 'card selection changes URL without reloading');
    await until(() => evaluate(send, `document.title.startsWith('Bat |') && document.querySelector('meta[name="description"]').content.startsWith('Bat.')`), 'SEO metadata updates with card selection');
    assert.equal(await evaluate(send, `document.querySelector('meta[property="og:url"]').content`), 'https://evitania-online.com/cards/bat/');
    assert.equal(await evaluate(send, `JSON.parse(document.getElementById('page-structured-data').textContent)['@graph'].find(node => node['@type'] === 'WebPage').url`), 'https://evitania-online.com/cards/bat/');

    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/bonuses/attack-speed/', `document.querySelector('.bonus-navigation [aria-current="true"]')?.textContent.includes('Attack Speed')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/bonuses/attack-speed/');
    assert.equal(await evaluate(send, `document.querySelector('.bonus-navigation a[href="/bonuses/attack/"]')?.getAttribute('href')`), '/bonuses/attack/');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('.bonus-navigation a[href="/bonuses/attack/"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/bonuses/attack' + '/' && document.querySelector('.bonus-navigation [aria-current="true"]')?.textContent.trim() === 'ATK'`), 'bonus selection updates its public address').catch(async error => { const state = await evaluate(send, '[location.href, document.querySelector(".bonus-navigation [aria-current=true]")?.textContent, document.title]'); throw new Error(error.message + '\n' + state.join(' | ') + '\n' + send.diagnostics.join('\n')); });
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/tools/camp/', `document.querySelector('.calc-nav-btn.active')?.textContent.includes('Camp')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/tools/camp/');
    assert.equal(await evaluate(send, `document.querySelector('.calc-nav-btn[href="/tools/engineering-planner/"]')?.getAttribute('href')`), '/tools/engineering-planner/');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('.calc-nav-btn[href="/tools/engineering-planner/"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/tools/engineering-planner/' && document.querySelector('.calc-nav-btn.active')?.textContent.includes('Engineering')`), 'calculator changes URL inside SPA');
    assert.equal(await evaluate(send, `Array.from(document.querySelectorAll('.calc-nav-btn')).some(node => node.textContent.includes('Curio Gacha History'))`), false);
    await evaluate(send, `for (const key of 'evisave') document.dispatchEvent(new KeyboardEvent('keydown', { key }));`);
    await until(() => evaluate(send, `Array.from(document.querySelectorAll('button.calc-nav-btn')).some(node => node.textContent.includes('Curio Gacha History'))`), 'private calculator appears as a button');
    await evaluate(send, `Array.from(document.querySelectorAll('button.calc-nav-btn')).find(node => node.textContent.includes('Curio Gacha History')).click()`);
    await until(() => evaluate(send, `location.pathname === '/tools/' && new URLSearchParams(location.search).get('x') === 'g' && document.querySelector('meta[name="robots"][content="noindex"]')`), 'private calculator remains non-indexable inside SPA');
    await evaluate(send, `document.querySelector('.calc-nav-btn[href="/tools/engineering-planner/"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/tools/engineering-planner/' && !document.querySelector('meta[data-hidden-calculator-robots]')`), 'public calculator remains indexable after leaving private calculator');

    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/items/', `document.querySelector('[data-catalog-item="blueprint"]')?.getAttribute('href') === '/items/blueprint/'`);
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('[data-catalog-item="blueprint"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/items/blueprint/' && document.querySelector('#catalog-tab-blueprint')`), 'single selection has its published address');
    await evaluate(send, `document.querySelector('[data-catalog-item="idea"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/items/' && new URLSearchParams(location.search).get('i') === 'bl,id' && document.querySelector('#catalog-tab-idea')`), 'multiple selected items retain the shared URL');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/items?i=bl,id', `document.querySelector('#catalog-tab-blueprint') && document.querySelector('#catalog-tab-idea')`);
});

test('bonus source catalog destinations preserve the public URL and update metadata on navigation', { timeout: 60000 }, async t => {
    const base = await startServer(t);
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
    await navigate(send, base + '/ru/mechanics/hourglass/', `document.querySelector('[data-nav-id="type:hourglass"] [aria-current="true"]')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/ru/mechanics/hourglass/');
    assert.equal(await evaluate(send, `document.querySelector('.app-nav .active')?.dataset.shellRoute`), 'item');
    assert.equal(await evaluate(send, `document.querySelector('.mobile-drawer-nav-btn.active')?.dataset.shellRoute`), 'item');
    assert.equal(await evaluate(send, `document.querySelector('meta[property="og:url"]').content`), 'https://evitania-online.com/ru/mechanics/hourglass/');
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('[data-nav-id="type:gear"] .item-nav-btn').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/mechanics/gear/' && document.querySelector('[data-nav-id="type:gear"] [aria-current="true"]')`), 'gear destination updates public URL');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    assert.equal(await evaluate(send, `document.querySelector('meta[property="og:url"]').content`), 'https://evitania-online.com/ru/mechanics/gear/');
    await evaluate(send, `document.querySelector('[data-nav-id="type:gear/slot:pickaxe"] .item-nav-btn').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/mechanics/gear/pickaxe/' && document.querySelector('[data-nav-id="type:gear/slot:pickaxe"] [aria-current="true"]')`), 'specific source filter updates URL');
    assert.equal(await evaluate(send, 'location.search'), '');
    await evaluate(send, `window.__originalBonusesApp = document.querySelector('#app'); document.querySelector('.app-nav [data-shell-route="bonus"]').click()`);
    await until(() => evaluate(send, `location.pathname.startsWith('/ru/bonuses/') && document.querySelector('.app-nav .active')?.dataset.shellRoute === 'bonus'`), 'bonus section is selected');
    assert.equal(await evaluate(send, `window.__originalBonusesApp === document.querySelector('#app')`), true);
    await evaluate(send, `document.querySelector('.app-nav [data-shell-route="item"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/mechanics/gear/pickaxe/' && document.querySelector('.app-nav .active')?.dataset.shellRoute === 'item'`), 'mechanics section is selected and prior filter is restored');
    assert.equal(await evaluate(send, `window.__originalBonusesApp === document.querySelector('#app')`), true);
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await navigate(send, base + '/ru/mechanics/base-stats/character/', `document.querySelector('[data-nav-id="type:base_stats/category:base_stats_character"] [aria-current="true"]')`);
    assert.equal(await evaluate(send, 'location.pathname'), '/ru/mechanics/base-stats/character/');
    assert.equal(await evaluate(send, `document.querySelector('.app-nav .active')?.dataset.shellRoute`), 'item');
});

test('mobile item links update history and restore details without replacing the document', { timeout: 60000 }, async t => {
    const base = await startServer(t);
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 840, deviceScaleFactor: 1, mobile: true });
    await navigate(send, base + '/items/', `document.querySelector('[data-catalog-item="blueprint"]')?.getAttribute('href') === '/items/blueprint/'`);
    await evaluate(send, `window.__ssgNavigationMarker = 'same-document'; document.querySelector('[data-catalog-item="blueprint"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/items/blueprint/' && document.querySelector('.catalog-item-overlay a[href="/items/idea/"]')`), 'mobile blueprint overlay and URL');
    await evaluate(send, `document.querySelector('.catalog-item-overlay a[href="/items/idea/"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/items/idea/' && document.querySelector('.catalog-item-overlay .mobile-drawer-title')?.textContent.includes('Idea')`), 'mobile related item overlay and URL');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
    await evaluate(send, 'history.back()');
    await until(() => evaluate(send, `location.pathname === '/items/blueprint/' && document.querySelector('.catalog-item-overlay .mobile-drawer-title')?.textContent.includes('Blueprint')`), 'browser Back restores the first item');
    assert.equal(await evaluate(send, 'window.__ssgNavigationMarker'), 'same-document');
});

test('all section navigation keeps the current language and language changes keep the current route', { timeout: 90000 }, async t => {
    const base = await startServer(t);
    const send = await startBrowser(t);
    await send('Runtime.enable');
    await setLanguages(send, ['en-US']);
    await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 900, deviceScaleFactor: 1, mobile: false });
    const ready = `!document.querySelector('#shell-root').hasAttribute('data-page-rendered') && !document.querySelector('#shell-root').classList.contains('shell-loading-active')`;
    await navigate(send, base + '/ru/items/', `document.querySelector('[data-catalog-item="blueprint"]')?.getAttribute('href') === '/ru/items/blueprint/' && ${ready}`);
    await evaluate(send, `window.__ssgLanguageMarker = 'same-document'; document.querySelector('.app-nav [data-shell-route="bonus"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/bonuses/' && document.querySelector('.bonus-character-button') && ${ready}`), 'Russian bonus section', 400);
    await evaluate(send, `document.querySelector('.bonus-character-button').click()`);
    await until(() => evaluate(send, `document.querySelector('.bonus-character-popover .class-btn')`), 'Russian character settings');
    await evaluate(send, `document.querySelector('.bonus-character-popover .class-btn').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/bonuses/' && !location.search`), 'bonus state preserves Russian URL');
    await evaluate(send, `document.querySelector('.app-nav [data-shell-route="item"]').click()`);
    await until(() => evaluate(send, `location.pathname === '/ru/mechanics/base-stats/' && !location.search && document.querySelector('.item-nav-panel [data-nav-id=\"type:base_stats\"] [aria-current=\"true\"]') && ${ready}`), 'mechanics preserves Russian URL', 400);
    for (const [route, path, selector] of [['cards', '/ru/cards/', '#game-card'], ['smith', '/ru/smith/', '.smith-root'], ['tools', '/ru/tools/', '.calc-nav-btn'], ['catalog', '/ru/items/', '[data-catalog-item="blueprint"]']]) {
        await evaluate(send, `document.querySelector('.app-nav [data-shell-route="${route}"]').click()`);
        await until(() => evaluate(send, `location.pathname.startsWith('${path}') && document.querySelector('${selector}') && document.documentElement.lang === 'ru' && ${ready}`), 'Russian section ' + route, 400);
        assert.equal(await evaluate(send, 'window.__ssgLanguageMarker'), 'same-document');
    }
    await navigate(send, base + '/ru/bonuses/?v=b&c=w', `document.querySelector('.bonus-character-button')?.textContent.includes('${expectedRu.ssgbrowsertest4}') && document.documentElement.lang === 'ru'`);
    const before = await evaluate(send, `(() => {
        const select = document.querySelector('.site-language-desktop');
        const before = document.documentElement.lang;
        select.value = 'en';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return [before, document.documentElement.lang];
    })()`);
    assert.deepEqual(before, ['ru', 'ru']);
    await until(() => evaluate(send, `location.pathname === '/bonuses/' && !location.search && document.documentElement?.lang === 'en' && document.querySelector('.bonus-character-button')?.textContent.includes('Warrior')`), 'English bonus page keeps settings');
    await navigate(send, base + '/bonuses?v=b&c=w', `location.pathname === '/bonuses/' && !location.search && document.querySelector('.bonus-character-button')?.textContent.includes('Warrior')`);
});


for (const mobile of [false, true]) {
    test('published story quests scroll only the list and navigate acts on ' + (mobile ? 'mobile' : 'desktop'), { timeout: 60000 }, async t => {
        const base = await startServer(t);
        const send = await startBrowser(t);
        await send('Runtime.enable');
        await setLanguages(send, ['en-US']);
        await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1300, height: 840, deviceScaleFactor: 1, mobile });
        const panel = '.ui-guide-overlay-sectioned';
        const rows = `document.querySelectorAll('${panel} .home-quest-row').length`;
        const url = base + '/ru/guides/quests/';
        await navigate(send, url + 'act-2/', `${rows} === 16`);
        assert.equal(await evaluate(send, `document.querySelectorAll('${panel} [data-guide-step], ${panel} .ui-guide-overlay-section-title').length`), 0);
        const tabs = `document.querySelectorAll('${panel} [data-guide-section]')`;
        assert.equal(await evaluate(send, `${tabs}.length`), 3);
        for (const [index, path, count] of [[0, 'act-1/', 29], [2, 'act-3/', 25], [1, 'act-2/', 16]]) {
            await evaluate(send, `${tabs}[${index}].click()`);
            assert.equal(await evaluate(send, 'location.href'), url + path);
            await until(() => evaluate(send, `${rows} === ${count} &&
                ${tabs}[${index}].getAttribute('aria-current') === 'true'`), 'quest act ' + (index + 1));
            const scroll = await evaluate(send, `(() => {
                const article = document.querySelector('.ui-guide-overlay-section-scroll');
                const list = article.querySelector('[data-list]');
                const controls = [...document.querySelectorAll('[data-guide-section], [data-summary], [data-filters], .home-quests input')];
                const top = node => node.getBoundingClientRect().top;
                const before = controls.map(top);
                list.scrollTop = list.scrollHeight;
                article.scrollTop = article.scrollHeight;
                return [list.clientHeight > 0, list.scrollTop > 0, article.scrollTop, controls.every((node, i) => top(node) === before[i])];
            })()`);
            assert.deepEqual(scroll, [true, true, 0, true]);
        }
        await evaluate(send, `document.querySelector('.home-quests [data-filters] button:last-child').click()`);
        assert.equal(await evaluate(send, rows), 8);
        await evaluate(send, `${tabs}[2].click()`);
        await until(() => evaluate(send, `${rows} === 3 && location.href === '${url}act-3/'`), 'reward filter on act 3');
    });


    test(`warm bonus, mechanics and catalog navigation preserves rendered views (${mobile ? 'mobile' : 'desktop'})`, { timeout: 90000 }, async t => {
        const base = await startServer(t);
        const send = await startBrowser(t);
        await send('Runtime.enable');
        await setLanguages(send, ['en-US']);
        await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1300, height: 900, deviceScaleFactor: 1, mobile });
        const bonusRow = mobile ? '.mobile-scroll-container .source-row-wrap' : '.bonus-desktop-sources .source-row-wrap';
        const itemCard = mobile ? '.mobile-item-browser .item-card' : '.item-browser .item-card';
        const ready = `!document.querySelector('#shell-root').classList.contains('shell-loading-active')`;
        await navigate(send, base + '/ru/bonuses/attack/?c=w&t=a', `document.querySelector('${bonusRow}') && ${ready}`);
        await evaluate(send, `window.originalBonus = document.querySelector('${bonusRow}')`);
        assert.equal(await evaluate(send, `document.querySelector('${mobile ? '.bonus-desktop-sources' : '.mobile-scroll-container'}') === null`), true);
        async function switchTo(route, selector) {
            await evaluate(send, `window.EvitaniaShell.navigateToRoute('${route}')`);
            await until(() => evaluate(send, `document.querySelector('${selector}') && ${ready}`), 'route ' + route);
        }
        await switchTo('item', itemCard);
        await evaluate(send, `window.originalMechanic = document.querySelector('${itemCard}')`);
        await switchTo('bonus', bonusRow);
        assert.equal(await evaluate(send, `document.querySelector('${bonusRow}') === window.originalBonus`), true);
        if (mobile) {
            const scroll = `document.querySelector('.mobile-scroll-container')`;
            await evaluate(send, `document.querySelector('.mobile-tabbar .mobile-tab').click()`);
            await until(() => evaluate(send, `${scroll}.scrollLeft < 2`), 'sources tab after cache restore');
            await evaluate(send, `document.querySelector('.mobile-tabbar .mobile-tab:last-child').click()`);
            await until(() => evaluate(send, `${scroll}.scrollLeft >= ${scroll}.clientWidth - 2`), 'max tab after cache restore');
        }
        await switchTo('item', itemCard);
        assert.equal(await evaluate(send, `document.querySelector('${itemCard}') === window.originalMechanic`), true);
        await switchTo('bonus', bonusRow);
        await switchTo('catalog', '[data-catalog-item="blueprint"]');
        await evaluate(send, `window.originalCatalog = document.querySelector('[data-catalog-item="blueprint"]')`);
        assert.equal(await evaluate(send, `document.querySelector('${bonusRow}') === window.originalBonus`), true);
        await switchTo('bonus', bonusRow);
        assert.equal(await evaluate(send, `document.querySelector('${bonusRow}') === window.originalBonus`), true);
        await switchTo('catalog', '[data-catalog-item="blueprint"]');
        assert.equal(await evaluate(send, `document.querySelector('[data-catalog-item="blueprint"]') === window.originalCatalog`), true);
    });
}
