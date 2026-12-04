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
    const profile = await mkdtemp(join(tmpdir(), 'evi-hourglass-browser-'));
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

const selectors = {
    trigger: '[data-home-detail="hourglass"]',
    panel: '.ui-guide-overlay-sectioned',
    scroll: '.ui-guide-overlay-section-scroll',
    header: '.shell-popover-title',
    nav: '.ui-guide-overlay-section-nav',
    title: '.ui-guide-overlay-section-title',
    prev: '[data-guide-step="-1"]',
    next: '[data-guide-step="1"]',
    close: '.ui-overlay-close'
};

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

function inspectGuide(selectors) {
    const { trigger, ...guideSelectors } = selectors;
    if (!Object.values(guideSelectors).every(selector => document.querySelector(selector))) return null;
    const find = id => document.querySelector(selectors[id]);
    const box = element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height];
    };
    const panel = find('panel');
    const scroller = find('scroll');
    const nav = find('nav');
    const header = find('header');
    const title = find('title');
    const buttons = Array.from(nav.querySelectorAll('button'));
    const [overview] = buttons;
    const active = buttons.find(button => button.getAttribute('aria-current') === 'true');
    const topBar = title.parentElement;
    const navRect = nav.getBoundingClientRect();
    const activeRect = active?.getBoundingClientRect();
    return {
        separateHeaderVisible: header.getClientRects().length > 0,
        topBar: box(topBar),
        contentBox: box(scroller),
        navBox: box(nav),
        overview: { box: box(overview), icon: Boolean(overview.querySelector('[data-guide-icon="home"]')), label: overview.getAttribute('aria-label') },
        sharedTopBar: [find('prev'), title, find('next'), find('close')].every(element => element.parentElement === topBar),
        navOverflow: getComputedStyle(nav).overflowX,
        navScroll: nav.scrollLeft,
        navScrollWidth: nav.scrollWidth,
        navWidth: nav.clientWidth,
        activeVisible: activeRect && activeRect.left >= navRect.left - 1 && activeRect.right <= navRect.right + 1,
        panel: box(panel), chrome: [box(header), box(nav), box(title), box(find('prev')), box(find('next'))],
        selected: buttons.filter(button => button.getAttribute('aria-current') === 'true').map(button => Number(button.dataset.guideSection)),
        title: title.textContent,
        header: header.textContent,
        previous: find('prev').disabled,
        next: find('next').disabled,
        current: Array.from(scroller.querySelectorAll('article')).length,
        total: document.querySelectorAll(selectors.panel).length,
        dimensions: buttons.slice(1).map(box),
        height: scroller.scrollHeight,
        viewport: scroller.clientHeight,
        scroll: scroller.scrollTop,
        bodyScroll: scroller.parentElement.scrollTop,
        bodyOverflow: getComputedStyle(scroller.parentElement).overflowY,
        scrollerOverflow: getComputedStyle(scroller).overflowY,
        sectionLinks: Array.from(scroller.querySelectorAll('a[href]')).map(link => link.getAttribute('href')),
        navLabel: nav.getAttribute('aria-label'),
        dialogRole: panel.getAttribute('role'),
        mobile: panel.classList.contains('ui-overlay-fullscreen')
    };
}

async function verifyOverviewDiagram(send, mobile) {
    const inspect = () => evaluate(send, '(' + function inspectProductionDiagram() {
        const canvas = document.querySelector('.home-hourglass-production');
        if (!canvas) return null;
        const viewport = canvas.parentElement;
        const graphic = canvas.querySelector('.home-hourglass-production-geometry');
        const labels = Array.from(canvas.querySelectorAll('.home-hourglass-production-label'));
        const layout = canvas.querySelector('.home-hourglass-production-layout');
        const [sand, exchange, upgrades, branch, outcome] = layout.children;
        const rect = viewport.getBoundingClientRect();
        const panels = [sand, upgrades, outcome].map(panel => panel.getBoundingClientRect());
        const labelsFit = labels.every(label => {
            const range = document.createRange();
            range.selectNodeContents(label);
            const text = range.getBoundingClientRect();
            const style = getComputedStyle(label);
            return text.width > 0 && text.left >= rect.left && text.right <= rect.right &&
                parseFloat(style.fontSize) >= parseFloat(getComputedStyle(document.documentElement).fontSize) &&
                style.transform === 'none';
        });
        return {
            graphicVisible: graphic.getClientRects().length > 0,
            horizontalOverflow: viewport.scrollWidth > viewport.clientWidth,
            sideBySide: panels[0].height > 0 && panels[0].top === panels[1].top &&
                panels[0].bottom === panels[1].bottom && panels[0].right <= exchange.getBoundingClientRect().left &&
                exchange.getBoundingClientRect().right <= panels[1].left,
            sharedOutcome: panels[2].top >= branch.getBoundingClientRect().bottom &&
                panels[2].top > panels[0].bottom && panels[2].left === panels[0].left && panels[2].right === panels[1].right,
            verticalStages: [sand, upgrades].every(system => {
                const stages = Array.from(system.querySelectorAll('.home-hourglass-production-stage'), cell => cell.getBoundingClientRect());
                return stages.length === 3 && stages.every((box, index) => !index || stages[index - 1].bottom < box.top);
            }),
            labelCount: labels.length,
            labelsFit
        };
    } + ')()');
    const diagram = await until(inspect, 'Hourglass overview production diagram');
    assert.equal(diagram.graphicVisible, !mobile);
    assert.equal(diagram.labelCount, 14);
    if (mobile) {
        assert.equal(diagram.horizontalOverflow, false);
        assert.equal(diagram.sideBySide, true);
        assert.equal(diagram.sharedOutcome, true);
        assert.equal(diagram.verticalStages, true);
        assert.equal(diagram.labelsFit, true);
    }
}

