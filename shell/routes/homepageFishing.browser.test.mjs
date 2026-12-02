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
import { atlasSourcePathToImageAsset } from '../lib/imageAtlas.js';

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
    const profile = await mkdtemp(join(tmpdir(), 'evi-fishing-browser-'));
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

const element = selector => 'document.querySelector(' + encodeProtocol(selector) + ')';
const pane = '.ui-guide-overlay-section-scroll';
const home = '[data-guide-section="0"]';
const open = '[data-guide-reference="1"]';
const next = '[data-guide-step="1"]';
const prev = '[data-guide-step="-1"]';
const selectors = ['[name="D"]', '[name="R"]', '[name="W"]', '[name="tier"]', '[name="FP"]',
    '[name="R"]', '[name="minutes"]', '[name="b5"]', '[name="Q"]'];
const values = ['0', '3.8', '500', '12', '0', '250', '30', '0', '20'];
const panelBounds = `(() => {
    const {x, y, width, height} = document.querySelector('.ui-guide-overlay-sectioned').getBoundingClientRect();
    return [x, y, width, height];
})()`;

async function waitForPage(send, page) {
    await until(() => evaluate(send, `(() => {
        const nav = document.querySelector('[data-guide-section="${page}"]');
        const out = document.querySelectorAll('.home-fishing-result');
        const math = [...document.querySelectorAll('[data-fishing-tex]')];
        return nav?.getAttribute('aria-current') === 'true' && out.length &&
            [...out].every(node => node.querySelector('.home-fishing-value')) &&
            math.every(node => node.querySelector('mjx-container svg') &&
                !node.querySelector('[data-mml-node="merror"]'));
    })()`), 'rendered Fishing section ' + page, 160).catch(async error => {
        const detail = await evaluate(send, `({
            title: document.querySelector('.ui-guide-overlay-section-title')?.textContent,
            output: [...document.querySelectorAll('.home-fishing-result')].map(node => node.textContent.slice(0, 130)),
            unavailable: [...document.querySelectorAll('[data-fishing-tex]')].filter(node =>
                !node.querySelector('mjx-container svg') || node.querySelector('[data-mml-node="merror"]'))
                .map(node => [node.dataset.fishingTex, node.textContent])
        })`);
        throw new Error([error.message, encodeProtocol(detail), ...send.diagnostics].join('\n'));
    });
}

