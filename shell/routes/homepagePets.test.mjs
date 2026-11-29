import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLocale } from '../../i18n/locale.js';
import { renderAboutSectionMarkup, renderHomepageDetailMarkup, resolveHomepageDetail } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

const render = () => renderHomepageDetailMarkup(homepageDetails.pets, []);

test('Pets chip has a direct detail URL and preserves section order in both locales', () => {
    assert.match(renderAboutSectionMarkup(), /<button[^>]+data-home-detail="pets"/);
    assert.equal(resolveHomepageDetail('?detail=pets'), 'pets');
    try {
        for (const [locale, item, rank, headings] of [
            ['en', 'Canned Knowledge', 'Tier', ['Obtaining pets', 'Stats and tiers', 'Upgrading pets',
                'Instant leveling', 'Slymes', 'Managing pets']],
            ['ru', 'Консервированные Знания', 'Ранг', ['Получение питомцев', 'Характеристики и ранги',
                'Улучшение питомцев', 'Мгновенное повышение уровня', 'Слизни', 'Управление питомцами']]
        ]) {
            setLocale(locale);
            const markup = render();
            assert.deepEqual([...markup.matchAll(/<h2[^>]*>.*?<\/span>(.*?)<\/h2>/g)].map(match => match[1]), headings);
            assert.ok(markup.includes(`href="/items?i=ck" data-shell-link>${item}</a>`));
            assert.deepEqual([...markup.matchAll(/class="home-pets-tier">.*?>([^<]+)<\/div>/g)]
                .map(match => match[1]), [1, 2, 3, 4, 5, 6].map(value => `${rank} ${value}`));
        }
    } finally {
        setLocale('en');
    }
});

test('Pets detail preserves paired upgrades, diagrams, service rows, and link placement', () => {
    const markup = render();
    const links = [...markup.matchAll(/<a class="([^"]+)" href="([^"]+)"/g)];
    assert.deepEqual(links.map(match => match[2].replaceAll('&amp;', '&')), [
        '/bonuses?v=i&iy=p', '/items?t=pt', '/bonuses?v=i&iy=p', '/items?i=ck'
    ]);
    assert.ok(links.slice(0, 3).every(match => match[1].includes('ui-contextual-link')));
    assert.equal(links[3][1], 'home-text-link');
    assert.match(markup, /home-detail-pair">[\s\S]*?Leveling up[\s\S]*?Tiering up[\s\S]*?<\/div>/);
    assert.match(markup, /<svg class="home-pets-cycle"[^>]+aria-label="Tier 1, Level 1; Tier 1, Level 50; Tier 2, Level 1"/);
    assert.match(markup, /Upgrade cycle/);
    assert.match(markup, /Protecting valuable pets/);
    const flow = markup.match(/class="home-pets-flow">([\s\S]*?)<\/section>/)[1];
    const sprites = [...flow.matchAll(/src="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(sprites, ['/shell/images/mechanics/pet-egg.png', '/items/images/pets/slyme.png',
        '/items/images/pets/basic_bat.png']);
    for (const src of sprites) assert.match(readFileSync(new URL(`../..${src}`, import.meta.url), 'base64'), /^iVBOR/);
    assert.deepEqual([...markup.matchAll(/class="home-pets-service">\s*.*?<strong>(.*?)<\/strong>/g)]
        .map(match => match[1]), ['Tiering up', 'Rerolling stats', 'Changing appearance']);
});

