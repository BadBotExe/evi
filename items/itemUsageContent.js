import { gameTerm, t, translateLabel } from '../i18n/locale.js?v=4b38534be7';
import { formatFixedNumber } from '../bonuses/lib/utils.js?v=c411872a46';

const guide = (label, href) => ({ kind: 'mechanic', label, href });
const paragraph = (key, inlineLink) => ({ type: 'paragraph', parts: [{ key, inlineLink }] });
const linkedParagraph = (key, href) => paragraph(key, { ...guide(key + 'Link', href), variant: 'plain' });

const engineerLabel = 'catalog.usage.engineer';

const bonfire = guide('catalog.usage.bonfire', '/#b');
const hourglass = guide('catalog.usage.hourglass', '/#hh');
const descriptions = {
    ash: [{
        mechanic: bonfire.label,
        blocks: [linkedParagraph('catalog.usage.ash', bonfire.href)],
        links: []
    }],
    gold: [{ blocks: [linkedParagraph('catalog.usage.donation', '/#gu')], links: [] }],
    sands_of_time: [{
        mechanic: hourglass.label, blocks: [linkedParagraph('catalog.usage.sand', hourglass.href)], links: []
    }],
    orange_chroma: [{
        mechanic: hourglass.label, blocks: [linkedParagraph('catalog.usage.chromaKnowledge', '/#hh10')], links: []
    }],
    solid_fuel: [{ blocks: [linkedParagraph('catalog.usage.solidFuel', '/smith?a=sm')], links: [] }],
    fate_spiral: [{ blocks: [{ type: 'description' }], links: [] }],
    reforge_feather: [{ blocks: [{ type: 'description' }], links: [] }]
};
const usageDescriptions = new Map([
    ['act_town_shops', { blocks: [paragraph('catalog.usage.actTownShops')], links: [] }],
    ['gem_shop_summary', {
        blocks: [paragraph('catalog.usage.gemShopSummary')], links: [], replaces: ['gem_shop']
    }],
    ['curio_coin_summary', {
        blocks: [paragraph('catalog.usage.curioCoinSummary')], links: [], replaces: ['curios']
    }],
    ['engineer_summary', {
        mechanic: engineerLabel,
        blocks: [paragraph('catalog.usage.engineerSummary')],
        productionBlocks: [paragraph('catalog.usage.engineerSummaryWithProduction')],
        links: [], replaces: ['engineering_production', 'engineer_upgrades']
    }],
    ['hourglass_timeskip', { blocks: [paragraph('catalog.usage.hourglassTimeskip')], links: [] }],
    ['bonfire_tree_unlock', {
        mechanic: bonfire.label,
        blocks: [linkedParagraph('catalog.usage.bonfireTreeUnlock', bonfire.href)],
        links: []
    }]
]);
const fuel = {
    mechanic: bonfire.label,
    blocks: [linkedParagraph('catalog.usage.bonfireFuel', bonfire.href)],
    links: []
};
const sacrifice = {
    blocks: [paragraph('home.pets.slymeCopy')],
    links: []
};

export function itemUsageDescriptions(item) {
    const entries = [...(descriptions[item.id] ?? [])];
    for (const ref of item.usage_refs ?? []) {
        const description = usageDescriptions.get(ref);
        if (description) entries.push(description);
    }
    if ([item.category ?? []].flat().includes('wood') || ['chadcoal', 'palm_face'].includes(item.id)) entries.push(fuel);
    if (item.category === 'pet_slyme') entries.push(sacrifice);
    return entries;
}


function renderLink({ label, href, variant }, { sourceNavigationLink }) {
    return sourceNavigationLink(t(label), href, true, variant);
}

function renderParts(parts, context) {
    return parts.flatMap(part => {
        if (part.item) return context.requirementLink({ item_id: part.item }, part.quantity);
        if (part.href) return renderLink(part, context);
        const text = t(part.key);
        if (!part.inlineLink) return text;
        const [before, after] = text.split('{link}');
        return [before, renderLink(part.inlineLink, context), after];
    });
}

function renderBlock(block, item, context) {
    const { node } = context;
    if (block.type === 'description') return node('p', translateLabel(item.description));
    if (['bullets', 'numbered', 'resources'].includes(block.type)) {
        const numbered = block.type === 'numbered';
        const list = node(numbered ? 'ol' : 'ul', null, numbered ? 'ui-surface-pad-sm' : 'ui-bulleted-list');
        for (const parts of block.items) {
            const entry = node('li');
            entry.append(...renderParts(parts, context));
            list.append(entry);
        }
        return list;
    }
    const heading = block.type === 'subheading';
    const element = node(heading ? 'h4' : 'p', null, heading ? 'ui-guide-heading' : undefined);
    element.append(...renderParts(block.parts, context));
    return element;
}

function isCampBuilding(source) {
    return source.type === 'camp_production' && source.id.endsWith('_building');
}

