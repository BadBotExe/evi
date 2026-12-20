import { gameTerm, onLocaleChange, t, translateMarkup } from '../i18n/locale.js?v=4b38534be7';
import { installSiteLanguage, SITE_LOCALES } from './lib/siteLanguage.js?v=1eaa0448d5';
import { bindAboutSection, renderAboutSectionMarkup, stageHomepageImages } from './routes/aboutSection.js?v=59fe4b68e4';
import {
    closeShellTextPopover, renderGlobalSearchField, renderShellLayoutMarkup
} from './layout/shellLayout.js?v=e2d9a42461';
import {
    createShellLoaderController,
    installGlobalShellLoader,
    runWithGlobalShellLoader
} from './loading/shellLoader.js?v=55923b6437';
import { syncShellRouteStyles } from './loading/routeStyles.js?v=2c2719e52f';
import { GLOBAL_SEARCH_MIN_LENGTH, countSearchCharacters } from './search/searchQuery.js?v=a54272b00b';
import {
    effectiveRouteSearch, maybeNormalizeLegacyTopLevelRoute,
    resolveShellRoute,
    resolveTopLevelRoute
} from './routing/routeResolver.js?v=ec79dcd941';
import { loadPublishedRoutes, publishedLinkHref, publishedRouteTitle, refreshPublishedLinks, syncPublishedMetadata } from './routing/publishedRoutes.js?v=21f4b6fc4d';

const sectionCache = {
    about: null,
    bonuses: null,
    cards: null,
    catalog: null,
    smith: null,
    tools: null
};
let shellLoader = null;
let globalSearchOverlay;
let smithMountPromise = null;
let catalogMountPromise = null;
let bonusesMountPromise = null;
let mobileTitleTapCount = 0;
let mobileTitleLastTapAt = 0;
const SAVE_TOOLS_STORAGE_KEY = 'evitania_bonuses_save_tools';

function ensureShellLayout() {
    const root = document.getElementById('shell-root');
    if (!root) return;
    if (document.getElementById('shell-route-host') && !root.hasAttribute('data-ssg-rendered')) return;
    root.removeAttribute('data-ssg-rendered');
    const initialMobileTitle = root.dataset.shellMobileTitle || 'Menu';
    root.innerHTML = renderShellLayoutMarkup(initialMobileTitle);
    installSiteLanguage(document, navigator, () => localStorage, SITE_LOCALES);
    refreshShellLanguage();
    onLocaleChange(refreshShellLanguage);
}

function ensureShellLoader() {
    if (!shellLoader) {
        shellLoader = createShellLoaderController();
        installGlobalShellLoader(shellLoader);
    }
    return shellLoader;
}

function currentBonusesMode(search = window.location.search) {
    const params = new URLSearchParams(search);
    return params.get('v') === 'i' ? 'item' : 'bonus';
}

function currentMobileTitle(routeId, search = window.location.search) {
    if (routeId === 'cards') return gameTerm('nav', 'cards');
    if (routeId === 'catalog') return t('nav.catalog');
    if (routeId === 'smith') return gameTerm('nav', 'smith');
    if (routeId === 'tools') return t('nav.tools');
    if (routeId === 'bonuses') {
        return currentBonusesMode(search) === 'item' ? t('nav.item') : t('nav.bonus');
    }
    return t('shell.menu');
}

function setSectionTitle(routeId, search) {
    const root = document.getElementById('shell-root');
    const publishedTitle = publishedRouteTitle(location.pathname) ?? (root?.dataset.ssgPath === location.pathname ? root.dataset.ssgTitle : undefined);
    document.title = publishedTitle ?? (routeId === 'about' ? t('about.eyebrow') : `Evitania - ${currentMobileTitle(routeId, search)}`);
    syncPublishedMetadata();
}

function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
}

function setDisplay(node, visible) {
    if (!node) return;
    node.classList.toggle('shell-hidden', !visible);
}

