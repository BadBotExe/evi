import { onLocaleChange, t, translateLabel, translateMarkup } from '../../i18n/locale.js?v=4b38534be7';
import { localeState } from '../../i18n/localeState.js?v=4b16b5aec1';
import { atlasSourcePathToImageAsset } from '../lib/imageAtlas.js?v=2593e30b08';
import { renderGlobalSearchField } from '../layout/shellLayout.js?v=2a22606994';
import { GLOBAL_SEARCH_MIN_LENGTH, countSearchCharacters } from './searchQuery.js?v=a54272b00b';
import { openOverlay } from '../ui/overlays.js?v=dde5391c8e';
import { createAssetNode } from '../../smith/module.js?v=f5ee61bad9';
import { loadSearchEngine } from './searchLoader.js?v=02478d4a21';
import { publishedLinkHref } from '../routing/publishedRoutes.js?v=3773ce5e78';

const categoryLabels = {
    item: 'search.item', stat: 'search.stat', monster: 'cards.filterMonsters', resource: 'search.resource',
    pond: 'search.pond', card: 'catalog.type.card', guide: 'search.guide', tool: 'nav.tools'
};
const atlasUrl = new URL('../../generated/image-atlas-manifest.json?v=b9927d3da7', import.meta.url);
let atlasRequest;

function loadAtlas() {
    atlasRequest ??= fetch(atlasUrl).then(response => response.ok ? response.json() : null).catch(() => null);
    return atlasRequest;
}

function node(doc, tag, className = '', text = '') {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
}

function renderArtwork(slot, { icon, metadata }) {
    if (!icon) return;
    if (metadata?.thumbX != null) {
        const image = createAssetNode(icon, '', 'global-search-thumb');
        image.loading = 'lazy';
        image.style.objectPosition = Math.min(100, Math.max(0, metadata.thumbX)) + '% 50%';
        slot.append(image);
        return;
    }
    loadAtlas().then(manifest => {
        if (!slot.isConnected) return;
        const asset = atlasSourcePathToImageAsset(manifest, icon, path => new URL(path, atlasUrl).href) ?? icon;
        const artwork = createAssetNode(asset, '');
        if (artwork.tagName === 'IMG') artwork.loading = 'lazy';
        slot.append(artwork);
    });
}

function resultRow(doc, result) {
    const row = node(doc, 'a', 'global-search-result ui-contextual-link');
    row.href = publishedLinkHref(result.href, doc.documentElement.lang);
    row.dataset.shellLink = '';
    const sprite = node(doc, 'span', 'global-search-sprite');
    sprite.setAttribute('aria-hidden', 'true');
    renderArtwork(sprite, result);
    const copy = node(doc, 'span', 'global-search-copy');
    copy.append(node(doc, 'span', 'global-search-name', result.name));
    const { act, zone } = result.metadata ?? {};
    if (act != null) {
        const caption = zone == null ? translateLabel('Act ' + act) : t('search.zone', { act, zone });
        copy.append(node(doc, 'span', 'global-search-caption', caption));
    }
    row.append(sprite, copy);
    return row;
}

function updateSelection(rows, index, announcement, scroll = false) {
    rows.forEach(({ row }, rowIndex) => {
        row.toggleAttribute('data-active', rowIndex === index);
    });
    const selection = rows[index];
    if (scroll) selection?.row.scrollIntoView({ block: 'nearest' });
    announcement.textContent = selection?.name ?? '';
}

function renderGroups(doc, groups, results) {
    const fragment = doc.createDocumentFragment();
    const rows = [];
    for (const group of groups) {
        const section = node(doc, 'section', 'global-search-group');
        section.append(node(doc, 'h3', 'global-search-category', t(categoryLabels[group.kind] ?? group.kind)));
        for (const result of group.results) {
            const row = resultRow(doc, result);
            rows.push({ row, name: result.name });
            section.append(row);
        }
        fragment.append(section);
    }
    results.replaceChildren(fragment);
    results.scrollTop = 0;
    return rows;
}

function fitDropdownToViewport(dropdown) {
    if (dropdown.hidden || !dropdown.offsetParent) return;
    const view = dropdown.ownerDocument.defaultView;
    const viewport = view.visualViewport;
    const bottom = viewport ? viewport.offsetTop + viewport.height : view.innerHeight;
    const inset = view.innerHeight - bottom + dropdown.getBoundingClientRect().top;
    dropdown.style.setProperty('--home-search-viewport-inset', inset + 'px');
}

