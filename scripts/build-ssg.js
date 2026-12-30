import { unprefixedPath } from '../shell/routing/navigation.js';
import { preparePictures, pictureMarkup } from './lib/imageAtlas.js';
import { loadImageAtlasBuildConfig, publicationRoot } from './lib/build-config.js';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, lstatSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPageCatalog, loadPageData, localizedPath, addressLocales, siteLocales, siteOrigin } from './lib/ssg-pages.js';
import { renderPage, pageMetadata, structuredPageData } from './lib/ssg-markup.js';
import { setLocale } from '../i18n/locale.js';
import { encodeCompact, serializeSearchIndex, publishSearchIndex } from './build-search-index.js';

const repository = fileURLToPath(new URL('../', import.meta.url));
const publicDirectories = ['bonuses', 'cards', 'i18n', 'images', 'items', 'shell', 'smith', 'tools'];
const templateByRoute = { about: 'index.html', bonuses: 'bonuses/index.html', catalog: 'items/index.html', cards: 'cards/index.html', smith: 'smith/index.html', tools: 'tools/index.html' };
const verificationFiles = ['yandex_5bc06d7e70b17065.html'];
const fileLimit = 20000;
const sizeLimit = 25 * 1024 * 1024;

function collectLocalizedPages(directory, previous) {
    for (const entry of readdirSync(directory, { withFileTypes: true, encoding: 'utf8' })) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) collectLocalizedPages(path, previous);
        else if (entry.isFile() && entry.name === 'index.html') previous.add(path);
        else rmSync(path, { recursive: true });
    }
}