function resetShellMobileInlineActions() {
    const slot = document.getElementById('shell-mobile-inline-actions');
    if (!slot) return;
    slot.classList.remove('cards-shell-inline-actions-visible');
    setDisplay(slot, false);
}

function prepareRouteTransition() {
    sectionCache.catalog?.handle.rememberRouteState();
    globalSearchOverlay?.close();
    sectionCache.about?.dismissSearch();
    sectionCache.about?.handle.close();
    host()?.querySelector(':scope > [data-i18n="shell.loadError"]')?.remove();
    resetShellMobileInlineActions();
    const searchButton = document.getElementById('shell-mobile-search');
    if (searchButton) {
        setDisplay(searchButton, false);
        searchButton.onclick = null;
    }
    Object.values(sectionCache).forEach((cached) => {
        if (cached?.mount) {
            setDisplay(cached.mount, false);
        }
    });
    closeShellDrawer();
}

function currentSectionHandle(routeId) {
    if (routeId === 'cards') return sectionCache.cards?.handle ?? null;
    if (routeId === 'smith') return sectionCache.smith?.handle ?? null;
    if (routeId === 'tools') return sectionCache.tools?.handle ?? null;
    if (routeId === 'bonuses') return sectionCache.bonuses?.handle ?? null;
    return null;
}

function closeShellDrawer() {
    closeShellTextPopover();
    document.getElementById('shell-mobile-drawer-overlay')?.classList.remove('open');
    document.getElementById('shell-mobile-drawer')?.classList.remove('open');
}

function updateActiveNav(routeId, search = window.location.search) {
    const bonusesMode = currentBonusesMode(search);
    document.querySelectorAll('[data-shell-route]').forEach((node) => {
        const target = node.dataset.shellRoute;
        const isActive = target === 'bonus' || target === 'item'
            ? routeId === 'bonuses' && bonusesMode === target
            : target === routeId;
        node.classList.toggle('active', isActive);
    });
    setText('shell-mobile-title', currentMobileTitle(routeId, search));
    setDisplay(document.getElementById('shell-desktop-global-search'), routeId !== 'about');
}

function configureShellMobileSecondaryAction(routeId, search = window.location.search) {
    const button = document.getElementById('shell-mobile-secondary');
    const searchButton = document.getElementById('shell-mobile-search');
    if (!button) return;

    resetShellMobileInlineActions();
    currentSectionHandle(routeId)?.syncShellMobileActions?.();

    const bonusesMode = currentBonusesMode(search);
    const shouldShow = routeId === 'bonuses' && bonusesMode === 'bonus';
    const shouldShowSearch = routeId === 'bonuses' && (bonusesMode === 'bonus' || bonusesMode === 'item');
    setDisplay(button, shouldShow);
    button.onclick = null;
    if (searchButton) {
        setDisplay(searchButton, shouldShowSearch);
        searchButton.onclick = null;
    }

    if (shouldShowSearch && searchButton) {
        searchButton.onclick = (event) => {
            currentSectionHandle(routeId)?.toggleMobileSearchPopover?.(event);
        };
    }

    if (!shouldShow) return;

    button.onclick = (event) => {
        currentSectionHandle(routeId)?.toggleMobileSettings?.(event);
    };
}

function createSectionMount(className = '') {
    const mount = document.createElement('div');
    if (className) mount.className = className;
    mount.classList.add('shell-hidden');
    return mount;
}

function ensureAboutSection() {
    if (sectionCache.about) return sectionCache.about;
    const mount = createSectionMount();
    mount.innerHTML = stageHomepageImages(renderAboutSectionMarkup());
    mount.querySelector('#home-search-slot').insertAdjacentHTML('afterend', renderHomepageSearch());
    translateMarkup(mount);
    const dismissSearch = bindHomepageSearch(mount);
    sectionCache.about = { mount, dismissSearch, handle: bindAboutSection(mount) };
    return sectionCache.about;
}

