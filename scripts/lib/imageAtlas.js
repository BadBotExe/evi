import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildPathIndex, readJsonFile } from './image-atlas.js';
import { loadImageAtlasBuildConfig } from './build-config.js';
import { encodeCompact } from '../build-search-index.js';
import { escapeMarkup } from '../../shell/lib/markup.js';

const origin = 'https://site.invalid';
const percent = value => Number((100 * value).toFixed(7)) + '%';

function cropStyle({ x, y, width, height }, sheet, fit = 'square', focusX = 50) {
    const responsive = fit !== 'square';
    const size = Math.max(width, height);
    const horizontal = (size - width) / 2;
    const vertical = (size - height) / 2;
    const scale = (fit === 'cover' ? 'max(' : 'min(') + 100 / width + 'cqw,' + 100 / height + 'cqh)';
    const dimension = (pixels, offset = 0) => responsive
        ? 'calc(' + (offset ? offset + '% + ' : '') + pixels + ' * ' + scale + ')'
        : percent(pixels / size);
    return [
        'width:' + dimension(sheet.width),
        'height:' + dimension(sheet.height),
        'left:' + dimension(responsive ? -width * focusX / 100 - x : horizontal - x, focusX),
        'top:' + dimension(responsive ? -height / 2 - y : vertical - y, 50),
        'clip-path:inset(' + [
            y / sheet.height, 1 - (x + width) / sheet.width,
            1 - (y + height) / sheet.height, x / sheet.width
        ].map(percent).join(' ') + ')'
    ].join(';');
}

export function compilePictures(manifest, categories = []) {
    const thumbnails = new Map();
    const portraits = new Set();
    for (const category of categories) {
        for (const card of category.cards) {
            const src = card.image_thumb ?? card.image_card;
            if (card.image_card) portraits.add(new URL(card.image_card, origin + '/cards/').pathname);
            if (src) thumbnails.set(new URL(src, origin + '/cards/').pathname, card.thumb_x ?? 50);
        }
    }
    const sources = new Map();
    const rules = [`:where(picture[data-crop]) {
    display: inline-block;
    width: var(--image-size);
    height: var(--image-size);
    position: relative;
    overflow: hidden;
    vertical-align: middle;
}
picture.thumb-img[data-crop], picture.card-art-image[data-crop] { container-type: size; }
picture[data-crop] > img {
    position: absolute;
    max-width: none;
    max-height: none;
    object-fit: fill;
    margin: 0;
}`];
    for (const [file, key] of buildPathIndex(manifest)) {
        const entry = manifest.entries[key];
        const sheet = manifest.atlases[entry.atlas];
        const url = new URL(sheet.path, origin + '/images/');
        const id = sources.size;
        const path = new URL('/' + file, origin).pathname;
        sources.set(path, [id, url.pathname + url.search]);
        rules.push(':where(picture[data-crop="' + id + '"]) {--image-size:' + Math.max(entry.width, entry.height) + 'px}');
        if (portraits.has(path)) {
            rules.push('picture.card-art-image[data-crop="' + id + '"] > img {' + cropStyle(entry, sheet, 'contain') + '}');
        }
        if (thumbnails.has(path)) {
            rules.push('picture.thumb-img[data-crop="' + id + '"] > img {' + cropStyle(entry, sheet, 'cover', thumbnails.get(path)) + '}');
        }
        rules.push('picture[data-crop="' + id + '"] > img {' + cropStyle(entry, sheet) + '}');
    }
    return { sources, css: rules.join('\n') + '\n' };
}

export function pictureMarkup(markup, sources) {
    if (!markup.includes('<img')) return markup;
    return markup.replace(/<picture\b[^>]*>[\s\S]*?<\/picture>|<img\b([^<>]*?)\ssrc="([^"]+)"([^<>]*)>/gi, (original, before, src, after) => {
        if (!src || !URL.canParse(src, origin)) return original;
        const url = new URL(src, origin);
        const match = url.origin === origin && sources.get(url.pathname);
        if (!match) return original;
        const [id, sheet] = match;
        const attributes = before + after;
        const outer = attributes.match(/\s(?:class|style|data-guide-art|width|height)(?:="[^"]*")?/g)?.join('') ?? '';
        const inner = attributes.replace(/\s(?:class|style|data-guide-art|width|height)(?:="[^"]*")?/g, '');
        return `<picture data-crop="${id}"${outer}><source srcset="${escapeMarkup(sheet)}"><img src="${src}"${inner}></picture>`;
    });
}

