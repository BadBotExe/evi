import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { actionsMethods } from '../../bonuses/app/actions.js';
import { BonusUrlState } from '../../bonuses/app/urlState.js';
import { renderHomepageDetailMarkup } from './aboutSection.js';
import { homepageDetails } from './homepageContent.js';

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
