import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gameTerm, setLocale, translateMarkup } from '../../i18n/locale.js';
import { decodeSmithRouteState, resolveSmithRouteState } from '../../smith/app/urlState.js';
import { resolveToolsRouteState } from '../../tools/app/urlState.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const smith = readJson('../../smith/smith.json');
const definitions = readJson('../../bonuses/bonuses.json').bonus_types;
const links = markup => [...markup.matchAll(/href="([^"]+)"/g)].map(([, href]) => new URL(href, 'https://evitania.local'));

test('Smithing and Craft expose their homepage popovers and link to explicit selections in template order', () => {
    const home = renderAboutSectionMarkup(definitions);
    assert.match(home, /data-home-detail="smithing"[\s\S]*?data-home-sprite="copper_sword"/);
    assert.match(home, /home\.craftCopy[\s\S]*?data-home-detail="craft"[\s\S]*?home-goal-pilot-divider[\s\S]*?href="\/tools\?x=s"/);

    for (const id of ['smithing', 'craft']) {
        assert.equal(resolveHomepageDetail(`?detail=${id}`), id);
    }

    const smithingLinks = links(renderHomepageDetailMarkup(homepageDetails.smithing, definitions));
    const craftLinks = links(renderHomepageDetailMarkup(homepageDetails.craft, definitions));
    assert.deepEqual(smithingLinks.map(url => url.pathname), ['/smith', '/smith', '/', '/items', '/bonuses', '/bonuses', '/tools']);
    assert.deepEqual(craftLinks.map(url => url.pathname), ['/bonuses', '/bonuses', '/smith', '/tools']);
    const selectedAct = url => decodeSmithRouteState(resolveSmithRouteState(url.search), { data: smith }).act;
    assert.deepEqual(smithingLinks.slice(0, 2).map(selectedAct), ['act1', 'smeltery']);
    assert.equal(selectedAct(craftLinks[2]), 'act1');
    assert.equal(resolveHomepageDetail(smithingLinks[2].search), 'craft');

    for (const urls of [smithingLinks.slice(4, 6), craftLinks.slice(0, 2)]) {
        assert.deepEqual(urls.map(url => definitions.find(stat => stat.key === url.searchParams.get('b'))?.id),
            ['smeltery_multicraft', 'smeltery_speed']);
    }
    for (const urls of [smithingLinks, craftLinks]) {
        assert.equal(resolveToolsRouteState(urls.at(-1).search).calc, 's');
    }
});

test('Smithing and Craft render official terminology in both languages', () => {
    try {
        for (const locale of ['en', 'ru']) {
            setLocale(locale);
            const markup = ['smithing', 'craft'].map(id =>
                renderHomepageDetailMarkup(homepageDetails[id], definitions)).join('');
            const nodes = [...markup.matchAll(/data-i18n="([^"]+)"/g)].map(([, key]) => ({
                dataset: { i18n: key }
            }));
            translateMarkup({ querySelectorAll: selector => selector === '[data-i18n]' ? nodes : [] });
            const copy = new Map(nodes.map(node => [node.dataset.i18n, node.textContent]));
            assert.equal(copy.get('display:Smeltery'), gameTerm('display', 'Smeltery'));
            assert.equal(copy.get('display:Smeltery Multicraft'), gameTerm('display', 'Smeltery Multicraft'));
            assert.equal(copy.get('stat:smeltery_speed'), gameTerm('stat', 'smeltery_speed'));
            for (const [key, label] of copy) {
                assert.ok(label && label !== key, key);
                if (locale === 'ru') assert.match(label, /\p{Script=Cyrillic}/u);
            }
        }
    } finally {
        setLocale('en');
    }
});