const imageTemplates = [
    'items/app.js', 'smith/module.js', 'cards/module.js', 'shell/search/searchPanel.js',
    'shell/ui/guideIcons.js', 'shell/routes/aboutSection.js'
];

function compileTemplates(source, registryPath) {
    const result = source.replace(/<img\b([^<>]*?) src="\$\{(?:escapeMarkup\(([\w.]+)\)|([\w.]+))\}"([^<>]*)>/g,
        (tag, before, escaped, direct, after) => {
            const value = escaped ?? direct;
            const attrs = before + after;
            const inner = attrs.replace(/ (?:class|style)="[^"]*"/g, '').replace(/\$\{guideArtAttributes\(src\)\}/g, '');
            const outer = attrs.slice(0, attrs.indexOf(' alt=') < 0 ? 0 : attrs.indexOf(' alt='));
            const fit = attrs.includes('${guideArtAttributes(src)}') ? '${guideArtAttributes(src)}' : '';
            const lookup = 'sheetSources[new URL(' + value + ', document.baseURI).pathname]';
            return '${' + lookup + ' ? `<picture' + outer + fit +
                ' data-crop="${' + lookup + '[0]}"><source srcset="${' + lookup + '[1]}"><img src="${escapeMarkup(' + value + ')}"' +
                inner + '></picture>` : `' + tag + '`}';
        });
    if (result === source) throw new Error('Missing image template in ' + registryPath);
    return "import { sheetSources } from '" + registryPath + "';\n" + result;
}

const vueTemplates = [
    'bonuses/components/SpriteImage.js', 'tools/components/ToolsMobileTabs.js',
    'tools/components/AfkCombatCalculatorPanel.js'
];

function compileVue(source, dependency) {
    const result = source.replace(/<img v-if="([^"]+)"([^>]*?) :src="([^"]+)"([^>]*)>/g,
        (tag, condition, before, value, after) => {
            const lookup = 'pictureSource(' + value + ')';
            const outer = (before + after).match(/ :?class="[^"]*"/g)?.join('') ?? '';
            const inner = after.replace(outer, '');
            return '<picture v-if="' + condition + ' && ' + lookup + '"' + outer +
                ' :data-crop="' + lookup + '[0]"><source :srcset="' + lookup + '[1]">' +
                '<img loading="lazy" :src="' + value + '"' + inner + '></picture>' +
                tag.replace('v-if=', 'v-else-if=');
        });
    if (result === source || !source.includes('    methods: {')) throw new Error('Missing Vue template in ' + dependency);
    return "import { sheetSources } from '" + dependency + "';\n" + result.replace('    methods: {',
        '    methods: {\n        pictureSource(value) { return sheetSources[new URL(value, document.baseURI).pathname]; },');
}

export function pictureStyles(styles) {
    // Match the wrapper with the original type specificity. Only crop rules size the sheet inside it.
    return styles.replace(/(^|[ >,(])img(?=[\s,.#:\[)>+~{])/gm,
        '$1:is(img:where(:not(picture[data-crop] > img)),picture:where([data-crop]))');
}

export function preparePictures(repository, target) {
    const config = loadImageAtlasBuildConfig(repository);
    const manifestPath = join(target, relative(repository, config.manifestPath));
    if (!existsSync(manifestPath)) return new Map();
    const cards = readJsonFile(join(repository, 'cards/cards.json'));
    const { sources, css } = compilePictures(readJsonFile(manifestPath), cards.categories);
    const registry = Object.fromEntries(sources);
    const shared = 'images/sources.js';
    writeFileSync(join(target, shared), 'export const sheetSources = ' + encodeCompact(registry) + '; // cache-stamp-ignore\n', 'utf8');
    for (const file of [...imageTemplates, ...vueTemplates]) {
        const original = readFileSync(join(repository, file), 'utf8');
        const dependency = '../'.repeat(file.split('/').length - 1) + shared;
        const compile = vueTemplates.includes(file) ? compileVue : compileTemplates;
        const compiled = compile(original, dependency);
        writeFileSync(join(target, file), compiled, 'utf8');
    }
    for (const file of ['shell/style.css', 'shell/ui/surfaces.css', 'shell/ui/overlays.css',
        'shell/search/searchPanel.css', 'cards/style.css', 'bonuses/style.css', 'tools/style.css']) {
        const styles = pictureStyles(readFileSync(join(repository, file), 'utf8'));
        writeFileSync(join(target, file), file === 'shell/style.css' ? styles + '\n' + css : styles, 'utf8');
    }
    return sources;
}
