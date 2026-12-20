const ROUTE_STYLE_LINK_ID = 'shell-route-style';

const ROUTE_STYLE_HREFS = Object.freeze({
    bonuses: '/bonuses/style.css?v=ac404b1b90',
    cards: '/cards/style.css?v=18c1f76788',
    catalog: '/items/style.css?v=594bd4a2f5',
    smith: '/smith/style.css?v=da7c2e5abf',
    tools: '/tools/style.css?v=03673b1755'
});

function resolveRouteStyleHref(routeId) {
    return ROUTE_STYLE_HREFS[routeId] ?? null;
}

function findManagedRouteStyleLink(doc) {
    return doc?.getElementById?.(ROUTE_STYLE_LINK_ID) ?? null;
}

function ensureRouteStyleLink(doc) {
    const existing = findManagedRouteStyleLink(doc);
    if (existing) return existing;
    if (typeof doc?.createElement !== 'function') return null;
    const link = doc.createElement('link');
    link.id = ROUTE_STYLE_LINK_ID;
    link.rel = 'stylesheet';
    const shellStyle = doc.head?.querySelector?.(
        'link[rel="stylesheet"][href="/shell/style.css?v=272606925e"], link[rel="stylesheet"][href^="/shell/style.css?v=272606925e"]'
    );
    if (shellStyle) shellStyle.after(link);
    else doc.head?.appendChild?.(link);
    return link;
}

export function syncShellRouteStyles(routeId, doc = globalThis.document) {
    const targetHref = resolveRouteStyleHref(routeId);
    const existing = findManagedRouteStyleLink(doc);

    if (!targetHref) {
        existing?.remove?.();
        return null;
    }

    const link = existing ?? ensureRouteStyleLink(doc);
    if (!link) return null;
    if (link.getAttribute?.('href') === targetHref) return link;
    link.setAttribute?.('href', targetHref);
    return link;
}

export function getShellRouteStyleHref(routeId) {
    return resolveRouteStyleHref(routeId);
}
