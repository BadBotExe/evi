import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const readJson = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { bonus_types: definitions } = readJson('../../bonuses/bonuses.json');
const items = readJson('../../items/items.json');
const render = () => renderHomepageDetailMarkup(homepageDetails.curio, definitions);

test('Curio chip opens a dedicated detail with the template section order in both languages', () => {
    assert.match(renderAboutSectionMarkup(definitions), /<button[^>]+data-home-detail="curio"/);
    assert.equal(resolveHomepageDetail('?detail=curio'), 'curio');

    try {
        for (const [locale, headings, inlineLabel, catalogLabel] of [
            ['en', ['Curio rarity', 'Pedestals', 'Upgrading Curios', 'Curio Coin production', 'Dismantling Curios'],
                'Fate Spirals', 'Curios and their stats'],
            ['ru', ['Редкость диковинок', 'Пьедесталы', 'Улучшение диковинок', 'Производство монет диковинок', 'Разбор диковинок'],
                'спирали судьбы', 'Диковинки и их характеристики']
        ]) {
            setLocale(locale);
            const markup = render();
            assert.deepEqual([...markup.matchAll(/<h2[^>]*>.*?<\/span>(.*?)<\/h2>/g)].map(match => match[1]), headings);
            assert.ok(markup.includes(`>${inlineLabel}</a>`));
            assert.equal(markup.split(`>${catalogLabel}</span>`).length - 1, 3);
        }
    } finally {
        setLocale('en');
    }
});

test('Curio detail uses distinct catalog and stat link targets in template order', () => {
    const fate = items.find(item => item.id === 'fate_spiral');
    const key = id => definitions.find(stat => stat.id === id).key;
    const catalog = '/bonuses?v=i&iy=cu';
    const links = [...render().matchAll(/<a class="([^"]+)" href="([^"]+)"/g)];
    assert.deepEqual(links.map(match => match[2].replaceAll('&amp;', '&')), [
        `/items?i=${fate.key}`, catalog, catalog,
        `/bonuses?v=b&b=${key('curio_coins')}&c=w`,
        `/bonuses?v=b&b=${key('curio_coin_capacity')}&c=w`, catalog
    ]);
    assert.equal(links[0][1], 'ui-contextual-link');
    assert.ok(links.slice(1).every(match => match[1].includes('ui-contextual-link')));
});

test('Curio detail preserves the pedestal proportions and each numbered Curio sprite', () => {
    const cells = [...render().matchAll(/<div class="home-curio-pedestal [^"]+">([\s\S]*?)<\/div>\s*(\d)\s*<\/div>/g)];
    assert.deepEqual(cells.map(match => Number(match[2])), [1, 2, 3, 4, 5]);
    const styles = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
    assert.match(styles, /\.home-curio-pedestal-art\s*\{[^}]*aspect-ratio: 48 \/ 54/);
    assert.match(styles, /clip-path: polygon\(50% 5\.56%, 75% 27\.78%, 50% 53\.70%, 25% 27\.78%\)/);
    assert.match(styles, /clip-path: polygon\(16\.67% 61\.11%, 83\.33% 61\.11%,[^;]+31\.25% 70\.37%, 16\.67% 70\.37%\)/);
    for (const [, artwork] of cells) {
        const [, sprite] = artwork.match(/<img[^>]+src="(\/items\/images\/curio\/[^"]+)"/);
        assert.ok(items.some(item => typeof item.category === 'string' && item.category.startsWith('curio_') && `/items/${item.icon.split('?')[0]}` === sprite.split('?')[0]));
    }
});
