import { publishedDestination, publishedLinkHref } from './publishedRoutes.js?v=3773ce5e78';

export const TOP_LEVEL_ROUTES = Object.freeze({
    about: '/',
    bonuses: '/bonuses',
    cards: '/cards',
    catalog: '/items',
    smith: '/smith',
    tools: '/tools'
});

function normalizePathname(pathname = '/') {
    if (!pathname || pathname === '/') return '/';
    if (pathname === '/index.html') return '/';
    return pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

export function resolveTopLevelRoute(pathname = '/') {
    const published = resolvePublishedPath(pathname);
    if (published) return published.routeId;
    const normalizedPath = normalizePathname(pathname);
    if (normalizedPath === '/bonuses' || normalizedPath === '/mechanics') return 'bonuses';
    if (normalizedPath === '/cards') return 'cards';
    if (normalizedPath === '/items' || normalizedPath === '/items/index.html') return 'catalog';
    if (normalizedPath === '/smith') return 'smith';
    if (normalizedPath === '/tools') return 'tools';
    return 'about';
}

// Published pages carry the existing application destination in their HTML. The
// explicit language and entity pathname remain the public address.
export function resolvePublishedPath(pathname) {
    if (/^\/(en|ru)\/guides\/fishing\/for-nerds\/[a-z0-9-]+\/?$/.test(pathname)) {
        return { locale: pathname.split('/')[1], routeId: 'about' };
    }
    const match = /^\/(en|ru)(?:\/(items|bonuses|mechanics|cards|guides|smith|tools)(?:\/[^/]+)?(\/[^/]+)?)?\/?$/.exec(pathname);
    if (!match || (match[3] && match[2] !== 'mechanics' && match[2] !== 'guides')) return null;
    const [, locale, section] = match;
    const routeId = section === 'items' ? 'catalog' : section === 'mechanics' ? 'bonuses' : section === 'guides' || !section ? 'about' : section;
    return { locale, routeId };
}

export function publishedRouteDestination(location = globalThis.location, doc = globalThis.document) {
    const destination = publishedDestination(location);
    if (destination) return destination;
    const root = doc?.getElementById?.('shell-root');
    if (!root || !location || root.dataset.ssgPath !== location.pathname || !root.dataset.ssgHref) return null;
    return new URL(root.dataset.ssgHref, location.origin);
}

export function effectiveRouteSearch(location = globalThis.location, doc = globalThis.document) {
    const destination = publishedRouteDestination(location, doc);
    if (!destination?.search) return location.search || '';
    if (!location.search) return destination.search;
    const params = new URLSearchParams(destination.search);
    for (const [key, value] of new URLSearchParams(location.search)) params.set(key, value);
    return '?' + params.toString();
}

export function effectiveRouteHash(location = globalThis.location, doc = globalThis.document) {
    return location.hash || publishedRouteDestination(location, doc)?.hash || '';
}

export function preservePublishedHref(href, location = globalThis.location, doc = globalThis.document) {
    const destination = publishedRouteDestination(location, doc);
    if (!destination) return href;
    const target = new URL(href, location.origin);
    if ((normalizePathname(target.pathname) === normalizePathname(destination.pathname) || target.pathname === location.pathname) &&
        target.search === destination.search && target.hash === destination.hash) return location.pathname;
    return href;
}

export function buildTopLevelHref(routeId) {
    return TOP_LEVEL_ROUTES[routeId] ?? TOP_LEVEL_ROUTES.about;
}

export function resolveShellRoute(routeKey) {
    if (routeKey === 'bonus') {
        return {
            routeId: 'bonuses',
            href: TOP_LEVEL_ROUTES.bonuses
        };
    }
    if (routeKey === 'item') {
        return {
            routeId: 'bonuses',
            href: `${TOP_LEVEL_ROUTES.bonuses}?v=i`
        };
    }
    if (routeKey === 'catalog') return { routeId: 'catalog', href: TOP_LEVEL_ROUTES.catalog };
    if (routeKey === 'cards') {
        return {
            routeId: 'cards',
            href: TOP_LEVEL_ROUTES.cards
        };
    }
    if (routeKey === 'smith') {
        return {
            routeId: 'smith',
            href: TOP_LEVEL_ROUTES.smith
        };
    }
    if (routeKey === 'tools') {
        return {
            routeId: 'tools',
            href: TOP_LEVEL_ROUTES.tools
        };
    }
    return {
        routeId: 'about',
        href: TOP_LEVEL_ROUTES.about
    };
}

export function maybeNormalizeLegacyTopLevelRoute(urlLike) {
    const url = new URL(urlLike.toString(), 'https://evitania.local');
    const route = resolveTopLevelRoute(url.pathname);
    const locale = resolvePublishedPath(url.pathname)?.locale;
    if (route === 'bonuses' && url.searchParams.get('v') === 'cards') {
        url.pathname = TOP_LEVEL_ROUTES.cards;
        url.searchParams.delete('v');
        return publishedLinkHref(url.pathname + url.search + url.hash, locale);
    }
    if (route === 'bonuses' && url.searchParams.get('v') === 'c') {
        url.pathname = TOP_LEVEL_ROUTES.tools;
        return publishedLinkHref(url.pathname + url.search + url.hash, locale);
    }
    return null;
}