function bindSearchResults(container, input, { id, dropdown, load }) {
    const doc = input.ownerDocument;
    input.setAttribute('aria-controls', id);

    const results = node(doc, 'div', 'global-search-results');
    results.id = id;
    const status = node(doc, 'div', 'global-search-status');
    status.setAttribute('role', 'status');
    const message = node(doc, 'span');
    const retry = node(doc, 'button', 'ui-button-surface ui-button-action');
    retry.type = 'button';
    status.append(message, retry);
    const announcement = node(doc, 'span', 'global-search-announcement');
    announcement.setAttribute('role', 'status');
    const footer = node(doc, 'footer', 'global-search-footer');
    (dropdown ?? container).append(status, results, announcement, footer);

    let engine;
    let state = 'loading';
    let rows = [];
    let selected = 0;
    let dismissed = false;

    function render() {
        const query = input.value.trim();
        const length = countSearchCharacters(query);
        const canSearch = length >= GLOBAL_SEARCH_MIN_LENGTH;
        const groups = engine && canSearch ? engine.search(query, { locale: localeState.current }) : [];
        rows = renderGroups(doc, groups, results);
        selected = 0;
        updateSelection(rows, selected, announcement);
        const statusKey = query && !canSearch ? 'tooShort'
            : state === 'ready' ? (query ? 'empty' : 'prompt') : state;
        message.textContent = rows.length ? '' : t('search.' + statusKey, { count: GLOBAL_SEARCH_MIN_LENGTH });
        status.hidden = rows.length > 0;
        retry.hidden = statusKey !== 'error';
        results.hidden = rows.length === 0;
        if (dropdown) {
            const waitingForExactMatch = length === GLOBAL_SEARCH_MIN_LENGTH && !rows.length && state !== 'error';
            dropdown.hidden = dismissed || !canSearch || waitingForExactMatch;
            fitDropdownToViewport(dropdown);
        }
    }

    function dismiss() {
        dismissed = true;
        dropdown.hidden = true;
    }

    function updateQuery() {
        dismissed = false;
        render();
    }

    function reopen() {
        if (!dismissed) return false;
        updateQuery();
        return !dropdown.hidden;
    }

    function localize() {
        retry.textContent = t('search.retry');
        footer.textContent = t('search.keys');
        render();
    }

    async function initialize() {
        state = 'loading';
        render();
        try {
            engine = await load();
            state = 'ready';
        } catch {
            state = 'error';
        }
        if (container.isConnected) render();
    }

    function select(index, scroll) {
        selected = index;
        updateSelection(rows, selected, announcement, scroll);
    }

    container.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (dropdown && !dropdown.hidden && event.key === 'Escape') {
            event.preventDefault();
            dismiss();
            input.focus({ preventScroll: true });
            return;
        }
        if (dropdown?.hidden || !rows.length || (event.target !== input && !results.contains(event.target))) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            select((selected + step + rows.length) % rows.length, true);
            if (event.target !== input) rows[selected].row.focus({ preventScroll: true });
        }
        if (event.key === 'Enter' && event.target === input) {
            event.preventDefault();
            rows[selected].row.click();
        }
    });
    results.addEventListener('focusin', event => {
        const index = rows.findIndex(({ row }) => row === event.target);
        if (index >= 0) select(index, false);
    });
    input.addEventListener('input', event => { if (!event.isComposing) updateQuery(); });
    input.addEventListener('compositionend', updateQuery);
    retry.addEventListener('click', () => {
        input.focus();
        void initialize();
    });
    const unsubscribe = onLocaleChange(localize);
    localize();
    void initialize();
    return { unsubscribe, dismiss, reopen };
}

export function bindHomepageSearchResults(form) {
    const dropdown = node(form.ownerDocument, 'div',
        'home-global-search-dropdown ui-surface-panel ui-surface-radius-sm ui-surface-bordered');
    dropdown.hidden = true;
    form.append(dropdown);
    const view = form.ownerDocument.defaultView;
    const fit = () => fitDropdownToViewport(dropdown);
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit, { passive: true });
    view.visualViewport?.addEventListener('resize', fit);
    view.visualViewport?.addEventListener('scroll', fit, { passive: true });
    const { dismiss, reopen } = bindSearchResults(form, form.querySelector('input'), {
        id: 'home-global-search-results',
        dropdown,
        load: loadSearchEngine
    });
    return { dismiss, reopen };
}

export function openSearchPanel(trigger, onClose, { load = loadSearchEngine } = {}) {
    const doc = trigger.ownerDocument;
    let stopResults;
    const overlay = openOverlay(trigger, {
        title: t('search.title'),
        closeLabel: t('catalog.close'),
        panelClass: 'global-search-overlay',
        bodyClass: 'global-search-panel',
        desktopPresentation: 'centered',
        mobilePresentation: 'fullscreen',
        fullscreenBackdrop: false,
        mobileViewport: '(max-width: 600px)',
        onClose() {
            stopResults?.();
            unsubscribe();
            onClose?.();
        }
    });
    overlay.body.classList.add('ui-surface-panel', 'ui-surface-radius-sm');
    const heading = node(doc, 'h2', 'global-search-heading', t('search.title'));
    overlay.header.replaceWith(heading);
    overlay.body.insertAdjacentHTML('beforeend', renderGlobalSearchField());
    const field = overlay.body.querySelector('.global-search-field');
    const input = field.querySelector('input');
    overlay.closeButton.classList.add('global-search-close');
    field.append(overlay.closeButton);
    stopResults = bindSearchResults(overlay.body, input, { id: 'global-search-results', load }).unsubscribe;

    function localize() {
        heading.textContent = t('search.title');
        overlay.panel.setAttribute('aria-label', t('search.label'));
        overlay.closeButton.setAttribute('aria-label', t('catalog.close'));
        translateMarkup(field);
    }

    const unsubscribe = onLocaleChange(localize);
    localize();
    input.focus({ preventScroll: true });
    return overlay;
}
