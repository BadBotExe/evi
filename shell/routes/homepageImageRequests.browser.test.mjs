import { siteRoot } from '../../scripts/browserTestAssets.js';
import { startBrowser } from '../../scripts/browserTestRuntime.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createReadStream, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildPathIndex } from '../../scripts/lib/image-atlas.js';

const root = siteRoot;
const repository = fileURLToPath(new URL('../..', import.meta.url));
const manifest = JSON.parse(await readFile(join(root, 'images/image-atlas-manifest.json'), 'utf8'));
const sourceFiles = [
    'aboutSection', 'homepageContent', 'homepageCamp', 'homepageHourglass',
    'homepageFishing', 'homepageFishingTemplate'
];
const sourcePaths = new Set((await Promise.all(sourceFiles.map(async file =>
    (await readFile(join(repository, 'shell/routes', file + '.js'), 'utf8'))
        .match(/\/(?:shell|items|bonuses)\/images\/[\w/-]+\.png/g) ?? []
))).flat());

test('every homepage artwork source has a versioned atlas entry', () => {
    assert.ok(sourcePaths.size > 80);
    const paths = buildPathIndex(manifest);
    for (const source of sourcePaths) {
        const entry = manifest.entries[paths.get(source.slice(1))];
        const asset = { url: manifest.atlases[entry?.atlas]?.path };
        assert.match(asset?.url ?? '', /\/__atlas\.png\?v=[a-f0-9]+$/, source);
    }
});

async function visitHomepageGuides() {
    async function until(probe, description) {
        for (let attempt = 0; attempt < 160; attempt++) {
            if (probe()) return;
            await new Promise(resolve => setTimeout(resolve, 25));
        }
        throw new Error(description);
    }

    async function checkArtwork(scope, description) {
        await until(() => scope.querySelector('picture[data-crop] > img') &&
            [...scope.querySelectorAll('img[src*="/images/"]')].every(img =>
                img.currentSrc.includes('/__atlas.png') && getComputedStyle(img).clipPath.startsWith('inset(')),
            'Missing or uncropped sheet artwork in ' + description);
    }

    try {
        const triggerSelector = 'button[data-home-detail], button[data-home-card]';
        await until(() => document.querySelector(triggerSelector), 'Homepage did not mount');
        const triggers = Array.from(document.querySelectorAll(triggerSelector));
        await checkArtwork(triggers[0].closest('.home-section') ?? document, 'initial homepage');
        for (const trigger of triggers) {
            const id = trigger.dataset.homeDetail ?? trigger.dataset.homeCard;
            trigger.click();
            const close = document.querySelector('.ui-overlay-close');
            if (!close) throw new Error('Overlay did not open for ' + id);
            const panel = close.closest('[role="dialog"]');
            await checkArtwork(panel, id);
            if (id === 'classes-talents') {
                const portraits = panel.querySelectorAll('.home-class-tile .ui-guide-sprite-portrait[data-crop]');
                if (portraits.length !== 7) throw new Error('Expected all seven class portraits in the atlas');
                for (const portrait of portraits) {
                    const { width, height } = getComputedStyle(portrait);
                    if (width !== '36px' || height !== '36px') {
                        throw new Error('Expected a 36px class portrait, got ' + width + ' by ' + height);
                    }
                }
            }
            const technical = panel.querySelector('[data-guide-reference="1"]');
            if (technical) {
                technical.click();
                await checkArtwork(panel, id + ' technical guide');
            }
            const next = panel.querySelector('[data-guide-step="1"]');
            for (let section = 1; next && !next.disabled && section < 30; section++) {
                next.click();
                await checkArtwork(panel, id + ' section ' + section);
            }
            close.click();
            await until(() => !document.querySelector('.ui-overlay-close'), 'Overlay did not close for ' + id);
        }
        await fetch('/__atlas_test_result', { method: 'POST', body: 'ok ' + triggers.length });
    } catch (error) {
        await fetch('/__atlas_test_result', { method: 'POST', body: error.stack });
    }
}

test('the browser loads atlas sheets across the homepage and all guide overlays', { timeout: 35000 }, async t => {
    const requests = [];
    const result = Promise.withResolvers();
    const html = await readFile(join(repository, 'index.html'), 'utf8');
    const types = {
        '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
        '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'
    };
    const server = createServer(async (request, response) => {
        const url = new URL(request.url, 'http://localhost');
        requests.push(url);
        if (url.pathname === '/__atlas_test_result') {
            request.setEncoding('utf8');
            let report = '';
            for await (const chunk of request) report += chunk;
            response.end();
            result.resolve(report);
            return;
        }
        if (url.pathname === '/') {
            response.setHeader('Content-Type', 'text/html; charset=utf-8');
            response.end(html.replace('</body>', '<script>(' + visitHomepageGuides + ')()</script></body>'));
            return;
        }
        const base = root;
        const file = resolve(base, '.' + decodeURIComponent(url.pathname));
        if (relative(base, file).startsWith('..') || !existsSync(file)) {
            response.writeHead(404).end();
            return;
        }
        const extension = extname(file);
        response.setHeader('Content-Type', types[extension] ?? 'application/octet-stream');
        const stream = createReadStream(file, { encoding: ['.html', '.js', '.css', '.json', '.svg'].includes(extension) ? 'utf8' : null });
        stream.on('error', () => response.destroy());
        stream.pipe(response);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => {
        server.close();
        server.closeAllConnections();
    });

    const send = await startBrowser(t);
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port });
    const report = await result.promise;
    assert.match(report, /^ok [2-9]\d$/, report);
    const originals = requests.filter(url => sourcePaths.has(url.pathname));
    assert.deepEqual(originals.map(url => url.pathname + url.search), []);
    const sheets = requests.filter(url => url.pathname.endsWith('/__atlas.png'));
    assert.ok(sheets.length >= 10);
    for (const sheet of sheets) assert.match(sheet.search, /^\?v=[a-f0-9]+$/);
});
