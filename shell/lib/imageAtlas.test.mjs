import assert from 'node:assert/strict';
import test from 'node:test';
import { compilePictures, pictureMarkup, pictureStyles } from '../../scripts/lib/imageAtlas.js';

const manifest = {
    atlases: {
        gear: { path: '../items/images/gear/act1/__atlas.png', width: 256, height: 128 }
    },
    entries: {
        axe: {
            atlas: 'gear', x: 4, y: 6, width: 24, height: 18,
            source: { root: 'items', dir: 'images/gear/act1', name: 'bronze_axe', extension: 'png' }
        }
    }
};

test('a picture uses its own source URL, sheet URL and centered crop', () => {
    const { sources, css } = compilePictures(manifest);
    const url = '/items/images/gear/act1/bronze_axe.png?quality=1';
    const html = pictureMarkup('<img class="icon" src="' + url + '" alt="Bronze Axe">', sources);
    assert.equal(html, '<picture data-crop="0" class="icon"><source srcset="/items/images/gear/act1/__atlas.png"><img src="' + url + '" alt="Bronze Axe"></picture>');
    assert.match(css, /width:1066\.6666667%;height:533\.3333333%;left:-16\.6666667%;top:-12\.5%/);
    assert.ok(css.includes('clip-path:inset(4.6875% 89.0625% 81.25% 1.5625%)'));
    assert.equal(pictureMarkup(html, sources), html);
});

test('missing entries and external image URLs preserve the original markup', () => {
    const { sources } = compilePictures(manifest);
    for (const img of ['<img src="/missing.png">', '<img src="">', '<img src="https://elsewhere.test/items/images/gear/act1/bronze_axe.png">']) {
        assert.equal(pictureMarkup(img, sources), img);
    }
});

test('image sizing follows the wrapper while the sheet keeps its crop geometry', () => {
    const { css } = compilePictures(manifest);
    assert.ok(css.includes('--image-size:24px'));
    const styles = pictureStyles('.src-img img, .title > :is(img, svg) { width: 100%; height: 100% }');
    const selector = ':is(img:where(:not(picture[data-crop] > img)),picture:where([data-crop]))';
    assert.equal(styles, '.src-img ' + selector + ', .title > :is(' + selector + ', svg) { width: 100%; height: 100% }');
});
