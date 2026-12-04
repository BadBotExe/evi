import assert from 'node:assert/strict';
import test from 'node:test';
import { renderItemUsage } from './itemUsageContent.js';

function node(tag, text, className) {
    return {
        tag, text, className, children: [],
        append(...children) { this.children.push(...children); }
    };
}

const context = {
    node,
    renderFlatCatalogRecipe(entries) {
        const list = node('div', null, 'smith-recipe-list');
        list.append(...entries.map(({ target, quantity }) => this.requirementLink({ item_id: target }, quantity)));
        return list;
    },
    requirementLink: ({ item_id }, quantity) => ({ tag: 'a', item_id, quantity }),
    sourceNavigationLink: (text, href, desktop, variant) => ({ tag: 'a', text, href, variant })
};
const petRole = { kind: 'role', source: { type: 'pet' } };
const render = (item, crafting = []) => renderItemUsage(item, { crafting, other: [petRole] }, context);

test('a lone pet use has neither an Other uses heading nor a generic pet link', () => {
    const { children: [group] } = render({ id: 'pet_animated_armor' });
    assert.deepEqual(group.children.map(child => child.tag), ['div']);
    assert.deepEqual(group.children[0].children.map(child => child.tag), ['p']);
});

test('both subsection headings appear when crafting and other uses coexist', () => {
    const content = render({ id: 'material' }, [{ target: 'product', quantity: 2 }]);
    const [crafting, other] = content.children;
    assert.equal(crafting.children[0].tag, 'h3');
    assert.equal(crafting.children[0].text, 'Crafting');
    assert.deepEqual(crafting.children[1].children, [{ tag: 'a', item_id: 'product', quantity: 2 }]);
    assert.equal(other.children[0].tag, 'h3');
    assert.equal(other.children[0].text, 'Other uses');
    assert.match(other.className, /\bcatalog-source-group-accented\b/);
});

test('Slyme sacrifice shows its progression description alongside the pet role', () => {
    const { children: [group] } = render({ id: 'pet_slyme', category: 'pet_slyme' });
    const [role, sacrifice] = group.children;
    assert.deepEqual(role.children.map(child => child.tag), ['p']);
    assert.deepEqual(sacrifice.children.map(child => child.tag), ['p']);
    assert.match(sacrifice.children[0].children[0], /[Ss]acrific/);
});


test('rune socketing is presented before fusion and has no generic sockets link', () => {
    const content = renderItemUsage({ id: 'rune_wir' }, {
        other: [
            { kind: 'fusion', target: 'rune_yur', quantity: 3, chance: 33.3 },
            { kind: 'fusion', target: 'rune_yur', quantity: 9, chance: 100 },
            { kind: 'role', source: { type: 'runes' } }
        ]
    }, context);
    const [primary, other] = content.children;
    assert.match(other.className, /\bcatalog-source-group-accented\b/);
    assert.deepEqual(primary.children.map(child => child.tag), ['div']);
    assert.deepEqual(primary.children[0].children.map(child => child.tag), ['p']);
    assert.equal(other.children[0].tag, 'h3');
    assert.equal(other.children.length, 2);
    const [result] = other.children[1].children;
    assert.equal(result.children[2], 'to obtain');
    assert.equal(result.children[4].item_id, 'rune_yur');
});

test('fusion uses the acquisition label as plain text', () => {
    const label = 'Rune merging in the runestone';
    const { children: [section] } = renderItemUsage({ id: 'rune_wir' }, {
        other: [{ kind: 'fusion', label, target: 'rune_yur', quantity: 3, chance: 33.3 }]
    }, context);
    const row = section.children[0].children[0];
    assert.equal(row.tag, 'span');
    assert.equal(row.children[0], label);
    assert.deepEqual(row.children.filter(child => typeof child === 'object').map(child => child.item_id), ['rune_yur']);
});

test('equipping gear has no Smithing link, while Solid Fuel keeps its Smithing link', () => {
    const gear = renderItemUsage({ id: 'copper_sword' }, {
        other: [{ kind: 'role', source: { type: 'gear' } }]
    }, context);
    assert.deepEqual(gear.children[0].children[0].children.map(child => child.tag), ['p']);

    const fuel = renderItemUsage({ id: 'solid_fuel' }, undefined, context);
    assert.equal(fuel.children[0].children[0].children[0].children[1].href, '/smith?a=sm');
});

test('runeword usage links only the item and shows counts only for repeated runes', () => {
    const { children: [section] } = renderItemUsage({ id: 'rune_wer' }, {
        other: [
            { kind: 'runeword', target: 'runeword_2', quantity: 1 },
            { kind: 'runeword', target: 'runeword_4', quantity: 2 }
        ]
    }, context);
    const [single, repeated] = section.children[0].children;
    assert.equal(single.children[0], 'Used in the runeword');
    assert.equal(single.children.length, 3);
    assert.deepEqual(single.children.filter(child => child.tag === 'a').map(link => link.item_id), ['runeword_2']);
    assert.equal(repeated.children.at(-1), ' ×2');
});

test('engineering upgrades have a plain description alongside separately listed batch uses', () => {
    const source = {
        type: 'engineering_production',
        category: 'sun_scroll',
        name: 'Item Upgrade'
    };
    const content = renderItemUsage({ id: 'idea' }, {
        other: [
            { kind: 'enhancement', source },
            { kind: 'production', target: 'blueprint', quantity: 30 }
        ]
    }, {
        ...context,
        bonusesApp: { data: {
            types: { engineering_production: { key: 'ep' } },
            categories: [{ id: 'sun_scroll', key: 'su' }]
        } }
    });
    const [heading, batch, upgrade] = content.children[0].children;
    assert.equal(heading.text, 'Engineer');
    assert.equal(upgrade.children.length, 1);
    assert.deepEqual(upgrade.children[0].children, [
        'Spend this to increase the Engineer’s ',
        {
            tag: 'a', text: 'production speed', variant: 'plain',
            href: '/bonuses?v=i&iy=ep&is=su'
        },
        ' for ',
        { tag: 'a', item_id: 'sun_scroll', quantity: undefined },
        '.'
    ]);
    assert.deepEqual(batch.children, [{ tag: 'a', item_id: 'blueprint', quantity: 30 }]);
});

test('camp building usage gives the exact star cost in one line and links only the building', () => {
    const source = {
        id: 'camp_mine_building',
        type: 'camp_production',
        category: 'camp_mine',
        name: 'Mine',
        enhancement: { segments: [
            { from_level: 3, to_level: 3, costs: [{ item: 'crimson_geode', amount: 2 }] }
        ] }
    };
    const { children: [section] } = renderItemUsage({ id: 'crimson_geode' }, {
        other: [{ kind: 'enhancement', source }]
    }, {
        ...context,
        bonusesApp: { data: {
            types: { camp_production: { key: 'cp' } },
            categories: [{ id: 'camp_mine', key: 'cpmine' }]
        } }
    });
    const [heading, group] = section.children;
    assert.equal(heading.text, 'Camp');
    assert.equal(group.children.length, 1);
    assert.deepEqual(group.children[0].children, [
        'Upgrading the camp building ',
        { tag: 'a', text: 'Mine', href: '/bonuses?v=i&iq=Mine&iy=cp&is=cpmine', variant: 'plain' },
        ' to 3★ requires 2 of this resource.'
    ]);
});