async function change(send, selector, value) {
    await evaluate(send, `(() => {
        const field = ${element(selector)};
        field.value = ${encodeProtocol(value)};
        field.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
}

async function verifyTableAlignment(send, scope = '.home-fishing-guide') {
    const misaligned = await evaluate(send, `[...${element(scope)}.querySelectorAll('table th, table td')]
        .filter(cell => !['start', 'left'].includes(getComputedStyle(cell).textAlign))
        .map(cell => cell.textContent.trim())`);
    assert.deepEqual(misaligned, []);
}

const atlasManifestUrl = new URL('../../generated/image-atlas-manifest.json', import.meta.url);
const atlasManifest = JSON.parse(await readFile(atlasManifestUrl, 'utf8'));

function expectedAtlasArtwork(source) {
    const asset = atlasSourcePathToImageAsset(atlasManifest, source);
    const url = new URL(asset.url, new URL('/generated/', 'https://homepage.test'));
    assert.match(url.search, /^\?v=[a-f0-9]+$/);
    const longest = Math.max(asset.width, asset.height);
    const offset = (value, size, sheet) => sheet > size ? value / (sheet - size) * 100 : 0;
    const round = value => Math.round(value * 1000) / 1000;
    return [url.pathname + url.search, ...[
        asset.width / longest * 100, asset.height / longest * 100,
        asset.sheetWidth / asset.width * 100, asset.sheetHeight / asset.height * 100,
        offset(asset.x, asset.width, asset.sheetWidth), offset(asset.y, asset.height, asset.sheetHeight)
    ].map(round)];
}

function atlasArtwork(sprite) {
    const { style } = sprite.querySelector('.ui-guide-atlas-art');
    const url = new URL(style.backgroundImage.slice(5, -2), location.href);
    const round = value => Math.round(parseFloat(value) * 1000) / 1000;
    return [url.pathname + url.search, ...[
        style.getPropertyValue('--guide-atlas-width'), style.getPropertyValue('--guide-atlas-height'),
        ...style.backgroundSize.split(' '), ...style.backgroundPosition.split(' ')
    ].map(round)];
}

async function verifyOverview(send, lang) {
    await verifyTableAlignment(send);
    await until(() => evaluate(send, 'document.querySelectorAll(".home-fishing-guide .ui-stat-link").length === 10'),
        'related fishing stat links');
    await until(() => evaluate(send, `document
        .querySelector('.home-fishing-guide [data-home-overlay-detail="catch-more-fish"]')
        ?.closest('section').querySelectorAll('.ui-guide-pair [data-home-atlas]').length >= 2`),
        'fishing mode atlas icons');
    const resources = await evaluate(send, `(() => {
        const article = document.querySelector('.home-fishing-guide');
        const backlink = article.querySelector('[data-home-overlay-detail="catch-more-fish"]');
        const modes = backlink.closest('section');
        const details = section => section.querySelector('h3')?.textContent.trim();
        const guideSections = [...article.querySelectorAll(':scope > section')];
        return {
            links: [...article.querySelectorAll('a[href]')].map(link => link.getAttribute('href')),
            backlink: backlink.getAttribute('href'),
            lastHeadings: guideSections.slice(-5, -1).map(details),
            formulasLast: Boolean(guideSections.at(-1)?.querySelector('[data-guide-reference="1"]')),
            modeIcons: [...modes.querySelectorAll('.ui-guide-pair [data-home-atlas]')].map(${atlasArtwork}),
            modeHeadings: [...modes.querySelectorAll('.ui-guide-pair h3')].map(heading => heading.textContent.trim()),
            moreFish: backlink.textContent.trim(),
            groups: [...article.querySelectorAll('.home-detail-stat-group')].map(group => [
                group.querySelector('strong').textContent.trim(),
                ...[...group.querySelectorAll('.ui-stat-link')].map(link => link.textContent.trim())
            ])
        };
    })()`);
    assert.deepEqual(resources.links, [
        '/cards?f=fishing', '/#mf', '/cards?f=fishing', '/bonuses?v=i&iy=g&is=fishing_rod',
        '/bonuses?v=i&iy=pr&is=pfi', '/items?i=1hh,8hh,24hh',
        '/bonuses?b=fp', '/bonuses?b=fis', '/bonuses?b=fm', '/bonuses?b=fmm', '/bonuses?b=ffm', '/bonuses?b=fw',
        '/bonuses?b=dq', '/bonuses?b=faf', '/bonuses?b=fex', '/bonuses?b=e'
    ]);
    assert.deepEqual(resources.lastHeadings, lang === 'ru'
        ? ['Удочки', 'Прогресс', 'Пропуск времени', 'Связанные характеристики']
        : ['Fishing Rods', 'Progression', 'Time skip', 'Related stats']);
    assert.equal(resources.formulasLast, true);
    assert.equal(resources.backlink, '/#mf');
    assert.deepEqual(resources.modeHeadings, lang === 'ru' ? ['Онлайн', 'Офлайн'] : ['Online', 'Offline']);
    assert.deepEqual(resources.modeIcons, [
        '/items/images/gear/act1/ash_fishing_rod.png', '/bonuses/images/progression/fishing_offline.png'
    ].map(expectedAtlasArtwork));
    assert.equal(resources.moreFish, lang === 'ru' ? 'Как поймать больше рыбы' : 'How to catch more fish');
    assert.deepEqual(resources.groups, lang === 'ru' ? [
        ['Эффективность рыбалки', 'Сила рыбалки', 'Скорость рыбалки'],
        ['Награды за рыбалку', 'Мульт. рыбалки', 'Мульт. рыбалки в мини-игре', 'Мульт. рыбалки за заряд концентрации',
            'Вес рыбы', 'Кол-во трофеев', 'Офлайн доход рыбалки', 'Опыт рыбалки', 'Весь Опыт']
    ] : [
        ['Fishing Efficiency', 'Fishing Power', 'Fishing Speed'],
        ['Fishing Rewards', 'Fishing Multiloot', 'Minigame Fishing Multiloot', 'Fishing Multiloot per Focus Stack',
            'Fish Weight', 'Drop Quantity', 'Fishing AFK', 'Fishing XP', 'All XP']
    ]);
    const overview = await evaluate(send, `(() => {
        const article = document.querySelector('.home-fishing-guide');
        const rect = element => element.getBoundingClientRect();
        const centered = element => (rect(element).top + rect(element).bottom) / 2;
        const arrow = article.querySelector('.home-fishing-branch-arrow');
        const [spot, , branches] = arrow.parentElement.children;
        const trophy = article.querySelector('[data-fishing-chart="trophy"]');
        const focus = article.querySelector('[data-fishing-chart="focus"]');
        const focusLabels = selector => [...focus.parentElement.querySelectorAll(selector)];
        const weightLabels = focusLabels('.home-fishing-chart-label.home-fishing-accent');
        const minuteLabels = focusLabels('.home-fishing-focus-minute');
        const axis = focusLabels('.home-fishing-focus-axis')[0];
        const caption = focus.parentElement.nextElementSibling;
        const charts = [...article.querySelectorAll('.home-fishing-overview-chart')];
        return {
            power: article.querySelector('.ui-guide-formula').textContent.trim(),
            example: article.querySelector('.ui-guide-formula').nextElementSibling.querySelector('b').textContent,
            mathNodes: article.querySelectorAll('[data-fishing-tex]').length,
            branchHorizontal: rect(spot).right <= rect(arrow).left && rect(arrow).right <= rect(branches).left,
            branchCentered: Math.abs(centered(spot) - centered(branches)) < 1,
            rows: [...article.querySelectorAll('.home-fishing-row')].slice(0, 3).map(row => {
                const [location, arrow, first, second] = [...row.children].map(rect);
                return location.right <= arrow.left && arrow.right <= first.left && first.right <= second.left &&
                    Math.abs(first.width - second.width) < 1;
            }),
            focus: {
                name: focus.getAttribute('aria-label'),
                size: [focus.width, focus.height],
                bars: focus.dataset.guidePlot.split('\\n').map(bar => Number(bar.split('|')[9])),
                multiloot: focusLabels('.home-fishing-chart-label.ui-guide-positive').map(label => label.textContent),
                weight: weightLabels.map(label => label.textContent),
                minutes: minuteLabels.map(label => label.textContent),
                legend: [...caption.querySelectorAll('span')].map(label => label.textContent),
                caption: caption.lastChild.textContent.trim(),
                readable: minuteLabels.every((label, index) => rect(weightLabels[index]).bottom <= rect(label).top + .5)
                    && rect(minuteLabels[3]).bottom <= rect(axis).top + .5
            },
            chartSizes: charts.map(chart => {
                const panel = chart.parentElement;
                const style = getComputedStyle(panel);
                const contentWidth = panel.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
                return {
                    width: rect(chart).width,
                    contentWidth,
                    centerOffset: rect(chart).left + rect(chart).width / 2 - (rect(panel).left + rect(panel).width / 2),
                    trophy: chart.contains(trophy)
                };
            }),
            rootFontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
            trophyLabels: [...trophy.parentElement.querySelectorAll('.home-fishing-trophy-label')].map((label, index) => {
                const text = rect(label);
                const [x, y, width, height] = trophy.dataset.guidePlot.split('\\n')[index].split('|').slice(6, 10).map(Number);
                const bounds = rect(trophy);
                const box = {
                    left: bounds.left + x / trophy.width * bounds.width,
                    right: bounds.left + (x + width) / trophy.width * bounds.width,
                    top: bounds.top + y / trophy.height * bounds.height,
                    bottom: bounds.top + (y + height) / trophy.height * bounds.height
                };
                return text.left >= box.left && text.right <= box.right && text.top >= box.top && text.bottom <= box.bottom;
            })
        };
    })()`);
    assert.equal(overview.power, lang === 'ru'
        ? 'Максимальный вес (кг) = Сила рыбалки / 100' : 'Maximum weight (kg) = Fishing Power / 100');
    assert.equal(overview.example, lang === 'ru' ? 'Пример: Сила рыбалки = 1000' : 'Example: Fishing Power = 1000');
    assert.equal(overview.mathNodes, 0);
    assert.ok(overview.branchHorizontal && overview.branchCentered);
    assert.deepEqual(overview.rows, [true, true, true]);
    assert.deepEqual(overview.trophyLabels, [true, true, true, true]);
    assert.deepEqual(overview.focus, {
        name: lang === 'ru' ? 'Бонусы концентрации при двух навыках' : 'Fishing Focus bonuses with both talents',
        size: [350, 210],
        bars: [1, 19, 38, 57, 76, 95, 114],
        multiloot: ['+0%', '+20%', '+40%', '+60%', '+80%', '+100%', '+120%'],
        weight: ['+0%', '+2%', '+2%', '+2%', '+2%', '+2%', '+2%'],
        minutes: ['0', '5', '10', '15', '20', '25', '30'],
        legend: lang === 'ru' ? ['● Мульт. рыбалки', '● Вес рыбы'] : ['● Fishing Multiloot', '● Fish Weight'],
        caption: lang === 'ru' ? 'Оба навыка концентрации изучены.' : 'Both Focus talents learned.',
        readable: true
    });
    assert.equal(overview.chartSizes.length, 2);
    assert.equal(overview.chartSizes.filter(chart => chart.trophy).length, 1);
    for (const { width, contentWidth, centerOffset, trophy } of overview.chartSizes) {
        const expected = trophy ? Math.max(contentWidth * .9, Math.min(contentWidth, 17.5 * overview.rootFontSize)) : contentWidth;
        assert.ok(Math.abs(width - expected) < 1, width + ' vs ' + expected);
        assert.ok(Math.abs(centerOffset) < 1);
    }
}

async function verifyCardsLink(send, index, lang) {
    const links = 'document.querySelectorAll(' + encodeProtocol('.home-fishing-guide a[href="/cards?f=fishing"]') + ')';
    await until(() => evaluate(send, links + '.length === 2'), 'Fishing guide links');
    await verifyFishingSpotsNavigation(send, links + '[' + index + ']', lang);
}

async function verifyFishingSpotsNavigation(send, link, lang) {
    await evaluate(send, link + '.click()');
    await until(() => evaluate(send, `location.pathname.replace(/\\/$/, '') === '/cards' &&
        document.querySelector('#browser')?.closest('.cards-app-section')?.getClientRects().length > 0 &&
        document.querySelectorAll('#browser .thumb-card').length === 9 &&
        document.querySelectorAll('#m-browse-content .m-thumb').length === 9`), 'filtered fishing cards');
    for (const prefix of ['thumb-', 'm-thumb-']) {
        assert.ok(await evaluate(send, 'Boolean(' + element('#' + prefix + 'river_shallows') + ')'));
        assert.equal(await evaluate(send, 'Boolean(' + element('#' + prefix + 'boar') + ')'), false);
    }
    const option = element('#m-filter-options input[value="fishing"]');
    assert.equal(await evaluate(send, option + '.checked'), true);
    assert.equal(await evaluate(send, option + '.closest("label").querySelector(".filter-option-label").textContent'),
        lang === 'ru' ? 'Рыбалка' : 'Fishing');
}

async function testFishingGuide(send, url, mobile, lang) {
    await send('Emulation.setDeviceMetricsOverride', {
        width: mobile ? 360 : 1280, height: mobile ? 780 : 850, deviceScaleFactor: 1, mobile
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    const script = await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'localStorage.setItem("evitania_site_locale", ' + encodeProtocol(lang) + ');'
    });
    try {
        assert.equal((await send('Page.navigate', { url })).errorText, undefined);
        const trigger = '[data-home-detail="fishing"]';
        await until(async () => {
            try {
                return await evaluate(send, `document.documentElement?.lang === "${lang}" && Boolean(${element(trigger)})`);
            } catch (error) {
                if (/context/i.test(error.message)) return false;
                throw error;
            }
        }, 'localized Fishing chip');
        const historyLength = await evaluate(send, 'history.length');
        await evaluate(send, element(trigger) + '.click()');
        assert.equal(await evaluate(send, 'location.hash'), '#fi');
        assert.equal(await evaluate(send, element(pane + ' h3') + '.textContent'),
            lang === 'ru' ? 'Места ловли' : 'Fishing Spots');
        assert.equal(await evaluate(send, element(home) + '.getClientRects().length'), 0);
        await verifyOverview(send, lang);
        const limitTitle = lang === 'ru' ? 'Лимит поимок при ручной рыбалке' : 'Manual Fishing Catch Limit';
        assert.ok((await evaluate(send, element(pane) + '.textContent')).includes(limitTitle));
        assert.ok((await evaluate(send, element(pane) + '.textContent')).includes(
            lang === 'ru' ? 'концентрация продолжает накапливаться' : 'Focus keeps building'));
        await until(() => evaluate(send, 'Boolean(' + element('[data-fishing-overview-mf="300"] span') + ')'), 'main guide probability chart');
        if (mobile) await until(async () => Math.abs((await evaluate(send, panelBounds))[1]) < .01, 'mobile entrance animation');
        const overviewBounds = (await evaluate(send, panelBounds)).map(Math.round);
        await evaluate(send, element(open) + '.click()');
        await waitForPage(send, 1);
        assert.deepEqual(await evaluate(send, '[location.hash, history.length]'), ['#fi2', historyLength]);
        assert.deepEqual((await evaluate(send, panelBounds)).map(Math.round), overviewBounds);
        assert.equal(await evaluate(send, element(prev) + '.disabled'), true);
        assert.equal(await evaluate(send, element(home) + '.querySelectorAll("[data-guide-icon=home]").length'), 1);
        assert.equal(await evaluate(send, `(() => {
            const nav = document.querySelector('.ui-guide-overlay-section-nav').getBoundingClientRect();
            const content = ${element(pane)}.getBoundingClientRect();
            return nav.top > content.top;
        })()`), mobile);
        const fields = await evaluate(send, `(() => {
            const panel = document.querySelector('[data-calc="1"]');
            const controls = panel.querySelectorAll('select, input[type="number"], .home-fishing-presets button, .home-fishing-reset');
            const styles = [...controls].map(element => getComputedStyle(element));
            const reset = styles.at(-1);
            return {
                fills: [...new Set(styles.map(style => style.backgroundColor))],
                borders: [...new Set(styles.map(style => style.borderTopColor))],
                option: getComputedStyle(panel.querySelector('option')).backgroundColor,
                presets: [...panel.querySelectorAll('.home-fishing-presets button')].map(button => button.textContent),
                resetIsButton: controls[controls.length - 1].matches('button.ui-button-action'),
                buttonRadius: reset.borderRadius,
                inputRadius: styles[0].borderRadius
            };
        })()`);
        assert.equal(fields.fills.length, 1);
        assert.equal(fields.borders.length, 1);
        assert.equal(fields.option, fields.fills[0]);
        assert.deepEqual(fields.presets, ['0', '100', '200', '300']);
        assert.equal(fields.resetIsButton, true);
        assert.notEqual(fields.buttonRadius, fields.inputRadius);
        const referenceTitle = element('details summary') + '.textContent';
        const defaultTitle = lang === 'ru'
            ? 'Например, базовые вероятности выпадения в лунке «Река: Отмель»'
            : 'For example, base drop probabilities at “River: Shallows”';
        assert.equal(await evaluate(send, referenceTitle), defaultTitle);
        await change(send, '[name="location"]', 'river_depths');
        assert.equal(await evaluate(send, referenceTitle), lang === 'ru'
            ? 'Например, базовые вероятности выпадения в лунке «Река: Глубина»'
            : 'For example, base drop probabilities at “River: Depths”');
        assert.equal(await evaluate(send, 'Boolean(document.querySelector("details table"))'), false);
        await change(send, '[name="location"]', 'river_shallows');
        assert.equal(await evaluate(send, referenceTitle), defaultTitle);
        await evaluate(send, 'document.querySelector("details summary").click()');
        await until(() => evaluate(send, 'document.querySelectorAll("details table tbody tr").length === 5'), 'lazy reference rows');
        await verifyTableAlignment(send, '.home-fishing-guide details');
        await change(send, '[name="act"]', '1');
        assert.equal(await evaluate(send, 'document.querySelectorAll("details table tbody tr").length'), 4);
        await change(send, '[name="act"]', '2');

        const navBounds = await evaluate(send, `(() => {
            const nav = document.querySelector('.ui-guide-overlay-section-nav');
            const before = nav.getBoundingClientRect().top;
            ${element(pane)}.scrollTop = 500;
            return [before, nav.getBoundingClientRect().top, ${element(pane)}.scrollTop];
        })()`);
        assert.equal(navBounds[0], navBounds[1]);
        assert.ok(navBounds[2] > 0);

        for (let page = 1; page <= 9; page++) {
            await waitForPage(send, page);
            if (page === 2 || page === 3) {
                await evaluate(send, 'document.querySelector(".home-fishing-guide summary").click()');
                await until(() => evaluate(send, 'Boolean(document.querySelector(".home-fishing-guide details table"))'), 'weight reference table');
            }
            await verifyTableAlignment(send);
            const selector = selectors[page - 1];
            const output = 'document.querySelector(".home-fishing-result").textContent';
            const original = await evaluate(send, output);
            const firstChart = await evaluate(send, 'document.querySelector(".home-fishing-result .home-fishing-chart")?.outerHTML');
            await change(send, selector, values[page - 1]);
            assert.notEqual(await evaluate(send, output), original, 'calculator ' + page);
            if ([2, 3, 4].includes(page)) {
                const updated = await evaluate(send, 'document.querySelector(".home-fishing-result .home-fishing-chart")?.outerHTML');
                assert.ok(firstChart && updated);
                assert.notEqual(updated, firstChart, 'chart ' + page);
            }
            await waitForPage(send, page);
            await verifyTableAlignment(send);
            assert.deepEqual((await evaluate(send, panelBounds)).map(Math.round), overviewBounds);
            const title = await evaluate(send, 'document.querySelector(".ui-guide-overlay-section-title").textContent');
            assert.ok(title.startsWith(page + '. '), title);
            if (page === 2) {
                assert.equal(await evaluate(send, 'document.querySelectorAll("mjx-container [data-mml-node=mtable]").length'), 1);
                assert.match(await evaluate(send, output), /\+40%/);
                assert.equal(await evaluate(send, `(() => {
                    const panel = document.querySelector('[data-calc="2"]');
                    const color = getComputedStyle(panel.querySelector('select')).backgroundColor;
                    const presets = [...panel.querySelectorAll('.home-fishing-presets button')];
                    return presets.length === 5 && presets.every(button => getComputedStyle(button).backgroundColor === color);
                })()`), true);
            }
            if (page === 5) {
                const variableOdds = element('[data-calc="5b"] .home-fishing-value') + '.textContent';
                const before = await evaluate(send, variableOdds);
                await change(send, '[data-calc="5b"] [name="FP"]', '300');
                assert.notEqual(await evaluate(send, variableOdds), before);
            }
            if (page === 6) {
                assert.equal(await evaluate(send, 'document.querySelector("[name=mode]").options.length'), 2);
                await change(send, '[name=n]', '2');
                const value = element('[data-calc="6"] .home-fishing-value') + '.textContent';
                await change(send, '[name=minutes]', '0');
                assert.match(await evaluate(send, value), /250%/);
                await change(send, '[name=minutes]', '5');
                assert.match(await evaluate(send, value), /270%/);
                await evaluate(send, 'document.querySelector("[name=manual]").click()');
                assert.equal(await evaluate(send, 'document.querySelector("[name=r1]").closest("label").hidden'), false);
                await change(send, '[name=r1]', '4');
                await change(send, '[name=mode]', '2');
                assert.equal(await evaluate(send, 'document.querySelector("[name=r1]").closest("label").hidden'), true);
            }
            if (page === 7) {
                const value = element('[data-calc="7"] .home-fishing-value') + '.textContent';
                assert.match(await evaluate(send, value), /\+120%.*\+2%/);
                const formula = element('[data-calc="7"] [data-fishing-tex]') + '.getAttribute("data-fishing-tex")';
                assert.ok((await evaluate(send, formula)).includes('}{300}'));
                const timeline = await evaluate(send, "[...document.querySelectorAll('[data-calc=\"7\"] .home-fishing-result > table:first-of-type > tbody > tr')].map(row => row.firstElementChild.textContent)");
                assert.deepEqual(timeline, ['0', '5', '10', '15', '20', '25', '30']);
                await change(send, '[data-calc="7"] [name=minutes]', '4.999');
                assert.match(await evaluate(send, value), /\+0%.*\+0%/);
                await change(send, '[data-calc="7"] [name=minutes]', '5');
                assert.match(await evaluate(send, value), /\+20%.*\+2%/);
                await evaluate(send, element('[data-calc="7"] .home-fishing-reset') + '.click()');
                assert.match(await evaluate(send, value), /\+60%.*\+2%/);
            }
            if (page === 8) {
                assert.equal(await evaluate(send, element('.ui-guide-overlay-section-title') + '.textContent'), '8. ' + limitTitle);
                const value = element('[data-calc="8"] .home-fishing-value') + '.textContent';
                assert.equal(await evaluate(send, value), '80/180');
                await evaluate(send, element('[data-calc="8"] .home-fishing-reset') + '.click()');
                assert.equal(await evaluate(send, value), '180/180');
                assert.match(await evaluate(send, output), /3 (min|мин)/);
                await change(send, '[data-calc="8"] [name=b5]', '0');
            }
            if (page < 9) await evaluate(send, element(next) + '.click()');
        }

        assert.equal(await evaluate(send, element(next) + '.disabled'), true);
        assert.equal(await evaluate(send, 'document.querySelector(".home-fishing-value").textContent'), '290 XP');
        assert.ok(await evaluate(send, 'document.querySelector("mjx-container [data-mml-node=mfrac]") !== null'));
        await evaluate(send, element(prev) + '.click()');
        await waitForPage(send, 8);
        assert.equal(await evaluate(send, element('[name="b5"]') + '.value'), '0');
        await evaluate(send, element(home) + '.click()');
        assert.equal(await evaluate(send, element(home) + '.getClientRects().length'), 0);
        await evaluate(send, element(open) + '.click()');
        await waitForPage(send, 1);
        assert.equal(await evaluate(send, element('[name="D"]') + '.value'), '0');

        await evaluate(send, element(home) + '.click()');
        await verifyCardsLink(send, 0, lang);
        await evaluate(send, 'history.back()');
        await until(() => evaluate(send, `location.hash === '#fi' && Boolean(${element(open)})`),
            'Back restores the Fishing overview');
        await verifyCardsLink(send, 1, lang);
        await evaluate(send, 'history.back()');
        await until(() => evaluate(send, `location.hash === '#fi' && Boolean(${element(open)})`),
            'Back restores the second Fishing link origin');
        await evaluate(send, element(open) + '.click()');
        await waitForPage(send, 1);
        const navigation = await send('Runtime.evaluate', {
            expression: "EvitaniaShell.navigate('/cards?f=fishing')",
            awaitPromise: true
        });
        assert.equal(navigation.exceptionDetails, undefined);
        assert.equal(await evaluate(send, 'location.pathname'), '/cards');
        await evaluate(send, 'history.back()');
        await until(() => evaluate(send, "location.hash === '#fi2'"), 'Back restores the Fishing section anchor');
        await waitForPage(send, 1);
        await send('Page.reload');
        await waitForPage(send, 1);
        assert.equal(await evaluate(send, 'location.hash'), '#fi2');
    } finally {
        await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script.identifier });
    }
}

const goalTrigger = '[data-home-detail="catch-more-fish"]';
const goalGuide = '.home-fish-goal-guide';
const goalLinks = [
    '/bonuses?b=fp', '/bonuses?b=fis', '/bonuses?b=fm', '/bonuses?b=fw',
    '/bonuses?b=dq', '/bonuses?v=i&iy=pr&is=pfi', '/bonuses?b=faf',
    '/cards?f=fishing', '/bonuses?v=i&iy=g&is=fishing_rod', '/items?i=1hh,8hh,24hh', '/#fi'
];

async function testFishingGoal(send, url, mobile) {
    await send('Emulation.setDeviceMetricsOverride', {
        width: mobile ? 360 : 1280, height: mobile ? 780 : 850, deviceScaleFactor: 1, mobile
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    const direct = url + '/#mf';

    await send('Page.navigate', { url });
    await until(() => evaluate(send, 'Boolean(' + element(goalTrigger) + ')'), 'fishing goal card');
    const card = await evaluate(send, `(() => {
        const card = ${element(goalTrigger)}.closest('article');
        return [...card.children].map(node => [node.tagName, node.getAttribute('href')]);
    })()`);
    assert.deepEqual(card, [
        ['HEADER', null], ['P', null], ['BUTTON', null], ['DIV', null], ['A', '/cards?f=fishing']
    ]);
    await evaluate(send, element(goalTrigger) + '.click()');
    await until(() => evaluate(send, `location.href === ${encodeProtocol(direct)} && Boolean(${element(goalGuide)})`),
        'goal card opens its direct detail URL');

    for (const lang of ['en', 'ru']) {
        await evaluate(send, `(() => {
            const select = document.querySelector('.site-language-home-select');
            select.value = "${lang}";
            select.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
        const title = lang === 'ru' ? 'Ловить больше рыбы' : 'Catch more fish';
        await until(() => evaluate(send, `document.documentElement.lang === "${lang}" &&
            document.querySelector('.ui-guide-overlay').getAttribute('aria-label') === ${encodeProtocol(title)} &&
            ${element(goalGuide)}.querySelectorAll('a[href]').length === ${goalLinks.length}`), 'localized goal and resolved links');

        await until(() => evaluate(send, "Boolean(document.querySelector('.ui-guide-overlay-icon [data-home-atlas]'))"),
            'fishing goal atlas title icon');
        const guide = await evaluate(send, `(() => {
            const article = ${element(goalGuide)};
            const panel = article.closest('[role="dialog"]');
            const columns = selector => getComputedStyle(article.querySelector(selector)).gridTemplateColumns.split(' ').length;
            return {
                title: ${element(goalTrigger)}.closest('article').querySelector('h3').textContent.trim(),
                text: article.textContent,
                headings: [...article.querySelectorAll('h3')].map(node => node.textContent.trim()),
                links: [...article.querySelectorAll('a')].map(node => node.getAttribute('href')),
                power: [...article.querySelectorAll('.home-fish-goal-row strong')].map(node => node.textContent),
                trophies: [...article.querySelectorAll('.home-fish-goal-trophy strong')].map(node => node.textContent),
                shares: [...article.querySelectorAll('.home-fish-goal-distribution span')].map(node => node.textContent),
                bonuses: [...article.querySelectorAll('.home-fish-goal-amount')].map(node => node.textContent),
                titleIcon: ${atlasArtwork}(panel.querySelector('.ui-guide-overlay-icon [data-home-atlas]')),
                fullscreen: panel.classList.contains('ui-overlay-fullscreen'),
                anchored: panel.classList.contains('ui-overlay-anchored'),
                columns: [
                    columns('.ui-guide-pair-collapse'), columns('.ui-guide-pair-collapse .ui-guide-pair'),
                    columns('.ui-guide-pair:has(.home-fish-goal-bonuses)')
                ]
            };
        })()`);
        assert.equal(guide.title, title);
        assert.deepEqual(guide.headings, lang === 'ru' ? [
            'Увеличить силу рыбалки', 'Увеличить скорость рыбалки', 'Увеличить бонусы к добыче',
            'Улучшить трофейные рекорды', 'Выбрать подходящее место ловли', 'Увеличить онлайн-добычу',
            'Увеличить AFK', 'Связанные ресурсы'
        ] : [
            'Increase Fishing Power', 'Increase Fishing Speed', 'Increase loot bonuses', 'Improve trophy records',
            'Choose the right fishing spot', 'Increase online catches', 'Increase Fishing AFK', 'Related resources'
        ]);
        assert.match(guide.text, lang === 'ru' ? /30 минут[\s\S]*180 успешных ручных поимок/ : /30 minutes[\s\S]*180 successful manual catches/);
        assert.deepEqual(guide.links, goalLinks);
        assert.deepEqual(guide.power, ['100% ✓', '100% ✓', '100% ✓', '0% ×', '75%']);
        assert.deepEqual(guide.trophies, ['+0%', '+40%', '+460%', '+1500%']);
        assert.deepEqual(guide.shares, ['90%', '9%', '73.9%', '22.8%']);
        assert.deepEqual(guide.bonuses, ['+120%', '+2%', '+40%']);
        assert.deepEqual(guide.titleIcon, expectedAtlasArtwork('/items/images/materials/fishing/swordfish.png'));
        assert.equal(guide.fullscreen, mobile);
        assert.equal(guide.anchored, !mobile);
        assert.deepEqual(guide.columns, [mobile ? 1 : 2, 2, 2]);
    }

    await send('Page.reload');
    await until(() => evaluate(send, `location.href === ${encodeProtocol(direct)} &&
        ${element(goalGuide)}?.querySelectorAll('a[href]').length === ${goalLinks.length}`), 'direct goal URL after reload');
    await evaluate(send, element(goalGuide + ' [data-home-overlay-detail="fishing"]') + '.click()');
    await until(() => evaluate(send, `location.hash === '#fi' && Boolean(${element('.home-fishing-guide')})`),
        'navigate from goal to Fishing mechanics');
    await evaluate(send, element('[data-home-overlay-detail="catch-more-fish"]') + '.click()');
    await until(() => evaluate(send, `location.href === ${encodeProtocol(direct)} && Boolean(${element(goalGuide)})`),
        'navigate back from Fishing mechanics to the goal');

    await evaluate(send, element('.ui-guide-overlay .ui-overlay-close') + '.click()');
    assert.equal(await evaluate(send, `!location.search && !location.hash && document.activeElement === ${element(goalTrigger)}`), true);
    if (mobile) await evaluate(send, element(goalTrigger) + '.click()');
    const spotsLink = mobile
        ? goalGuide + ' a[href="/cards?f=fishing"]'
        : '.home-goal:has(' + goalTrigger + ') a[href="/cards?f=fishing"]';
    await verifyFishingSpotsNavigation(send, element(spotsLink), 'ru');
}

test('Fishing browser regressions in both languages and both layouts', { timeout: 95000 }, async t => {
    const { server, url } = await startServer();
    t.after(() => server.close());
    const send = await startBrowser(t);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Log.enable');
    for (const mobile of [false, true]) {
        for (const lang of ['en', 'ru']) {
            await t.test(`${mobile ? 'mobile' : 'desktop'} ${lang}`, () => testFishingGuide(send, url, mobile, lang));
        }
        await t.test(`catch more fish goal on ${mobile ? 'mobile' : 'desktop'}`, () => testFishingGoal(send, url, mobile));
    }
});