async function ensureBonusesSection() {
    if (sectionCache.bonuses) return sectionCache.bonuses;
    bonusesMountPromise ??= (async () => {
        const { mountBonusesSection } = await import('/bonuses/app.js?v=68a548f57b');
        const mount = createSectionMount();
        const section = { mount, handle: null };
        ensureMountAttached(section);
        try {
            section.handle = await mountBonusesSection({ container: mount, sectionKind: 'bonuses' });
            sectionCache.bonuses = section;
            return section;
        } catch (error) {
            mount.remove();
            throw error;
        }
    })().finally(() => { bonusesMountPromise = null; });
    return bonusesMountPromise;
}

async function ensureCatalogSection() {
    if (sectionCache.catalog) return sectionCache.catalog;
    catalogMountPromise ??= (async () => {
        const { mountCatalog } = await import('/items/app.js?v=402b34e94c');
        const mount = createSectionMount('item-catalog');
        const handle = await mountCatalog(mount, async () => {
            const { handle } = await ensureBonusesSection();
            if (!await handle.vm.ensureDataLoaded()) throw new Error('Could not load bonuses');
            if (resolveTopLevelRoute(location.pathname) === 'catalog') handle.vm.viewMode = 'item';
            return handle.vm;
        });
        sectionCache.catalog = { mount, handle };
        return sectionCache.catalog;
    })().finally(() => { catalogMountPromise = null; });
    return catalogMountPromise;
}

async function ensureToolsSection(search = window.location.search) {
    if (sectionCache.tools) return sectionCache.tools;
    const mount = createSectionMount();
    const section = { mount, handle: null };
    sectionCache.tools = section;
    ensureMountAttached(section);
    const { mountToolsSection } = await import('/tools/app.js?v=4c9f72460c');
    section.handle = await mountToolsSection({
        container: mount,
        initialRouteState: search
    });
    return section;
}

async function ensureCardsSection(search = window.location.search) {
    if (sectionCache.cards) return sectionCache.cards;
    const mount = createSectionMount('cards-root cards-app-section');
    const section = { mount, handle: null };
    sectionCache.cards = section;
    ensureMountAttached(section);
    const { mountCardsSection, resolveCardsRouteState } = await import('/cards/app.js?v=87e1b22545');
    section.handle = await mountCardsSection({
        container: mount,
        initialRouteState: resolveCardsRouteState(search)
    });
    return section;
}

async function ensureSmithSection(search = window.location.search) {
    if (sectionCache.smith) return sectionCache.smith;
    smithMountPromise ??= (async () => {
        const mount = createSectionMount('smith-root');
        const section = { mount, handle: null };
        ensureMountAttached(section);
        try {
            const { mountSmithSection, resolveSmithRouteState } = await import('/smith/app.js?v=ab96d01207');
            section.handle = await mountSmithSection({
                container: mount,
                initialRouteState: resolveSmithRouteState(search)
            });
            sectionCache.smith = section;
            return section;
        } catch (error) {
            mount.remove();
            throw error;
        }
    })().finally(() => { smithMountPromise = null; });
    return smithMountPromise;
}

function host() {
    return document.getElementById('shell-route-host');
}

function ensureMountAttached(section) {
    const routeHost = host();
    if (section?.mount && routeHost && !routeHost.contains(section.mount)) {
        routeHost.appendChild(section.mount);
    }
}

function attachMount(routeId, section) {
    if (routeId !== 'catalog') sectionCache.catalog?.handle.closeItem();
    ensureMountAttached(section);
    Object.entries(sectionCache).forEach(([, cached]) => {
        if (cached?.mount) {
            setDisplay(cached.mount, cached === section);
        }
    });

    const rootHeader = document.getElementById('shell-shared-header');
    const drawerOverlay = document.getElementById('shell-mobile-drawer-overlay');
    const drawer = document.getElementById('shell-mobile-drawer');
    setDisplay(rootHeader, true);
    setDisplay(drawerOverlay, true);
    setDisplay(drawer, true);
    closeShellDrawer();
}

