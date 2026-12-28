import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const root = new URL('../../', import.meta.url);

test('Curio shows five pedestal illustrations without example item images', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails.curio, []);
    assert.equal(markup.match(/class="home-curio-pedestal-art"/g).length, 5);
    assert.doesNotMatch(markup, /<img[^>]+src="\/items\/images\/curio\//);
});

test('the fishing calculator declares a repo-root URL for progression data', async () => {
    const source = await readFile(new URL('./homepageFishingCalculators.js', import.meta.url), 'utf8');
    const url = source.match(/\.loadFiles\(\['(\/bonuses\/sources\/progression\.json(?:\?[^']+)?)'\]\)/)?.[1];
    assert.ok(url);
    await access(new URL('.' + url, root));
});
