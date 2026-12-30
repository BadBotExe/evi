import { expectedRu } from '../i18n/fixtures-ru.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { localizeBrowserTestAssets, readBrowserTestAsset } from '../scripts/browserTestAssets.js';
import { encodeProtocol, evaluate, startBrowser, until } from '../scripts/browserTestRuntime.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'],
    ['.json', 'application/json'], ['.svg', 'image/svg+xml']
]);

async function startSmith(t, width, query = '') {
    const server = createServer(async (request, response) => {
        try {
            const pathname = new URL(request.url, 'http://localhost').pathname;
            const page = ['/', '/smith', '/items', '/cards'].includes(pathname);
            const file = resolve(root, '.' + (page ? pathname.replace(/\/$/, '') + '/index.html' : decodeURIComponent(pathname)));
            if (relative(root, file).startsWith('..')) throw new Error('Outside repository');
            const extension = extname(file);
            const type = types.get(extension);
            const content = await readBrowserTestAsset(file, type ? 'utf8' : undefined);
            response.writeHead(200, { 'Content-Type': type ? type + '; charset=utf-8' : 'application/octet-stream' });
            response.end(extension === '.html' ? localizeBrowserTestAssets(content) : content);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
        server.closeAllConnections();
        return new Promise(resolve => server.close(resolve));
    });
    const send = await startBrowser(t);
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/smith' + query });
    await until(() => evaluate(send, "Boolean(document.querySelector('.smith-root:not(.shell-hidden) .smith-cell'))"), 'smith items');
    return send;
}

function search(send, input, query) {
    return evaluate(send, '(' + function filter(selector, value) {
        const field = document.querySelector(selector);
        field.value = value;
        field.dispatchEvent(new Event('input', { bubbles: true }));
    } + ')(' + encodeProtocol(input) + ',' + encodeProtocol(query) + ')');
}

function names(send, selector) {
    return evaluate(send, `Array.from(document.querySelectorAll(${encodeProtocol(selector)}), item => item.textContent)`);
}

function layout(send) {
    return evaluate(send, '(' + function measure() {
        const page = document.querySelector('.smith-page');
        const catalog = document.querySelector('.smith-content-center');
        const detail = document.querySelector('.smith-sidebar-right');
        const left = catalog.getBoundingClientRect();
        const right = detail.getBoundingClientRect();
        const font = parseFloat(getComputedStyle(document.querySelector('.smith-cell-name')).fontSize);
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const pageStyle = getComputedStyle(page);
        return {
            width: page.getBoundingClientRect().width,
            maxWidth: pageStyle.maxWidth,
            left: left.width,
            right: right.width,
            ordered: left.right < right.left,
            fills: Math.abs(right.right - page.getBoundingClientRect().right + parseFloat(pageStyle.paddingRight)) < 1,
            font: Math.round(font / rem * 100) / 100
        };
    } + ')()');
}

test('smith desktop uses standard width, a flexible left catalog and a fixed right detail panel', { timeout: 30000 }, async t => {
    const send = await startSmith(t, 1800);
    const wide = await layout(send);
    assert.equal(wide.maxWidth, '1600px');
    assert.equal(wide.width, 1600);
    assert.equal(wide.right, 540);
    assert.equal(wide.font, 0.95);
    assert.ok(wide.ordered && wide.fills);
    await send('Emulation.setDeviceMetricsOverride', { width: 1150, height: 900, deviceScaleFactor: 1, mobile: false });
    const narrow = await until(async () => {
        const size = await layout(send);
        return size.width < wide.width ? size : null;
    }, 'narrow layout');
    assert.ok(narrow.ordered && narrow.fills && narrow.left < wide.left);
    assert.equal(narrow.right, wide.right);
    const panels = await evaluate(send, '(' + function inspectPanels() {
        const controls = document.querySelector('.smith-catalog-controls');
        const results = document.querySelector('.smith-results-panel');
        const controlRect = controls.getBoundingClientRect();
        const resultRect = results.getBoundingClientRect();
        const chip = controls.querySelector('.smith-tab');
        return {
            separate: controls.parentElement === results.parentElement && controlRect.bottom < resultRect.top,
            aligned: controlRect.left === resultRect.left && controlRect.width === resultRect.width,
            surfaces: controls.matches('.ui-surface-panel.ui-surface-radius-sm.ui-surface-pad-sm') &&
                results.matches('.ui-surface-panel.ui-surface-radius-sm.ui-surface-pad-md'),
            chipStyle: chip.matches('.ui-button-surface.ui-button-compact'),
            countStyle: Boolean(chip.querySelector('.ui-control-count')),
            selectedFilters: controls.querySelectorAll('[aria-pressed=true]').length,
            total: [...controls.querySelectorAll('.ui-control-count')].reduce((sum, count) => sum + Number(count.textContent), 0),
            shown: results.querySelectorAll('.smith-cell').length
        };
    } + ')()');
    assert.ok(panels.separate && panels.aligned && panels.surfaces && panels.chipStyle && panels.countStyle);
    assert.equal(panels.selectedFilters, 0);
    assert.equal(panels.total, panels.shown);
    const desktopHeadings = await names(send, '#smith-grid .ui-catalog-section-heading');
    assert.ok(desktopHeadings.includes('Act 1') && desktopHeadings.includes('Act 2'));
    assert.deepEqual(desktopHeadings, await names(send, '#m-smith-browse-content .ui-catalog-section-heading'));
    assert.equal(await evaluate(send, "document.querySelectorAll('#smith-grid > section > .smith-grid').length"), desktopHeadings.length);
    const initialItem = await evaluate(send, "document.querySelector('#smith-item-name').textContent");

    const input = '#smith-search-input';
    const captions = '.smith-cell-name';
    await search(send, input, '  COPPER  ');
    const matches = await names(send, captions);
    assert.ok(matches.includes('Copper Sword') && matches.includes('Copper Bar'));
    assert.ok(matches.every(name => name.toLowerCase().includes('copper')));
    assert.equal(await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery] .ui-control-count').textContent"), '1');
    await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').click()");
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    assert.deepEqual(await names(send, '#smith-grid .ui-catalog-section-heading'), await names(send, '#m-smith-browse-content .ui-catalog-section-heading'));
    assert.equal((await names(send, '#smith-grid .ui-catalog-section-heading')).length, 1);
    assert.equal(await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').getAttribute('aria-pressed')"), 'true');
    assert.equal(await evaluate(send, "document.querySelector('.smith-cell').getBoundingClientRect().left === document.querySelector('.smith-grid').getBoundingClientRect().left"), true);
    assert.equal(await evaluate(send, "document.querySelector('#smith-item-name').textContent"), initialItem);
    await evaluate(send, "document.querySelector('.smith-tab[data-category=act1]').click()");
    assert.deepEqual(await names(send, captions), matches);
    assert.equal(await evaluate(send, "document.querySelectorAll('.smith-tab[aria-pressed=true]').length"), 2);
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('a')"), 'sm-a1');
    await evaluate(send, "document.querySelector('.smith-tab[data-category=act1]').click()");
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    await search(send, input, 'bar');
    assert.ok((await names(send, captions)).includes('Tin Bar'));
    await search(send, input, 'copper');
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    await evaluate(send, "document.querySelector('.smith-tab[aria-pressed=true]').click()");
    assert.deepEqual(await names(send, captions), matches);
    await search(send, input, '\u043c\u0435\u0434\u043d\u044b\u0439 \u0441\u043b\u0438\u0442\u043e\u043a');
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    await evaluate(send, "document.querySelector('.smith-cell').click()");
    assert.equal(await evaluate(send, "document.querySelector('#smith-item-name').textContent"), 'Copper Bar');
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('a')"), null);
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('i')"), 'cbr');
    await search(send, input, 'no matching smith item 123456');
    assert.deepEqual(await names(send, captions), []);
    assert.deepEqual(await names(send, '#smith-grid .ui-catalog-section-heading'), []);
    assert.equal(await evaluate(send, "document.querySelector('#smith-search-empty').classList.contains('shell-hidden')"), false);
    assert.equal(await evaluate(send, "[...document.querySelectorAll('.smith-tab .ui-control-count')].every(count => count.textContent === '0')"), true);
    await search(send, input, '');
    assert.ok((await names(send, captions)).includes('Tin Bar'));
    assert.equal(await evaluate(send, "document.querySelector('#smith-search-empty').classList.contains('shell-hidden')"), true);

    await search(send, input, 'copper');
    await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').click()");
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    const reset = await evaluate(send, '(' + function resetFilters() {
        const button = document.querySelector('#smith-reset-catalog');
        const sharedStyle = button.matches('.ui-button-text.ui-contextual-link[data-contextual-link=plain]');
        button.click();
        return {
            sharedStyle,
            last: button.parentElement.lastElementChild === button,
            values: ['smith-search-input', 'm-smith-search-input'].map(id => document.getElementById(id).value),
            selectedFilters: document.querySelectorAll('.smith-tab[aria-pressed=true]').length,
            total: [...document.querySelectorAll('.smith-tab .ui-control-count')].reduce((sum, count) => sum + Number(count.textContent), 0),
            visible: document.querySelectorAll('.smith-cell').length,
            selectedItem: document.querySelector('#smith-item-name').textContent
        };
    } + ')()');
    assert.ok(reset.sharedStyle && reset.last);
    assert.deepEqual(reset.values, ['', '']);
    assert.equal(reset.selectedFilters, 0);
    assert.equal(reset.visible, reset.total);
    assert.equal(reset.selectedItem, 'Copper Bar');
    assert.ok((await names(send, captions)).includes('Copper Sword'));
    await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').click()");
    assert.equal(await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').getAttribute('aria-pressed')"), 'true');
    assert.ok((await names(send, captions)).includes('Tin Bar'));
    assert.ok(!(await names(send, captions)).includes('Copper Sword'));
    await evaluate(send, "document.querySelector('.smith-tab[data-category=smeltery]').click()");
    assert.equal((await names(send, captions)).length, reset.total);
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('a')"), null);
    await evaluate(send, "document.querySelector('.smith-tab[data-category=act1]').click(); document.querySelector('.smith-tab[data-category=smeltery]').click()");
    await send('Page.reload', {});
    await until(() => evaluate(send, "document.querySelectorAll('.smith-tab[aria-pressed=true]').length === 2"), 'saved multiple filters');
    assert.ok((await names(send, captions)).includes('Copper Bar'));
    assert.ok((await names(send, captions)).includes('Copper Sword'));
    assert.equal(await evaluate(send, "document.querySelector('#smith-item-name').textContent"), 'Copper Bar');
    await evaluate(send, "document.querySelector('#smith-reset-catalog').click()");
    assert.equal((await names(send, captions)).length, reset.total);
});

test('desktop catalog pages share the same edges and menu spacing without an outer scrollbar', { timeout: 60000 }, async t => {
    const send = await startSmith(t, 1800);
    const origin = await evaluate(send, 'location.origin');
    const pages = [
        { path: '/smith', content: '.smith-content-center', end: '.smith-sidebar-right' },
        { path: '/items', content: '.catalog-desktop-layout', end: '.catalog-desktop-layout' },
        { path: '/cards', content: '.cards-desktop .cards-catalog-column', end: '.cards-desktop .drop-panel' },
        { path: '/', content: '.about-view .about-shell', end: '.about-view .about-shell' }
    ];
    for (const [width, height] of [[1800, 900], [1150, 600]]) {
        await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
        const measurements = [];
        for (const page of pages) {
            await send('Page.navigate', { url: origin + page.path });
            await until(() => evaluate(send, `Boolean(document.querySelector(${encodeProtocol(page.content)})?.getBoundingClientRect().width)`), 'desktop layout on ' + page.path);
            const measurement = await evaluate(send, '(' + function bounds(leftSelector, rightSelector) {
                const doc = document.documentElement;
                const left = document.querySelector(leftSelector);
                const field = left.querySelector('.global-search-field');
                const heading = left.querySelector('.ui-catalog-section-heading');
                const grid = left.querySelector('.smith-grid, .thumb-grid');
                const input = field?.querySelector('input');
                const icon = field?.querySelector('svg[aria-hidden="true"]');
                const fieldRect = field?.getBoundingClientRect();
                const iconRect = icon?.getBoundingClientRect();
                const inputRect = input?.getBoundingClientRect();
                const styles = element => {
                    const css = getComputedStyle(element);
                    return [css.backgroundColor, css.color, css.borderTop, css.borderRadius, css.padding, css.fontSize, css.lineHeight];
                };
                return {
                    left: document.querySelector(leftSelector).getBoundingClientRect().left,
                    right: document.querySelector(rightSelector).getBoundingClientRect().right,
                    top: document.querySelector(leftSelector).getBoundingClientRect().top,
                    rightTop: document.querySelector(rightSelector).getBoundingClientRect().top,
                    headerBottom: document.querySelector('#shell-shared-header').getBoundingClientRect().bottom,
                    expectedGap: parseFloat(getComputedStyle(doc).getPropertyValue('--app-layout-top-padding')),
                    rootWidth: doc.clientWidth,
                    viewport: window.innerWidth,
                    overflow: doc.scrollHeight - doc.clientHeight,
                    scrollStyle: getComputedStyle(doc).overflowY,
                    scrollbarWidth: getComputedStyle(doc).scrollbarWidth,
                    gridGap: grid ? [getComputedStyle(grid).columnGap, getComputedStyle(grid).rowGap] : null,
                    categoryHeading: heading ? {
                        style: styles(heading),
                        letterSpacing: getComputedStyle(heading).letterSpacing,
                        textTransform: getComputedStyle(heading).textTransform,
                        actualGap: heading.parentElement.nextElementSibling.getBoundingClientRect().top - heading.parentElement.getBoundingClientRect().bottom
                    } : null,
                    search: field && input && icon ? {
                        top: fieldRect.top - left.getBoundingClientRect().top,
                        left: fieldRect.left - left.getBoundingClientRect().left,
                        height: fieldRect.height,
                        fieldStyle: styles(field),
                        inputStyle: styles(input),
                        iconSize: [iconRect.width, iconRect.height],
                        iconColor: getComputedStyle(icon).color,
                        inputInset: inputRect.left - fieldRect.left
                    } : null
                };
            } + ')(' + encodeProtocol(page.content) + ',' + encodeProtocol(page.end) + ')');
            measurements.push({ path: page.path, ...measurement });
            if (page.path === '/items') {
                await until(() => evaluate(send, "Boolean(document.querySelector('[data-catalog-item]'))"), 'catalog entries loaded');
                await evaluate(send, "document.querySelector('[data-catalog-item]').click()");
                await until(() => evaluate(send, "document.querySelector('.catalog-desktop-details').getBoundingClientRect().width > 0"), 'catalog details opened');
                assert.equal(await evaluate(send, "document.querySelector('.catalog-desktop-details').getBoundingClientRect().top"), measurement.top);
            }
            if (page.path === '/cards') {
                assert.equal(await evaluate(send, "document.querySelector('.cards-desktop .card-panel').getBoundingClientRect().top"), measurement.top);
            }
            if (page.path === '/') {
                await evaluate(send, 'window.scrollTo(0, 100)');
                await until(() => evaluate(send, 'window.scrollY > 0'), 'homepage document still scrolls');
            }
        }
        const reference = measurements[0];
        const cardsHeading = measurements.find(row => row.path === '/cards').categoryHeading;
        assert.ok(cardsHeading);
        const { actualGap: cardsGroupGap, ...cardsHeadingStyle } = cardsHeading;
        const { actualGap: smithGroupGap, ...smithHeadingStyle } = reference.categoryHeading;
        assert.equal(cardsGroupGap, 16);
        assert.equal(smithGroupGap, 24);
        assert.deepEqual(smithHeadingStyle, cardsHeadingStyle, 'desktop smith category headings match cards');
        assert.deepEqual(reference.gridGap, ['8px', '12px']);
        assert.deepEqual(measurements.find(row => row.path === '/cards').gridGap, ['7px', '7px']);
        for (const measurement of measurements) {
            assert.equal(measurement.rootWidth, measurement.viewport, 'document scrollbar reserves width on ' + measurement.path);
            assert.equal(measurement.scrollbarWidth, 'none', 'visible outer scrollbar on ' + measurement.path);
            assert.equal(measurement.rootWidth, reference.rootWidth, `root width at ${width}: ${measurements.map(row => row.path + ' ' + Object.entries(row).join(';')).join(' | ')}`);
            assert.equal(measurement.left, reference.left, 'left edge at ' + width + ' on ' + measurement.path);
            assert.equal(measurement.right, reference.right, 'right edge at ' + width + ' on ' + measurement.path);
            assert.equal(measurement.top - measurement.headerBottom, measurement.expectedGap, 'top gap at ' + width + ': ' + measurements.map(row => row.path + ' ' + (row.top - row.headerBottom)).join(', '));
            assert.equal(measurement.rightTop, measurement.top, 'panel top alignment on ' + measurement.path);
            if (measurement.path !== '/') {
                assert.ok(measurement.search?.iconSize.every(size => size > 0), 'missing search icon on ' + measurement.path);
                assert.deepEqual(measurement.search, measurements.find(row => row.path === '/items').search, 'search field appearance on ' + measurement.path);
            }
            assert.notEqual(measurement.scrollStyle, 'scroll', 'forced document scrollbar on ' + measurement.path);
            if (measurement.path !== '/') assert.ok(measurement.overflow <= 1, 'outer scrolling on ' + measurement.path + ': ' + measurement.overflow);
            else assert.ok(measurement.overflow > 0, 'homepage must remain scrollable');
        }
    }
});

test('smith desktop columns scroll independently without moving the page', { timeout: 30000 }, async t => {
    const send = await startSmith(t, 1440, '?i=csw');
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 420, deviceScaleFactor: 1, mobile: false });
    const scrollState = () => evaluate(send, '(' + function measureScroll() {
        const left = document.querySelector('.smith-results-panel');
        const right = document.querySelector('.smith-sidebar-right');
        const controls = document.querySelector('.smith-catalog-controls');
        const position = panel => {
            const rect = panel.getBoundingClientRect();
            return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
        };
        return {
            left: left.scrollTop,
            right: right.scrollTop,
            leftMax: left.scrollHeight - left.clientHeight,
            rightMax: right.scrollHeight - right.clientHeight,
            page: window.scrollY,
            pageMax: document.documentElement.scrollHeight - window.innerHeight,
            leftPoint: position(left),
            rightPoint: position(right),
            controlsPoint: position(controls),
            controlsTop: controls.getBoundingClientRect().top,
            controlsBottom: controls.getBoundingClientRect().bottom,
            columnOffset: document.querySelector('.smith-content-center').scrollTop,
            rootOverflow: getComputedStyle(document.documentElement).overflowY,
            scrollbars: [left, right].map(panel => getComputedStyle(panel).scrollbarWidth)
        };
    } + ')()');
    const initial = await until(async () => {
        const state = await scrollState();
        return state.leftMax > 0 && state.rightMax > 0 ? state : null;
    }, 'both smith columns scroll independently');
    assert.equal(initial.pageMax, 0);
    assert.equal(initial.rootOverflow, 'auto');
    assert.deepEqual(initial.scrollbars, ['none', 'none']);
    const wheel = (point, deltaY) => send('Input.dispatchMouseEvent', { type: 'mouseWheel', ...point, deltaX: 0, deltaY });
    await wheel(initial.leftPoint, 200);
    const scrolledLeft = await until(async () => {
        const state = await scrollState();
        return state.left >= Math.min(200, state.leftMax) ? state : null;
    }, 'left column wheel');
    assert.equal(scrolledLeft.right, 0);
    assert.equal(scrolledLeft.page, 0);
    assert.equal(scrolledLeft.controlsTop, initial.controlsTop);
    assert.equal(scrolledLeft.controlsBottom, initial.controlsBottom);
    assert.equal(scrolledLeft.columnOffset, 0);
    await wheel(initial.controlsPoint, 300);
    await wheel(initial.rightPoint, 150);
    const scrolledRight = await until(async () => {
        const state = await scrollState();
        return state.right >= Math.min(150, state.rightMax) ? state : null;
    }, 'right column wheel');
    assert.equal(scrolledRight.left, scrolledLeft.left);
    assert.equal(scrolledRight.page, 0);
    await wheel(initial.leftPoint, 100000);
    const leftEnd = await until(async () => {
        const state = await scrollState();
        return state.left === state.leftMax ? state : null;
    }, 'left column scroll boundary');
    await wheel(initial.leftPoint, 300);
    await wheel(initial.rightPoint, 100000);
    const rightEnd = await until(async () => {
        const state = await scrollState();
        return state.right === state.rightMax ? state : null;
    }, 'right column scroll boundary');
    assert.equal(rightEnd.left, leftEnd.left);
    assert.equal(rightEnd.page, 0);
    assert.equal(rightEnd.controlsTop, initial.controlsTop);
    assert.equal(rightEnd.controlsBottom, initial.controlsBottom);
    assert.equal(rightEnd.columnOffset, 0);
});

test('smith mobile search filters all browse sections and keeps item captions at 0.95rem', { timeout: 30000 }, async t => {
    const send = await startSmith(t, 390);
    assert.equal(await evaluate(send, "getComputedStyle(document.querySelector('.smith-mobile-root')).display"), 'flex');
    await until(() => evaluate(send, '(' + function browseReady() {
        const wrap = document.querySelector('.smith-mobile-panel-wrap');
        return wrap.clientWidth > 0 && Math.abs(wrap.scrollLeft) < 1 &&
            document.querySelector('.smith-mobile-tab.active').dataset.tab === 'browse';
    } + ')()'), 'mobile browse panel settled');
    assert.deepEqual(await evaluate(send, "[...document.querySelectorAll('.smith-mobile-tab')].map(button => button.dataset.tab)"), ['browse', 'item']);
    assert.deepEqual(await evaluate(send, "[...document.querySelectorAll('.smith-mobile-panel')].map(panel => panel.dataset.panel)"), ['browse', 'item']);
    const input = '#m-smith-search-input';
    const captions = '.smith-mobile-cell-name';
    const sticky = await evaluate(send, '(' + function checkStickySearch() {
        const panel = document.querySelector('.smith-mobile-browse-panel');
        const field = document.querySelector('.smith-mobile-panel .ui-mobile-browse-search');
        const top = field.getBoundingClientRect().top;
        panel.scrollTop = 300;
        const pinned = panel.scrollTop > 0 && Math.abs(field.getBoundingClientRect().top - top) < 1;
        panel.scrollTop = 0;
        return pinned;
    } + ')()');
    assert.equal(sticky, true);
    await search(send, input, 'Copper Bar');
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    await evaluate(send, "document.querySelector('#m-smith-filter-trigger').click()");
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet').getAttribute('aria-label')"), 'Filters');
    assert.deepEqual(await evaluate(send, "[document.querySelector('.ui-action-sheet').getBoundingClientRect().left, document.querySelector('.ui-action-sheet').getBoundingClientRect().right]"), [0, 390]);
    await evaluate(send, "document.querySelector('.ui-action-sheet [data-category=act1]').click()");
    assert.deepEqual(await names(send, captions), []);
    await evaluate(send, "document.querySelector('.ui-action-sheet [data-category=smeltery]').click()");
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    assert.equal(await evaluate(send, "document.querySelectorAll('.ui-action-sheet [aria-pressed=true]').length"), 2);
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-filter-count').textContent"), '2');
    await evaluate(send, "document.querySelector('.ui-action-sheet .ui-action-sheet-reset').click()");
    assert.equal(await evaluate(send, "document.querySelectorAll('.ui-action-sheet [aria-pressed=true]').length"), 0);
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-search-input').value"), '');
    assert.ok((await names(send, captions)).length > 1);
    await evaluate(send, "document.querySelector('.ui-action-sheet-footer button').click()");
    await search(send, input, 'Copper Bar');
    assert.deepEqual(await names(send, captions), ['Copper Bar']);
    assert.equal(await evaluate(send, "Math.round(parseFloat(getComputedStyle(document.querySelector('.smith-mobile-cell-name')).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize) * 100)"), 95);
    await search(send, input, 'no matching smith item 123456');
    assert.deepEqual(await names(send, captions), []);
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-browse-content .smith-empty-state').textContent"), 'No items found');
    await search(send, input, 'Copper Bar');
    await evaluate(send, "document.querySelector('.smith-mobile-cell').click()");
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-item-name').textContent"), 'Copper Bar');
    await until(() => evaluate(send, '(' + function detailsReady() {
        const wrap = document.querySelector('.smith-mobile-panel-wrap');
        return Math.abs(wrap.scrollLeft - wrap.clientWidth) < 1 && document.querySelector('.smith-mobile-tab.active').dataset.tab === 'item';
    } + ')()'), 'selected item panel settled');
    await evaluate(send, "document.querySelector('.smith-mobile-tab[data-tab=browse]').click()");
    await until(() => evaluate(send, "Math.abs(document.querySelector('.smith-mobile-panel-wrap').scrollLeft) < 1 && document.querySelector('.smith-mobile-tab.active').dataset.tab === 'browse'"), 'returned to left browse panel');
    await evaluate(send, "document.querySelector('.smith-mobile-panel-wrap').scrollLeft = document.querySelector('.smith-mobile-panel-wrap').clientWidth");
    await until(() => evaluate(send, "document.querySelector('.smith-mobile-tab.active').dataset.tab === 'item' && new URLSearchParams(location.search).get('t') === 'i'"), 'rightward swipe selects item');
    await evaluate(send, "document.querySelector('.smith-mobile-panel-wrap').scrollLeft = 0");
    await until(() => evaluate(send, "document.querySelector('.smith-mobile-tab.active').dataset.tab === 'browse'"), 'leftward swipe selects browse');
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-search-input').value"), 'Copper Bar');
    await search(send, input, '');
    assert.ok((await names(send, captions)).length > 1);
});

test('smith desktop calculation settings expand, recalculate and reset using shared disclosure controls', { timeout: 30000 }, async t => {
    const send = await startSmith(t, 1440, '?a=sm&i=cbr');
    const speed = '#smith-smeltery-speed-input';
    assert.equal(await evaluate(send, "document.querySelector('#smith-item-name').textContent"), 'Copper Bar');
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-details').matches('details.ui-disclosure.ui-disclosure-plain:not([open])')"), true);
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-details summary').textContent.trim().includes('Configure calculation')"), true);
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-status').textContent"), 'Base calculation');
    await evaluate(send, "document.querySelector('#smith-calculation-details summary').click()");
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-details').open"), true);
    assert.equal(await evaluate(send, "getComputedStyle(document.querySelector('#smith-smeltery-speed-input')).backgroundColor"), await evaluate(send, "getComputedStyle(document.querySelector('#smith-smeltery-gemshop-input')).backgroundColor"));
    await search(send, speed, '100');
    assert.equal(await evaluate(send, "document.querySelector('#smith-stats-table tr:last-child td:last-child').textContent"), '5s');
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-status').textContent"), 'Personalized calculation');
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('s')"), '100');
    await search(send, '#smith-smeltery-gemshop-input', '1');
    await search(send, '#smith-smeltery-multicraft-input', '1');
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('gs')"), '1');
    assert.equal(await evaluate(send, "new URLSearchParams(location.search).get('mc')"), '1');
    await evaluate(send, "document.querySelector('#smith-reset-calculation').click()");
    assert.equal(await evaluate(send, "document.querySelector('#smith-stats-table tr:last-child td:last-child').textContent"), '10s');
    assert.equal(await evaluate(send, "document.querySelector('#smith-reset-calculation').hidden"), true);
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-status').textContent"), 'Base calculation');
    await evaluate(send, "document.querySelector('#smith-smeltery-calc-toggle').click()");
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.shell-text-popover #smith-smeltery-calc-content'))"), true);
    assert.equal(await evaluate(send, "document.querySelector('.shell-text-popover .popover-header .shell-popover-title').textContent"), 'Smeltery Speed Calculator');
    assert.equal(await evaluate(send, "new Set([...document.querySelectorAll('#smith-smeltery-calc-content :is(input, select)')].map(field => getComputedStyle(field).backgroundColor)).size"), 1);
    const calculatorClose = await evaluate(send, `(() => {
        const button = document.querySelector('.shell-text-popover .ui-overlay-close');
        const { width, height, x, y } = button.getBoundingClientRect();
        return { width, height, x: x + width / 2, y: y + height / 2 };
    })()`);
    assert.equal(calculatorClose.width, calculatorClose.height);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: calculatorClose.x, y: calculatorClose.y });
    assert.equal(await evaluate(send, "(() => { const { width, height } = document.querySelector('.shell-text-popover .ui-overlay-close').getBoundingClientRect(); return width === height; })()"), true);
    assert.ok(await evaluate(send, "Math.abs(parseFloat(getComputedStyle(document.querySelector('#smith-smeltery-calc-content .ui-popover-description')).fontSize) / parseFloat(getComputedStyle(document.documentElement).fontSize) - 0.95) < 0.001"));
    const localeUrl = await evaluate(send, "performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname === '/i18n/locale.js').name");
    await send('Runtime.evaluate', {
        expression: `import(${encodeProtocol(localeUrl)}).then(locale => locale.setLocale('ru'))`,
        awaitPromise: true
    });
    assert.deepEqual(await names(send, '#smith-stats-table td'), [expectedRu.layoutbrowsertest1, expectedRu.layoutbrowsertest2, expectedRu.layoutbrowsertest3, expectedRu.layoutbrowsertest2]);
    assert.deepEqual(await evaluate(send, "[...document.querySelectorAll('#smith-smeltery-calc-content input')].map(field => field.placeholder)"), [expectedRu.layoutbrowsertest4, expectedRu.layoutbrowsertest5, expectedRu.layoutbrowsertest6]);
    await send('Runtime.evaluate', {
        expression: `import(${encodeProtocol(localeUrl)}).then(locale => locale.setLocale('en'))`,
        awaitPromise: true
    });
    assert.deepEqual(await names(send, '#smith-stats-table td'), ['Base Time', '10s', 'Effective Time', '10s']);
    await evaluate(send, "document.querySelector('#smith-calculation-details summary').click()");
    assert.equal(await evaluate(send, "document.querySelector('#smith-calculation-details').open"), false);
    await until(() => evaluate(send, "!Boolean(document.querySelector('.shell-text-popover #smith-smeltery-calc-content'))"), 'desktop calculator dismissed');
    await evaluate(send, "document.querySelector('#smith-reset-catalog').click()");
    await search(send, '#smith-search-input', 'Copper Sword');
    await evaluate(send, "document.querySelector('.smith-cell').click()");
    await evaluate(send, "document.querySelector('#smith-calculation-details summary').click()");
    assert.equal(await evaluate(send, "document.querySelector('#smith-smeltery-speed-field').classList.contains('shell-hidden')"), true);
    assert.equal(await evaluate(send, "document.querySelector('#smith-smeltery-multicraft-field').classList.contains('shell-hidden')"), false);
    const badgeFonts = await evaluate(send, '(' + function inspectBadges() {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        return ['#smith-recipe-list', '#m-smith-recipe-list'].map(selector => {
            const badge = document.querySelector(selector + ' .smith-subrecipe-badge');
            return [badge, ...badge.children].map(element => Math.round(parseFloat(getComputedStyle(element).fontSize) / rem * 100) / 100);
        });
    } + ')()');
    assert.deepEqual(badgeFonts, [[0.95, 0.95, 0.95, 0.95], [0.95, 0.95, 0.95, 0.95]]);
    const arrow = await evaluate(send, '(' + function inspectArrow() {
        function geometry() {
            const arrow = document.querySelector('#smith-recipe-list .smith-subrecipe-badge-chevron');
            const rect = arrow.getBoundingClientRect();
            return {
                bounds: [rect.x, rect.y, rect.width, rect.height],
                shape: getComputedStyle(arrow).clipPath,
                origin: getComputedStyle(arrow).transformOrigin,
                collapsed: arrow.classList.contains('collapsed')
            };
        }
        const before = geometry();
        document.querySelector('#smith-recipe-list .smith-subrecipe-badge').click();
        const after = geometry();
        return { before, after };
    } + ')()');
    assert.equal(arrow.before.collapsed, true);
    assert.equal(arrow.after.collapsed, false);
    assert.deepEqual(arrow.before.bounds, arrow.after.bounds);
    assert.equal(arrow.before.shape, 'polygon(0px 0px, 100% 0px, 50% 100%)');
    assert.equal(arrow.before.shape, arrow.after.shape);
    assert.equal(arrow.before.origin, arrow.after.origin);
});