async function activateRoute(routeId, {
    search = window.location.search,
    routeKey = null,
    restoreFromSectionState = false
} = {}) {
    return runWithGlobalShellLoader(async () => {
        prepareRouteTransition();
        syncShellRouteStyles(routeId);
        setSectionTitle(routeId, search);

        if (routeId === 'about') {
            const section = ensureAboutSection();
            attachMount(routeId, section);
            updateActiveNav(routeId, search);
            configureShellMobileSecondaryAction(routeId, search);
            section.handle.syncDetail();
            return;
        }

        if (routeId === 'catalog') {
            const section = await ensureCatalogSection();
            if (resolveTopLevelRoute(window.location.pathname) !== routeId || effectiveRouteSearch() !== search) return;
            attachMount(routeId, section);
            section.handle.syncRouteState(search, { restoreFromSectionState });
            updateActiveNav(routeId, window.location.search);
            configureShellMobileSecondaryAction(routeId, search);
            return;
        }

        if (routeId === 'cards') {
            const section = await ensureCardsSection(search);
            if (restoreFromSectionState) {
                section.handle.restoreRoute?.();
            } else {
                const { resolveCardsRouteState } = await import('/cards/app.js?v=87e1b22545');
                section.handle.updateRouteState?.(resolveCardsRouteState(search));
            }
            section.handle.refresh?.();
            attachMount(routeId, section);
            updateActiveNav(routeId, window.location.search);
            configureShellMobileSecondaryAction(routeId, window.location.search);
            return;
        }

        if (routeId === 'smith') {
            const section = await ensureSmithSection(search);
            if (restoreFromSectionState) {
                section.handle.restoreRoute?.();
            } else {
                const { resolveSmithRouteState } = await import('/smith/app.js?v=ab96d01207');
                section.handle.updateRouteState?.(resolveSmithRouteState(search));
            }
            section.handle.refresh?.();
            attachMount(routeId, section);
            updateActiveNav(routeId, window.location.search);
            configureShellMobileSecondaryAction(routeId, window.location.search);
            return;
        }

        if (routeId === 'tools') {
            const section = await ensureToolsSection(search);
            if (restoreFromSectionState) {
                section.handle.restoreRoute?.();
            } else {
                section.handle.syncRouteState?.(search);
            }
            section.handle.refresh?.();
            attachMount(routeId, section);
            updateActiveNav(routeId, window.location.search);
            configureShellMobileSecondaryAction(routeId, window.location.search);
            return;
        }

        const section = await ensureBonusesSection();
        if (restoreFromSectionState) {
            await section.handle.activateShellRoute?.(routeKey ?? 'bonus');
        } else {
            section.handle.syncRouteState?.(search);
        }
        attachMount(routeId, section);
        updateActiveNav(routeId, window.location.search);
        configureShellMobileSecondaryAction(routeId, window.location.search);
    }, { immediate: true });
}

async function syncFromLocation() {
    const normalized = maybeNormalizeLegacyTopLevelRoute(window.location.href);
    if (normalized) {
        history.replaceState(null, '', normalized);
    }
    const location = window.location;
    const current = location.pathname + location.search + location.hash;
    const localized = publishedLinkHref(current);
    if (localized !== current) history.replaceState(history.state, '', localized);
    const routeId = resolveTopLevelRoute(location.pathname);
    await activateRoute(routeId, { search: effectiveRouteSearch() });
}

async function navigate(path) {
    const target = new URL(path, window.location.origin);
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const next = publishedLinkHref(`${target.pathname}${target.search}${target.hash}`);
    if (current !== next) {
        sectionCache.catalog?.handle.rememberRouteState();
        history.pushState(null, '', next);
    }
    closeShellDrawer();
    await syncFromLocation();
}

