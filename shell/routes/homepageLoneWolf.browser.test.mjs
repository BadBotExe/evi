import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readBrowserTestAsset, siteRoot } from '../../scripts/browserTestAssets.js';
import { encodeProtocol, evaluate, startBrowser, until } from '../../scripts/browserTestRuntime.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { translateLabel, setLocale } from '../../i18n/locale.js';
import { bonusDestination } from './homepageContent.js';
import { searchIcon } from '../layout/shellLayout.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'], ['.json', 'application/json'],
    ['.png', 'image/png'], ['.svg', 'image/svg+xml'], ['.webp', 'image/webp']
]);
const textExtensions = new Set(['.html', '.js', '.css', '.json', '.svg']);

async function startServer() {
    const server = createServer(async (request, response) => {
        try {
            const pathname = new URL(request.url, 'http://localhost').pathname;
            const base = pathname === '/' || pathname.startsWith('/node_modules/') ? root : siteRoot;
            const file = resolve(base, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)));
            if (relative(base, file).startsWith('..')) throw new Error('Outside repository');
            const extension = extname(file);
            const content = await readBrowserTestAsset(file, textExtensions.has(extension) ? 'utf8' : undefined);
            response.writeHead(200, { 'Content-Type': types.get(extension) ?? 'application/octet-stream' });
            response.end(content);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port };
}

async function click(send, selector, mobile) {
    const point = await evaluate(send, '(' + function clickPoint(selector) {
        const element = document.querySelector(selector);
        element.scrollIntoView({ block: 'nearest' });
        const rect = element.getBoundingClientRect();
        const x = rect.x + rect.width / 2;
        const y = rect.y + rect.height / 2;
        if (!element.contains(document.elementFromPoint(x, y))) throw new Error('Target is obscured: ' + selector);
        return { x, y };
    } + ')(' + encodeProtocol(selector) + ')');
    if (mobile) {
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
        const event = { ...point, button: 'left', clickCount: 1 };
        await send('Input.dispatchMouseEvent', { ...event, type: 'mousePressed' });
        await send('Input.dispatchMouseEvent', { ...event, type: 'mouseReleased' });
    }
}


