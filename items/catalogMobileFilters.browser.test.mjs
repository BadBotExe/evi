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
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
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
            const file = resolve(root, '.' + (pathname === '/items' ? '/items/index.html' : decodeURIComponent(pathname)));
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
    const profile = await mkdtemp(join(tmpdir(), 'evi-item-filters-browser-'));
    const process = spawn(executable, [
        '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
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


const trigger = '.catalog-mobile-filter-trigger';
const sheet = '.catalog-mobile-filter-sheet';
const strip = '.catalog-mobile-filter-tabs';
const results = '.catalog-results .catalog-card';
const chips = '.catalog-mobile-filter-chips';
const show = '.catalog-mobile-filter-footer button';
const reset = '.catalog-mobile-filter-reset';
const tab = id => '#catalog-mobile-filter-' + id;
const chip = id => chips + ' [data-filter="' + id + '"]';

function controls(send) {
    const run = script => evaluate(send, script);
    const select = selector => 'document.querySelector(' + encodeProtocol(selector) + ')';
    const click = selector => run(select(selector) + '.click()');
    const text = selector => run(select(selector) + '.textContent');
    const attribute = (selector, name) => run(select(selector) + '.getAttribute(' + encodeProtocol(name) + ')');
    const count = selector => run('document.querySelectorAll(' + encodeProtocol(selector) + ').length');
    const offset = () => run(select(strip) + '.scrollLeft');
    const scrollTo = left => run(select(strip) + '.scrollLeft = ' + left);
    const rect = selector => run(select(selector) + '.getBoundingClientRect().toJSON()');
    return { run, select, click, text, attribute, count, offset, scrollTo, rect };
}

async function verifyTabInput(send, ui) {
    const active = () => ui.attribute(strip + ' [aria-selected="true"]', 'id');
    const initialActive = await active();
    const bounds = await ui.rect(strip);
    const y = Math.round(bounds.y + bounds.height / 2);
    const x = Math.round(bounds.x + bounds.width * 0.8);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (const distance of [25, 55, 95, 140]) {
        await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - distance, y }] });
    }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until(async () => await ui.offset() > 0, 'native touchscreen swipe');
    assert.equal(await active(), initialActive);
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await delay(350);
    await ui.scrollTo(0);

    const wheel = { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 0 };
    await send('Input.dispatchMouseEvent', { ...wheel, deltaY: 65 });
    await until(async () => await ui.offset() > 0, 'plain mouse wheel');
    const beforeTrackpad = await ui.offset();
    await send('Input.dispatchMouseEvent', { ...wheel, deltaX: -45 });
    await until(async () => await ui.offset() < beforeTrackpad, 'horizontal trackpad input');

    for (const [left, deltaY] of [[0, -70], [10000, 70]]) {
        await ui.scrollTo(left);
        assert.equal(await ui.run(`${ui.select(strip)}.dispatchEvent(
            new WheelEvent('wheel', { deltaY: ${deltaY}, bubbles: true, cancelable: true }))`), true);
    }
    await ui.scrollTo(0);
    const mechanics = await ui.rect(tab('mechanic'));
    const start = Math.round(mechanics.x + mechanics.width / 2);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: start, y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start - 65, y, button: 'left', buttons: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: start - 65, y, button: 'left', buttons: 0, clickCount: 1 });
    assert.ok(await ui.offset() > 0, 'left-button drag did not move tabs');
    assert.equal(await active(), initialActive, 'drag activated a tab');

    await ui.scrollTo(0);
    await ui.run(ui.select(tab('type')) + '.focus()');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'End', code: 'End' });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'End', code: 'End' });
    const activeBounds = await ui.rect(strip + ' [aria-selected="true"]');
    assert.notEqual(await active(), initialActive);
    assert.ok(activeBounds.right <= bounds.right && activeBounds.left >= bounds.left);
    assert.ok(await ui.offset() > 0);
}

