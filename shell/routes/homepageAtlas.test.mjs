import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadImageAtlasBuildConfig } from '../../scripts/lib/build-config.js';
import { buildAtlasArtifacts } from '../../scripts/lib/image-atlas.js';
import { auditCss, auditMarkup, buildThemeContract } from '../ui/homepageArchitecture.mjs';
import { enhanceHomepageAtlasImages } from './aboutSection.js';

test('the configured shell image target packs mechanics and their nested folders', async () => {
    const repo = fileURLToPath(new URL('../..', import.meta.url));
    const { targets } = loadImageAtlasBuildConfig(repo);
    const target = targets.find(({ id }) => id === 'shell');
    assert.equal(target?.imagesDir, join(repo, 'shell', 'images'));

    const temp = await mkdtemp(join(tmpdir(), 'evi-shell-atlas-'));
    try {
        const images = join(temp, 'shell', 'images');
        const manifestDir = join(temp, 'generated');
        await cp(target.imagesDir, images, { recursive: true });
        const { manifest } = await buildAtlasArtifacts(target.id, images, manifestDir);
        const entries = [
            ['shell:mechanics:camp', 'shell:mechanics'],
            ['shell:mechanics:evitania-online', 'shell:mechanics'],
            ['shell:mechanics:guild:guild', 'shell:mechanics:guild'],
            ['shell:mechanics:hourglass:sand', 'shell:mechanics:hourglass']
        ];
        for (const [key, sheet] of entries) {
            assert.equal(manifest.entries[key]?.atlas, sheet);
            assert.ok(manifest.entries[key].width > 0);
            const { path } = manifest.atlases[sheet];
            assert.match(path, /^\.\.\/shell\/images\/mechanics\/.+\.png\?v=[a-f0-9]{10}$/);
            assert.ok((await stat(join(manifestDir, path.split('?')[0]))).size > 0);
        }
    } finally {
        await rm(temp, { recursive: true, force: true });
    }
});

const manifest = {
    atlases: {
        'shell:mechanics': {
            path: '../shell/images/mechanics/__atlas.png?v=example',
            width: 128,
            height: 128
        }
    },
    entries: {
        'shell:mechanics:camp': {
            atlas: 'shell:mechanics',
            x: 16,
            y: 32,
            width: 32,
            height: 32,
            source: { root: 'shell', dir: 'images/mechanics', name: 'camp', extension: 'png' }
        }
    }
};

function mockGuideImage(source, style) {
    const attributes = new Map([['src', source]]);
    if (style) {
        attributes.set('data-guide-art', '');
        attributes.set('style', style);
    }
    const image = {
        alt: '',
        className: 'ui-guide-sprite ui-guide-sprite-heading',
        parentNode: {},
        getAttribute: name => attributes.get(name),
        hasAttribute: name => attributes.has(name),
        replaceWith(sprite) {
            image.replacement = sprite;
            image.parentNode = null;
        }
    };
    return image;
}

test('homepage shell sprites keep their sizing and art alignment when promoted to the atlas', async () => {
    const style = '--guide-art-scale:1.2;--guide-art-x:0%;--guide-art-y:0%';
    const image = mockGuideImage('/shell/images/mechanics/camp.png?v=original', style);
    const missing = mockGuideImage('/shell/images/mechanics/missing.png');
    const root = {
        querySelectorAll(selector) {
            assert.equal(selector, 'img[src^="/shell/images/"]');
            return [image, missing];
        }
    };
    const sprite = new Map();
    sprite.setAttribute = sprite.set;
    let loadedUrl;
    await enhanceHomepageAtlasImages(root, {
        manifest,
        preload(url) { loadedUrl = url; return Promise.resolve(); },
        createAssetNode(asset, alt, classes) {
            assert.equal(asset.url, loadedUrl);
            assert.match(new URL(asset.url).pathname, /\/shell\/images\/mechanics\/__atlas\.png$/);
            assert.equal(new URL(asset.url).search, '?v=example');
            assert.deepEqual([asset.x, asset.y, asset.width, asset.height], [16, 32, 32, 32]);
            assert.equal(alt, '');
            assert.equal(classes, image.className);
            return sprite;
        }
    });
    assert.equal(image.replacement, sprite);
    assert.ok(sprite.has('data-home-atlas'));
    assert.equal(sprite.get('aria-hidden'), 'true');
    assert.ok(sprite.has('data-guide-art'));
    assert.equal(sprite.get('style'), style);
    assert.equal(missing.replacement, undefined);
});

test('homepage keeps the original shell sprites when the manifest or sheet is unavailable', async () => {
    const source = '/shell/images/mechanics/camp.png?v=original';
    const image = mockGuideImage(source);
    const root = { querySelectorAll: () => [image] };
    const createAssetNode = () => assert.fail('The original image should remain');
    await enhanceHomepageAtlasImages(root, {
        manifest: null,
        preload: () => assert.fail('No sheet to load'),
        createAssetNode
    });
    await enhanceHomepageAtlasImages(root, {
        manifest,
        preload: () => Promise.reject(new Error('Missing sheet')),
        createAssetNode
    });
    assert.equal(image.getAttribute('src'), source);
    assert.equal(image.replacement, undefined);
});

test('measured fitting allows atlas artwork while still rejecting text scaling', async () => {
    const theme = buildThemeContract(await readFile(new URL('../app-theme.css', import.meta.url), 'utf8'));
    const file = 'shell/ui/surfaces.css';
    const selector = 'svg[data-home-atlas][data-guide-art]';
    const transform = 'scale(var(--guide-art-scale)) translate(var(--guide-art-x), var(--guide-art-y))';
    assert.deepEqual(auditCss(file, selector + '{ transform:' + transform + ' }', theme), []);
    assert.ok(auditCss(file, selector + '{ transform:scale(.5) }', theme).some(issue => issue.rule === 'font-scale'));
    assert.ok(auditMarkup('shell/routes/aboutSection.js',
        '<svg data-home-atlas data-guide-art><text>Label</text></svg>', theme
    ).some(issue => issue.rule === 'font-scale'));
});
