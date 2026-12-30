import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadImageAtlasBuildConfig } from '../../scripts/lib/build-config.js';
import { buildAtlasArtifacts } from '../../scripts/lib/image-atlas.js';
import { auditCss, auditMarkup, buildThemeContract } from '../ui/homepageArchitecture.mjs';
import { compilePictures, pictureMarkup } from '../../scripts/lib/imageAtlas.js';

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

test('build preserves the original guide URL and fitting attributes while cropping the sheet', () => {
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

    const { sources, css } = compilePictures(manifest);
    const image = '<img class="ui-guide-sprite" src="/shell/images/mechanics/camp.png?v=original" alt="Camp" data-guide-art style="--guide-art-scale:1.2">';
    const output = pictureMarkup(image, sources);
    assert.ok(output.includes('<source srcset="/shell/images/mechanics/__atlas.png?v=example">'));
    assert.ok(output.includes('<img src="/shell/images/mechanics/camp.png?v=original" alt="Camp">'));
    assert.ok(output.includes('data-guide-art style="--guide-art-scale:1.2"'));
    assert.match(css, /width:400%;height:400%;left:-50%;top:-100%/);
    assert.equal(pictureMarkup(image, new Map()), image);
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