test('smith mobile calculation settings use the shared action sheet and preserve the speed calculator', { timeout: 30000 }, async t => {
    const send = await startSmith(t, 480, '?a=sm&i=cbr&t=i');
    await until(() => evaluate(send, "document.querySelector('.smith-mobile-tab.active')?.dataset.tab === 'item' && document.querySelector('#m-smith-item-name')?.textContent === 'Copper Bar'"), 'smeltery item selected');
    const input = '#m-smith-smeltery-speed-input';
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-calculation-storage').hidden"), true);
    await evaluate(send, "document.querySelector('#m-smith-calculation-trigger').click()");
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet').getAttribute('aria-label')"), 'Configure calculation');
    assert.deepEqual(await evaluate(send, "[document.querySelector('.ui-action-sheet').getBoundingClientRect().left, document.querySelector('.ui-action-sheet').getBoundingClientRect().right]"), [0, 480]);
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet').getAttribute('aria-modal')"), 'true');
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.ui-action-sheet #m-smith-smeltery-speed-input'))"), true);
    assert.equal(await evaluate(send, "getComputedStyle(document.querySelector('#m-smith-smeltery-speed-input')).backgroundColor"), await evaluate(send, "getComputedStyle(document.querySelector('#m-smith-smeltery-gemshop-input')).backgroundColor"));
    await search(send, input, '100');
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-stats-table tr:last-child td:last-child').textContent"), '5s');
    await evaluate(send, "document.querySelector('#m-smith-calculation-show').click()");
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.ui-action-sheet'))"), false);
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-calculation-status').textContent"), 'Personalized calculation');
    await evaluate(send, "document.querySelector('#m-smith-calculation-trigger').click()");
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-smeltery-speed-input').value"), '100');
    await evaluate(send, "document.querySelector('.ui-action-sheet .ui-action-sheet-reset').click()");
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-smeltery-speed-input').value"), '');
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-stats-table tr:last-child td:last-child').textContent"), '10s');
    await evaluate(send, "window.smithCalculationSheet = document.querySelector('.ui-action-sheet')");
    await evaluate(send, "document.querySelector('#m-smith-smeltery-calc-toggle').click()");
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet') === window.smithCalculationSheet"), true);
    assert.equal(await evaluate(send, "document.querySelectorAll('.mobile-drawer.open').length"), 1);
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet').getAttribute('aria-label')"), 'Smeltery Speed Calculator');
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-calculation-content').hidden && document.querySelector('.ui-action-sheet .ui-action-sheet-reset').hidden"), true);
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.mobile-drawer.open #smith-smeltery-calc-content'))"), true);
    assert.ok(await evaluate(send, `(() => {
        const back = document.querySelector('.ui-action-sheet-back');
        const title = document.querySelector('.ui-action-sheet .shell-popover-title');
        const close = document.querySelector('.ui-action-sheet .ui-overlay-close');
        const bounds = back.getBoundingClientRect();
        return document.activeElement === back && bounds.width >= 34 &&
            bounds.right < title.getBoundingClientRect().left &&
            title.getBoundingClientRect().right < close.getBoundingClientRect().left;
    })()`));
    await evaluate(send, "document.querySelector('.ui-action-sheet-back').click()");
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet') === window.smithCalculationSheet && !document.querySelector('#m-smith-calculation-content').hidden && document.activeElement.id === 'm-smith-smeltery-calc-toggle'"), true);
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet').getAttribute('aria-label')"), 'Configure calculation');
    await evaluate(send, "document.querySelector('#m-smith-smeltery-calc-toggle').click()");
    await evaluate(send, "document.querySelector('.ui-action-sheet .ui-overlay-close').click()");
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.ui-action-sheet'))"), false);
    assert.equal(await evaluate(send, "document.querySelector('#smith-smeltery-calc-storage').contains(document.querySelector('#smith-smeltery-calc-content'))"), true);
    await evaluate(send, "document.querySelector('#m-smith-calculation-trigger').click()");
    await evaluate(send, "window.smithCalculationSheet = document.querySelector('.ui-action-sheet')");
    await evaluate(send, "document.querySelector('#m-smith-smeltery-calc-toggle').click()");
    assert.equal(await evaluate(send, "new Set([...document.querySelectorAll('#smith-smeltery-calc-content :is(input, select)')].map(field => getComputedStyle(field).backgroundColor)).size"), 1);
    assert.equal(await evaluate(send, "document.querySelector('#smith-smeltery-calc-apply').parentElement.matches('.ui-action-sheet-footer')"), true);
    assert.deepEqual(await evaluate(send, `(() => {
        const calculate = getComputedStyle(document.querySelector('#smith-smeltery-calc-apply'));
        const showRecipe = getComputedStyle(document.querySelector('#m-smith-calculation-show'));
        return [calculate.backgroundColor, calculate.color, calculate.borderRadius].map((value, index) => value === [showRecipe.backgroundColor, showRecipe.color, showRecipe.borderRadius][index]);
    })()`), [true, true, true]);
    await search(send, '#smith-smeltery-calc-seconds-input', '5');
    await evaluate(send, "document.querySelector('#smith-smeltery-calc-apply').click()");
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.mobile-drawer.open #smith-smeltery-calc-content'))"), false);
    assert.equal(await evaluate(send, "document.querySelector('.ui-action-sheet') === window.smithCalculationSheet && !document.querySelector('#m-smith-calculation-content').hidden"), true);
    assert.equal(await evaluate(send, "Boolean(document.querySelector('.ui-action-sheet #m-smith-smeltery-speed-input'))"), true);
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-smeltery-speed-input').value"), '100');
    await evaluate(send, "document.querySelector('#m-smith-calculation-show').click()");
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-stats-table tr:last-child td:last-child').textContent"), '5s');
    assert.equal(await evaluate(send, "document.querySelector('#m-smith-calculation-trigger').getAttribute('aria-expanded')"), 'false');
});