function write(directory, path, value, previous) {
    const file = join(directory, path);
    if (previous?.delete(file)) {
        if (readFileSync(file, 'utf8') === value) return;
        rmSync(file);
    } else {
        mkdirSync(dirname(file), { recursive: true });
    }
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
    const entries = catalog.pages.flatMap(page => addressLocales.map(locale => {
        const url = siteOrigin + localizedPath(page, locale);
        const alternates = [...siteLocales.map(language => `<xhtml:link rel="alternate" hreflang="${language}" href="${siteOrigin + localizedPath(page, language)}"/>`),
            `<xhtml:link rel="alternate" hreflang="x-default" href="${siteOrigin + page.path}"/>`].join('');
        return `<url><loc>${url}</loc>${alternates}</url>`;
    }));
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + entries.join('\n') + '\n</urlset>\n';
}
export function publicationHeaders(current) {
    const htmlHeaders = '\n  Cache-Control: no-cache, no-store, must-revalidate\n  CDN-Cache-Control: no-store\n  Cloudflare-CDN-Cache-Control: no-store\n';
    const paths = ['/', '/index.html', ...Object.values(templateByRoute).filter(path => path !== 'index.html')
        .flatMap(path => ['/' + dirname(path), '/' + dirname(path) + '/', '/' + path]),
        '/guides/*', '/mechanics/*', '/items/*/', '/bonuses/*/', '/cards/*/', '/tools/*/', '/en', '/en/*', '/ru', '/ru/*', '/404.html', '/robots.txt', '/sitemap.xml'];
    const verificationPaths = verificationFiles.flatMap(file => ['/' + file, '/' + basename(file, '.html')]);
    return current.trimEnd() + '\n\n' + [...paths, ...verificationPaths].map(path => path + htmlHeaders).join('\n') +
        '\n/shell/routing/published-routes.json\n  Cache-Control: public, max-age=0, must-revalidate\n' +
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
export function serializePublishedRoutes(catalog, data, renderedMetadata) {
    const entries = catalog.pages.map(page => {
        const metadata = renderedMetadata?.get(page) ?? Object.fromEntries(siteLocales.map(locale => [locale, pageMetadata(page, data, catalog, locale)]));
        const names = Object.fromEntries(siteLocales.map(locale => [locale, metadata[locale].title]));
        const details = Object.fromEntries(siteLocales.map(locale => {
            const { title, description, image, trail } = metadata[locale];
            const schema = structuredPageData(siteOrigin, locale, localizedPath(page, locale), title, description, trail);
            const defaultSchema = locale === 'en'
                ? structuredPageData(siteOrigin, locale, page.path, title, description, trail.map(([name, href]) => [name, unprefixedPath(href)]))
                : undefined;
            return [locale, defaultSchema ? { description, image, schema, defaultSchema } : { description, image, schema }];
        }));
        return [page.path, page.href, names, details];
    });
    setLocale('en');
    return encodeCompact(entries) + '\n';
}
function copyAssets(directory) {
    mkdirSync(directory, { recursive: true });
    copyFileSync(join(repository, 'index.html'), join(directory, 'index.html'));
    for (const name of publicDirectories) copyPublicDirectory(join(repository, name), join(directory, name));
    write(directory, 'shell/app.js', "import './lib/publishedAssets.js';\n" + readFileSync(join(repository, 'shell/app.js'), 'utf8'));
    copyFileSync(join(repository, 'scripts/lib/publishedAssets.js'), join(directory, 'shell/lib/publishedAssets.js'));
    for (const file of ['favicon.ico', 'favicon-32.png', 'favicon-16.png', 'apple-touch-icon.png']) {
        copyFileSync(join(repository, file), join(directory, file));
    }
    copyFileSync(join(repository, '_routes.json'), join(directory, '_routes.json'));
    for (const file of verificationFiles) copyFileSync(join(repository, file), join(directory, file));
    write(directory, '_redirects', verificationFiles.map(file => '/' + file + ' /' + basename(file, '.html') + ' 200').join('\n') + '\n');
}

function generateAssets(directory, script) {
    execFileSync(process.execPath, [join(repository, 'scripts', script + '.js')], {
        cwd: directory,
        env: { ...process.env, EVI_BUILD_CONFIG: join(repository, 'scripts', 'build-config.json') },
        stdio: 'inherit'
    });
}

export function writeLocalizedPages(directory, catalog, data, previous, pictures, templates) {
    const renderedMetadata = new Map();
    for (const page of catalog.pages) {
        const metadata = {};
        renderedMetadata.set(page, metadata);
        const template = templates[page.routeId];
        for (const locale of addressLocales) {
            const path = localizedPath(page, locale).slice(1) + 'index.html';
            const language = locale || 'en';
            metadata[language] ??= pageMetadata(page, data, catalog, language);
            const html = renderPage(template, page, data, catalog, locale, metadata[language]);
            // Compile image URLs after localization so the original src and alt survive serialization.
            write(directory, path, pictureMarkup(html, pictures), previous);
        }
    }
    for (const file of previous) rmSync(file);
    return renderedMetadata;
}

function buildFiles(directory, catalog, data, previous, pictures) {
    const section = join(directory, 'bonuses', 'section.html');
    write(directory, 'bonuses/section/index.html', readFileSync(section, 'utf8'));
    rmSync(section);
    const templates = Object.fromEntries(Object.entries(templateByRoute)
        .map(([routeId, path]) => [routeId, readFileSync(join(directory, path), 'utf8')]));
    const renderedMetadata = writeLocalizedPages(directory, catalog, data, previous, pictures, templates);
    write(directory, 'shell/routing/published-routes.json', serializePublishedRoutes(catalog, data, renderedMetadata));
    write(directory, 'robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteOrigin}/sitemap.xml\n`);
    write(directory, 'sitemap.xml', sitemap(catalog));
    write(directory, '_headers', publicationHeaders(readFileSync(join(repository, '_headers'), 'utf8')));
    write(directory, '404.html', '<!DOCTYPE html>\n<html lang="en"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | Evitania Online</title></head><body><main><h1>Page not found</h1><p><a href="/en/">Evitania Online</a></p></main></body></html>\n');

}

function prepareAssets(target, stage) {
    writeFileSync(join(target, '.build-in-progress'), 'evi', 'utf8');
    if (stage === 'ssg' || !existsSync(join(target, 'index.html'))) {
        copyAssets(target);
    } else if (stage === 'build-image-atlases') {
        for (const { imagesDir } of loadImageAtlasBuildConfig(repository).targets) {
            copyPublicDirectory(imagesDir, join(target, relative(repository, imagesDir)));
        }
    }
    let pictures;
    if (stage === 'ssg' || stage === 'build-image-atlases') {
        generateAssets(target, 'build-image-atlases');
        pictures = preparePictures(repository, target);
    }
    if (stage === 'ssg' || stage === 'build-search-index') {
        publishSearchIndex(join(target, 'shell', 'search'), serializeSearchIndex());
    }
    if (stage === 'ssg' || stage === 'stamp-bonuses-cache') generateAssets(target, 'stamp-bonuses-cache');
    if (stage !== 'ssg' && existsSync(join(target, 'sitemap.xml'))) rmSync(join(target, '.build-in-progress'));
    return pictures;
}

export function prepareOutputDirectory(output, partial = false) {
    const target = resolve(output);
    const inRepository = relative(repository, target);
    assert(target !== resolve(repository) && (!inRepository.startsWith('..' + sep) ? inRepository === 'dist' : true),
        'The only permitted build output inside the repository is dist');
    const previous = new Set();
    const existing = lstatSync(target, { throwIfNoEntry: false });
    if (existing) {
        assert(existing.isDirectory(), 'Output must be a directory');
        const entries = readdirSync(target);
        assert(!entries.length || existsSync(join(target, '.build-in-progress')) || (existsSync(join(target, 'sitemap.xml')) && existsSync(join(target, 'en', 'index.html'))),
            'Output directory is not an SSG build');
        if (partial) return { target, previous };
        for (const entry of entries) {
            const path = join(target, entry);
            if (siteLocales.includes(entry) && lstatSync(path).isDirectory()) collectLocalizedPages(path, previous);
            else rmSync(path, { recursive: true });
        }
    } else {
        mkdirSync(target, { recursive: true });
    }
    return { target, previous };
}

export function buildSsg(output = fileURLToPath(publicationRoot), stage = 'ssg') {
    const partial = stage !== 'ssg';
    const { target, previous } = prepareOutputDirectory(output, partial);
    const pictures = prepareAssets(target, stage);
    if (partial) return;
    const data = loadPageData();
    data.buildDate = new Date().toISOString().slice(0, 10);
    const catalog = buildPageCatalog(undefined, data);
    buildFiles(target, catalog, data, previous, pictures);
    rmSync(join(target, '.build-in-progress'));
    const { files, bytes } = validateOutput(target);
    return { pages: catalog.pages.length * addressLocales.length, files, bytes };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const start = performance.now();
    const argument = process.argv[2];
    if (argument?.startsWith('--')) {
        const stage = argument.slice(2);
        assert(['build-image-atlases', 'stamp-bonuses-cache', 'build-search-index'].includes(stage));
        buildSsg(undefined, stage);
    } else {
        const result = buildSsg(argument);
        console.log(`Generated ${result.pages} public HTML pages (${result.files} files, ${Math.round(result.bytes / 1024 / 1024)} MiB) in ${((performance.now() - start) / 1000).toFixed(1)} seconds.`);
    }
}