function campBuildingCosts(source, itemId, bonusesApp) {
    if (!isCampBuilding(source)) return [];
    return source.enhancement.segments.flatMap(({ from_level, to_level, costs = [] }) => {
        if (!Number.isInteger(from_level) || from_level !== to_level) return [];
        const required = costs.filter(cost => cost.item === itemId);
        if (!required.length || !required.every(({ amount }) => Number.isFinite(amount))) return [];
        const quantity = required.reduce((sum, { amount }) => sum + amount, 0);
        return quantity > 0 ? [{ stars: from_level, quantity: bonusesApp.data.items?.get(itemId)?.category === 'fish' ? bonusesApp.formatResourceBreakdownAmount(quantity, itemId) : formatFixedNumber(quantity) }] : [];
    });
}

function renderEnhancement(source, itemId, { node, bonusesApp, sourceNavigationLink }) {
    const name = translateLabel(source.name);
    const type = bonusesApp.data.types[source.type];
    const params = new URLSearchParams({ v: 'i', iq: source.name });
    if (type?.key) params.set('iy', type.key);
    const category = bonusesApp.data.categories?.find(entry => entry.id === source.category)?.key;
    if (category) params.set('is', category);

    function renderLine(message) {
        const [before, after] = message.split('{upgrade}');
        const row = node('div');
        const link = type?.key ? sourceNavigationLink(name, '/bonuses?' + params, true, 'plain') : name;
        row.append(before, link, after);
        return row;
    }

    const costs = campBuildingCosts(source, itemId, bonusesApp);
    if (costs.length) return costs.map(cost => renderLine(t('catalog.usage.campBuildingUpgrade', cost)));
    const mechanic = type?.label && translateLabel(type.label);
    return [renderLine(t(mechanic ? 'catalog.usage.enhancementInMechanic' : 'catalog.usage.enhancement', { mechanic }))];
}

function renderEquipmentStones(entries, { node, requirementLink }, isTrinket) {
    const group = node('div', null, 'catalog-equipment-stones');
    const actions = new Map();
    const dismantleYields = [];
    for (const { action, target, dismantleYield } of entries) {
        if (!actions.has(action)) actions.set(action, []);
        actions.get(action).push(target);
        if (dismantleYield) dismantleYields.push(target);
    }

    function appendUsage(key, targets) {
        const [before, after] = t(key).split('{stones}');
        const row = node('div', null, 'item-popover-row catalog-source-entry');
        const sentence = node('p');
        sentence.append(before);
        for (const [index, target] of targets.entries()) {
            if (index) sentence.append(', ');
            sentence.append(requirementLink({ item_id: target }));
        }
        sentence.append(after);
        row.append(sentence);
        group.append(row);
    }

    for (const [action, targets] of actions) {
        if (isTrinket && action === 'enhance') {
            appendUsage('catalog.usage.trinketEnhance', targets);
            if (dismantleYields.length) appendUsage('catalog.usage.trinketDismantle', dismantleYields);
        } else {
            appendUsage('catalog.usage.equipmentStone.' + action, targets);
        }
    }
    return group;
}

function renderOtherGroup(entries, item, context) {
    const { node, bonusesApp, sourceNavigationLink, requirementLink } = context;
    const first = entries[0];
    if (first.kind === 'production') return context.renderFlatCatalogRecipe(entries, { quantityItem: item });
    if (first.kind === 'equipmentTarget') {
        const group = node('section');
        group.append(node('h3', t('catalog.usage.equipmentTarget.' + first.action), 'item-popover-bonus-section'),
            context.renderFlatCatalogRecipe(entries, { showQuantity: false, showDescription: false }));
        return group;
    }
    const group = node('div', null, 'item-popover-row catalog-source-entry');
    if (first.kind === 'awakening') {
        const [before, after] = t('catalog.usage.awakening').split('{awakening}');
        const link = sourceNavigationLink(gameTerm('hourglassUi', 'awakening'), '/#hh5', true, 'plain');
        const sentence = node('p');
        sentence.append(before, link, after);
        group.append(sentence);
        return group;
    }
    if (first.kind === 'enhancement') {
        if (first.source.type === 'engineering_production') {
            const outputs = new Set(entries.map(({ source }) => source.category));
            const type = bonusesApp.data.types[first.source.type]?.key;
            const parts = t('catalog.usage.engineeringUpgrade').split(/(\{stat\}|\{item\})/);
            for (const output of outputs) {
                const statLabel = t('catalog.usage.productionSpeed');
                const category = bonusesApp.data.categories?.find(entry => entry.id === output)?.key;
                const params = new URLSearchParams({ v: 'i' });
                if (type) params.set('iy', type);
                if (category) params.set('is', category);
                const statRef = sourceNavigationLink(statLabel, '/bonuses?' + params, true, 'plain');
                const row = node('div');
                row.append(...parts.map(part => {
                    if (part === '{stat}') return statRef;
                    if (part === '{item}') return requirementLink({ item_id: output });
                    return part;
                }));
                group.append(row);
            }
            return group;
        }
        group.append(...entries.flatMap(({ source }) => renderEnhancement(source, item.id, context)));
        return group;
    }
    if (first.kind === 'role') {
        const role = first.source.runes?.length ? 'runeword' : first.source.type;
        if (role === 'gear') group.className += ' catalog-gear-use';
        group.append(node('p', t('catalog.usage.role.' + role)));
        return group;
    }
    if (first.kind === 'card') {
        group.append(node('p', t('catalog.usage.card')));
        return group;
    }
    if (first.kind === 'fusion') {
        const row = node('span');
        row.append(translateLabel(first.label), ' ', t('catalog.usage.fusionResult'), ' ',
            requirementLink({ item_id: first.target }));
        group.append(row);
        return group;
    }
    if (first.kind === 'runeword') {
        for (const { target, quantity } of entries) {
            const row = node('div');
            row.append(t('catalog.usage.runeword'), ' ', requirementLink({ item_id: target }));
            if (quantity > 1) row.append(' ×' + formatFixedNumber(quantity));
            group.append(row);
        }
        return group;
    }
    return group;
}