async function waitForSection(send, index) {
    const current = await until(async () => {
        const state = await evaluate(send, '(' + inspectGuide + ')(' + encodeProtocol(selectors) + ')');
        return state?.selected[0] === index && state;
    }, 'section ' + index).catch(async error => {
        const state = await evaluate(send, `({
            url: location.href,
            nodes: Object.fromEntries(Object.entries(${encodeProtocol(selectors)}).map(([id, selector]) =>
                [id, [...document.querySelectorAll(selector)].map(node => node.className)])),
            selected: [...document.querySelectorAll('[data-guide-section][aria-current="true"]')].map(node => node.dataset.guideSection)
        })`);
        throw new Error([error.message, encodeProtocol(state), ...send.diagnostics].join('\n'));
    });
    assert.deepEqual(current.selected, [index]);
    assert.equal(current.current, 1);
    assert.equal(current.total, 1);
    assert.equal(current.previous, index === 0);
    assert.equal(current.next, index === 10);
    assert.equal(current.scroll, 0);
    return current;
}

for (const mobile of [false, true]) {
    test('Hourglass complete browser navigation on ' + (mobile ? 'mobile' : 'desktop'), { timeout: 45000 }, async t => {
        const { server, url } = await startServer();
        t.after(() => server.close());
        const send = await startBrowser(t);
        const width = mobile ? 360 : 1280;
        const height = mobile ? 780 : 850;
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
        await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
        await send('Runtime.enable');
        await send('Log.enable');
        const navigation = await send('Page.navigate', { url });
        assert.equal(navigation.errorText, undefined, url);
        await until(async () => {
            try {
                return await evaluate(send, 'Boolean(document.querySelector(' + encodeProtocol(selectors.trigger) + '))');
            } catch (error) {
                if (/context/i.test(error.message)) return false;
                throw error;
            }
        }, 'homepage card').catch(async error => {
            const page = await evaluate(send, '[location.href, document.readyState, document.title]');
            throw new Error([error.message, ...page, ...send.diagnostics].join('\n'));
        });

        await click(send, selectors.trigger, mobile);
        await until(() => evaluate(send, 'Boolean(document.querySelector(' + encodeProtocol(selectors.panel) + '))'), 'popover');
        const overview = await waitForSection(send, 0);
        if (mobile) await delay(350);
        const stable = await waitForSection(send, 0);
        assert.equal(overview.title, 'Overview');
        await verifyOverviewDiagram(send, mobile);
        assert.equal(overview.header.trim(), 'Hourglass of Eternity');
        assert.equal(stable.separateHeaderVisible, !mobile);
        assert.equal(stable.dialogRole, 'dialog');
        assert.equal(stable.mobile, mobile);
        assert.equal(stable.scrollerOverflow, 'auto');
        assert.equal(stable.bodyOverflow, 'hidden');
        assert.ok(stable.height > stable.viewport);
        assert.deepEqual(stable.sectionLinks, ['/bonuses?v=i&iy=hg']);
        assert.deepEqual([...new Set(stable.dimensions.map(([, , width, height]) => width + '×' + height))], ['40×36']);
        assert.equal(new Set(stable.dimensions.map(([, y]) => y)).size, 1);
        assert.equal(stable.overview.icon, mobile);
        assert.equal(stable.overview.label, 'Overview');
        if (mobile) {
            assert.equal(stable.sharedTopBar, true);
            assert.equal(stable.navOverflow, 'auto');
            assert.ok(stable.navScrollWidth > stable.navWidth);
            assert.deepEqual(stable.overview.box.slice(2), [40, 36]);
            assert.equal(stable.overview.box[1], stable.dimensions[0][1]);
            assert.equal(stable.dimensions[0][0] - stable.overview.box[0] - stable.overview.box[2], 4);
            assert.ok(stable.topBar[1] + stable.topBar[3] <= stable.contentBox[1]);
            assert.ok(stable.contentBox[1] + stable.contentBox[3] <= stable.navBox[1]);
            assert.equal(stable.navScroll, 0);
        }
        const row = stable.dimensions.filter(rect => rect[1] === stable.dimensions[1][1]);
        assert.equal(row[1][0] - row[0][0] - row[0][2], 4);

        const fixed = state => {
            assert.deepEqual(state.panel, stable.panel);
            assert.deepEqual(state.chrome, stable.chrome);
            assert.equal(state.bodyScroll, 0);
            if (mobile) {
                assert.deepEqual(state.topBar, stable.topBar);
                assert.deepEqual(state.navBox, stable.navBox);
                assert.equal(state.activeVisible, true);
            }
        };
        if (mobile) {
            const [x, y, width, height] = stable.navBox;
            const wheel = { type: 'mouseWheel', x: x + width / 2, y: y + height / 2, deltaX: 0 };
            const inspect = () => evaluate(send, '(' + inspectGuide + ')(' + encodeProtocol(selectors) + ')');
            await send('Input.dispatchMouseEvent', { ...wheel, deltaY: 120 });
            const moved = await until(async () => {
                const state = await inspect();
                return state.navScroll > 0 && state;
            }, 'wheel scrolling the navigation forward');
            assert.equal(moved.scroll, 0);
            assert.deepEqual(moved.selected, [0]);
            await send('Input.dispatchMouseEvent', { ...wheel, deltaY: -120 });
            await until(async () => (await inspect()).navScroll === 0, 'wheel scrolling the navigation back');

            const [contentX, contentY, contentWidth, contentHeight] = stable.contentBox;
            await send('Input.dispatchMouseEvent', {
                ...wheel, x: contentX + contentWidth / 2, y: contentY + contentHeight / 2, deltaY: 120
            });
            const contentMoved = await until(async () => {
                const state = await inspect();
                return state.scroll > 0 && state;
            }, 'wheel scrolling the guide content');
            assert.equal(contentMoved.navScroll, 0);
        }

        await evaluate(send, 'document.querySelector(' + encodeProtocol(selectors.scroll) + ').scrollTop = 500');
        const scrolled = await evaluate(send, '(' + inspectGuide + ')(' + encodeProtocol(selectors) + ')');
        assert.ok(scrolled.scroll > 0);
        fixed(scrolled);

        if (!mobile) {
            await evaluate(send, 'window.dispatchEvent(new Event("resize"))');
            fixed(await evaluate(send, '(' + inspectGuide + ')(' + encodeProtocol(selectors) + ')'));
        }

        const historyLength = await evaluate(send, 'history.length');
        for (const index of [10, 5, 1, 2, 3, 4, 6, 7, 8, 9, 0]) {
            await click(send, '[data-guide-section="' + index + '"]', mobile);
            const section = await waitForSection(send, index);
            const anchor = index ? '#hh' + (index + 1) : '#hh';
            assert.deepEqual(await evaluate(send, '[location.hash, history.length]'), [anchor, historyLength]);
            fixed(section);
            if (index !== 0) assert.match(section.title, new RegExp('^' + index + '\\. '));
            if (index === 10) assert.deepEqual(section.sectionLinks, ['/tools?x=h']);
        }
        for (let index = 1; index <= 10; index++) {
            await click(send, selectors.next, mobile);
            const state = await waitForSection(send, index);
            fixed(state);
            if (mobile && index === 10) assert.ok(state.navScroll > 0);
        }
        for (let index = 9; index >= 0; index--) {
            await click(send, selectors.prev, mobile);
            const state = await waitForSection(send, index);
            fixed(state);
            if (mobile && index === 0) assert.equal(state.navScroll, 0);
        }

        await click(send, '[data-guide-section="9"]', mobile);
        await evaluate(send, "(() => { const select = document.querySelector('.site-language-home-select'); select.value = 'ru'; select.dispatchEvent(new Event('change', { bubbles: true })); })()");
        const translated = await waitForSection(send, 9);
        assert.equal(translated.title, '9. Тайные знания');
        assert.equal(translated.header.trim(), 'Песочные часы вечности');
        assert.equal(translated.separateHeaderVisible, !mobile);
        assert.equal(translated.overview.label, 'Обзор');
        assert.equal(translated.navLabel, 'Разделы гайда по песочным часам');
        await send('Page.reload');
        await waitForSection(send, 9);
        assert.equal(await evaluate(send, 'location.hash'), '#hh10');
        if (!mobile) {
            await click(send, '.app-nav-link[data-shell-route="cards"]', false);
            await until(() => evaluate(send, `location.pathname === '/cards' &&
                document.querySelector('.cards-app-section')?.getClientRects().length > 0`),
                'Cards route displayed after shell navigation');
            await evaluate(send, 'history.back()');
            await waitForSection(send, 9);
            assert.equal(await evaluate(send, 'location.hash'), '#hh10');
        }
        if (mobile) await delay(350);
        await click(send, selectors.close, mobile);
        await until(() => evaluate(send, 'location.hash === "" && !document.querySelector(' +
            encodeProtocol(selectors.panel) + ')'), 'close the Hourglass popover');
        await evaluate(send, 'document.querySelector(' + encodeProtocol(selectors.trigger) + ').click()');
        assert.equal((await waitForSection(send, 0)).title, 'Обзор');
        await verifyOverviewDiagram(send, mobile);
    });
}