for (const mobile of [false, true]) {
    test('Lone Wolf opens and localizes on ' + (mobile ? 'mobile' : 'desktop'), { timeout: 30000 }, async t => {
        const { server, url } = await startServer();
        t.after(() => server.close());
        const send = await startBrowser(t);
        const width = mobile ? 320 : 1200;
        await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile });
        if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
        await send('Page.navigate', { url });
        const trigger = '[data-home-detail="lone-wolf"]';
        const sourceCount = () => evaluate(send, "performance.getEntriesByType('resource').filter(entry => entry.name.includes('/sources/lone_wolf.json')).length");
        const source = JSON.parse(await readFile(join(root, 'bonuses/sources/lone_wolf.json'), 'utf8'));
        const registry = JSON.parse(await readFile(join(root, 'bonuses/bonuses.json'), 'utf8'));
        const destinations = source.bonuses.flatMap(group => group.bonuses)
            .map(({ bonus }) => bonusDestination(bonus, registry.bonus_types));
        const count = destinations.length;
        const readStatLinks = () => evaluate(send, `Array.from(
            document.querySelectorAll('.ui-guide-overlay table tbody a[href]'),
            link => [link.textContent.trim(), link.getAttribute('href')]
        )`);
        const expectedLinks = language => {
            setLocale(language);
            return destinations.map(({ label, href }) => [translateLabel(label), href]);
        };
        await until(() => evaluate(send, 'Boolean(document.querySelector(' + encodeProtocol(trigger) + '))'), 'homepage trigger');
        assert.equal(await sourceCount(), 0);
        await click(send, trigger, mobile);
        await until(() => evaluate(send, "document.querySelectorAll('.ui-guide-overlay table tbody a[href]').length === " + count), 'bonus rows');
        assert.equal(await sourceCount(), 1);
        assert.deepEqual(await readStatLinks(), expectedLinks('en'));
        assert.equal(await evaluate(send, 'location.hash'), '#lw');
        await until(() => evaluate(send, "Boolean(document.querySelector('.ui-guide-overlay .ui-guide-overlay-icon [data-crop]'))"), 'wolf icon');
        const image = await sharp(join(root, 'shell/images/mechanics/lone-wolf.png')).metadata();
        assert.deepEqual([image.width, image.height, image.hasAlpha], [32, 32, true]);
        const layout = await evaluate(send, '(' + function inspect() {
            const panel = document.querySelector('.ui-guide-overlay');
            const summaries = Array.from(panel.querySelector('.ui-guide-pair').children);
            const [a, b] = summaries.map(child => child.getBoundingClientRect());
            const rect = panel.getBoundingClientRect();
            const count = summaries.map(summary => summary.querySelectorAll('[data-guide-icon="person"]').length);
            const colors = summaries.map(summary => getComputedStyle(summary.querySelector('[data-guide-icon="person"]')).color);
            const centered = summaries.every(summary => {
                const [heading, figures, value] = summary.children;
                const textCentered = node => getComputedStyle(node).textAlign === 'center';
                return textCentered(heading) && textCentered(value) &&
                    getComputedStyle(figures).justifyContent === 'center' &&
                    parseFloat(getComputedStyle(value).fontSize) > parseFloat(getComputedStyle(heading).fontSize) &&
                    figures.scrollWidth <= figures.clientWidth &&
                    Array.from(figures.children).every(icon => icon.getBoundingClientRect().width === 24 &&
                        icon.getBoundingClientRect().height === 24 &&
                        icon.getBoundingClientRect().top === figures.firstElementChild.getBoundingClientRect().top &&
                        getComputedStyle(icon).maskImage.startsWith('url('));
            });
            const rows = Array.from(panel.querySelectorAll('.ui-guide-info-row'));
            const tradeoffs = rows.length === 3 && rows.every(row => {
                const [icon, description] = row.children;
                const iconBox = icon.getBoundingClientRect();
                const textBox = description.getBoundingClientRect();
                return icon.matches('.ui-guide-icon-info') && getComputedStyle(icon).maskImage.startsWith('url(') && iconBox.width === 24 && iconBox.right < textBox.left &&
                    Math.abs(iconBox.top - textBox.top) < 3;
            });
            return {
                width: Math.round(rect.width), pair: a.top === b.top, count, colors, centered, tradeoffs,
                figureWidths: summaries.map(summary => {
                    const figures = summary.children[1];
                    return [figures.clientWidth, figures.scrollWidth, getComputedStyle(figures).columnGap];
                }),
                readable: [...panel.querySelectorAll('table')].every(table => table.scrollWidth <= table.clientWidth)
            };
        } + ')()');
        assert.equal(layout.width === width, mobile);
        assert.equal(layout.pair, true);
        assert.deepEqual(layout.count, [5, 1]);
        assert.deepEqual(layout.colors, ['rgb(155, 197, 255)', 'rgb(230, 200, 136)']);
        assert.equal(layout.centered, true, layout.figureWidths.join(" / "));
        assert.equal(layout.tradeoffs, true);
        assert.equal(layout.readable, true);
        assert.match(await evaluate(send, "document.querySelector('.ui-guide-overlay').getAttribute('aria-label')"), /Lone Wolf/);
        const locale = await evaluate(send, "performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name");
        await send('Runtime.evaluate', { expression: "import(" + encodeProtocol(locale) + ").then(module => module.setLocale('ru'))", awaitPromise: true });
        await until(() => evaluate(send, expectedRu.homepageLoneWolfbrowsertest1), 'Russian title');
        assert.match(await evaluate(send, "document.querySelector('.ui-guide-overlay').innerText"), expectedRu.homepageLoneWolfbrowsertest2);
        assert.equal(await sourceCount(), 1);
        assert.deepEqual(await readStatLinks(), expectedLinks('ru'));
        await send('Page.navigate', { url: url + '/?direct=1#lw' });
        await until(() => evaluate(send, "location.search === '?direct=1' && document.querySelectorAll('.ui-guide-overlay table tbody a[href]').length === " + count), 'direct URL bonus rows');
    });
}