export function renderItemUsage(item, usage, context) {
    const { node } = context;
    const { crafting = [], other = [] } = usage ?? {};
    const descriptions = itemUsageDescriptions(item);
    const replacedGroups = new Set(descriptions.flatMap(description => description.replaces ?? []));
    if (!crafting.length && !other.length && !descriptions.length) return null;
    const content = node('div', null, 'catalog-acquisition');

    function appendGroup(label, children, className = '') {
        if (!children.length) return;
        const group = node('section', null, ['catalog-source-group', className].filter(Boolean).join(' '));
        if (label) group.append(node('h3', t(label), 'item-popover-bonus-section'));
        group.append(...children);
        content.append(group);
    }

    const socketing = other.find(entry =>
        entry.kind === 'role' && entry.source.type === 'runes' && !entry.source.runes?.length
    );
    const groups = new Map();
    for (const entry of other) {
        if (entry === socketing) continue;
        const key = entry.kind === 'enhancement' ? entry.source.type
            : entry.kind === 'fusion' ? 'fusion:' + entry.target
            : entry.kind === 'equipmentTarget' ? entry.kind + ':' + entry.action
            : entry.kind === 'role' && entry.source.type === 'gear' ? 'gearRole' : entry.kind;
        if (replacedGroups.has(key)) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
    }
    const gearRoles = groups.get('gearRole');
    const stones = groups.get('equipmentStone');
    const equipment = [];
    if (gearRoles) equipment.push(renderOtherGroup(gearRoles, item, context));
    if (stones) equipment.push(renderEquipmentStones(stones, context, gearRoles?.some(({ source }) => source.slot === 'trinket')));
    groups.delete('gearRole');
    groups.delete('equipmentStone');
    appendGroup(null, equipment);
    if (socketing) {
        appendGroup(null, [renderOtherGroup([socketing], item, context)]);
    }
    if (crafting.length) {
        appendGroup('catalog.recipe', [context.renderFlatCatalogRecipe(crafting, { quantityItem: item })],
            equipment.length ? 'catalog-source-group-accented' : undefined);
    }

    const mechanics = [
        ['home.hunter', ['hunter_upgrades']],
        [engineerLabel, ['production', 'engineering_production', 'engineer_upgrades']],
        [bonfire.label, ['bonfire_bonuses', 'bonfire_ash', 'bonfire_sacrifice']],
        ['home.camp', ['camp_production']],
        [hourglass.label, ['awakening', 'hourglass']]
    ];
    const notesByMechanic = new Map();
    for (const { blocks, links, mechanic, productionBlocks } of descriptions) {
        const entry = node('div', null, 'item-popover-row catalog-source-entry');
        const visibleBlocks = productionBlocks && groups.has('production') ? productionBlocks : blocks;
        entry.append(...visibleBlocks.map(block => renderBlock(block, item, context)), ...links.map(link => renderLink(link, context)));
        if (!notesByMechanic.has(mechanic)) notesByMechanic.set(mechanic, []);
        notesByMechanic.get(mechanic).push(entry);
    }

    for (const [label, keys] of mechanics) {
        const children = [];
        for (const key of keys) {
            const group = groups.get(key);
            if (!group) continue;
            children.push(renderOtherGroup(group, item, context));
            groups.delete(key);
        }
        const notes = notesByMechanic.get(label) ?? [];
        if (label === engineerLabel) children.unshift(...notes);
        else children.push(...notes);
        appendGroup(label, children, content.children.length ? 'catalog-source-group-accented' : undefined);
    }

    const entries = [...groups.values()].map(group => renderOtherGroup(group, item, context));
    entries.push(...(notesByMechanic.get(undefined) ?? []));
    const hasPreviousGroup = content.children.length > 0;
    appendGroup(hasPreviousGroup ? 'catalog.otherUses' : null, entries,
        hasPreviousGroup ? 'catalog-source-group-accented' : undefined);
    return content;
}
