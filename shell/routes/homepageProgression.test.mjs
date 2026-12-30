import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { actionsMethods } from '../../bonuses/app/actions.js';
import { BonusUrlState } from '../../bonuses/app/urlState.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails, homepageGuideSections } from './homepageContent.js';

const data = JSON.parse(readFileSync(new URL('../../bonuses/bonuses.json', import.meta.url), 'utf8'));

for (const [profession, key] of [['mining', 'pi'], ['woodcutting', 'pw']]) {
    test(`${profession} progression appears immediately before related stats and links to its own tree`, () => {
        const href = `/bonuses?v=i&iy=pr&is=${key}`;
        const markup = renderHomepageDetailMarkup(homepageDetails[profession], data.bonus_types);
        const sections = [...markup.matchAll(/<section class="ui-guide-section ui-guide-divider ui-guide-divider-before">([\s\S]*?)<\/section>/g)]
            .map(([, content]) => content);
        const index = sections.findIndex(section => section.includes('data-i18n="home.progression"'));

        assert.ok(index >= 0);
        assert.ok(sections[index].includes('<p data-i18n="home.progressionCopy">'));
        assert.ok(sections[index].includes(
            `class="ui-contextual-link" href="${href.replaceAll('&', '&amp;')}"`
        ));
        assert.ok(sections[index + 1]?.includes('data-i18n="home.mining.relatedStats"'));

        const itemSectionCatalog = data.categories.filter(category => category.id.startsWith('progression_'));
        const app = {
            data,
            itemSubfilterMode: 'category',
            itemSectionCatalog,
            setItemSection: actionsMethods.setItemSection
        };
        new BonusUrlState(app).applyItemViewState(new URL(href, 'https://example.test').searchParams);

        assert.equal(app.itemType, 'progression');
        assert.deepEqual(
            itemSectionCatalog.filter(({ id }) => !app.hiddenItemSections.has(id)).map(({ id }) => id),
            [`progression_${profession}`]
        );
    });
}

test('Act 1 groups account milestones and keeps each disclosure independent', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails['account-progression'], data.bonus_types);
    const stages = markup.split('class="home-account-place"').slice(1);
    assert.deepEqual(stages.map(stage => stage.match(/data-place="([^"]+)"/)[1]), [
        'boar', 'town', 'pebble', 'town', 'any', 'plant', 'bringer_of_death', 'town', 'bat', 'town', 'yrsainir'
    ]);
    assert.deepEqual(stages.map(stage => stage.match(/<details/g).length), [3, 3, 1, 3, 1, 1, 2, 3, 1, 2, 2]);
    assert.doesNotMatch(markup, /<details[^>]+name=|Q12gotown|home\.account\.\w+<|undefined|data-guide-icon="person"|Quest \d+/);
    for (const index of [1, 3, 7, 9]) assert.match(stages[index], /act1-town\.png/);
    assert.match(stages[10], /act2-town\.png[\s\S]*Defeating <a [^>]*href="\/cards\?c=yr"[^>]*>Yrsainir, Champion of the Red<\/a> unlocks Act 2/);
    assert.match(stages[0], /Character Level 1/);
    assert.equal(stages[0].match(/Character Level 2</g).length, 2);
    assert.match(stages[7], /Go to Town[\s\S]*visits Wolf[\s\S]*Obtaining a card or unlocking a pet/);
    assert.match(stages[9], /Story quest: Craft Bronze Pickaxe<\/small>/);
    assert.match(stages[9], /10 <a [^>]*href="\/items\?i=sofu"[^>]*>Solid Fuel<\/a>/);
    assert.match(stages[9], /cut trees before completing the quest/);
});

test('Act 1 keeps item links inline and opens the corresponding guides separately', () => {
    const markup = renderHomepageDetailMarkup(homepageDetails['account-progression'], data.bonus_types);
    const cards = [...markup.matchAll(/<details[^>]*>([\s\S]*?)<\/details>/g)].map(match => match[1]);
    const links = card => [...card.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
    const card = title => cards.find(content => content.includes(title));
    assert.doesNotMatch(card('Talents'), /home-account-tree/);
    assert.deepEqual(links(card('Talents')), ['/bonuses?b=ce', '/#ct']);
    assert.match(card('Talents'), />Combat XP<\/a>.*one progression point.*Novice tree.*choose a class/);
    assert.deepEqual(links(card('Auto fight')), []);
    assert.deepEqual(links(card('First character')), ['/cards?c=bo']);
    assert.match(card('First character'), />Boars<\/a> area in Act 1.*in-game quests/);
    assert.deepEqual(links(card('AFK progress')), []);
    assert.deepEqual(links(card('Equipment enhancement')), []);
    assert.deepEqual(links(card('Mine Copper Ore')), ['/cards?c=pe', '/cards?c=cv', '/items?i=coor', '/#mi']);
    assert.deepEqual(links(card('First pet')), ['/items?i=badu', '/items?i=baba', '/#pt']);
    assert.deepEqual(links(card('Craft Bronze Pickaxe')), ['/items?i=bpx', '/items?i=sofu', '/#wc']);
});

test('Account Progression opens a localized preview for each upcoming act', () => {
    const sections = homepageGuideSections['account-progression'];
    assert.deepEqual(sections.map(page => page.title), ['home.quests.act1', 'home.quests.act2', 'home.quests.act3']);
    for (const page of sections.slice(1)) {
        const markup = renderHomepageDetailMarkup(page, data.bonus_types);
        assert.match(markup, /data-i18n="home.account.upcoming">This timeline is a work in progress/);
        assert.doesNotMatch(markup, /home-account-stage|<details/);
    }
});
