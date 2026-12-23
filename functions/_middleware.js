import { createPublishedRouteRegistry, publishedLinkHref } from '../shell/routing/publishedRoutes.js';
import { isHiddenCalculatorRequest } from '../tools/app/calculatorEntries.js';

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '');

  const htmlPaths = ['', '/index.html', '/bonuses', '/bonuses/index.html',
    '/cards', '/cards/index.html', '/items', '/items/index.html', '/tools', '/tools/index.html'];

  if (path === '/mechanics') return Response.redirect(new URL('/en/mechanics/' + url.search, url), 301);

  const hiddenCalculator = isHiddenCalculatorRequest(url);
  const sourcePage = /^(?:\/(en|ru))?\/bonuses(?:\/index\.html)?$/.exec(path);
  if (sourcePage && url.searchParams.get('v') === 'i' && context.env?.ASSETS && !hiddenCalculator) {
    const manifest = await context.env.ASSETS.fetch(new Request(new URL('/generated/published-routes.json', url)));
    if (manifest.ok) {
      const registry = createPublishedRouteRegistry(await manifest.json());
      const locale = sourcePage[1] ?? 'en';
      const destination = publishedLinkHref('/bonuses' + url.search, locale, registry);
      if (destination.startsWith('/' + locale + '/mechanics/')) {
        return Response.redirect(new URL(destination, url), 301);
      }
    }
  }

  const response = await next();
  const localizedHtml = /^\/(en|ru)\/(tools|bonuses|mechanics)(?:\/|$)/.test(path);
  if (!htmlPaths.includes(path) && !localizedHtml && !hiddenCalculator) {
    return response;
  }

  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  // Явно сбрасываем Cloudflare edge cache
  headers.set('CDN-Cache-Control', 'no-store');
  headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
  if (hiddenCalculator || url.hostname.endsWith('.pages.dev') || url.hostname.endsWith('.workers.dev')) {
    headers.set('X-Robots-Tag', 'noindex');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}