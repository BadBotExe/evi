import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, relative, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { translateLabel, setLocale } from '../../i18n/locale.js';
import { bonusDestination } from './homepageContent.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'], ['.json', 'application/json'],
    ['.png', 'image/png'], ['.svg', 'image/svg+xml'], ['.webp', 'image/webp']
]);
const textExtensions = new Set(['.html', '.js', '.css', '.json', '.svg']);

function browserExecutable() {
    const windows = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]
        .filter(Boolean).flatMap(dir => [
            join(dir, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe')
        ]);
    return [process.env.EVI_BROWSER, ...windows, '/usr/bin/chromium', '/usr/bin/chromium-browser',
        '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
        .filter(Boolean).find(file => existsSync(file));
}

async function startServer() {
    const server = createServer(async (request, response) => {
        try {
            const pathname = new URL(request.url, 'http://localhost').pathname;
            const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
            const extension = extname(file);
            const content = await readFile(file, textExtensions.has(extension) ? 'utf8' : undefined);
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

async function until(probe, description, retries = 100) {
    for (let attempt = 0; attempt < retries; attempt++) {
        const value = await probe();
        if (value) return value;
        await delay(50);
    }
    throw new Error('Timed out waiting for ' + description);
}

function connectProtocol(socket) {
    const pending = new Map();
    let sequence = 0;
    const diagnostics = [];
    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data);
        if (message.method === 'Runtime.exceptionThrown') {
            const { exception, text } = message.params.exceptionDetails;
            diagnostics.push(exception?.description ?? text);
        }
        if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
            diagnostics.push(message.params.entry.text + ' ' + (message.params.entry.url ?? ''));
        }
        const request = pending.get(message.id);
        if (!request) return;
        pending.delete(message.id);
        if (message.error) request.reject(new Error(message.error.message));
        else request.resolve(message.result);
    });
    socket.addEventListener('close', () => {
        for (const request of pending.values()) request.reject(new Error('Browser connection closed'));
        pending.clear();
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
        const id = ++sequence;
        pending.set(id, { resolve, reject });
        socket.send('{"id":' + id + ',"method":"' + method + '","params":' + encodeProtocol(params) + '}');
    });
    return Object.assign(send, { diagnostics });
}

function encodeProtocol(value) {
    if (typeof value === 'string') {
        return '"' + value.replace(/[\u0000-\u001f"\\]/g, character =>
            '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
    }
    if (Array.isArray(value)) return '[' + value.map(encodeProtocol).join(',') + ']';
    if (value && typeof value === 'object') {
        return '{' + Object.entries(value).map(([key, data]) => encodeProtocol(key) + ':' + encodeProtocol(data)).join(',') + '}';
    }
    return String(value);
}

async function startBrowser(t) {
    const executable = browserExecutable();
    assert.ok(executable, 'Install Edge or Chromium, or set EVI_BROWSER to a Chromium executable');
    const profile = await mkdtemp(join(tmpdir(), 'evi-lone-wolf-browser-'));
    const process = spawn(executable, [
        '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
        '--no-proxy-server', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
    ], { stdio: 'ignore', windowsHide: true });
    const exited = new Promise(resolve => {
        process.once('exit', resolve);
        process.once('error', resolve);
    });
    let socket;
    t.after(async () => {
        socket?.close();
        if (process.exitCode === null) process.kill();
        await exited;
        await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    });
    const port = await until(async () => {
        try {
            return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0].trim();
        } catch (error) {
            if (error.code !== 'ENOENT' && error.code !== 'EBUSY') throw error;
            return null;
        }
    }, 'DevTools port');
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await once(socket, 'open');
    return connectProtocol(socket);
}

async function evaluate(send, expression) {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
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
        await until(() => evaluate(send, "Boolean(document.querySelector('.ui-guide-overlay .ui-guide-overlay-icon [data-home-atlas]'))"), 'wolf icon');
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
        await until(() => evaluate(send, "document.querySelector('.ui-guide-overlay').getAttribute('aria-label') === 'Одиночка'"), 'Russian title');
        assert.match(await evaluate(send, "document.querySelector('.ui-guide-overlay').innerText"), /Характеристика/);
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
            for (const id of details) {
                const trigger = '[data-home-detail="' + id + '"]';
                await evaluate(send, 'document.querySelector(' + encodeProtocol(trigger) + ').click()');
                const panel = await until(() => evaluate(send, `(() => {
                    const panel = document.querySelector('.ui-guide-overlay');
                    if (!panel || panel.querySelector('[data-home-src], img:not([src])')) return null;
                    const body = panel.querySelector('.home-overlay-content');
                    if (!body?.querySelector('article')) return null;
                    const columns = body.querySelector('.ui-guide-prose .ui-guide-pair');
                    return {
                        title: panel.getAttribute('aria-label'),
                        inlineSvg: [...body.querySelectorAll('svg')].filter(icon => !icon.closest('mjx-container')).length,
                        plotted: [...body.querySelectorAll('[data-guide-plot]')].map(canvas =>
                            canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((value, index) =>
                                index % 4 === 3 && value > 0)),
                        columns: columns ? getComputedStyle(columns).gridTemplateColumns.split(' ').length : null,
                        atlas: [...panel.querySelectorAll(panel.matches('.ui-guide-overlay-sectioned')
                            ? '.ui-guide-atlas-art' : '.ui-guide-overlay-icon .ui-guide-atlas-art')].some(art => {
                            const rect = art.getBoundingClientRect();
                            return rect.width > 0 && rect.height > 0 && getComputedStyle(art).backgroundImage.startsWith('url(');
                        })
                    };
                })()`), 'guide ' + id);
                assert.equal(panel.inlineSvg, 0, panel.title);
                assert.equal(panel.atlas, true, panel.title);
                if (id === 'about-game') assert.equal(panel.columns, mobile ? 1 : 2, panel.title);
                assert.ok(panel.plotted.every(Boolean), panel.title);
                if (id === 'fishing' || id === 'hourglass') assert.ok(panel.plotted.length, panel.title);
                await evaluate(send, "document.querySelector('.ui-guide-overlay .ui-overlay-close').click()");
                await until(() => evaluate(send, "document.querySelector('.ui-guide-overlay') === null"), 'closed guide ' + id);
            }
        }
    });
}
