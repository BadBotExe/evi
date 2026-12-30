import { configurePublishedRoutes } from '../routing/navigation.js';


async function readResource(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error('Could not load ' + url + ': ' + response.status);
    return response.json();
}

async function loadRoutes() {
    if (!globalThis.document?.getElementById('shell-root')?.hasAttribute('data-page-rendered')) return;
    configurePublishedRoutes(await readResource('/shell/routing/published-routes.json', { cache: 'no-cache' })); // cache-stamp-ignore
}

await loadRoutes().catch(error => console.error(error));