for (const mobile of [false, true]) {
    test('homepage guides paint chart geometry and atlas sprites on ' + (mobile ? 'mobile' : 'desktop'), { timeout: 60000 }, async t => {
        const { server, url } = await startServer();
        t.after(() => server.close());
        const send = await startBrowser(t);
        await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1200, height: 800, deviceScaleFactor: 1, mobile });
        await send('Page.navigate', { url });
        const details = await until(() => evaluate(send, `Array.from(
            document.querySelectorAll('[data-home-detail]'), button => button.dataset.homeDetail
        )`).then(ids => ids?.length ? ids : null), 'homepage guide triggers');

        const localeUrl = await evaluate(send, "performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name");
        for (const language of ['en', 'ru']) {
            await send('Runtime.evaluate', {
                expression: 'import(' + encodeProtocol(localeUrl) + ').then(module => module.setLocale(' + encodeProtocol(language) + '))',
                awaitPromise: true
            });
            const insets = new Map();
            for (const id of details) {
                const trigger = '[data-home-detail="' + id + '"]';
                await evaluate(send, 'document.querySelector(' + encodeProtocol(trigger) + ').click()');
                const panel = await until(() => evaluate(send, `(() => {
                    const panel = document.querySelector('.ui-guide-overlay');
                    if (!panel || panel.querySelector('[data-home-src], img:not([src])')) return null;
                    const body = panel.querySelector('.home-overlay-content');
                    if (!body?.querySelector('article')) return null;
                    const columns = body.querySelector('.ui-guide-prose .ui-guide-pair');
                    const fieldIcon = body.querySelector('.home-quests .global-search-field > svg');
                    const sharedIcon = new DOMParser().parseFromString(${encodeProtocol(searchIcon)}, 'text/html').body.firstElementChild;
                    const viewport = body.querySelector('.ui-guide-overlay-section-scroll') ?? body;
                    const article = viewport.querySelector(':scope > article');
                    const area = viewport.getBoundingClientRect();
                    const rect = article.getBoundingClientRect();
                    const outer = getComputedStyle(viewport);
                    const inner = getComputedStyle(article);
                    const first = getComputedStyle(article.firstElementChild);
                    const last = getComputedStyle(article.lastElementChild);
                    const left = rect.left - area.left - viewport.clientLeft;
                    const gutters = [
                        left, viewport.clientWidth - left - rect.width,
                        parseFloat(outer.paddingTop) + parseFloat(inner.paddingTop) + parseFloat(first.marginTop),
                        parseFloat(outer.paddingBottom) + parseFloat(inner.paddingBottom) + parseFloat(last.marginBottom)
                    ].map(Math.round);
                    return {
                        title: panel.getAttribute('aria-label'),
                        gutters,
                        sharedSearch: fieldIcon?.isEqualNode(sharedIcon) ?? false,
                        inlineSvg: [...body.querySelectorAll('svg')].filter(icon =>
                            icon !== fieldIcon && !icon.closest('mjx-container')).length,
                        plotted: [...body.querySelectorAll('[data-guide-plot]')].map(canvas =>
                            canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) =>
                                index % 4 === 3 && value > 0)),
                        columns: columns ? getComputedStyle(columns).gridTemplateColumns.split(' ').length : null,
                        atlas: [...panel.querySelectorAll(panel.matches('.ui-guide-overlay-sectioned')
                            ? 'picture[data-crop] > img' : '.ui-guide-overlay-icon picture[data-crop] > img')].some(art => {
                            const rect = art.getBoundingClientRect();
                            return rect.width > 0 && rect.height > 0 && art.currentSrc.includes('/__atlas.png') && getComputedStyle(art).clipPath.startsWith('inset(');
                        })
                    };
                })()`), 'guide ' + id);
                assert.equal(panel.sharedSearch, id === 'quests', panel.title);
                assert.equal(panel.inlineSvg, 0, panel.title);
                assert.equal(panel.atlas, true, panel.title);
                insets.set(id, panel.gutters);
                if (id === 'about-game') assert.equal(panel.columns, mobile ? 1 : 2, panel.title);
                assert.ok(panel.plotted.every(Boolean), panel.title);
                if (id === 'fishing' || id === 'hourglass') assert.ok(panel.plotted.length, panel.title);
                await evaluate(send, "document.querySelector('.ui-guide-overlay .ui-overlay-close').click()");
                await until(() => evaluate(send, "document.querySelector('.ui-guide-overlay') === null"), 'closed guide ' + id);
            }
            assert.ok(insets.has('about-game'));
            for (const [id, gutters] of insets) {
                assert.deepEqual(gutters, insets.get('about-game'), id + ' margins in ' + language);
            }
        }
    });
}