async function navigateToRoute(routeKey) {
    const targetRoute = resolveShellRoute(routeKey);
    const target = new URL(publishedLinkHref(targetRoute.href), window.location.origin);
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const next = `${target.pathname}${target.search}${target.hash}`;
    if (current !== next) {
        sectionCache.catalog?.handle.rememberRouteState();
        history.pushState(null, '', next);
    }
    closeShellDrawer();
    await activateRoute(targetRoute.routeId, {
        search: effectiveRouteSearch(target),
        routeKey,
        restoreFromSectionState: true
    });
}

async function openGlobalSearch(trigger) {
    try {
        const { openSearchPanel } = await import('./search/searchPanel.js?v=27cc9b7d58');
        if (!trigger.isConnected || trigger.closest('.shell-hidden') || globalSearchOverlay) return;
        closeShellDrawer();
        globalSearchOverlay = openSearchPanel(trigger, () => { globalSearchOverlay = undefined; });
    } catch (error) {
        console.error(error);
    }
}

const homepageSearchExamples = [
    'home.fishing.offline', 'catalog.type.ore', 'card:bandiff', 'search.home.jotunn', 'catalog.mechanic.zone'
];

function renderHomepageSearch() {
    return `
        <form class="home-global-search ui-surface-panel ui-surface-radius-sm ui-surface-pad-sm"
              role="search" data-home-global-search data-i18n-aria-label="search.label">
            ${renderGlobalSearchField('search.home.placeholder')}
            <div class="home-global-search-examples">
                <span data-i18n="search.home.try"></span>
                ${homepageSearchExamples.map(label => `
                    <button type="button" class="ui-button-text" data-home-search-example data-i18n="${label}"></button>
                `).join('')}
            </div>
        </form>`;
}

