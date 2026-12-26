import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { buildPageCatalog, loadPageData, localizedPath, siteLocales, siteOrigin } from './lib/ssg-pages.js';
import { renderPage, pageMetadata } from './lib/ssg-markup.js';
import { setLocale } from '../i18n/locale.js';
import { encodeCompact, serializeSearchIndex, publishSearchIndex } from './build-search-index.js';

const repository = fileURLToPath(new URL('../', import.meta.url));
const publicDirectories = ['bonuses', 'cards', 'generated', 'i18n', 'images', 'items', 'shell', 'smith', 'tools'];
const templateByRoute = { about: 'index.html', bonuses: 'bonuses/index.html', catalog: 'items/index.html', cards: 'cards/index.html', smith: 'smith/index.html', tools: 'tools/index.html' };
const verificationFiles = ['yandex_5bc06d7e70b17065.html'];
const fileLimit = 20000;
const sizeLimit = 25 * 1024 * 1024;

function write(directory, path, value) {
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, value, 'utf8');
}
function copyPublicDirectory(source, target) {
    mkdirSync(target, { recursive: true });
    for (const entry of readdirSync(source, { withFileTypes: true, encoding: 'utf8' })) {
        if (entry.name.startsWith('.') || /(?:\.test\.(?:mjs|js)|\.md)$/i.test(entry.name)) continue;
        const from = join(source, entry.name);
        const to = join(target, entry.name);
        if (entry.isDirectory()) copyPublicDirectory(from, to);
        else if (entry.isFile()) copyFileSync(from, to);
    }
}
export function sitemap(catalog) {
    const entries = catalog.pages.flatMap(page => siteLocales.map(locale => {
        const url = siteOrigin + localizedPath(page, locale);
        const alternates = [...siteLocales.map(language => `<xhtml:link rel="alternate" hreflang="${language}" href="${siteOrigin + localizedPath(page, language)}"/>`),
            `<xhtml:link rel="alternate" hreflang="x-default" href="${siteOrigin + localizedPath(page, 'en')}"/>`].join('');
        return `<url><loc>${url}</loc>${alternates}</url>`;
    }));
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + entries.join('\n') + '\n</urlset>\n';
}
export function publicationHeaders(current) {
    const htmlHeaders = '\n  Cache-Control: no-cache, no-store, must-revalidate\n  CDN-Cache-Control: no-store\n  Cloudflare-CDN-Cache-Control: no-store\n';
    const paths = ['/', '/index.html', ...Object.values(templateByRoute).filter(path => path !== 'index.html')
        .flatMap(path => ['/' + dirname(path), '/' + dirname(path) + '/', '/' + path]),
        '/en', '/en/*', '/ru', '/ru/*', '/404.html', '/robots.txt', '/sitemap.xml'];
    const verificationPaths = verificationFiles.flatMap(file => ['/' + file, '/' + basename(file, '.html')]);
    return current.trimEnd() + '\n\n' + [...paths, ...verificationPaths].map(path => path + htmlHeaders).join('\n') +
        '\n/generated/published-routes.json\n  Cache-Control: public, max-age=0, must-revalidate\n' +
        `\nhttps://:project.pages.dev/*\n  X-Robots-Tag: noindex\nhttps://:version.:project.pages.dev/*\n  X-Robots-Tag: noindex\nhttps://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex\n`;
}
function validateOutput(directory) {
    let files = 0;
    let bytes = 0;
    function visit(path) {
        for (const entry of readdirSync(path, { withFileTypes: true, encoding: 'utf8' })) {
            const fullPath = join(path, entry.name);
            if (entry.isDirectory()) visit(fullPath);
            else if (entry.isFile()) {
                const size = statSync(fullPath).size;
                assert(size <= sizeLimit, 'Cloudflare file size limit exceeded: ' + relative(directory, fullPath));
                files++;
                bytes += size;
            }
        }
    }
    visit(directory);
    assert(files <= fileLimit, 'Cloudflare file count limit exceeded: ' + files);
    return { files, bytes };
}
export function serializePublishedRoutes(catalog, data) {
    const entries = catalog.pages.map(page => {
        const metadata = Object.fromEntries(siteLocales.map(locale => [locale, pageMetadata(page, data, catalog, locale)]));
        const names = Object.fromEntries(siteLocales.map(locale => [locale, metadata[locale].title]));
        const details = Object.fromEntries(siteLocales.map(locale => {
            const { description, image, trail } = metadata[locale];
            return [locale, { description, image, trail }];
        }));
        return [page.path, page.href, names, details];
    });
    setLocale('en');
    return encodeCompact(entries) + '\n';
}
function buildFiles(directory, catalog, data) {
    for (const name of publicDirectories) copyPublicDirectory(join(repository, name), join(directory, name));
    copyFileSync(join(repository, 'favicon.ico'), join(directory, 'favicon.ico'));
    copyFileSync(join(repository, '_routes.json'), join(directory, '_routes.json'));
    for (const file of verificationFiles) copyFileSync(join(repository, file), join(directory, file));
    write(directory, '_redirects', verificationFiles.map(file => '/' + file + ' /' + basename(file, '.html') + ' 200').join('\n') + '\n');
    const templates = Object.fromEntries(Object.entries(templateByRoute)
        .map(([routeId, path]) => [routeId, readFileSync(join(repository, path), 'utf8')]));
    for (const page of catalog.pages) {
        const template = templates[page.routeId];
        for (const locale of siteLocales) {
            const path = localizedPath(page, locale).slice(1) + 'index.html';
            write(directory, path, renderPage(template, page, data, catalog, locale));
        }
        if (page.kind === 'section' && page.id === page.routeId) {
            write(directory, templateByRoute[page.routeId], renderPage(template, page, data, catalog, 'en', { legacy: true }));
        }
    }
    write(directory, 'generated/published-routes.json', serializePublishedRoutes(catalog, data));
    write(directory, 'robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml\n`);
    write(directory, 'sitemap.xml', sitemap(catalog));
    write(directory, '_headers', publicationHeaders(readFileSync(join(repository, '_headers'), 'utf8')));
    write(directory, '404.html', '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | Evitania Online</title></head><body><main><h1>Page not found</h1><p><a href="/en/">Evitania Online</a></p></main></body></html>\n');
    publishSearchIndex(join(directory, 'generated', 'search'), serializeSearchIndex());
}

export function buildSsg(output = join(repository, 'dist')) {
    const target = resolve(output);
    const inRepository = relative(repository, target);
    assert(target !== resolve(repository) && (!inRepository.startsWith('..' + sep) ? inRepository === 'dist' : true),
        'The only permitted build output inside the repository is dist');
    mkdirSync(dirname(target), { recursive: true });
    const stage = mkdtempSync(join(dirname(target), '.' + basename(target) + '-'));
    const old = target + '.previous-' + randomUUID();
    try {
        const data = loadPageData();
        data.buildDate = new Date().toISOString().slice(0, 10);
        const catalog = buildPageCatalog(undefined, data);
        buildFiles(stage, catalog, data);
        const { files, bytes } = validateOutput(stage);
        if (existsSync(target)) {
            assert(existsSync(join(target, 'sitemap.xml')) && existsSync(join(target, 'en', 'index.html')), 'Output directory is not an SSG build');
            renameSync(target, old);
        }
        try { renameSync(stage, target); }
        catch (error) {
            if (existsSync(old)) renameSync(old, target);
            throw error;
        }
        if (existsSync(old)) rmSync(old, { recursive: true, force: true });
        return { pages: catalog.pages.length * siteLocales.length, files, bytes };
    } finally {
        if (existsSync(stage)) rmSync(stage, { recursive: true, force: true });
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const start = performance.now();
    const result = buildSsg(process.argv[2]);
    console.log(`Generated ${result.pages} public HTML pages (${result.files} files, ${Math.round(result.bytes / 1024 / 1024)} MiB) in ${((performance.now() - start) / 1000).toFixed(1)} seconds.`);
}
