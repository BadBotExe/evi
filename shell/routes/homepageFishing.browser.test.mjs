import { expectedRu } from '../../i18n/fixtures-ru.js';
import { localizeBrowserTestAssets, readBrowserTestAsset, siteRoot } from '../../scripts/browserTestAssets.js';
import { encodeProtocol, evaluate, startBrowser, until } from '../../scripts/browserTestRuntime.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildPathIndex } from '../../scripts/lib/image-atlas.js';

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
            const pages = { '/': '/index.html', '/cards': '/cards/index.html', '/tools': '/tools/index.html' };
            const base = pathname.startsWith('/node_modules/') || pathname.endsWith('.html') || pages[pathname] ? root : siteRoot;
            const file = resolve(base, '.' + (pages[pathname] ?? decodeURIComponent(pathname)));
            if (relative(base, file).startsWith('..')) throw new Error('Outside repository');
            const extension = extname(file);
            const content = await readBrowserTestAsset(file, textExtensions.has(extension) ? 'utf8' : undefined);
            response.writeHead(200, { 'Content-Type': types.get(extension) ?? 'application/octet-stream' });
            response.end(pathname === '/tools' ? localizeBrowserTestAssets(content) : content);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    return { server, url: 'http://127.0.0.1:' + server.address().port };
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
        .filter(cell => !(cell.matches('.ui-numeric-cell') ? ['end', 'right'] : ['start', 'left'])
            .includes(getComputedStyle(cell).textAlign))
        .map(cell => cell.textContent.trim())`);
    assert.deepEqual(misaligned, []);
}

const atlasManifestUrl = join(siteRoot, 'images/image-atlas-manifest.json');
const atlasManifest = JSON.parse(await readFile(atlasManifestUrl, 'utf8'));

const paths = buildPathIndex(atlasManifest);
function expectedAtlasArtwork(source) {
    const entry = atlasManifest.entries[paths.get(source.slice(1))];
    const sheet = atlasManifest.atlases[entry.atlas];
    const url = new URL(sheet.path, 'https://homepage.test/images/');
    assert.match(url.search, /^\?v=[a-f0-9]+$/);
    const size = Math.max(entry.width, entry.height);
    return [url.pathname + url.search, ...[
        sheet.width / size, sheet.height / size,
        ((size - entry.width) / 2 - entry.x) / size,
        ((size - entry.height) / 2 - entry.y) / size
    ].map(n => Math.round(n * 1000) / 1000)];
}

function atlasArtwork(sprite) {
    const img = sprite.querySelector('img');
    const url = new URL(img.currentSrc, location.href);
    const rect = sprite.getBoundingClientRect();
    const image = img.getBoundingClientRect();
    // Remove floating-point noise at half-thousandths before rounding the rendered ratios.
    return [url.pathname + url.search, ...[
        image.width / rect.width, image.height / rect.height,
        (image.left - rect.left) / rect.width, (image.top - rect.top) / rect.height
    ].map(n => Math.round(Number(n.toFixed(10)) * 1000) / 1000)];
}

async function verifyOverview(send, lang) {
    await verifyTableAlignment(send);
    await until(() => evaluate(send, 'document.querySelectorAll(".home-fishing-guide .ui-stat-link").length === 10'),
        'related fishing stat links');
    await until(() => evaluate(send, `document
        .querySelector('.home-fishing-guide [data-home-overlay-detail="catch-more-fish"]')
        ?.closest('section').querySelectorAll('.ui-guide-pair [data-crop]').length >= 2`),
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
            timeSkipCopy: article.querySelector('[data-i18n="home.timeSkip.fishing"]').textContent.trim(),
            timeSkipRecords: article.querySelector('p[data-i18n="home.timeSkip.fishingRecords"]').textContent.trim(),
            lastHeadings: guideSections.slice(-5, -1).map(details),
            formulasLast: Boolean(guideSections.at(-1)?.querySelector('[data-guide-reference="1"]')),
            modeIcons: [...modes.querySelectorAll('.ui-guide-pair [data-crop]')].map(${atlasArtwork}),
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
        ? [expectedRu.homepageFishingbrowsertest1, expectedRu.homepageFishingbrowsertest2, expectedRu.homepageFishingbrowsertest3, expectedRu.homepageFishingbrowsertest4]
        : ['Fishing Rods', 'Progression', 'Time skip', 'Related stats']);
    assert.equal(resources.timeSkipCopy, lang === 'ru'
        ? expectedRu.homepageFishingbrowsertest5
        : 'fast-forward time in fishing. Your current character receives the catch they would have earned offline during that time, calculated using offline fishing rules.');
    assert.ok(resources.timeSkipRecords.includes(lang === 'ru'
        ? expectedRu.homepageFishingbrowsertest6
        : 'the remaining 7 hours are calculated using the increased weight bonus for that species'));
    assert.equal(resources.formulasLast, true);
    assert.equal(resources.backlink, '/#mf');
    assert.deepEqual(resources.modeHeadings, lang === 'ru' ? [expectedRu.homepageFishingbrowsertest7, expectedRu.homepageFishingbrowsertest8] : ['Online', 'Offline']);
    const expectedIcons = [
        '/items/images/gear/act1/ash_fishing_rod.png', '/bonuses/images/progression/fishing_offline.png'
    ].map(expectedAtlasArtwork);
    assert.equal(resources.modeIcons.length, expectedIcons.length);
    for (const [index, [source, width, height, ...offsets]] of expectedIcons.entries()) {
        const [actualSource, actualWidth, actualHeight, ...actualOffsets] = resources.modeIcons[index];
        assert.equal(actualSource, source);
        assert.deepEqual(actualOffsets, offsets);
        // Compare in thousandths of a pixel to avoid floating-point error at the tolerance boundary.
        for (const [actual, expected] of [[actualWidth, width], [actualHeight, height]]) {
            assert.ok(Math.abs(Math.round(actual * 1000) - Math.round(expected * 1000)) <= 1,
                source + ' expected ' + expected + 'px, got ' + actual + 'px');
        }
    }
    assert.equal(resources.moreFish, lang === 'ru' ? expectedRu.homepageFishingbrowsertest9 : 'How to catch more fish');
    assert.deepEqual(resources.groups, lang === 'ru' ? [
        [expectedRu.homepageFishingbrowsertest10, expectedRu.homepageFishingbrowsertest11, expectedRu.homepageFishingbrowsertest12],
        [expectedRu.homepageFishingbrowsertest13, expectedRu.homepageFishingbrowsertest14, expectedRu.homepageFishingbrowsertest15, expectedRu.homepageFishingbrowsertest16,
            expectedRu.homepageFishingbrowsertest17, expectedRu.homepageFishingbrowsertest18, expectedRu.homepageFishingbrowsertest19, expectedRu.homepageFishingbrowsertest20, expectedRu.homepageFishingbrowsertest21]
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
        ? expectedRu.homepageFishingbrowsertest22 : 'Maximum weight (kg) = Fishing Power / 100');
    assert.equal(overview.example, lang === 'ru' ? expectedRu.homepageFishingbrowsertest23 : 'Example: Fishing Power = 1000');
    assert.equal(overview.mathNodes, 0);
    assert.ok(overview.branchHorizontal && overview.branchCentered);
    assert.deepEqual(overview.rows, [true, true, true]);
    assert.deepEqual(overview.trophyLabels, [true, true, true, true]);
    assert.deepEqual(overview.focus, {
        name: lang === 'ru' ? expectedRu.homepageFishingbrowsertest24 : 'Fishing Focus bonuses with both talents',
        size: [350, 210],
        bars: [1, 19, 38, 57, 76, 95, 114],
        multiloot: ['+0%', '+20%', '+40%', '+60%', '+80%', '+100%', '+120%'],
        weight: ['+0%', '+2%', '+2%', '+2%', '+2%', '+2%', '+2%'],
        minutes: ['0', '5', '10', '15', '20', '25', '30'],
        legend: lang === 'ru' ? [expectedRu.homepageFishingbrowsertest25, expectedRu.homepageFishingbrowsertest26] : ['● Fishing Multiloot', '● Fish Weight'],
        caption: lang === 'ru' ? expectedRu.homepageFishingbrowsertest27 : 'Both Focus talents learned.',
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
    const mobile = await evaluate(send, "Boolean(document.querySelector('.cards-layout-mobile'))");
    const selector = mobile ? '.ui-action-sheet-chips' : '#cards-category-chips';
    if (mobile) await evaluate(send, element('#m-filter-btn') + '.click()');
    const option = element(selector + ' [data-category="fishing"]');
    assert.equal(await evaluate(send, option + '.getAttribute("aria-pressed")'), 'true');
    assert.equal(await evaluate(send, option + '.firstChild.textContent'),
        lang === 'ru' ? expectedRu.homepageFishingbrowsertest28 : 'Fishing');
    if (mobile) await evaluate(send, element('.ui-action-sheet .ui-overlay-close') + '.click()');
}

async function testFishingGuide(send, url, mobile, lang) {
    await send('Emulation.setDeviceMetricsOverride', {
        width: mobile ? 360 : 1280, height: mobile ? 780 : 850, deviceScaleFactor: 1, mobile
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    const script = await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'Object.defineProperty(navigator, "languages", { value: [' + encodeProtocol(lang) + '] });'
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
            lang === 'ru' ? expectedRu.homepageFishingbrowsertest29 : 'Fishing Spots');
        assert.equal(await evaluate(send, element(home) + '.getClientRects().length'), 0);
        await verifyOverview(send, lang);
        const limitTitle = lang === 'ru' ? expectedRu.homepageFishingbrowsertest30 : 'Manual Fishing Catch Limit';
        assert.ok((await evaluate(send, element(pane) + '.textContent')).includes(limitTitle));
        assert.ok((await evaluate(send, element(pane) + '.textContent')).includes(
            lang === 'ru' ? expectedRu.homepageFishingbrowsertest31 : 'Focus keeps building'));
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
            ? expectedRu.homepageFishingbrowsertest32
            : 'For example, base drop probabilities at “River: Shallows”';
        assert.equal(await evaluate(send, referenceTitle), defaultTitle);
        await change(send, '[name="location"]', 'river_depths');
        assert.equal(await evaluate(send, referenceTitle), lang === 'ru'
            ? expectedRu.homepageFishingbrowsertest33
            : 'For example, base drop probabilities at “River: Depths”');
        assert.equal(await evaluate(send, 'Boolean(document.querySelector("details table"))'), false);
        await change(send, '[name="location"]', 'river_shallows');
        assert.equal(await evaluate(send, referenceTitle), defaultTitle);
        await evaluate(send, 'document.querySelector("details summary").click()');
        await until(() => evaluate(send, 'document.querySelectorAll("details table tbody tr").length === 6'), 'lazy reference rows');
        await verifyTableAlignment(send, '.home-fishing-guide details');
        await until(() => evaluate(send, 'document.querySelectorAll("details table tbody [data-crop]").length === 6'), 'drop reference icons');
        await until(() => evaluate(send, 'document.querySelectorAll(".home-fishing-result table tbody [data-crop]").length === 12'), 'drop calculation icons');
        await change(send, '[name="act"]', '1');
        assert.equal(await evaluate(send, 'document.querySelectorAll("details table tbody tr").length'), 5);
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
                await until(() => evaluate(send, 'document.querySelectorAll(".home-fishing-guide details table [data-crop]").length === 12'), 'base weight fish icons');
                const reference = await evaluate(send, `(() => {
                    const rows = [...document.querySelectorAll('.home-fishing-guide details table tbody tr')];
                    return {
                        headings: rows.filter(row => row.querySelector('th')).map(row => row.textContent.trim()),
                        numeric: [...document.querySelectorAll('.home-fishing-guide details table tr > :nth-child(2)')]
                            .every(cell => ['right', 'end'].includes(getComputedStyle(cell).textAlign)),
                        fish: rows.filter(row => row.querySelector('[data-fishing-item]')).map(row => [
                            row.querySelector('[data-fishing-item]').dataset.fishingItem,
                            row.cells[1].textContent
                        ])
                    };
                })()`);
                assert.deepEqual(reference.headings, []);
                assert.equal(reference.numeric, true);
                assert.deepEqual(reference.fish.map(([id]) => id), [
                    'grey_bream', 'orange_snapper', 'toot_tang', 'daisy_scad',
                    'yellowfin_tang', 'tube_zander', 'ghost_snapper', 'swordfish',
                    'sun_sprattus', 'horned_snapper', 'pog_blowfish', 'bolt_fish'
                ]);
                assert.equal(reference.fish[0][1], lang === 'ru' ? expectedRu.homepageFishingbrowsertest34 : '0.3 kg');
            }
            if ([2, 3, 4, 5].includes(page)) {
                const species = '[name="species"]';
                assert.deepEqual(await evaluate(send, `[...${element(species)}.options].map(option => option.value)`), [
                    'grey_bream', 'orange_snapper', 'toot_tang', 'daisy_scad',
                    'yellowfin_tang', 'tube_zander', 'ghost_snapper', 'swordfish',
                    'sun_sprattus', 'horned_snapper', 'pog_blowfish', 'bolt_fish'
                ]);
                assert.equal(await evaluate(send, `${element(species)}.tagName === 'SELECT' && ${element(species)}.getClientRects().length > 0`), true);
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
                assert.match(await evaluate(send, output), expectedRu.homepageFishingbrowsertest35);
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
        const title = lang === 'ru' ? expectedRu.homepageFishingbrowsertest36 : 'Catch more fish';
        await until(() => evaluate(send, `document.documentElement.lang === "${lang}" &&
            document.querySelector('.ui-guide-overlay').getAttribute('aria-label') === ${encodeProtocol(title)} &&
            ${element(goalGuide)}.querySelectorAll('a[href]').length === ${goalLinks.length}`), 'localized goal and resolved links');

        await until(() => evaluate(send, "Boolean(document.querySelector('.ui-guide-overlay-icon [data-crop]'))"),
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
                titleIcon: ${atlasArtwork}(panel.querySelector('.ui-guide-overlay-icon [data-crop]')),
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
            expectedRu.homepageFishingbrowsertest37, expectedRu.homepageFishingbrowsertest38, expectedRu.homepageFishingbrowsertest39,
            expectedRu.homepageFishingbrowsertest40, expectedRu.homepageFishingbrowsertest41, expectedRu.homepageFishingbrowsertest42,
            expectedRu.homepageFishingbrowsertest43, expectedRu.homepageFishingbrowsertest44
        ] : [
            'Increase Fishing Power', 'Increase Fishing Speed', 'Increase loot bonuses', 'Improve trophy records',
            'Choose the right fishing spot', 'Increase online catches', 'Increase Fishing AFK', 'Related resources'
        ]);
        assert.match(guide.text, lang === 'ru' ? expectedRu.homepageFishingbrowsertest45 : /30 minutes[\s\S]*180 successful manual catches/);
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

    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'Object.defineProperty(navigator, "languages", { value: ["ru"] });'
    });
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

function fishingScenario(title, run) {
    test(title, { timeout: 50000 }, async t => {
        const { server, url } = await startServer();
        t.after(() => server.close());
        const send = await startBrowser(t);
        await send('Page.enable');
        await send('Runtime.enable');
        await send('Log.enable');
        await run(send, url);
    });
}

fishingScenario('Fishing overview and formulas use the shared fullscreen guide at tablet width', async (send, url) => {
    await send('Emulation.setDeviceMetricsOverride', {
        width: 768, height: 900, deviceScaleFactor: 1, mobile: true
    });
    await send('Page.navigate', { url });
    const trigger = '[data-home-detail="fishing"]';
    await until(() => evaluate(send, `Boolean(${element(trigger)})`), 'Fishing trigger');
    await evaluate(send, element(trigger) + '.click()');
    await until(() => evaluate(send, `Boolean(${element(open)})`), 'Fishing overview');
    const panel = '.ui-guide-overlay-sectioned.ui-overlay-fullscreen';
    await until(() => evaluate(send, `${element(panel)}?.getBoundingClientRect().y === 0`), 'fullscreen drawer');
    const bounds = await evaluate(send, panelBounds);
    assert.deepEqual(bounds.map(Math.round), [0, 0, 768, 900]);
    const header = '.ui-guide-overlay.ui-overlay-fullscreen > .mobile-drawer-header';
    const title = element(header + ' > .mobile-drawer-title');
    const close = element(header + ' > .mobile-drawer-close');
    const steps = element(header + ' > .ui-guide-overlay-section-switch');
    const checkHeader = async formulas => {
        assert.equal(await evaluate(send, `${title}.getBoundingClientRect().height > 0 &&
            ${close}.getBoundingClientRect().width > 0 && ${title}.querySelector('.ui-guide-overlay-icon') !== null`), true);
        assert.equal(await evaluate(send, `${steps}.getClientRects().length`), Number(formulas));
        if (formulas) {
            assert.equal(await evaluate(send, `${title}.getBoundingClientRect().bottom <= ${steps}.getBoundingClientRect().top`), true);
        }
    };
    await checkHeader(false);
    const overviewTitle = await evaluate(send, title + '.textContent');
    await evaluate(send, element(open) + '.click()');
    await waitForPage(send, 1);
    assert.deepEqual((await evaluate(send, panelBounds)).map(Math.round), bounds.map(Math.round));
    await checkHeader(true);
    assert.match(await evaluate(send, title + '.textContent'), expectedRu.homepageFishingbrowsertest46);
    await evaluate(send, element(home) + '.click()');
    await until(() => evaluate(send, `Boolean(${element(open)})`), 'return to Fishing overview');
    await checkHeader(false);
    assert.equal(await evaluate(send, title + '.textContent'), overviewTitle);
});

for (const mobile of [false, true]) {
    const layout = mobile ? 'mobile' : 'desktop';
    for (const lang of ['en', 'ru']) {
        fishingScenario(`Fishing guide on ${layout} (${lang})`, (send, url) => testFishingGuide(send, url, mobile, lang));
    }
    fishingScenario(`Catch more fish goal on ${layout}`, (send, url) => testFishingGoal(send, url, mobile));
}

fishingScenario('Offline fishing opens in Calculators and plots both species', async (send, url) => {
    await send('Emulation.setDeviceMetricsOverride', {
        width: 1280, height: 850, deviceScaleFactor: 1, mobile: false
    });
    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'Object.defineProperty(navigator, "languages", { value: ["ru"] });'
    });
    await send('Page.navigate', { url: url + '/tools?x=f' });
    const panel = '.content-center [data-offline-fishing]';
    await until(() => evaluate(send, `Boolean(${element(panel + ' form')})`), 'offline fishing calculator')
        .catch(async error => {
            const page = await evaluate(send, 'document.body.innerText.slice(0, 1000)');
            throw new Error([error.message, page, ...send.diagnostics].join('\n'));
        });
    const labels = await evaluate(send, `${element(panel + ' form')}.textContent`);
    assert.match(labels, expectedRu.homepageFishingbrowsertest47);
    assert.match(labels, expectedRu.homepageFishingbrowsertest48);
    assert.match(labels, expectedRu.homepageFishingbrowsertest49);
    assert.match(labels, expectedRu.homepageFishingbrowsertest50);
    assert.doesNotMatch(labels, expectedRu.homepageFishingbrowsertest51);
    assert.match(labels, expectedRu.homepageFishingbrowsertest52);
    const fish = panel + ' [data-fishing-species]';
    const pond = element(panel + ' [name="pond"]');
    const difficulty = element(panel + ' [name="difficulty"]');
    assert.equal(await evaluate(send, `${pond}.value`), '');
    assert.equal(await evaluate(send, `${difficulty}.value === '' && ${difficulty}.disabled`), true);
    assert.equal(await evaluate(send, `[...document.querySelectorAll('${panel} input[type="number"]')].every(input => input.value === '')`), true);
    assert.equal(await evaluate(send, `document.querySelectorAll('${fish}').length`), 0);
    await evaluate(send, `${pond}.value = 'pond_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    assert.equal(await evaluate(send, `${difficulty}.value`), '');
    assert.match(await evaluate(send, `${element(panel + ' form')}.textContent`), expectedRu.homepageFishingbrowsertest53);
    assert.deepEqual(await evaluate(send, `[...document.querySelectorAll('${fish}')].map(node => node.dataset.fishingSpecies)`),
        ['grey_bream', 'orange_snapper']);
    assert.equal(await evaluate(send, `document.querySelectorAll('${fish} :is(img, svg image)').length`), 2);
    assert.equal(await evaluate(send, `Boolean(${element(panel + ' form [data-fishing-drop]')})`), false);
    assert.ok(await evaluate(send,
        `${element(panel + ' [name="power"]')}.getBoundingClientRect().width <= 9 * parseFloat(getComputedStyle(document.documentElement).fontSize)`));
    assert.deepEqual(await evaluate(send, `[...${pond}.options].map(option => option.value)`), [
        '', 'pond_shallows', 'pond_depths', 'pond_pool',
        'river_shallows', 'river_depths', 'river_pool',
        'sea_shallows', 'sea_depths', 'sea_pool'
    ]);
    await evaluate(send, `${pond}.value = 'river_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    assert.deepEqual(await evaluate(send, `[...document.querySelectorAll('${fish}')].map(node => node.dataset.fishingSpecies)`),
        ['yellowfin_tang', 'tube_zander']);
    await evaluate(send, `${pond}.value = 'pond_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    await evaluate(send, `${difficulty}.value = 'nightmare'; ${difficulty}.dispatchEvent(new Event('change', { bubbles: true }))`);
    await change(send, panel + ' [name="days"]', '1');
    await change(send, panel + ' [name="power"]', '25000');
    await change(send, panel + ' [name="efficiency"]', '150');
    await change(send, panel + ' [name="dr"]', '300');
    assert.match(await evaluate(send, `${element(fish)}.textContent`), /73\.78%/);
    await evaluate(send, `${element(panel + ' form')}.requestSubmit()`);
    await until(() => evaluate(send, `${element(panel)}.querySelectorAll('canvas').length === 2`),
        'record charts for both fish');
    const itemCount = id => evaluate(send, `${element(panel + ' [data-fishing-drop="' + id + '"]')}.cells[1].textContent`);
    assert.equal(await itemCount('recipe'), '0');
    assert.ok(Number(await itemCount('pond_shallows_card')) > 2.88);
    assert.ok(Number(await itemCount('old_boot')) > 28.8);
    const chart = panel + ' [data-fishing-chart="grey_bream"]';
    assert.deepEqual(await evaluate(send, `[...document.querySelectorAll('${panel} [data-fishing-chart] canvas')]
        .map(node => node.getAttribute('aria-label'))`),
        [expectedRu.homepageFishingbrowsertest54, expectedRu.homepageFishingbrowsertest55]);
    const hasLimitLine = selector => evaluate(send, `${element(selector + ' canvas')}
        .dataset.guidePlot.includes('path||--gold-lt|1||4 3|')`);
    assert.equal(await hasLimitLine(chart), false);
    assert.deepEqual(await evaluate(send, `[...document.querySelectorAll('${panel} [data-fishing-chart] .tools-fishing-chart + p')]
        .map(label => label.textContent.trim())`),
        [expectedRu.homepageFishingbrowsertest56, expectedRu.homepageFishingbrowsertest57]);
    assert.deepEqual(await evaluate(send, `[...document.querySelectorAll('${panel} table:first-of-type tbody tr')].map(row =>
        [row.cells[0].textContent.trim(), row.cells[0].querySelectorAll('img, svg image').length])`),
        [[expectedRu.homepageFishingbrowsertest58, 1], [expectedRu.homepageFishingbrowsertest59, 1], [expectedRu.homepageFishingbrowsertest60, 0]]);
    assert.equal(await evaluate(send, `Boolean(${element(panel + ' table')}.compareDocumentPosition(${element(chart)}) &
        Node.DOCUMENT_POSITION_FOLLOWING) && !${element(panel + ' form')}.querySelector('canvas')`), true);
    const graph = chart + ' .tools-fishing-chart';
    const pointText = () => evaluate(send, `${element(graph)}.getAttribute('aria-label')`);
    const choosePoint = fraction => evaluate(send, `(() => {
        const canvas = ${element(chart + ' canvas')};
        const bounds = canvas.getBoundingClientRect();
        canvas.dispatchEvent(new PointerEvent('pointermove', {
            bubbles: true, pointerType: 'mouse',
            clientX: bounds.left + bounds.width * (52 + 272 * ${fraction}) / 350,
            clientY: bounds.top + bounds.height / 2
        }));
    })()`);
    await choosePoint(0);
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest61);
    await choosePoint(0.5);
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest62);
    assert.equal(await evaluate(send, `${element(panel + ' table tbody')}.rows.length`), 3);
    await change(send, panel + ' [name="days"]', '2');
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest62);
    assert.match(await evaluate(send, `${element(panel)}.textContent`), expectedRu.homepageFishingbrowsertest63);
    assert.equal(await evaluate(send, `${element(panel + ' button[type="submit"]')}.disabled`), false);
    await choosePoint(1);
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest64);
    await evaluate(send, `${element(panel + ' button[type="submit"]')}.click()`);
    await until(async () => (await pointText()).includes(expectedRu.homepageFishingbrowsertest65), 'hourly chart updates after clicking Calculate');
    await choosePoint(0.25);
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest62);
    assert.equal(await evaluate(send, `Boolean(${element(panel + ' input[type="range"], ' + panel + ' [name="interval"]')})`), false);
    assert.equal(await evaluate(send, `getComputedStyle(${element(chart + ' .ui-diagram-label:last-child')}).whiteSpace`), 'nowrap');
    await change(send, panel + ' [name="days"]', '11.5');
    await evaluate(send, `${element(panel + ' button[type="submit"]')}.click()`);
    await until(() => evaluate(send, `!${element(panel + ' button[type="submit"]')}.disabled`), 'mixed hourly and daily chart');
    await choosePoint(10 / 11.5);
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest66);
    const nextPoint = () => evaluate(send, `${element(graph)}.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
    await nextPoint();
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest67);
    await nextPoint();
    assert.match(await pointText(), expectedRu.homepageFishingbrowsertest68);
    await evaluate(send, `${pond}.value = 'river_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    assert.equal(await evaluate(send, `Boolean(${element(chart + ' canvas')})`), true);
    await evaluate(send, `${element(panel + ' button[type="submit"]')}.click()`);
    await until(() => evaluate(send, `Boolean(${element(panel + ' [data-fishing-chart="yellowfin_tang"] canvas')})`),
        'new pond replaces results after recalculation');
    assert.ok(Number(await itemCount('recipe_pier_2')) > 0);
    assert.equal(await evaluate(send, `Boolean(${element(chart)})`), false);
    await change(send, panel + ' [name="days"]', '350');
    await change(send, panel + ' [name="power"]', '0');
    await evaluate(send, `${element(panel + ' button[type="submit"]')}.click()`);
    const longRun = panel + ' [data-fishing-chart="yellowfin_tang"] .tools-fishing-chart';
    await until(() => evaluate(send, `${element(longRun)}.getAttribute('aria-label').includes('350 ${expectedRu.homepageFishingbrowsertest69}')`),
        'calculation above one million casts');
    await evaluate(send, `${pond}.value = 'pond_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    await change(send, panel + ' [name="primaryRecord"]', '10.8');
    await evaluate(send, `${element(panel + ' button[type="submit"]')}.click()`);
    await until(() => evaluate(send, `Boolean(${element(chart + ' canvas')})`), 'chart with a record at the game limit');
    assert.equal(await hasLimitLine(chart), true);
    const weightLabels = selector => evaluate(send, `[...${element(selector)}.querySelectorAll('.ui-diagram-label')]
        .map(label => label.textContent.trim()).filter(label => /^\\d+(?:\\.\\d+)?$/.test(label))`);
    assert.deepEqual(await weightLabels(chart), ['0', '3', '6', '9', '12']);
    assert.deepEqual(await weightLabels(panel + ' [data-fishing-chart="orange_snapper"]'), ['0', '0.25', '0.5', '0.75', '1']);
    assert.match(await evaluate(send, `${element(chart + ' canvas')}.dataset.guidePlot`), /M52 47\.5 H324/);

    await change(send, panel + ' [name="days"]', '53.625');
    await change(send, panel + ' [name="speed"]', '0');
    await change(send, panel + ' [name="dr"]', '');
    const readInputs = () => evaluate(send, `Object.fromEntries(
        [...document.querySelectorAll('${panel} form :is(input, select)')].map(field => [field.name, field.value]))`);
    const entered = await readInputs();
    await send('Page.reload');
    await until(() => evaluate(send, `Boolean(${element(panel + ' form')}) && !${element(panel + ' canvas')}`),
        'form restored without recalculating');
    assert.deepEqual(await readInputs(), entered);

    const difficultyOptions = () => evaluate(send, `[...${difficulty}.options].map(option => option.value)`);
    for (const id of ['sea_shallows', 'sea_depths', 'sea_pool']) {
        await evaluate(send, `${pond}.value = '${id}'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
        assert.deepEqual(await difficultyOptions(), ['', 'normal', 'hard'], id);
    }
    await evaluate(send, `${pond}.value = 'sea_shallows'; ${pond}.dispatchEvent(new Event('change', { bubbles: true }))`);
    await evaluate(send, `${difficulty}.value = 'hard'; ${difficulty}.dispatchEvent(new Event('change', { bubbles: true }))`);
    await change(send, panel + ' [name="days"]', '1');
    await change(send, panel + ' [name="power"]', '25000');
    await evaluate(send, `${element(panel + ' form')}.requestSubmit()`);
    await until(() => evaluate(send, `${element(panel + ' [data-fishing-chart="sun_sprattus"] canvas')} !== null`),
        'Act 3 Hard fishing simulation');
    assert.ok(Number(await itemCount('recipe_pier_3')) > 0);
});

