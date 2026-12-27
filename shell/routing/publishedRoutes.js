import { isHiddenCalculatorRequest } from '../../tools/app/calculatorEntries.js?v=f2321b8070';

const base = 'https://evitania.local';
const locales = ['en', 'ru'];
let browserLocale;
let registry = { byPath: new Map(), byLegacy: new Map(), byEntity: new Map() };

export function setBrowserLocale(locale) {
    browserLocale = locale;
}

function linkLocale() {
    const locale = globalThis.document?.documentElement?.lang;
    return locale === browserLocale ? '' : locale;
}

export function publicPath(path, locale) {
    return locale ? '/' + locale + path : path;
}

export function unprefixedPath(pathname) {
    return pathname.replace(/^\/(en|ru)(?=\/|$)/, '') || '/';
}

function normalizedPath(path) {
    return path.replace(/\/$/, '') || '/';
}

export function legacyRouteKey(href) {
    const url = new URL(href, base);
    url.searchParams.sort();
    return normalizedPath(url.pathname) + url.search + url.hash;
}

function entityKey(url) {
    const path = normalizedPath(url.pathname);
    const params = url.searchParams;
    if (path === '/' && /^#[a-z]+\d*$/.test(url.hash)) return '/#' + url.hash.slice(1).replace(/\d+$/, '');
    const keys = { '/items': 'i', '/smith': 'i', '/cards': 'c', '/bonuses': 'b', '/tools': 'x' };
    const key = keys[path];
    if (path === '/bonuses' && params.get('v') === 'i') {
        const type = params.get('iy');
        if (!type) return '/bonuses?v=i';
        const section = params.has('ih') ? null : params.get('is');
        return '/bonuses?v=i&iy=' + type + (section && !section.includes('-') ? '&is=' + section : '');
    }
    if (!key) return null;
    const id = params.get(key);
    return id && !id.includes(',') ? path + '?' + key + '=' + id : null;
}

export function createPublishedRouteRegistry(entries) {
    const byPath = new Map();
    const byLegacy = new Map();
    const byEntity = new Map();
    for (const [path, href, names, metadata] of entries) {
        if (typeof path !== 'string' || !path.startsWith('/') || !path.endsWith('/') || typeof href !== 'string' || !href.startsWith('/')) {
            throw new Error('Invalid published route');
        }
        const route = { path, href, names, metadata };
        const key = legacyRouteKey(href);
        if (byPath.has(path) || byLegacy.has(key)) throw new Error('Duplicate published route');
        byPath.set(path, route);
        byLegacy.set(key, route);
        const entity = entityKey(new URL(href, base));
        if (entity && !byEntity.has(entity)) byEntity.set(entity, route);
    }
    return { byPath, byLegacy, byEntity };
}

export function configurePublishedRoutes(entries) {
    registry = createPublishedRouteRegistry(entries);
}

export async function loadPublishedRoutes(doc = globalThis.document, fetchImpl = globalThis.fetch) {
    if (!doc?.getElementById('shell-root')?.hasAttribute('data-ssg-rendered')) return;
    const response = await fetchImpl('/generated/published-routes.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Could not load published routes: ' + response.status);
    configurePublishedRoutes(await response.json());
}

function localizedRoute(pathname, routeRegistry = registry) {
    const match = /^\/(en|ru)(?=\/|$)/.exec(pathname);
    const path = unprefixedPath(pathname).replace(/\/?$/, '/');
    const entry = routeRegistry.byPath.get(path);
    return entry ? { ...entry, locale: match?.[1] ?? '' } : null;
}

export function publishedDestination(location = globalThis.location) {
    const route = location && localizedRoute(location.pathname);
    return route ? new URL(route.href, location.origin) : null;
}

export function publishedLinkHref(href, locale = linkLocale(), routeRegistry = registry) {
    if ((locale !== '' && !locales.includes(locale)) || !routeRegistry.byPath.size || typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return href;
    const url = new URL(href, base);
    // Existing public links are also localized when the language changes.
    const current = localizedRoute(url.pathname, routeRegistry);
    if (current && (current.locale || (!url.search && !url.hash))) {
        if (current.path === '/smith/' && routeRegistry.byEntity.has(entityKey(new URL(current.path + url.search, base)))) {
            url.pathname = '/smith';
        } else if (current.path === '/bonuses/' && url.searchParams.get('v') === 'i') {
            url.pathname = '/bonuses';
        } else return publicPath(current.path, locale) + url.search + url.hash;
    }
    const sectionPath = normalizedPath(url.pathname);
    const isMechanics = sectionPath === '/bonuses' && url.searchParams.get('v') === 'i';
    const section = routeRegistry.byPath.get(isMechanics ? '/mechanics/' : sectionPath === '/' ? '/' : sectionPath + '/');
    const route = routeRegistry.byLegacy.get(legacyRouteKey(url.href)) ?? routeRegistry.byEntity.get(entityKey(url)) ??
        (isMechanics ? routeRegistry.byEntity.get('/bonuses?v=i&iy=' + url.searchParams.get('iy')) : null) ?? section;
    if (!route) return href;
    const initial = new URL(route.href, base);
    for (const [key, value] of initial.searchParams) {
        if (url.searchParams.get(key) === value) url.searchParams.delete(key);
    }
    return publicPath(route.path, locale) + url.search + (url.hash === initial.hash ? '' : url.hash);
}

export function publishedEntityLink(section, key, value) {
    if (!value) return null;
    const legacy = '/' + section + '?' + new URLSearchParams({ [key]: value });
    const href = publishedLinkHref(legacy);
    return href === legacy ? null : href;
}

export function activatePublishedLink(event) {
    if (event.currentTarget.tagName !== 'A') return true;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
    event.preventDefault();
    return true;
}

export function publishedRouteTitle(pathname) {
    const route = localizedRoute(pathname);
    return route?.names?.[route.locale || globalThis.document?.documentElement?.lang];
}

export function syncPublishedMetadata(doc = globalThis.document) {
    if (!registry.byPath.size) return;
    const canonical = doc?.querySelector?.('link[rel="canonical"]');
    const location = doc?.defaultView?.location;
    if (!canonical || !location) return;
    let robots = doc.querySelector('meta[data-hidden-calculator-robots]');
    if (isHiddenCalculatorRequest(new URL(location.href))) {
        if (!robots) {
            robots = doc.createElement('meta');
            robots.name = 'robots';
            robots.content = 'noindex';
            robots.setAttribute('data-hidden-calculator-robots', '');
            doc.head.append(robots);
        }
    } else {
        robots?.remove();
    }

    const locale = doc.documentElement.lang;
    const href = publishedLinkHref(location.pathname + location.search + location.hash);
    const section = publishedLinkHref(location.pathname);
    const route = localizedRoute(new URL(href, base).pathname) ?? localizedRoute(new URL(section, base).pathname);
    if (!route) return;
    const origin = new URL(canonical.href).origin;
    const path = publicPath(route.path, route.locale);
    canonical.href = origin + path;
    for (const alternate of doc.querySelectorAll('link[rel="alternate"][hreflang]')) {
        alternate.href = origin + publicPath(route.path, alternate.hreflang === 'x-default' ? '' : alternate.hreflang);
    }
    if (route.names?.[locale]) doc.title = route.names[locale];
    const metadata = route.metadata?.[locale];
    if (!metadata) return;
    const values = {
        'meta[name="description"]': metadata.description,
        'meta[property="og:title"]': route.names[locale],
        'meta[property="og:description"]': metadata.description,
        'meta[property="og:url"]': canonical.href,
        'meta[property="og:image"]': metadata.image,
        'meta[property="og:locale"]': locale === 'ru' ? 'ru_RU' : 'en_US',
        'meta[property="og:locale:alternate"]': locale === 'ru' ? 'en_US' : 'ru_RU'
    };
    for (const [selector, value] of Object.entries(values)) {
        const node = doc.querySelector(selector);
        if (node) node.setAttribute('content', value);
    }
    const schema = doc.getElementById('ssg-structured-data');
    if (schema) {
        const trail = metadata.trail.map(([name, href]) => [name, publicPath(unprefixedPath(href), route.locale)]);
        schema.textContent = structuredPageData(origin, locale, path, route.names[locale], metadata.description, trail);
    }
}

export function refreshPublishedLinks(container, locale = linkLocale()) {
    if (!registry.byPath.size) return;
    for (const link of container.querySelectorAll('a[href]')) {
        const href = link.getAttribute('href');
        const published = publishedLinkHref(href, locale);
        if (href !== published) link.setAttribute('href', published);
    }
}

const escapes = { '"': '\\"', '\\': '\\\\' };

export function encodeCompact(value) {
    if (typeof value === 'string') {
        return '"' + value.replace(/["\\\u0000-\u001f\ud800-\udfff]/gu,
            char => escapes[char] ?? '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0')) + '"';
    }
    if (value === null || Number.isFinite(value)) return String(value);
    if (Array.isArray(value)) return '[' + value.map(encodeCompact).join(',') + ']';
    return '{' + Object.entries(value).map(([key, entry]) => encodeCompact(key) + ':' + encodeCompact(entry)).join(',') + '}';
}

export function structuredPageData(origin, locale, path, title, description, trail) {
    const canonical = origin + path;
    const website = { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: 'Evitania Online', inLanguage: ['en', 'ru'] };
    const webpage = { '@type': 'WebPage', '@id': canonical + '#webpage', url: canonical, name: title, description,
        inLanguage: locale, isPartOf: { '@id': website['@id'] } };
    const graph = [website, webpage];
    if (trail.length > 1) {
        const breadcrumb = { '@type': 'BreadcrumbList', '@id': canonical + '#breadcrumb',
            itemListElement: trail.map(([name, href], index) => ({ '@type': 'ListItem', position: index + 1,
                name, item: origin + href })) };
        webpage.breadcrumb = { '@id': breadcrumb['@id'] };
        graph.push(breadcrumb);
    }
    return encodeCompact({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
}
