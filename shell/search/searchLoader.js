const manifestUrl = new URL('../../generated/search/manifest.json?v=88c3cb1a83', import.meta.url);

function importAttempt(path, attempt) {
    const url = new URL(path, import.meta.url);
    // Browsers can retain failed imports in their module map. A fragment gives retries
    // a new module identity while addressing the same static HTTP resource.
    if (attempt > 1) url.hash = 'retry-' + attempt;
    return import(url.href);
}

function loadSearchModules(attempt) {
    return Promise.all([
        importAttempt('./searchEngine.js?v=b91d750a92', attempt),
        importAttempt('../vendor/fuse/7.1.0/fuse.min.mjs', attempt)
    ]);
}

async function fetchJson(fetchImpl, url, options) {
    const response = await fetchImpl(url, options);
    if (!response.ok) throw new Error('Search index request failed: ' + response.status + ' ' + url.pathname);
    return response.json();
}

export function createSearchLoader({
    fetchImpl = globalThis.fetch,
    loadModules = loadSearchModules
} = {}) {
    let pending;
    let attempt = 0;

    async function initialize() {
        const [manifest, [engine, { default: Fuse }]] = await Promise.all([
            fetchJson(fetchImpl, manifestUrl, { cache: 'no-cache' }),
            loadModules(++attempt)
        ]);
        if (manifest?.v !== engine.SEARCH_INDEX_VERSION || typeof manifest.file !== 'string' ||
            !/^index\.json(?:\?v=[0-9a-f]{10})?$/.test(manifest.file)) {
            throw new Error('Unsupported search index manifest');
        }
        const index = await fetchJson(fetchImpl, new URL(manifest.file, manifestUrl), { cache: 'no-cache' });
        return engine.createSearchEngine(index, Fuse);
    }

    return function loadSearch() {
        pending ??= initialize().catch(error => {
            pending = undefined;
            throw error;
        });
        return pending;
    };
}

export const loadSearchEngine = createSearchLoader();