test('desktop Cards catalog, difficulty, stars and loot settings', { timeout: 50000 }, async t => {
    const { server, url } = await startServer();
    t.after(() => server.close());
    const send = await startBrowser(t);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', {
        width: 1440, height: 800, deviceScaleFactor: 1, mobile: false
    });
    const check = async (condition, label) => {
        assert.equal(await evaluate(send, `Boolean(${condition})`), true, label);
    };
    const click = selector => evaluate(send, element(selector) + '.click()');
    const card = id => '#thumb-' + id;
    const chip = id => '#cards-category-chips [data-category="' + id + '"]';
    const mode = id => '#mode-group [data-id="' + id + '"]';
    const dropQuantity = '#cards-calculation [data-drop-dr]';
    const settings = '#cards-calculation';
    const summary = settings + ' summary';
    const summaryLabel = summary + ' [data-i18n]';
    const visible = selector => `${element(selector)}?.checkVisibility({ visibilityProperty: true }) === true`;
    const waitForMobileTab = tab => until(() => evaluate(send, `(() => {
        const viewport = document.querySelector('.mobile-panel-wrap');
        const panel = viewport.querySelector('[data-panel="${tab}"]');
        return panel.classList.contains('active') &&
            Math.abs(panel.getBoundingClientRect().left - viewport.getBoundingClientRect().left) < 1;
    })()`), 'mobile tab in view ' + tab);
    const dropRate = selector => evaluate(send, element(selector + ' .drop-rate') + '.textContent');
    const state = name => evaluate(send, `new URLSearchParams(location.search).get("${name}")`);
    const status = () => evaluate(send, element('#cards-calculation-status') + '.textContent');
    const load = async (query, selected) => {
        await send('Page.navigate', { url: url + '/cards' + query });
        await until(() => evaluate(send, `Boolean(${element(selected)})`), 'selected card ' + selected)
            .catch(error => { throw new Error([error.message, ...send.diagnostics].join('\n')); });
    };

    await load('?card=boar&mode=hard&stars=2&filter=monsters-mp&tab=drops', card('boar') + '.selected');
    await until(() => evaluate(send, visible('.cards-desktop')), 'desktop layout');
    assert.equal(await state('c'), 'bo');
    assert.equal(await state('m'), 'h');
    assert.equal(await state('s'), '2');
    assert.equal(await state('f'), 'mo-mp');
    assert.equal(await state('t'), 'd');
    for (const id of ['act1', 'act2', 'act3', 'act4']) await check(visible(chip(id) + '[aria-pressed=true]'), id + ' legacy mapping');
    await check(`!${element(card('copper_vein'))}`, 'legacy monster filter excludes mining');
    await check(`!${element('.thumb-placeholder')}`, 'catalog omits empty slots');
    const columns = await evaluate(send, `[...document.querySelector('.cards-desktop').children].map(node => {
        const { left, right, top, height } = node.getBoundingClientRect();
        return { left, right, top, height };
    })`);
    assert.equal(columns.length, 3);
    assert.ok(columns.every(column => column.top === columns[0].top), 'columns are top-aligned');
    assert.ok(Math.abs(columns[1].left - columns[0].right - 12) < 1 && Math.abs(columns[2].left - columns[1].right - 12) < 1,
        'column gaps are 12px');
    assert.notEqual(columns[0].height, columns[2].height, 'loot panel uses natural height');
    await check(`${element('.cards-desktop .drop-title')}.nextElementSibling.id === 'mode-group'`, 'difficulty follows loot heading');
    await check(`!${element(settings)}.open && !(${visible(dropQuantity)})`, 'settings start collapsed');
    assert.equal(await status(), 'Base drop chances');
    await check(`(() => {
        const heading = ${element(summary)};
        const style = getComputedStyle(heading);
        return style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
            style.padding === '0px' && style.color === 'rgb(155, 197, 255)' &&
            heading.querySelector('[aria-hidden="true"]').textContent === String.fromCodePoint(9783) &&
            getComputedStyle(heading, '::after').transform !== 'none';
    })()`, 'calculation disclosure matches the template link treatment');

    const hardStats = await evaluate(send, element('#stats') + '.textContent');
    assert.deepEqual(await evaluate(send, '[...document.querySelectorAll("#stats .stat-lbl")].map(label => label.textContent)'),
        ['Health', 'Attack']);
    const hardLoot = await evaluate(send, element('#drop-list') + '.textContent');
    await click(mode('normal'));
    assert.equal(await state('m'), 'n');
    assert.notEqual(await evaluate(send, element('#stats') + '.textContent'), hardStats);
    assert.notEqual(await evaluate(send, element('#drop-list') + '.textContent'), hardLoot);
    const collected = await evaluate(send, element('#collected') + '.textContent');
    await click('#star-sel .star-btn:nth-of-type(2)');
    assert.equal(await state('s'), '1');
    assert.notEqual(await evaluate(send, element('#collected') + '.textContent'), collected);

    await click(summary);
    const baseline = await dropRate('#drop-list .drop-row:nth-child(2)');
    await change(send, dropQuantity, '50');
    assert.equal(await status(), 'Personalized calculation');
    await check(`${visible('#cards-reset-calculation')} &&
        ${element('#cards-reset-calculation')}.previousElementSibling.id === 'cards-calculation-status' &&
        !${element(settings + ' #cards-reset-calculation')}`, 'calculation reset appears alongside personalized status');
    assert.notEqual(await dropRate('#drop-list .drop-row:nth-child(2)'), baseline);
    await click(summary);
    await check(`!${element(settings)}.open && ${element(dropQuantity)}.value === '50'`, 'collapse retains calculation');
    await click(summary);
    await click('#cards-reset-calculation');
    assert.equal(await status(), 'Base drop chances');
    await check(`!(${visible('#cards-reset-calculation')}) && ${visible('#cards-reset-catalog')}`,
        'calculation reset hides at baseline and catalog reset remains available');
    assert.equal(await dropRate('#drop-list .drop-row:nth-child(2)'), baseline);
    await click(summary);

    await click('#cards-reset-catalog');
    await click(chip('act1'));
    await click(chip('ore'));
    assert.equal(await state('f'), 'mp-act1-or');
    await check(`${element(card('boar'))} && ${element(card('copper_vein'))} && !${element(card('iceboar'))}`, 'OR across selected chips');
    await change(send, '#browser-search-input', ' COppER ');
    assert.equal(await evaluate(send, element(chip('ore') + ' .ui-control-count') + '.textContent'), '1');
    assert.equal(await evaluate(send, element(chip('act1') + ' .ui-control-count') + '.textContent'), '0');
    assert.equal(await evaluate(send, 'document.querySelectorAll("#browser .thumb-card").length'), 1);
    await check(visible(card('copper_vein')), 'search intersects category chips');
    await click(card('copper_vein'));
    await check(`document.querySelectorAll('#drop-footer .footer-pill').length === 1`, 'mining shows a single experience tile');
    await check(`${element('#drop-footer .footer-pill')}.getBoundingClientRect().width ===
        ${element('#drop-footer')}.getBoundingClientRect().width`, 'experience tile fills the footer');
    await click('#cards-reset-catalog');
    await check(`${element('#browser-search-input')}.value === '' && !${element('#cards-category-chips [aria-pressed=true]')}`,
        'catalog reset clears search and chips');
    await click(card('act_1_hard'));
    await check(`${element(card('act_1_hard'))}.classList.contains('selected') &&
        ${visible(mode('normal') + ':disabled')} && ${visible(mode('nightmare') + ':disabled')} &&
        ${visible(mode('hard') + ':enabled[aria-pressed=true]')}`,
        'single-difficulty card leaves unavailable difficulties visible and disabled');
    assert.equal(await state('m'), 'h');

    await click(card('pond_shallows'));
    const personalizedFish = '#drop-list .fish-personalized-metric';
    const powerInput = settings + ' [data-fishing-field] input[type=number]';
    const weightInput = settings + ' [data-fishing-field] input[type=text]';
    await check(`document.querySelectorAll('#drop-list .fish-section').length === 2 &&
        ${element('#drop-list .fish-section:last-of-type + .drop-row')} && !(${visible(personalizedFish)})`,
        'fish sections precede ordinary loot and baseline details are collapsed');
    const hardPower = await evaluate(send, element('.fish-metrics strong') + '.textContent');
    await click(mode('normal'));
    assert.notEqual(await evaluate(send, element('.fish-metrics strong') + '.textContent'), hardPower);
    await click(summary);
    await until(() => evaluate(send, visible(personalizedFish)), 'expanded baseline fishing forecast');
    await check(`${element(powerInput)}.value === '1' && ${element(weightInput)}.value === '0'`, 'existing fishing defaults');
    const offline = await evaluate(send, element(personalizedFish + ' strong') + '.textContent');
    await change(send, powerInput, '10000');
    await change(send, weightInput, '12,5');
    assert.equal(await status(), 'Personalized calculation');
    assert.notEqual(await evaluate(send, element(personalizedFish + ' strong') + '.textContent'), offline);
    await click(summary);
    await check(visible(personalizedFish), 'personalized fishing forecast remains visible while collapsed');
    await click(summary);
    await check(`${element(powerInput)}.value === '10000' && ${element(weightInput)}.value === '12,5'`, 'fishing inputs survive collapse');
    await click('#cards-reset-calculation');
    assert.equal(await status(), 'Base drop chances');
    await check(`${element(powerInput)}.value === '1' && ${element(weightInput)}.value === '0'`, 'fishing reset restores defaults');
    await check(`${element('#cards-calculation-notes')}.children.length === 2 &&
        !${element('#drop-list .drop-note')} && ${element(settings + ' .fishing-mechanics-button')}`, 'fishing notes and help live inside settings');

    await evaluate(send, `(() => {
        const select = document.querySelector('.site-language-desktop');
        select.value = 'ru';
        select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await until(() => evaluate(send, element('#cards-calculation-status') + expectedRu.homepageFishingbrowsertest70),
        'Russian calculation status');
    await check(`${element(summaryLabel)}.textContent === '${expectedRu.homepageFishingbrowsertest71}' &&
        ${element(chip('ore'))}.firstChild.textContent === '${expectedRu.homepageFishingbrowsertest72}' && ${element(settings)}.open`, 'locale refresh preserves settings state');
    assert.equal(await evaluate(send, element("#mode-group") + ".getAttribute('aria-label')"), expectedRu.homepageFishingbrowsertest73);
    assert.equal(await evaluate(send, element(".cards-desktop .drop-title") + ".textContent"), expectedRu.homepageFishingbrowsertest74);
    assert.equal(await evaluate(send, element("#cards-category-chips [data-category=trees]") + ".firstChild.textContent"), expectedRu.homepageFishingbrowsertest75);
    assert.equal(await evaluate(send, element(".fish-selection-label") + ".textContent"), expectedRu.homepageFishingbrowsertest76);
    assert.equal(await evaluate(send, element(".fish-metrics > div:first-child > span") + ".textContent"), expectedRu.homepageFishingbrowsertest77);
    assert.equal(await evaluate(send, element(".fish-personalized-metric > span") + ".textContent"), expectedRu.homepageFishingbrowsertest78);
    assert.equal(await evaluate(send, element(".fish-personalized-metric:last-child > span") + ".textContent"), expectedRu.homepageFishingbrowsertest79);
    assert.match(await evaluate(send, element('.fish-personalized-metric:last-child strong') + '.textContent'), expectedRu.homepageFishingbrowsertest80);
    await change(send, powerInput, '10000');
    assert.equal(await status(), expectedRu.homepageFishingbrowsertest81);
    assert.equal(await state('c'), 'ps');
    assert.equal(await state('t'), 'd');

    await evaluate(send, `(() => {
        history.pushState(null, '', '?c=bo&m=nm&s=2&f=act1&t=c');
        dispatchEvent(new PopStateEvent('popstate'));
    })()`);
    await until(() => evaluate(send, `Boolean(${element(card('boar') + '.selected')})`), 'same-page card deep link');
    assert.equal(await state('s'), '2');
    assert.equal(await state('m'), 'nm');
    assert.equal(await state('t'), 'c');

    await send('Emulation.setDeviceMetricsOverride', {
        width: 1000, height: 480, deviceScaleFactor: 1, mobile: false
    });
    await until(() => evaluate(send, 'innerWidth === 1000 && innerHeight === 480'), 'short desktop viewport');
    await check(`['#browser', '.card-panel', '.drop-panel'].every(selector => {
        const panel = document.querySelector(selector);
        return panel.scrollHeight > panel.clientHeight && /auto|scroll/.test(getComputedStyle(panel).overflowY);
    })`, 'desktop columns scroll independently when their content exceeds the viewport');
    await check(`document.querySelector('.cards-desktop').getBoundingClientRect().right <= innerWidth`,
        'desktop layout fits at the existing breakpoint');

    await send('Emulation.setDeviceMetricsOverride', {
        width: 360, height: 780, deviceScaleFactor: 1, mobile: true
    });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true });
    await send('Page.addScriptToEvaluateOnNewDocument', {
        source: 'Object.defineProperty(navigator, "languages", { value: ["ru"] });'
    });
    await load('?f=or-mp&t=b', '#m-thumb-copper_vein.selected');
    await until(() => evaluate(send, `${visible('.mobile-root')} && !(${visible('.cards-desktop')})`),
        'existing mobile layout is retained');
    assert.deepEqual(await evaluate(send, `Array.from(
        document.querySelectorAll('.mobile-tab-bar .m-tab [data-i18n]'), label => label.textContent
    )`), [expectedRu.homepageFishingbrowsertest82, expectedRu.homepageFishingbrowsertest83, expectedRu.homepageFishingbrowsertest84], 'mobile card tabs are localized in Russian');
    await check("document.querySelectorAll('#m-browse-content .m-thumb').length === 2",
        'legacy mobile bonus filter remains active');
    assert.equal(await state('t'), 'b');
    await click('#m-filter-btn');
    const sheet = '.ui-action-sheet';
    const sheetReset = sheet + ' .ui-action-sheet-reset';
    const sheetClose = sheet + ' .ui-overlay-close';
    const fishingChip = sheet + ' [data-category="fishing"]';
    await check(`${element(sheet)}.classList.contains('mobile-drawer') &&
        ${element(sheetReset)}.nextElementSibling === ${element(sheetClose)} &&
        document.querySelectorAll('${sheet} [data-category]').length === 8`, 'mobile category sheet and header controls');
    await check(`${element(sheet + ' [data-category="ore"]')}.getAttribute('aria-pressed') === 'true'`,
        'legacy category URL selects the matching chip');
    await click(sheetReset);
    await click(fishingChip);
    await check("document.querySelectorAll('#m-browse-content .m-thumb').length === 9", 'mobile category results update');
    const show = sheet + ' .ui-action-sheet-footer button';
    assert.match(await evaluate(send, element(show) + '.textContent'), /9/);
    await click(show);
    await check(`!${element(sheet)}`, 'show cards closes the filter sheet');
    const searchTrigger = element('.mobile-header-bar .global-search-trigger');
    const browseSearchEdge = await evaluate(send, searchTrigger + '.getBoundingClientRect().right');
    await click('#m-thumb-pond_shallows');
    await waitForMobileTab('card');
    await click('.m-tab[data-tab="drops"]');
    await waitForMobileTab('drops');
    const headerLayout = await evaluate(send, `(() => {
        const menu = document.getElementById('shell-mobile-open').getBoundingClientRect();
        const modes = document.getElementById('m-mode-group').getBoundingClientRect();
        const search = ${searchTrigger}.getBoundingClientRect();
        return {
            searchEdge: search.right,
            modeCenter: modes.x + modes.width / 2,
            availableCenter: (menu.right + search.left) / 2,
            modeRight: modes.right,
            searchLeft: search.left
        };
    })()`);
    assert.equal(headerLayout.searchEdge, browseSearchEdge, 'search stays at the same right edge when difficulty appears');
    assert.ok(Math.abs(headerLayout.modeCenter - headerLayout.availableCenter) < 1, 'difficulty is centered between menu and search');
    assert.ok(headerLayout.modeRight <= headerLayout.searchLeft, 'difficulty does not overlap search');
    await check(`${visible('#m-drop-title')} && ${visible('#shell-mobile-inline-actions #m-mode-group')} &&
        !${element('.m-drops-tab .mode-group')} &&
        document.querySelectorAll('#m-drop-list .fish-section').length === 2`, 'mobile loot keeps difficulty in the header');
    await click('#m-calculation-trigger');
    const mobilePower = sheet + ' [data-fishing-field] input[type=number]';
    const mobileQuantity = sheet + ' [data-drop-dr]';
    await until(() => evaluate(send, `${visible(mobileQuantity)} && ${visible(mobilePower)} &&
        ${element(sheetReset)}.nextElementSibling === ${element(sheetClose)}`),
        'mobile calculator opens in a sheet with a separate reset button');
    await change(send, mobilePower, '8000');
    await change(send, mobileQuantity, '50');
    const helpTrigger = sheet + ' .cards-fishing-help-trigger';
    const helpPanel = sheet + ' .cards-fishing-help';
    const helpBack = sheet + ' .ui-action-sheet-back';
    await evaluate(send, `window.cardsCalculationSheet = ${element(sheet)}`);
    await click(helpTrigger);
    await check(`${element(sheet)} === window.cardsCalculationSheet &&
        ${visible(helpPanel)} && !(${visible(mobilePower)}) && !(${visible(sheetReset)}) &&
        ${element(sheet)}.getAttribute('aria-label') === ${element(helpTrigger)}.firstElementChild.textContent &&
        document.activeElement === ${element(helpBack)}`, 'mobile fishing mechanics replace settings in the same sheet');
    await check(`(() => {
        const back = ${element(helpBack)};
        const title = ${element(sheet + ' .mobile-drawer-title')};
        const close = ${element(sheetClose)};
        const backRect = back.getBoundingClientRect();
        const titleRect = title.getBoundingClientRect();
        const closeRect = close.getBoundingClientRect();
        return backRect.width >= 34 && backRect.height >= 34 &&
            backRect.right < titleRect.left && titleRect.right < closeRect.left &&
            Math.abs(backRect.top + backRect.height / 2 - titleRect.top - titleRect.height / 2) < 1;
    })()`, 'fishing mechanics header aligns the back arrow, title, and close button');
    await click(helpBack);
    await check(`${visible(mobilePower)} && ${visible(sheetReset)} && !(${visible(helpPanel)}) &&
        document.activeElement === ${element(helpTrigger)}`, 'back restores calculator settings and focus');
    assert.equal(await evaluate(send, element(mobilePower) + '.value'), '8000');
    assert.equal(await evaluate(send, element(mobileQuantity) + '.value'), '50');
    await click(helpTrigger);
    await click(sheetClose);
    await check(`${visible('#m-drop-list .fish-personalized-metric')} &&
        !(${visible('#m-calculation-controls')})`, 'mobile forecast uses saved settings after closing the sheet');
    await click('#m-calculation-trigger');
    assert.equal(await evaluate(send, element(mobilePower) + '.value'), '8000');
    assert.equal(await evaluate(send, element(mobileQuantity) + '.value'), '50');
    await click('#m-calculation-show');
    await check(`!${element(sheet)} && ${visible('#m-drop-list .fish-personalized-metric')}`,
        'show loot closes settings and keeps the calculated forecast');
    await click('#m-calculation-trigger');
    await click(sheetReset);
    assert.equal(await evaluate(send, element(mobilePower) + '.value'), '1');
    assert.equal(await evaluate(send, element(mobileQuantity) + '.value'), '0');
    await click(sheetClose);
    await check(`!(${visible('#m-drop-list .fish-personalized-metric')})`, 'calculator reset restores baseline');
});

test('desktop Cards thumbnails preserve original artwork framing and captions', { timeout: 50000 }, async t => {
    const { server, url } = await startServer();
    t.after(() => server.close());
    const send = await startBrowser(t);
    await send('Page.enable');

    const data = JSON.parse(await readFile(new URL('../../cards/cards.json', import.meta.url), 'utf8'));
    const cards = data.categories.flatMap(group => group.cards.filter(card => !card.placeholder));
    const spriteSizes = Object.fromEntries(cards.map(card => {
        const path = new URL(card.image_thumb ?? card.image_card, 'https://cards.test/cards/');
        const asset = atlasManifest.entries[paths.get(path.pathname.slice(1))];
        return [card.id, [asset?.width ?? 0, asset?.height ?? 0, card.thumb_x ?? 50, asset?.x, asset?.y]];
    }));
    const expectedIds = cards.map(card => card.id);
    const setViewport = async width => {
        await send('Emulation.setDeviceMetricsOverride', {
            width, height: 800, deviceScaleFactor: 1, mobile: false
        });
        await until(() => evaluate(send, 'innerWidth === ' + width), 'desktop viewport ' + width);
    };

    await setViewport(1440);
    await send('Page.navigate', { url: url + '/cards?c=bo' });
    await until(() => evaluate(send, `document.querySelector('.cards-layout-desktop #browser')?.checkVisibility() &&
        document.querySelectorAll('#browser .thumb-card').length === ${cards.length}`), 'complete desktop catalog');

    for (const locale of ['en', 'ru']) {
        await evaluate(send, `(() => {
            const select = document.querySelector('.site-language-desktop');
            select.value = "${locale}";
            select.dispatchEvent(new Event('change', { bubbles: true }));
        })()`);
        await until(() => evaluate(send, `document.documentElement.lang === "${locale}" &&
            document.querySelectorAll('#browser .thumb-card').length === ${cards.length}`), 'localized catalog ' + locale);
        for (const width of [1440, 1280, 1000]) {
            await setViewport(width);
            const layout = await evaluate(send, `(() => {
                const catalog = document.querySelector('#browser');
                const dimensions = node => {
                    const { width, height } = node.getBoundingClientRect();
                    return [Math.round(width), Math.round(height)];
                };
                const expected = ${encodeProtocol(spriteSizes)};
                const tiles = [...catalog.querySelectorAll('.thumb-card')];
                const issues = [];
                for (const tile of tiles) {
                    const id = tile.id.slice(6);
                    const sprite = tile.querySelector(':scope > .thumb-img');
                    const name = tile.querySelector('.thumb-name-lbl');
                    const rect = name.getBoundingClientRect();
                    const nameStyle = getComputedStyle(name);
                    if (!name.textContent.trim() || nameStyle.position !== 'absolute' ||
                        nameStyle.bottom !== '0px' || nameStyle.backgroundColor !== 'rgba(10, 8, 28, 0.78)' ||
                        nameStyle.fontSize !== '15px') {
                        issues.push([id, 'original caption styling']);
                    }
                    if (!sprite) {
                        issues.push([id, 'missing sprite']);
                        continue;
                    }
                    const style = getComputedStyle(sprite);
                    const artRect = sprite.getBoundingClientRect();
                    const tileRect = tile.getBoundingClientRect();
                    if (Math.abs(tileRect.height - tileRect.width * 1.5) > 0.1 ||
                        Math.abs(artRect.width - tileRect.width + 6) > 0.1 ||
                        Math.abs(artRect.height - tileRect.height + 6) > 0.1 ||
                        Math.abs(rect.bottom - artRect.bottom) > 0.1 ||
                        style.objectFit !== 'cover' || style.imageRendering !== 'pixelated') {
                        issues.push([id, 'sprite fit']);
                    }
                    const [width, height, focusX, x, y] = expected[id];
                    if (width) {
                        const image = sprite.querySelector('img');
                        const bounds = image.getBoundingClientRect();
                        const scaleX = bounds.width / image.naturalWidth;
                        const scaleY = bounds.height / image.naturalHeight;
                        const left = bounds.left + x * scaleX;
                        const top = bounds.top + y * scaleY;
                        if (!image.currentSrc.includes('__atlas') || getComputedStyle(image).clipPath === 'none' ||
                            Math.abs(scaleX - scaleY) > 0.001 ||
                            Math.abs(left - artRect.left - (artRect.width - width * scaleX) * focusX / 100) > 0.1 ||
                            Math.abs(top - artRect.top - (artRect.height - height * scaleY) / 2) > 0.1 ||
                            left > artRect.left + 0.1 || top > artRect.top + 0.1 ||
                            left + width * scaleX < artRect.right - 0.1 ||
                            top + height * scaleY < artRect.bottom - 0.1) {
                            issues.push([id, 'atlas artwork leaves a gap or stretches']);
                        }
                    } else if (sprite.tagName !== 'IMG' || sprite.naturalWidth === 0 ||
                        style.objectPosition !== focusX + '% 50%') {
                        issues.push([id, 'fallback image unavailable or misaligned']);
                    }
                }
                const sizes = selector => [...new Set(tiles.map(tile => dimensions(selector ? tile.querySelector(selector) : tile).join()))];
                const selected = catalog.querySelector('.thumb-card.selected');
                return {
                    ids: tiles.map(tile => tile.id.slice(6)),
                    columns: [...catalog.querySelectorAll('.thumb-grid')].map(grid =>
                        getComputedStyle(grid).gridTemplateColumns.split(' ').length),
                    fullWidth: [...catalog.querySelectorAll('.thumb-grid')].every(grid =>
                        Math.abs(grid.getBoundingClientRect().width - catalog.clientWidth + 8) < 1),
                    cardSizes: sizes(),
                    imageSizes: sizes('.thumb-img'),
                    selected: selected?.id,
                    highlighted: selected && getComputedStyle(selected).boxShadow !== 'none',
                    bordersPreserved: tiles.every(tile => tile.className.includes('cards-thumb-border-') &&
                        getComputedStyle(tile).borderTopWidth === '3px'),
                    issues
                };
            })()`);
            const context = locale + ' at ' + width;
            assert.deepEqual(layout.ids, expectedIds, context);
            assert.equal(layout.columns.length, data.categories.length, context);
            assert.ok(layout.fullWidth, context);
            assert.ok(layout.columns.every(count => count > 0), context);
            for (const sizes of [layout.cardSizes, layout.imageSizes]) assert.equal(sizes.length, 1, context);
            assert.deepEqual(layout.issues, [], context);
            assert.equal(layout.selected, 'thumb-boar', context);
            assert.ok(layout.highlighted && layout.bordersPreserved, context);
        }
    }

    for (const id of ['kepria', 'ketos', 'harpy', 'urn_crab', 'hydra']) {
        const card = cards.find(entry => entry.id === id);
        assert.equal(card.image_thumb, card.image_card, id);
        await evaluate(send, `document.getElementById('thumb-${id}').click()`);
        const source = new URL(card.image_card, 'https://cards.test/cards/');
        const entry = atlasManifest.entries[paths.get(source.pathname.slice(1))];
        const portraitFillsPanel = await evaluate(send, `(() => {
            const panel = document.querySelector('#card-art');
            const portrait = panel.querySelector('.card-art-image');
            const frame = portrait.getBoundingClientRect();
            const image = portrait.querySelector('img') ?? portrait;
            const bounds = image.getBoundingClientRect();
            const entry = ${encodeProtocol(entry ?? null)};
            if (frame.height !== panel.getBoundingClientRect().height) return false;
            if (!entry) return getComputedStyle(image).objectFit === 'contain';
            const scale = Math.min(frame.width / entry.width, frame.height / entry.height);
            return Math.abs(bounds.width / image.naturalWidth - scale) < 0.001 &&
                Math.abs(bounds.height / image.naturalHeight - scale) < 0.001 &&
                Math.abs(bounds.left + (entry.x + entry.width / 2) * scale - frame.left - frame.width / 2) < 0.1 &&
                Math.abs(bounds.top + (entry.y + entry.height / 2) * scale - frame.top - frame.height / 2) < 0.1;
        })()`);
        assert.equal(portraitFillsPanel, true, id);
    }
});
