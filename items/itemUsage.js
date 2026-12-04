function addRequirement(index, itemId, entry) {
    if (!index.has(itemId)) return;
    const entries = index.get(itemId)[entry.group];
    if (!entries.some(existing => existing.key === entry.key)) entries.push(entry);
}

function indexIngredients(index, target, ingredients, entry) {
    if (!index.has(target)) return;
    const totals = new Map();
    for (const { item, quantity } of ingredients) {
        if (item === target || !Number.isFinite(quantity) || quantity <= 0) continue;
        totals.set(item, (totals.get(item) ?? 0) + quantity);
    }
    for (const [item, quantity] of totals) {
        addRequirement(index, item, { ...entry, target, quantity });
    }
}

function enhancementResources(segments) {
    const resources = new Set();
    for (const segment of segments) {
        if (segment.per_level) {
            for (const level of segment.per_level) {
                for (const cost of level) resources.add(cost.item);
            }
        } else if (segment.cycling_items?.length) {
            for (const item of segment.cycling_items) resources.add(item);
        } else {
            for (const cost of segment.costs ?? []) resources.add(cost.item);
        }
    }
    return resources;
}

function indexBonusSources(index, sources) {
    const byId = new Map(sources.map(source => [source.id, source]));
    for (const source of sources) {
        if (source.available === false || source.type === 'cost_example') continue;
        for (const item of enhancementResources(source.enhancement?.segments ?? [])) {
            addRequirement(index, item, { group: 'other', kind: 'enhancement', key: source.id, source });
        }
        if (source.runes?.length) {
            const ingredients = source.runes.map(id => ({ item: byId.get(id)?.item_id, quantity: 1 }));
            indexIngredients(index, source.item_id, ingredients, {
                group: 'other', kind: 'runeword', key: source.id
            });
        }
        if (['gear', 'pet', 'runes', 'curios'].includes(source.type)) {
            addRequirement(index, source.item_id, { group: 'other', kind: 'role', key: source.id, source });
        }
    }
}

function indexEquipmentUses(index, items) {
    const repairable = new Set();
    const universalRepairs = [];

    function addEquipmentUse(id, action, target, dismantleYield = false) {
        if (!index.has(target) || (action === 'repair' && target === id)) return;
        if (action === 'repair') repairable.add(target);
        if (target !== id) {
            addRequirement(index, id, {
                group: 'other', kind: 'equipmentTarget', action, target,
                key: 'equipmentTarget:' + action + ':' + target
            });
        }
        addRequirement(index, target, {
            group: 'other', kind: 'equipmentStone', action, target: id,
            key: 'equipmentStone:' + action + ':' + id,
            ...(dismantleYield ? { dismantleYield } : {})
        });
    }

    for (const { id, equipment_uses, sources } of items) {
        if (equipment_uses?.repair === 'all_repairable') universalRepairs.push(id);
        for (const action of ['enhance', 'repair', 'reforge']) {
            const targets = equipment_uses?.[action];
            if (!Array.isArray(targets)) continue;
            const dismantleYield = action === 'enhance' && sources?.some(source => source.id === 'trinket_dismantle');
            for (const target of targets) addEquipmentUse(id, action, target, dismantleYield);
        }
    }

    for (const id of universalRepairs) {
        for (const target of repairable) addEquipmentUse(id, 'repair', target);
    }
}

export function buildItemUsage(items, { recipes = {}, production = new Map(), sources = [], cards = [] } = {}) {
    const index = new Map(items.map(item => [item.id, { crafting: [], other: [] }]));
    for (const [target, recipe] of Object.entries(recipes)) {
        const ingredients = recipe.ingredients.map(({ item_id, quantity }) => ({ item: item_id, quantity }));
        indexIngredients(index, target, ingredients, { group: 'crafting', kind: 'recipe', key: target });
    }
    for (const [target, ingredients] of production) {
        indexIngredients(index, target, ingredients, { group: 'other', kind: 'production', key: target });
    }
    for (const item of items) {
        for (const source of item.sources ?? []) {
            if (source.id !== 'rune_merge') continue;
            for (const { chance, ingredients } of source.recipes) {
                const signature = ingredients.map(({ item, quantity }) => item + ':' + quantity).sort().join(',');
                indexIngredients(index, item.id, ingredients, {
                    group: 'other', kind: 'fusion', key: item.id + ':' + chance + ':' + signature,
                    chance, label: source.name
                });
            }
        }
    }
    indexBonusSources(index, sources);
    indexEquipmentUses(index, items);
    const awakening = { group: 'other', kind: 'awakening', key: 'awakening' };
    for (const itemId of ['palm_tree_log', 'sunstone_ore', 'gate_building_blocks', 'prism_beacon']) {
        addRequirement(index, itemId, awakening);
    }
    for (const category of cards) {
        for (const card of category.cards ?? []) {
            if (card.placeholder) continue;
            addRequirement(index, card.item_id, { group: 'other', kind: 'card', key: card.id, card });
            if (category.id === 'act3') {
                addRequirement(index, card.modes?.normal?.drops?.[0]?.item, awakening);
            }
        }
    }
    return index;
}