function bindHomepageSearch(mount) {
    const form = mount.querySelector('[data-home-global-search]');
    const input = form.querySelector('input');
    let binding;
    let searchResults;
    let dismissedWhileLoading = false;

    function dismissSearch() {
        dismissedWhileLoading = true;
        searchResults?.dismiss();
    }

    function loadResults() {
        if (binding || countSearchCharacters(input.value) < GLOBAL_SEARCH_MIN_LENGTH) return;
        binding = import('./search/searchPanel.js?v=27cc9b7d58').then(({ bindHomepageSearchResults }) => {
            searchResults = bindHomepageSearchResults(form);
            if (dismissedWhileLoading) searchResults.dismiss();
        }).catch(error => {
            binding = undefined;
            console.error(error);
        });
    }

    function onQueryInput() {
        dismissedWhileLoading = false;
        loadResults();
    }

    function reopenSearch() {
        dismissedWhileLoading = false;
        if (searchResults) return searchResults.reopen();
        loadResults();
        return false;
    }

    document.addEventListener('click', event => {
        if (!form.contains(event.target)) dismissSearch();
    }, { capture: true });
    document.addEventListener('shell:overlay-open', dismissSearch);
    window.addEventListener('pagehide', dismissSearch);
    form.addEventListener('submit', event => {
        event.preventDefault();
        loadResults();
    });
    input.addEventListener('input', event => {
        if (!event.isComposing) onQueryInput();
    });
    input.addEventListener('compositionend', onQueryInput);
    input.addEventListener('click', reopenSearch);
    input.addEventListener('keydown', event => {
        if (event.key !== 'ArrowDown' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (reopenSearch()) event.preventDefault();
    });
    form.addEventListener('click', event => {
        const example = event.target.closest('[data-home-search-example]');
        if (!example) return;
        input.value = example.textContent.trim();
        input.focus({ preventScroll: true });
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return dismissSearch;
}

function installGlobalSearch() {
    for (const trigger of document.querySelectorAll('[data-global-search]')) {
        trigger.addEventListener('click', () => { void openGlobalSearch(trigger); });
    }
}

function installShellNavigation() {
    document.addEventListener('click', (event) => {
        const link = event.target.closest('a[data-shell-link], a[data-shell-route]');
        if (!link) return;
        if (event.defaultPrevented) return;
        if (event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const target = new URL(link.href, location.href);
        if (target.origin !== location.origin) return;
        event.preventDefault();
        if (link.dataset.shellRoute) {
            navigateToRoute(link.dataset.shellRoute).catch((error) => console.error(error));
            return;
        }
        const href = link.getAttribute('href');
        if (!href) return;
        navigate(href).catch((error) => console.error(error));
    });

    window.addEventListener('popstate', () => {
        const catalog = sectionCache.catalog;
        if (resolveTopLevelRoute(location.pathname) === 'catalog' &&
            catalog?.handle.restoreMobileOverlayHistory()) return;
        syncFromLocation().catch((error) => console.error(error));
    });
}

function installMobileDrawer() {
    const overlay = document.getElementById('shell-mobile-drawer-overlay');
    const drawer = document.getElementById('shell-mobile-drawer');
    const openButton = document.getElementById('shell-mobile-open');
    const closeButton = document.getElementById('shell-mobile-close');
    if (!overlay || !drawer || !openButton || !closeButton) return;

    const close = () => closeShellDrawer();
    openButton.addEventListener('click', () => {
        overlay.classList.add('open');
        drawer.classList.add('open');
    });
    closeButton.addEventListener('click', close);
    overlay.addEventListener('click', close);
    drawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', close);
    });
}

function toggleSaveToolsAccess() {
    const enabled = localStorage.getItem(SAVE_TOOLS_STORAGE_KEY) === '1';
    localStorage.setItem(SAVE_TOOLS_STORAGE_KEY, enabled ? '0' : '1');
    sectionCache.tools?.handle?.syncToolsSaveAccess?.();
}

function installMobileSaveToolsToggle() {
    const title = document.getElementById('shell-mobile-title');
    if (!title) return;
    title.addEventListener('click', () => {
        const now = Date.now();
        mobileTitleTapCount = now - mobileTitleLastTapAt > 1800 ? 1 : mobileTitleTapCount + 1;
        mobileTitleLastTapAt = now;
        if (mobileTitleTapCount < 5) return;
        mobileTitleTapCount = 0;
        toggleSaveToolsAccess();
    });
}

window.EvitaniaShell = {
    navigate,
    navigateToRoute
};

function refreshShellLanguage() {
    translateMarkup(document.getElementById('shell-root'));
    refreshPublishedLinks(document.getElementById('shell-root'));
    sectionCache.about?.handle.refreshLanguage();
    const routeId = resolveTopLevelRoute(location.pathname);
    setText('shell-mobile-title', currentMobileTitle(routeId));
    setSectionTitle(routeId);
}

const initialStaticMarkup = document.getElementById('shell-root')?.hasAttribute('data-ssg-rendered')
    ? document.getElementById('shell-root').innerHTML : null;
await loadPublishedRoutes().catch(error => console.error(error));
ensureShellLayout();
ensureShellLoader();
document.getElementById('shell-root')?.removeAttribute('data-shell-cloak');
installMobileDrawer();
installShellNavigation();
installGlobalSearch();
installMobileSaveToolsToggle();
runWithGlobalShellLoader(() => syncFromLocation(), { immediate: true })
    .catch((error) => {
        console.error(error);
        const routeHost = host();
        if (initialStaticMarkup !== null) {
            document.getElementById('shell-root').innerHTML = initialStaticMarkup;
            return;
        }
        if (routeHost) {
            routeHost.innerHTML = '<p style="color:#f88;padding:2rem;font-size:16px" data-i18n="shell.loadError"></p>';
            translateMarkup(routeHost);
        }
    });