test('mobile Items uses live catalog filters and an accessible scrolling sheet', { timeout: 60000 }, async t => {
    const { server, url } = await startServer();
    t.after(() => server.close());
    const send = await startBrowser(t);
    const ui = controls(send);
    await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 360, deviceScaleFactor: 1, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Runtime.enable');
    await send('Page.navigate', { url: url + '/items' });
    await until(() => ui.count(results).catch(() => 0), 'real catalog results');
    const baseline = await ui.count(results);
    const localeUrl = await ui.run(`performance.getEntriesByType('resource')
        .find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name`);
    const locale = lang => send('Runtime.evaluate', {
        expression: `import(${encodeProtocol(localeUrl)}).then(module => module.setLocale('${lang}'))`,
        awaitPromise: true
    });
    await locale('en');
    const searchBox = await ui.rect('.catalog-controls .item-search');
    const filterBox = await ui.rect(trigger);
    assert.ok(searchBox.right <= filterBox.left && searchBox.top < filterBox.bottom && filterBox.right <= 320);
    assert.equal(await ui.count(chips), 0);
    await ui.run('scrollTo(0, 250)');
    const pageScroll = await ui.run('scrollY');
    assert.ok(pageScroll > 0);
    await ui.click(trigger);
    assert.equal(await ui.attribute(sheet, 'aria-modal'), 'true');
    assert.equal(await ui.attribute(sheet, 'aria-label'), 'Filters');
    await ui.click(sheet + ' .mobile-drawer-close');
    assert.equal(await ui.count(sheet), 0);
    assert.equal(await ui.run('document.activeElement.matches(' + encodeProtocol(trigger) + ')'), true);
    assert.equal(await ui.run('scrollY'), pageScroll);
    await ui.click(trigger);

    for (const group of ['gear', 'rune', 'curio', 'pet']) await ui.click(chip(group));
    const tabCount = await ui.count(strip + ' [role="tab"]');
    assert.ok(tabCount >= 5);
    assert.equal(await ui.count(strip + ' > .ui-vertical-separator:not([hidden])'), 1);
    assert.equal(await ui.run(`new Set([...document.querySelectorAll('${strip} [role="tab"]')]
        .map(tab => tab.offsetTop)).size`), 1);
    assert.ok(await ui.count(results) < baseline, 'category selection did not immediately filter catalog');
    assert.equal(await ui.text(show), 'Show ' + await ui.count(results) + ' items');
    assert.equal(await ui.attribute(trigger, 'aria-pressed'), 'true');

    await delay(350);
    const showBeforeScroll = await ui.rect(show);
    const tabBeforeScroll = await ui.rect(strip);
    const chipBounds = await ui.rect(chips);
    const chipScroll = () => ui.run(ui.select(chips) + '.scrollTop');
    await send('Input.dispatchMouseEvent', {
        type: 'mouseWheel', x: Math.round(chipBounds.x + 30), y: Math.round(chipBounds.y + 20), deltaX: 0, deltaY: 120
    });
    await until(async () => await chipScroll() > 0, 'native vertical chip scrolling').catch(async error => {
        const geometry = await ui.run(`(() => {
            const node = ${ui.select(chips)};
            return [node.scrollHeight, node.clientHeight, node.scrollTop,
                document.elementFromPoint(${chipBounds.x + 30}, ${chipBounds.y + 20})?.className];
        })()`);
        throw new Error(error.message + ': ' + geometry.join(', '));
    });
    assert.deepEqual(await ui.rect(show), showBeforeScroll);
    assert.deepEqual(await ui.rect(strip), tabBeforeScroll);

    await verifyTabInput(send, ui);
    await ui.click(tab('rune'));
    const selectedCount = await ui.count(results);
    const offset = await ui.offset();
    assert.equal(await ui.attribute(tab('rune'), 'aria-selected'), 'true');
    const slots = await ui.run(`[...document.querySelectorAll('${chips} button')].map(button => button.dataset.filter)`);
    assert.ok(slots.includes('rune_word'), slots.join(', '));
    await ui.click(chip('rune_word'));
    assert.equal(await ui.attribute(chip('rune_word'), 'aria-pressed'), 'true');
    assert.ok(await ui.count(results) < selectedCount);
    assert.equal(await ui.offset(), offset);
    await ui.click(chip('rune_phys_defence'));
    assert.equal(await ui.attribute(chip('rune_phys_defence'), 'aria-pressed'), 'true');
    assert.equal(await ui.attribute(chip('rune_word'), 'aria-pressed'), 'true');
    assert.equal(await ui.text(show), 'Show ' + await ui.count(results) + ' items');
    assert.equal(await ui.text('.catalog-count > span'), 'Items shown: ' + await ui.count(results));
    const filtered = await ui.count(results);

    await ui.click(show);
    assert.equal(await ui.count(sheet), 0);
    assert.equal(await ui.count(results), filtered);
    await send('Page.reload');
    await until(async () => await ui.count(results).catch(() => 0) === filtered && await ui.count(trigger), 'filtered history state');
    await ui.click(trigger);
    assert.equal(await ui.attribute(chip('rune_word'), 'aria-pressed'), 'true');
    assert.equal(await ui.attribute(chip('rune_phys_defence'), 'aria-pressed'), 'true');
    await locale('ru');
    assert.equal(await ui.attribute(sheet, 'aria-label'), 'Фильтры');
    assert.equal(await ui.text(show), 'Показать предметы (' + filtered + ')');
    assert.ok((await ui.rect(show)).right <= 320);
    assert.ok((await ui.rect(sheet + ' .mobile-drawer-close')).right <= 320);
    assert.equal(await ui.run('document.documentElement.scrollWidth'), 320);

    await ui.click(tab('type'));
    await ui.click(chip('rune'));
    assert.equal(await ui.count(tab('rune')), 0);
    assert.equal(await ui.count(strip + ' [role="tab"]'), tabCount - 1);
    assert.match(await ui.attribute(trigger, 'aria-label'), /\(3\)$/);
    await ui.click(sheet + ' ' + reset);
    assert.equal(await ui.count(strip + ' [role="tab"]'), 2);
    assert.equal(await ui.count(results), baseline);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape' });
    assert.equal(await ui.count(sheet), 0);

    await ui.click(trigger);
    await ui.click(chip('rune'));
    assert.equal(await ui.run("new URLSearchParams(location.search).has('t')"), true);
    await ui.click('.ui-overlay-backdrop');
    assert.equal(await ui.count(sheet), 0);
    await ui.click('.catalog-count ' + reset);
    assert.equal(await ui.count(results), baseline);
    assert.equal(await ui.run("new URLSearchParams(location.search).has('t')"), false);

    await send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 800, deviceScaleFactor: 1, mobile: false });
    await until(() => ui.count('.catalog-desktop-layout'), 'desktop catalog');
    assert.equal(await ui.count(trigger), 0);
    await ui.click('.catalog-desktop-chips [data-filter="rune"]');
    assert.equal(await ui.count('#catalog-desktop-filter-rune'), 1);
});
