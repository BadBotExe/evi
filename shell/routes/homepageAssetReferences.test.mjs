import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const root = new URL('../../', import.meta.url);

test('Curio pedestals render five statically versionable PNG URLs in order', async () => {
    const source = await readFile(new URL('./aboutSection.js', import.meta.url), 'utf8');
    const urls = [...source.matchAll(/\['(?:common|uncommon|rare|epic|legendary)', '(\/items\/images\/curio\/[^']+)'\]/g)]
        .map(([, url]) => url);
    const markup = renderHomepageDetailMarkup(homepageDetails.curio, []);
    const rendered = [...markup.matchAll(/<img[^>]+src="(\/items\/images\/curio\/[^"]+)"/g)]
        .map(([, url]) => url);

    assert.deepEqual(urls.map(url => url.split('?')[0]), [
        '/items/images/curio/elden_monolith.png',
        '/items/images/curio/urn_flask.png',
        '/items/images/curio/century_tome.png',
        '/items/images/curio/crystal_cranium.png',
        '/items/images/curio/ever_eclipsed_sun.png'
    ]);
    assert.deepEqual(rendered, urls);
    await Promise.all(urls.map(url => access(new URL('.' + url, root))));
});

test('the fishing calculator declares a repo-root URL for progression data', async () => {
    const source = await readFile(new URL('./homepageFishingCalculators.js', import.meta.url), 'utf8');
    const url = source.match(/\.loadFiles\(\['(\/bonuses\/sources\/progression\.json(?:\?[^']+)?)'\]\)/)?.[1];
    assert.ok(url);
    await access(new URL('.' + url, root));
});
