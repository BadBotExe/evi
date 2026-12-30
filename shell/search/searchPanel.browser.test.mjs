import { expectedRu } from '../../i18n/fixtures-ru.js';
import { readBrowserTestAsset, siteRoot } from '../../scripts/browserTestAssets.js';
import { runBrowserHarness as runHarnessPage } from '../../scripts/browserTestRuntime.js';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { extname, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const types = new Map([
    ['.html', 'text/html'], ['.js', 'text/javascript'], ['.mjs', 'text/javascript'],
    ['.css', 'text/css'], ['.json', 'application/json'], ['.svg', 'image/svg+xml'],
    ['.webp', 'image/webp'], ['.png', 'image/png']
]);

const harness = String.raw`
<!doctype html><meta charset="utf-8"><body data-result="pending">
<script type="module">
const check = (condition, label) => { if (!condition) throw new Error(label); };
async function until(get, stage = 'search') {
    for (let attempt = 0; attempt < 120; attempt++) {
        const value = get();
        if (value) return value;
        await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error('Timed out waiting for ' + stage);
}
function loadedModule(view, path) {
    const resource = view.performance.getEntriesByType('resource').find(entry => new URL(entry.name).pathname === path);
    if (!resource) throw new Error('Missing module ' + path);
    return view.eval("import('" + resource.name + "')");
}

async function run(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = width <= 600 ? '/?search-test=1' : '/smith?search-test=1';
    document.body.append(frame);
    const view = frame.contentWindow;
    const doc = await until(() => frame.contentDocument?.querySelector('[data-global-search]')?.ownerDocument);
    const trigger = await until(() => [...doc.querySelectorAll('[data-global-search]')]
        .find(button => button.getClientRects().length && view.getComputedStyle(button).visibility === 'visible'), 'header trigger at ' + width);
    const panel = () => doc.querySelector('.global-search-overlay');
    const active = () => doc.querySelector('.global-search-result[data-active]');
    const allRows = () => [...doc.querySelectorAll('.global-search-result')];
    const key = (element, value) => element.dispatchEvent(new view.KeyboardEvent('keydown', {
        key: value, bubbles: true, cancelable: true
    }));
    const search = (input, value) => {
        input.value = value;
        input.dispatchEvent(new view.Event('input', { bubbles: true }));
    };
    check(!view.performance.getEntriesByType('resource').some(entry => new URL(entry.name).pathname === '/shell/search/manifest.json'), 'index was eager');
    if (width <= 600) {
        const realFetch = view.fetch.bind(view);
        let failed = false;
        view.fetch = (url, options) => {
            if (!failed && new URL(url, view.location.href).pathname.endsWith('/search/manifest.json')) {
                failed = true;
                return Promise.reject(new Error('test load error'));
            }
            return realFetch(url, options);
        };
    }
    trigger.click();
    const input = await until(() => panel()?.querySelector('input'), 'search field at ' + width);
    check(doc.activeElement === input, 'search input did not receive focus');
    check(panel().getAttribute('aria-modal') === 'true', 'search is not modal');
    const mobile = width <= 600;
    check(panel().classList.contains('ui-overlay-fullscreen') === mobile, 'wrong responsive presentation');
    const field = input.closest('.global-search-field');
    check(field.querySelector('svg[aria-hidden="true"]'), 'search overlay field lacks its icon');
    const escapeHint = field.querySelector('.global-search-escape');
    check(escapeHint.textContent === 'Esc' && (view.getComputedStyle(escapeHint).display === 'none') === mobile,
        'search overlay Escape hint does not match the layout');
    const heading = panel().querySelector('.global-search-heading');
    check((view.getComputedStyle(heading).display === 'none') === mobile, 'wrong heading visibility');
    if (mobile) {
        const retry = await until(() => {
            const button = panel().querySelector('.global-search-status button');
            return !button.hidden && button;
        }, 'mobile search retry');
        retry.click();
    }
    search(input, 'fIsHiNg');
    await until(active, 'initial results at ' + width);
    check(active().getAttribute('href') === '/#fi', 'expected exact guide from the real index');
    check(active().querySelector('.global-search-name')?.textContent === 'Fishing' &&
        !active().querySelector('mark'), 'result name is not plain text');
    check(view.getComputedStyle(active(), '::after').content === 'none', 'result still has a decorative arrow');
    const category = panel().querySelector('.global-search-category');
    check(view.getComputedStyle(category).color === view.getComputedStyle(input).color, 'low-contrast category label');
    check(panel().querySelectorAll('.global-search-group').length > 1, 'expected dynamic groups');
    check(allRows().every(row => row.getAttribute('href').startsWith('/')), 'missing real destinations');
    await until(() => active().querySelector('svg, img'), 'result artwork at ' + width);
    if (mobile) {
        check(active().getBoundingClientRect().height >= 44, 'mobile target is too short');
        check(Math.abs(panel().getBoundingClientRect().height - view.innerHeight) < 3, 'panel is not full-height');
    } else {
        const bounds = panel().getBoundingClientRect();
        check(Math.abs(bounds.left - (view.innerWidth - bounds.width) / 2) < 2, 'panel is not centered');
    }
    key(input, 'ArrowDown');
    check(active() === allRows()[1], 'ArrowDown did not move selection');
    key(input, 'ArrowUp');
    check(active() === allRows()[0], 'ArrowUp did not restore selection');

    const locale = await loadedModule(view, '/i18n/locale.js');
    locale.setLocale('ru');
    check(active().textContent.includes('${expectedRu.searchPanelbrowsertest1}'), 'open panel did not update language');
    search(input, '${expectedRu.searchPanelbrowsertest2}');
    const names = allRows().map(row => row.querySelector('.global-search-name'));
    check(names.some(name => name.textContent.includes('${expectedRu.searchPanelbrowsertest3}') && !name.querySelector('mark')),
        'Russian ${expectedRu.searchPanelbrowsertest4} did not match a plain-text result');
    search(input, 'zzzzqxxxxx');
    check(!allRows().length && !panel().querySelector('.global-search-status').hidden, 'empty state missing');
    key(input, 'Escape');
    check(!panel() && doc.activeElement === trigger, 'Escape did not restore focus');
    if (!mobile) {
        trigger.click();
        const reopened = await until(() => panel()?.querySelector('input'), 'reopened desktop search');
        search(reopened, 'fishing');
        await until(active, 'reopened desktop results');
        key(reopened, 'Enter');
        await until(() => view.location.hash === '#fi' && !panel(), 'result navigation to Fishing');
        await until(() => doc.querySelector('.ui-guide-overlay'), 'Fishing guide overlay');
        check(!trigger.getClientRects().length, 'desktop header search button remained on the homepage');
        view.history.back();
        await until(() => !view.location.hash && !doc.querySelector('.ui-guide-overlay') && trigger.getClientRects().length,
            'header trigger after browser Back');
    }
    frame.remove();
}
async function checkMobileRoute(path) {
    const frame = document.createElement('iframe');
    frame.width = 390;
    frame.height = 720;
    frame.src = path;
    frame.style.position = 'fixed';
    frame.style.inset = '0 auto auto 0';
    document.body.append(frame);
    let stage = 'header';
    let pointerTarget = '';
    try {
        const doc = await until(() => frame.contentDocument?.querySelector('.mobile-header-bar [data-global-search]')?.ownerDocument);
        stage = 'stylesheet';
        if (path !== '/') await until(() => doc.getElementById('shell-route-style')?.sheet);
        const noAnimation = doc.createElement('style');
        noAnimation.textContent = '.global-search-overlay { transition: none; }';
        doc.head.append(noAnimation);
        stage = 'route loader';
        const trigger = doc.querySelector('.mobile-header-bar [data-global-search]');
        await until(() => frame.contentWindow.getComputedStyle(trigger).visibility === 'visible');
        trigger.click();

        stage = 'search overlay';
        const panel = await until(() => doc.querySelector('.global-search-overlay.ui-overlay-fullscreen'));
        const input = panel.querySelector('input');
        const bounds = panel.getBoundingClientRect();
        check(Math.abs(bounds.left) < 1 && Math.abs(bounds.right - frame.contentWindow.innerWidth) < 1,
            path + ': mobile search does not fill the viewport width');
        check(!doc.querySelector('body > .ui-overlay-backdrop'), path + ': mobile search has a backdrop');
        check(doc.getElementById('shell-root').inert, path + ': background not isolated');
        if (path === '/cards') {
            const quantity = doc.querySelector('.cards-root [data-drop-dr]');
            check(quantity, 'missing card drop quantity control');
            quantity.value = '1';
            quantity.dispatchEvent(new frame.contentWindow.Event('input', { bubbles: true }));
            check(panel.isConnected && doc.activeElement === input, 'refreshing card drops dismissed the shell search');
        }

        const receivesPointer = element => {
            const rect = element.getBoundingClientRect();
            const top = doc.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
            pointerTarget = top ? top.tagName + '#' + top.id + '.' + top.className : 'outside viewport (' + rect.top + ', ' + rect.height + ')';
            return element.contains(top);
        };
        stage = 'search field pointer hit';
        await until(() => receivesPointer(input));
        input.value = 'fishing';
        input.dispatchEvent(new frame.contentWindow.Event('input', { bubbles: true }));
        stage = 'search results';
        const result = await until(() => panel.querySelector('.global-search-result'));
        stage = 'result pointer hit';
        await until(() => receivesPointer(result));
    } catch (error) {
        throw new Error(path + ' (' + stage + '): ' + error.message + ' ' + pointerTarget);
    } finally {
        frame.remove();
    }
}

async function checkMobileCatalogToolbars(width) {
    const layouts = [];
    let desktopHeadingStyle;
    for (const path of ['/items', '/cards', '/smith']) {
        const frame = document.createElement('iframe');
        frame.width = width;
        frame.height = 720;
        frame.src = path;
        document.body.append(frame);
        try {
            const view = frame.contentWindow;
            const toolbar = await until(() => {
                const row = frame.contentDocument?.querySelector('.ui-mobile-catalog-toolbar');
                const input = row?.querySelector('input');
                const rect = input?.getBoundingClientRect();
                return rect?.width > 0 && rect.left >= 0 && rect.right <= width && row;
            }, 'visible mobile catalog toolbar on ' + path);
            const input = toolbar.querySelector('input');
            const button = toolbar.querySelector('.ui-mobile-catalog-filter');
            const field = input.closest('.global-search-field');
            const searchIcon = field?.querySelector('svg[aria-hidden="true"]');
            check(field && searchIcon && toolbar.firstElementChild === field && field.nextElementSibling === button, path + ': shared search field with icon must precede filter');
            check(searchIcon.getBoundingClientRect().width > 0 && searchIcon.getBoundingClientRect().right < input.getBoundingClientRect().left, path + ': search icon is not visible to the left of the input');
            check(button.firstElementChild.textContent === '☷' && button.lastElementChild.textContent === '', path + ': filter icon or empty count differs');
            const measure = element => {
                const css = view.getComputedStyle(element);
                const bounds = element.getBoundingClientRect();
                return {
                    x: Math.round(bounds.x), y: Math.round(bounds.y),
                    width: Math.round(bounds.width), height: Math.round(bounds.height),
                    font: css.fontSize, color: css.color, background: css.backgroundColor,
                    border: css.borderTop, radius: css.borderRadius, padding: css.padding
                };
            };
            const summary = toolbar.nextElementSibling;
            check(summary.matches('.ui-mobile-catalog-summary'), path + ': count and reset row is missing');
            const counter = summary.querySelector('span');
            const reset = summary.querySelector('button');
            check(counter && reset?.textContent === 'Reset', path + ': count or reset button is missing');
            const list = toolbar.parentElement.nextElementSibling;
            const doc = toolbar.ownerDocument;
            const entries = { '/items': '.catalog-results .catalog-card', '/cards': '.m-card-row .m-thumb', '/smith': '.smith-mobile-cell' }[path];
            await until(() => doc.querySelector(entries), 'loaded browse entries on ' + path);
            const visibleCount = () => doc.querySelectorAll(entries).length;
            const count = () => Number(counter.textContent.match(/\d+$/)?.[0]);
            const initialCount = visibleCount();
            check(count() === initialCount, path + ': result count is incorrect');
            if (path !== '/items') {
                const headingStyle = heading => {
                    const css = view.getComputedStyle(heading);
                    return [css.fontSize, css.fontWeight, css.color, css.backgroundColor, css.borderRadius,
                        css.letterSpacing, css.textTransform, css.padding, css.marginBottom];
                };
                if (path === '/cards') {
                    const heading = doc.querySelector('#browser .ui-catalog-section-heading');
                    check(heading?.tagName === 'H3', 'desktop category heading is missing');
                    desktopHeadingStyle = headingStyle(heading).join('|');
                }
                const headings = [...doc.querySelectorAll('.ui-mobile-browse-content .ui-catalog-section-heading')];
                check(headings.length > 0 && headings.every(heading => heading.tagName === 'H3' &&
                    heading.getBoundingClientRect().height > 0 && headingStyle(heading).join('|') === desktopHeadingStyle),
                    path + ': mobile category headings differ from desktop');
                check(headings.length > 1 && headings.slice(1).every(heading => {
                    const previous = heading.parentElement.previousElementSibling;
                    return Math.abs(heading.getBoundingClientRect().top - previous.getBoundingClientRect().bottom - 24) < 1;
                }), path + ': mobile category spacing is not 24px');
            }
            const listGap = path === '/items' ? null : Math.round(list.getBoundingClientRect().top - toolbar.parentElement.getBoundingClientRect().bottom + parseFloat(view.getComputedStyle(list).paddingTop));
            const initialInput = measure(input);
            const initialField = measure(field);
            const initialSearchIcon = measure(searchIcon);
            const initialButton = measure(button);
            const initialReset = measure(reset);
            const summaryStyle = measure(summary);
            const counterStyle = view.getComputedStyle(counter);
            button.click();
            const sheet = await until(() => doc.querySelector('.mobile-drawer.open.ui-overlay-modal'), 'mobile filter sheet on ' + path);
            const chip = await until(() => sheet.querySelector(':is(.catalog-mobile-filter-chips, .ui-action-sheet-chips) button[aria-pressed="false"]:enabled'));
            chip.click();
            check(button.getAttribute('aria-pressed') === 'true' && button.lastElementChild.textContent === '1', path + ': count not shown inside filter button');
            sheet.querySelector('.ui-overlay-close').click();
            const selectedButton = measure(button);
            const selectedInput = measure(input);
            check(count() === visibleCount(), path + ': filtered result count is incorrect');
            input.value = 'no matching result 123456';
            input.dispatchEvent(new view.Event('input', { bubbles: true }));
            await until(() => count() === 0 && visibleCount() === 0, 'zero search results on ' + path);
            reset.click();
            await until(() => count() === initialCount && visibleCount() === initialCount, 'reset result count on ' + path);
            check(input.value === '' && button.getAttribute('aria-pressed') === 'false' && button.lastElementChild.textContent === '', path + ': reset did not clear search and filters');
            layouts.push({
                path, input: initialInput, field: initialField, searchIcon: initialSearchIcon, button: initialButton, selectedInput, selectedButton,
                summary: summaryStyle, reset: initialReset,
                counter: { font: counterStyle.fontSize, color: counterStyle.color },
                icon: view.getComputedStyle(button.firstElementChild).fontSize,
                gap: view.getComputedStyle(toolbar).columnGap,
                listGap
            });
        } finally {
            frame.remove();
        }
    }
    const [catalog, cards, smith] = layouts;
    for (const route of [cards, smith]) {
        for (const key of ['input', 'field', 'searchIcon', 'button', 'selectedInput', 'selectedButton', 'summary', 'reset', 'counter', 'icon', 'gap']) {
            const actual = typeof route[key] === 'object' ? route[key] : { value: route[key] };
            const expected = typeof catalog[key] === 'object' ? catalog[key] : { value: catalog[key] };
            for (const property of Object.keys(expected)) {
                check(actual[property] === expected[property], route.path + ': ' + key + '.' + property + ' differs from /items: ' + actual[property] + ' vs ' + expected[property]);
            }
        }
    }
    check(cards.listGap === 8 && smith.listGap === cards.listGap, 'browse list top spacing differs: ' + cards.listGap + ', ' + smith.listGap);
}

async function checkHomepageSearch(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const form = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const doc = form.ownerDocument;
        check(form.nextElementSibling?.matches('.home-section-startHere'), 'homepage search placement');
        check(!doc.querySelector('#shell-desktop-global-search').getClientRects().length,
            'desktop homepage has a duplicate search button');
        const grid = doc.querySelector('.home-section-mechanics .home-grid').getBoundingClientRect();
        const bounds = form.getBoundingClientRect();
        check(Math.abs(bounds.left - grid.left) < 2 && Math.abs(bounds.right - grid.right) < 2,
            'homepage search is not aligned with the mechanics grid');
        const examples = form.querySelector('.home-global-search-examples');
        check(view.getComputedStyle(examples).flexWrap === 'wrap', 'example queries must wrap');
        const field = form.querySelector('input');
        const chrome = field.closest('.global-search-field');
        check(chrome?.querySelector('svg[aria-hidden="true"]'), 'homepage field lacks the shared search icon');
        const escapeHint = chrome.querySelector('.global-search-escape');
        check(escapeHint.textContent === 'Esc' && escapeHint.getClientRects().length > 0,
            'homepage field lacks the visible Escape hint');
        check(field.placeholder === 'Search items, stats, mechanics and tools…', 'English placeholder');
        check(examples.firstElementChild.textContent === 'Try:', 'English example prefix');
        check(!view.performance.getEntriesByType('resource').some(entry => new URL(entry.name).pathname === '/shell/search/manifest.json'),
            'homepage loaded the search index before interaction');
        const destinations = [
            ['/bonuses?b=caf', '/#mo', '/cards?c=bf', '/cards?c=jo', '/#co'],
            ['/bonuses?b=caf', '/items?i=coor', '/cards?c=bf', '/cards?c=jo', '/#co']
        ];
        const cases = [
            ['Offline', 'Ore', 'Bandiff', 'Jotunn', 'Combat'],
            ['${expectedRu.searchPanelbrowsertest5}', '${expectedRu.searchPanelbrowsertest6}', '${expectedRu.searchPanelbrowsertest7}', '${expectedRu.searchPanelbrowsertest8}', '${expectedRu.searchPanelbrowsertest9}']
        ];
        const locale = await loadedModule(view, '/i18n/locale.js');
        for (const [localeIndex, queries] of cases.entries()) {
            locale.setLocale(localeIndex === 0 ? 'en' : 'ru');
            const buttons = [...examples.querySelectorAll('button')];
            check(buttons.length === queries.length, 'example query count');
            if (localeIndex === 1) {
                check(field.placeholder === '${expectedRu.searchPanelbrowsertest10}…', 'Russian placeholder');
                check(examples.firstElementChild.textContent === '${expectedRu.searchPanelbrowsertest11}:', 'Russian example prefix');
            }
            for (const [index, button] of buttons.entries()) {
                const query = queries[index];
                check(button.textContent === query, 'example label: ' + query);
                button.click();
                check(field.value === query, 'example did not fill homepage field: ' + query);
                const appearance = view.getComputedStyle(button);
                check(appearance.backgroundColor === 'rgba(0, 0, 0, 0)' && appearance.borderTopWidth === '0px',
                    'example has a button surface: ' + query);
                const result = await until(() => form.querySelector('#home-global-search-results .global-search-result[data-active]'));
                check(result.getAttribute('href') === destinations[localeIndex][index], 'wrong result: ' + query);
                check(result.querySelector('.global-search-name')?.textContent && !result.querySelector('mark'),
                    'homepage result name is not plain text');
                check(!doc.querySelector('.global-search-overlay'), 'example opened the search popup: ' + query);
                const keyboardHint = form.querySelector('.global-search-footer');
                const expectedHint = localeIndex === 0
                    ? '↑ ↓ Navigate · Enter Open · Esc Close'
                    : '↑ ↓ ${expectedRu.searchPanelbrowsertest12} · Enter ${expectedRu.searchPanelbrowsertest13} · Esc ${expectedRu.searchPanelbrowsertest14}';
                check(keyboardHint.textContent === expectedHint && keyboardHint.getClientRects().length > 0,
                    'homepage keyboard hint missing or untranslated: ' + query);
                check(doc.activeElement === field, 'example moved focus away from the homepage field: ' + query);
            }
        }
        field.value = 'fishing';
        field.dispatchEvent(new view.Event('input', { bubbles: true }));
        const typed = await until(() => form.querySelector('#home-global-search-results .global-search-result[data-active]'));
        check(typed.getAttribute('href') === '/#fi', 'typing did not show global results');
        check(!doc.querySelector('.global-search-overlay') && doc.activeElement === field,
            'typing opened the popup or moved focus');
        field.value = '';
        field.dispatchEvent(new view.Event('input', { bubbles: true }));
        check(form.querySelector('#home-global-search-results').hidden, 'empty query did not hide inline results');
    } finally {
        frame.remove();
    }
}

async function checkHomepageSearchDismissal() {
    const frame = document.createElement('iframe');
    frame.width = 1050;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const form = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const doc = form.ownerDocument;
        const field = form.querySelector('input');
        const outside = form.nextElementSibling;
        const search = query => {
            field.value = query;
            field.dispatchEvent(new view.Event('input', { bubbles: true }));
        };
        const activeResult = () => form.querySelector('.global-search-result[data-active]');
        const key = value => field.dispatchEvent(new view.KeyboardEvent('keydown', {
            key: value, bubbles: true, cancelable: true
        }));

        search('fishing');
        outside.click();
        await until(activeResult, 'results loaded after outside click');
        const dropdown = form.querySelector('.home-global-search-dropdown');
        check(dropdown.hidden, 'search reopened after loading');

        field.click();
        check(!dropdown.hidden && field.value === 'fishing', 'click did not reopen the unchanged query');
        field.click();
        check(!dropdown.hidden, 'click inside the form closed search');
        outside.click();
        check(dropdown.hidden, 'click outside the form left search open');

        key('ArrowDown');
        check(!dropdown.hidden && activeResult() === dropdown.querySelector('.global-search-result'),
            'ArrowDown did not reopen at the first result');
        const firstResult = activeResult();
        key('ArrowDown');
        check(activeResult() !== firstResult, 'ArrowDown did not navigate the reopened results');
        key('Escape');
        check(dropdown.hidden && field.value === 'fishing', 'Escape did not close the reopened dropdown');

        field.click();
        const { openOverlay } = await loadedModule(view, '/shell/ui/overlays.js');
        const overlay = openOverlay(doc.querySelector('[data-home-detail]'), { title: 'Guide' });
        check(dropdown.hidden, 'opening a popover left search open');
        overlay.close();

        search('fishing');
        view.dispatchEvent(new view.PageTransitionEvent('pagehide', { persisted: true }));
        check(dropdown.hidden, 'leaving the document left search open');

        search('Bandiff');
        const card = activeResult();
        check(!dropdown.hidden && card?.getAttribute('href') === '/cards?c=bf', 'card search result missing');
        card.click();
        await until(() => view.location.pathname === '/cards' && !form.getClientRects().length, 'navigation to cards');
        view.history.back();
        await until(() => view.location.pathname === '/' && form.getClientRects().length, 'homepage after Back');
        check(dropdown.hidden && field.value === 'Bandiff', 'Back restored the open dropdown or lost the query');
        field.click();
        check(!dropdown.hidden && activeResult()?.getAttribute('href') === '/cards?c=bf',
            'click did not reopen results for the query preserved by Back');
    } finally {
        frame.remove();
    }
}

async function checkHomepageSearchSurface(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const form = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const style = view.getComputedStyle(form);
        check(/^rgb\(/.test(style.backgroundColor), 'opaque search panel at ' + width);
        check(parseFloat(style.paddingTop) > 0 && parseFloat(style.borderRadius) > 0, 'panel spacing and radius');
        const field = form.querySelector('input');
        const caption = form.querySelector('.home-global-search-examples > span');
        const placeholder = view.getComputedStyle(field, '::placeholder');
        check(placeholder.opacity === '1', 'placeholder opacity at ' + width);
        check(placeholder.color === view.getComputedStyle(field).color, 'placeholder color at ' + width);
        check(view.getComputedStyle(caption).color === placeholder.color, 'example caption color at ' + width);
    } finally {
        frame.remove();
    }
}

async function checkHomepageSearchDropdown(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const form = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const grid = form.nextElementSibling.querySelector('.home-grid');
        const gridTop = () => grid.getBoundingClientRect().top + view.scrollY;
        const before = gridTop();
        const field = form.querySelector('input');
        const examples = form.querySelector('.home-global-search-examples');
        const caption = examples.firstElementChild;
        const fieldStyle = view.getComputedStyle(field);
        const textStart = field.getBoundingClientRect().left
            + parseFloat(fieldStyle.borderLeftWidth) + parseFloat(fieldStyle.paddingLeft);
        check(Math.abs(caption.getBoundingClientRect().left - textStart) < 2,
            'example row is not aligned with the input text at ' + width);
        field.focus({ preventScroll: true });
        const search = value => {
            field.value = value;
            field.dispatchEvent(new view.Event('input', { bubbles: true }));
        };
        search('fishing');
        const dropdown = await until(() => form.querySelector('.home-global-search-dropdown:not([hidden])'), 'homepage dropdown');
        await until(() => dropdown.querySelector('.global-search-result'), 'homepage dropdown results');
        check(gridTop() === before, 'results shifted the mechanics grid at ' + width);
        check(view.getComputedStyle(dropdown).position === 'absolute', 'dropdown is not floating');
        check(dropdown.getBoundingClientRect().bottom > grid.getBoundingClientRect().top,
            'dropdown does not cover the mechanics grid');
        const list = dropdown.querySelector('.global-search-results');
        check(view.getComputedStyle(list).overflowY === 'auto', 'results cannot scroll inside the dropdown');
        const panelStyle = view.getComputedStyle(dropdown);
        const rootSize = parseFloat(view.getComputedStyle(form.ownerDocument.documentElement).fontSize);
        const bottomGap = rootSize * 0.75;
        const fitsViewport = () => Math.abs(view.innerHeight - dropdown.getBoundingClientRect().bottom - bottomGap) < 2;
        check(list.scrollHeight > list.clientHeight && fitsViewport(), 'long results do not fill the available viewport');
        check(parseFloat(panelStyle.paddingBottom) >= bottomGap, 'dropdown lacks bottom padding');
        const border = dropdown.ownerDocument.createElement('span');
        border.style.color = 'var(--hint)';
        dropdown.append(border);
        check(panelStyle.borderBottomColor === view.getComputedStyle(border).color && panelStyle.borderBottomWidth === '1px',
            'dropdown does not use a neutral one-pixel border');
        check(panelStyle.boxShadow !== 'none', 'dropdown has no external shadow');
        check(Math.abs(dropdown.getBoundingClientRect().top - form.getBoundingClientRect().bottom - 8) < 1,
            'dropdown is not spaced eight pixels below the search block');
        border.remove();
        frame.height = 800;
        try {
            await until(() => view.innerHeight === 800 && fitsViewport(), 'dropdown to resize with the viewport');
        } catch (error) {
            const viewport = view.innerHeight;
            const bottom = dropdown.getBoundingClientRect().bottom;
            throw new Error(error.message + ' (viewport height ' + viewport +
                ', dropdown bottom ' + bottom + ', expected bottom gap ' + bottomGap + ')');
        }
        field.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        check(dropdown.hidden && field.value === 'fishing', 'Escape did not dismiss and preserve the query');
        check(form.ownerDocument.activeElement === field, 'Escape moved focus away');
        search('lone wolf');
        check(!dropdown.hidden, 'typing did not reopen the dropdown');
        check(dropdown.getBoundingClientRect().bottom < view.innerHeight - bottomGap - 100,
            'short results needlessly fill the viewport');
        search('');
        check(dropdown.hidden && gridTop() === before, 'clearing the query changed layout');
    } finally {
        frame.remove();
    }
}

async function checkHomepageUsesHeaderSearch(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const form = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        check(view.getComputedStyle(form).display === 'none', 'inline search should be hidden at ' + width);
        const doc = form.ownerDocument;
        const trigger = doc.querySelector('.mobile-header-bar [data-global-search]');
        check(trigger.getClientRects().length > 0, 'mobile header search button missing at ' + width);
        trigger.click();
        const overlay = await until(() => doc.querySelector('.global-search-overlay'));
        check(overlay.classList.contains('ui-overlay-fullscreen') === (width <= 600),
            'header search uses the wrong layout at ' + width);
        const bounds = overlay.getBoundingClientRect();
        check(Math.abs(bounds.left) < 1 && Math.abs(bounds.right - view.innerWidth) < 1,
            'mobile header search has horizontal margins at ' + width);
        check(doc.activeElement === overlay.querySelector('input'), 'header search did not focus the field');
    } finally {
        frame.remove();
    }
}

async function checkSearchInput(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const home = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const doc = home.ownerDocument;
        const inline = width > 900;
        let requests = 0;
        const fetch = view.fetch.bind(view);
        view.fetch = (url, options) => {
            if (new URL(url, view.location.href).pathname.endsWith('/search/manifest.json')) requests++;
            return fetch(url, options);
        };
        if (!inline) doc.querySelector('.mobile-header-bar [data-global-search]').click();
        const host = inline ? home : await until(() => doc.querySelector('.global-search-overlay'));
        const field = host.querySelector('input');
        field.focus({ preventScroll: true });

        const search = value => {
            field.value = value;
            field.dispatchEvent(new view.Event('input', { bubbles: true }));
        };
        search('${expectedRu.searchPanelbrowsertest15}');
        check(field.value === '${expectedRu.searchPanelbrowsertest15}' && doc.activeElement === field, 'first Cyrillic letter was not retained');
        const style = view.getComputedStyle(field);
        const lineHeight = parseFloat(style.lineHeight);
        const paddingTop = parseFloat(style.paddingTop);
        const paddingBottom = parseFloat(style.paddingBottom);
        check(lineHeight >= parseFloat(style.fontSize) * 1.5 && paddingTop > 0 && paddingBottom > 0,
            'search input lacks vertical room for Cyrillic descenders at ' + width);
        const context = doc.createElement('canvas').getContext('2d');
        context.font = style.fontSize + ' ' + style.fontFamily;
        const glyph = context.measureText('${expectedRu.searchPanelbrowsertest15}');
        check(glyph.actualBoundingBoxDescent > 0 &&
            field.getBoundingClientRect().height - paddingTop - paddingBottom >=
                glyph.actualBoundingBoxAscent + glyph.actualBoundingBoxDescent,
            'Cyrillic descender exceeds the editable line box at ' + width);

        await new Promise(resolve => setTimeout(resolve, 100));
        check(!host.querySelector('.global-search-result'), 'one-character query rendered results at ' + width);
        if (inline) {
            check(requests === 0 && !home.querySelector('.home-global-search-dropdown'), 'homepage loaded search too soon');
        } else {
            check(host.querySelector('.global-search-status').textContent.includes('2 characters'),
                'short-query hint missing in the popup');
        }

        search('RO');
        const rune = await until(() => host.querySelector('.global-search-result'), 'exact two-character rune');
        check(rune.getAttribute('href') === '/items?i=ruro' && rune.querySelector('.global-search-name').textContent === 'RO',
            'RO did not find the rune');
        check(host.querySelectorAll('.global-search-result').length === 1, 'RO included non-exact matches');
        rune.focus({ preventScroll: true });
        check(rune.matches(':focus-visible'), 'search result did not receive visible keyboard focus');
        check(view.getComputedStyle(rune).textDecorationLine === 'none' &&
            view.getComputedStyle(rune.querySelector('.global-search-name')).textDecorationLine === 'underline',
            'search result underlined content outside its name at ' + width);
        field.focus({ preventScroll: true });
        search('${expectedRu.searchPanelbrowsertest16}');
        check(!host.querySelector('.global-search-result'), 'two-character fragment rendered results at ' + width);
        if (inline) check(home.querySelector('.home-global-search-dropdown').hidden, 'empty exact lookup opened the dropdown');

        search('${expectedRu.searchPanelbrowsertest17}');
        await until(() => host.querySelector('.global-search-result'), 'results after the third character');
        check(requests === 1, 'search did not reuse one index request');
        search('${expectedRu.searchPanelbrowsertest16}');
        check(!host.querySelector('.global-search-result'), 'shortening the query left old results visible');
        if (inline) check(home.querySelector('.home-global-search-dropdown').hidden, 'short query left an open dropdown');
    } finally {
        frame.remove();
    }
}

async function checkEmptySearchCaret(width) {
    const frame = document.createElement('iframe');
    frame.width = width;
    frame.height = 720;
    frame.src = '/';
    document.body.append(frame);
    try {
        const view = frame.contentWindow;
        const home = await until(() => frame.contentDocument?.querySelector('[data-home-global-search]'));
        const doc = home.ownerDocument;
        const inline = width > 900;
        if (!inline) doc.querySelector('.mobile-header-bar [data-global-search]').click();
        const host = inline ? home : await until(() => doc.querySelector('.global-search-overlay'));
        const field = host.querySelector('input');
        field.focus({ preventScroll: true });

        const caret = () => view.getComputedStyle(field).caretColor;
        const visiblePlaceholder = () => field.placeholder && view.getComputedStyle(field, '::placeholder').opacity === '1';
        const transparent = 'rgba(0, 0, 0, 0)';
        const inputStyle = view.getComputedStyle(field);
        check(parseFloat(inputStyle.paddingInlineStart) >= 2 && parseFloat(inputStyle.paddingInlineEnd) >= 2,
            'search text and caret have no inline inset at ' + width);
        check(field.matches(':placeholder-shown') && visiblePlaceholder() && caret() !== transparent,
            'focused empty search should show the placeholder and native caret at ' + width);
        field.value = '${expectedRu.searchPanelbrowsertest15}';
        field.dispatchEvent(new view.Event('input', { bubbles: true }));
        check(doc.activeElement === field && caret() !== transparent,
            'search caret disappeared after typing at ' + width);
        field.value = '';
        field.dispatchEvent(new view.Event('input', { bubbles: true }));
        check(visiblePlaceholder() && caret() !== transparent, 'caret or placeholder disappeared after clearing');
    } finally {
        frame.remove();
    }
}

try {
    const scenario = new URL(location.href).searchParams;
    if (scenario.has('search-caret')) {
        await checkEmptySearchCaret(1050);
        await checkEmptySearchCaret(390);
    } else if (scenario.has('search-input')) {
        await checkSearchInput(1050);
        await checkSearchInput(390);
    } else if (scenario.has('homepage-header-search')) {
        await checkHomepageUsesHeaderSearch(390);
        await checkHomepageUsesHeaderSearch(800);
    } else if (scenario.has('homepage-search-dropdown')) {
        await checkHomepageSearchDropdown(1050);
    } else if (scenario.has('homepage-search-dismissal')) {
        await checkHomepageSearchDismissal();
    } else if (scenario.has('homepage-search-surface')) {
        await checkHomepageSearchSurface(1050);
    } else if (scenario.has('homepage-search')) {
        await checkHomepageSearch(1050);
    } else if (scenario.has('mobile-catalog-toolbar')) {
        await checkMobileCatalogToolbars(390);
        await checkMobileCatalogToolbars(760);
    } else if (scenario.has('mobile-route')) {
        await checkMobileRoute(scenario.get('mobile-route'));
    } else {
        await run(1000);
        await run(390);
    }
    document.body.dataset.result = 'passed';
} catch (error) {
    document.body.dataset.result = error.message;
}
</script>
`;

async function runBrowserHarness(t, query = '') {
    const server = createServer(async (request, response) => {
        try {
            const { pathname } = new URL(request.url, 'http://localhost');
            if (pathname === '/search-browser-test') {
                response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                response.end(harness);
                return;
            }
            const page = ['/', '/bonuses', '/items', '/cards', '/smith', '/tools'].includes(pathname);
            const base = pathname.startsWith('/node_modules/') || pathname.endsWith('.html') || page ? root : siteRoot;
            const file = resolve(base, '.' + (page ? pathname.replace(/\/$/, '') + '/index.html' : decodeURIComponent(pathname)));
            if (relative(base, file).startsWith('..')) throw new Error('Outside repository');
            const type = types.get(extname(file)) ?? 'application/octet-stream';
            const isText = ['.html', '.js', '.mjs', '.css', '.json', '.svg'].includes(extname(file));
            let content = isText ? await readBrowserTestAsset(file, 'utf8') : await readBrowserTestAsset(file);
            if (page) content = content.replace(/^.*fonts\.googleapis\.com.*\r?\n/gm, '');
            response.writeHead(200, { 'Content-Type': type + (isText ? '; charset=utf-8' : '') });
            response.end(content);
        } catch {
            response.writeHead(404);
            response.end();
        }
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
        const url = 'http://127.0.0.1:' + server.address().port + '/search-browser-test' + query;
        await runHarnessPage(t, url, 1200, 800);
    } finally {
        server.closeAllConnections();
        await new Promise(resolveClose => server.close(resolveClose));
    }
}

const browserTestOptions = { timeout: 55000 };

test('global search uses live data, keyboard navigation, locale, and responsive overlay',
    browserTestOptions, t => runBrowserHarness(t));

for (const path of ['/', '/bonuses', '/items', '/cards', '/smith', '/tools']) {
    test(`Fullscreen mobile search has clickable controls and no backdrop on ${path}`, browserTestOptions,
        t => runBrowserHarness(t, '?mobile-route=' + encodeURIComponent(path)));
}

test('homepage search renders above mechanics and opens real results for all bilingual examples',
    browserTestOptions, t => runBrowserHarness(t, '?homepage-search'));

test('homepage search uses an opaque panel and readable labels on desktop',
    browserTestOptions, t => runBrowserHarness(t, '?homepage-search-surface'));

test('homepage results float over the mechanics grid and Escape closes the dropdown',
    browserTestOptions, t => runBrowserHarness(t, '?homepage-search-dropdown'));

test('homepage dismisses search on outside click, overlay open, and navigation',
    browserTestOptions, t => runBrowserHarness(t, '?homepage-search-dismissal'));

test('homepage relies on the header search in the mobile shell',
    browserTestOptions, t => runBrowserHarness(t, '?homepage-header-search'));

test('search leaves room for Cyrillic descenders and accepts exact two-character names',
    browserTestOptions, t => runBrowserHarness(t, '?search-input'));

test('search leaves room for the native caret beside the placeholder and typed text',
    browserTestOptions, t => runBrowserHarness(t, '?search-caret'));

test('mobile catalog, cards and smith use identical search and filter controls',
    browserTestOptions, t => runBrowserHarness(t, '?mobile-catalog-toolbar'));
