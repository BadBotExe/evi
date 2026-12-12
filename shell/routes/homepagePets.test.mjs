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
            assert.deepEqual([...markup.matchAll(/class="ui-guide-cell ui-guide-cell-slim ui-diagram-centered ui-diagram-text home-pets-tier">.*?>([^<]+)<\/div>/g)]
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
    assert.equal(links[3][1], 'ui-contextual-link');
    assert.match(markup, /ui-guide-pair ui-guide-pair-tight ui-guide-pair-mobile-tight">[\s\S]*?Leveling up[\s\S]*?Tiering up[\s\S]*?<\/div>/);
    assert.match(markup, /<div class="home-pets-cycle"[^>]+aria-label="Tier 1, Level 1; Tier 1, Level 50; Tier 2, Level 1"/);
    assert.match(markup, /Upgrade cycle/);
    assert.match(markup, /Protecting valuable pets/);
    const flow = markup.match(/class="ui-diagram-flow ui-diagram-flow-centered ui-diagram-flow-wide">([\s\S]*?)<\/section>/)[1];
    const sprites = [...flow.matchAll(/src="([^"]+)"/g)].map(match => match[1].replace(/\?v=[a-f0-9]+$/, ''));
    assert.deepEqual(sprites, ['/shell/images/mechanics/pet-egg.png', '/items/images/pets/slyme.png',
        '/items/images/pets/basic_bat.png']);
    for (const src of sprites) assert.match(readFileSync(new URL(`../..${src}`, import.meta.url), 'base64'), /^iVBOR/);
    assert.deepEqual([...markup.matchAll(/class="home-pets-service ui-panel-with-icon ui-guide-info-row(?: ui-guide-divider ui-guide-divider-before)?">\s*.*?<strong>(.*?)<\/strong>/g)]
        .map(match => match[1]), ['Tiering up', 'Salvaging pets', 'Rerolling stats', 'Changing appearance']);
});

test('Pets guide explains tiering up and salvaging in both locales', () => {
    try {
        setLocale('en');
        assert.match(render(), /Tiering up.*Once a pet reaches level 50, you can increase its tier using Slymes, other pets, or Pet Dust\..*Salvaging pets.*The amount of dust you receive equals the tier XP the pet would grant if sacrificed directly\. This frees up pet slots without losing upgrade resources\./s);
        setLocale('ru');
        const markup = render();
        assert.ok(markup.includes('<strong>Повышение тира</strong><p>После достижения 50-го уровня можно повысить тир питомца, используя слаймов, других питомцев или пыль питомцев.</p>'));
        assert.ok(markup.includes('<strong>Распыление питомцев</strong><p>Ненужных питомцев можно превратить в пыль для повышения тира. Количество полученной пыли соответствует очкам, которые питомец дал бы при непосредственном жертвоприношении. Это позволяет освободить слоты питомцев без потери ресурсов для улучшения.</p>'));
    } finally {
        setLocale('en');
    }
});

test('Pets diagrams share the camp arrow shape and stroke', () => {
    const arrows = /<span class="[^"]*ui-diagram-arrow-right[^"]*" data-guide-icon="arrow-right"[^>]*><\/span>/g;
    const camp = renderHomepageDetailMarkup(homepageDetails.camp, []);
    const campArrow = camp.match(arrows)?.[0];
    assert.ok(campArrow);

    const markup = render();
    assert.deepEqual(markup.match(arrows), Array(4).fill(campArrow));
});
