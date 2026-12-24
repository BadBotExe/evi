import gameRu from '../../i18n/game-ru.js?v=da4d80f411';
import { campCatReferencePanel } from './campCatReference.js?v=d718bd8942';
import { activeItemNavigation, buildItemNavigation, defaultItemType } from './itemNavigation.js?v=6eff63cf00';
import { attackSynonyms, expandSearchAbbreviations, normalizeSearchText } from '../../shell/search/searchQuery.js?v=ba06b3a3e8';
import {
    DEFAULT_ITEM_CATEGORY_ID,
    formatFixedNumber,
} from '../lib/utils.js?v=c411872a46';

function createSearchMatcher(value) {
    const query = value.trim().toLowerCase();
    const variants = new Set([query]);
    const prefix = query.length >= 3 && attackSynonyms.terms.some(term => term.toLowerCase().startsWith(query));
    for (const term of attackSynonyms.terms) {
        const alias = term.toLowerCase();
        variants.add(prefix ? alias : query.replace(attackSynonyms.pattern, alias));
    }
    const normalized = normalizeSearchText(query);
    const terms = [normalized, ...expandSearchAbbreviations(query)];
    return text => {
        if (!text) return false;
        const lower = text.toLowerCase();
        for (const variant of variants) {
            if (lower.includes(variant)) return true;
        }
        if (!normalized) return false;
        const name = normalizeSearchText(lower);
        if (terms.some(term => name.includes(term))) return true;
        return expandSearchAbbreviations(name).some(alias => terms.some(term => alias.includes(term)));
    };
}

function itemSubfilters(app, sources) {
    if (app.itemSubfilterMode === 'category') {
        const entries = (app.data.categories ?? [])
            .map(category => ({
                id: category.id,
                label: category.label,
                color: category.color,
                count: sources.filter(src => src.category === category.id).length
            }))
            .filter(entry => entry.count);
        const defaultCount = sources.filter(src => !src.category).length;
        if (defaultCount) {
            entries.push({
                id: DEFAULT_ITEM_CATEGORY_ID,
                label: app.itemTypeLabel(app.activeItemType),
                color: app.typeColor(app.activeItemType),
                count: defaultCount
            });
        }
        return entries;
    }
    if (app.itemSubfilterMode === 'slot') {
        return [...new Set(sources.map(src => src.slot).filter(Boolean))]
            .map(slot => ({
                id: slot,
                label: app.slotLabel(slot),
                color: app.slotColor(slot),
                count: sources.filter(src => src.slot === slot).length
            }));
    }
    return [];
}

export const viewStateComputed = {
    appRef() {
        return this;
    },

    reportUrl() {
        const titlePrefix = this.sectionKind === 'tools' ? '[Tools] Issue' : '[Bonuses] Issue';
        return `https://github.com/badbotexe/evi/issues/new?title=${encodeURIComponent(titlePrefix)}&body=${encodeURIComponent('**Bonus:** ' + (this.selectedBonus ?? 'N/A') + '\n\n**Description:**\n')}`;
    },

    visibleSourceTypes() {
        if (!this.data?.sources?.length) return [];
        return Object.entries(this.data.types).filter(([type]) =>
            this.data.sources.some(src => src.type === type)
        );
    },

    filteredBonusTypes() {
        if (!this.data) return [];
        const matches = createSearchMatcher(this.bonusSearch);
        return [...this.data.bonus_types]
            .sort((a, b) => (this.$label?.(a.label) ?? a.label).localeCompare(this.$label?.(b.label) ?? b.label))
            .filter(bt => matches(bt.label) || matches(gameRu.stat[bt.id] ?? this.$label?.(bt.label)));
    },

    groupedSources() {
        if (!this.data || !this.selectedBonus) return {};
        const ids = this._resolveBonusIds(this.selectedBonus);
        const groups = {};
        for (const src of this.data.sources) {
            const matching = this._bonusEntriesForBonusView(src, ids);
            if (!matching.length) continue;
            if (!groups[src.type]) groups[src.type] = [];
            groups[src.type].push({ src, bonuses: matching });
        }
        return groups;
    },

    filteredGroupedSources() {
        if (!this.bonusSourceSearch.trim()) return this.groupedSources;
        const matches = createSearchMatcher(this.bonusSourceSearch);
        const groups = {};
        for (const [type, entries] of Object.entries(this.groupedSources)) {
            const filteredEntries = entries.filter(({ src }) => matches(this.sourceSearchText(src)));
            if (filteredEntries.length) groups[type] = filteredEntries;
        }
        return groups;
    },

    visibleTypes() {
        if (!this.data) return [];
        return Object.entries(this.data.types).filter(([type]) => this.filteredGroupedSources[type]?.length);
    },

    itemTypeEntries() {
        if (!this.data?.sources?.length) return [];
        return this.visibleSourceTypes.map(([type, def]) => ({
            type,
            def,
            count: this.data.sources.filter(src => src.type === type).length
        }));
    },

    calcEntries() {
        return [];
    },

    activeCalc() {
        return this.selectedCalc ?? this.calcEntries[0]?.id ?? null;
    },

    activeItemType() {
        return this.itemType ?? defaultItemType(this.itemTypeEntries);
    },

    itemNavigation() {
        if (!this.data) return { groups: [], destinations: [] };
        return buildItemNavigation(this.data, this.itemTypeEntries, label => this.$label(label));
    },

    mobileItemEntries() {
        const counts = new Map(this.itemTypeEntries.map(entry => [entry.type, entry.count]));
        const withCount = node => {
            if (node.kind === 'group') return { ...node, children: node.children.map(withCount) };
            const { typeId, section } = node.target;
            const count = section ? this.data.sources.filter(source =>
                source.type === typeId && source[section.mode] === section.id).length : counts.get(typeId);
            return { ...node, count };
        };
        return this.itemNavigation.groups.flatMap(group => group.children.map(entry => {
            if (!entry.children?.length) return withCount(entry);
            if (!entry.target) {
                const count = entry.children.reduce((total, child) => total + counts.get(child.target.typeId), 0);
                return { ...entry, children: entry.children.map(withCount), count };
            }
            const count = counts.get(entry.target.typeId);
            const children = [
                { id: entry.id, label: this.$label('All'), target: entry.target, count },
                ...entry.children.map(withCount)
            ];
            return { ...entry, children, count };
        }));
    },

    activeItemNavigation() {
        return activeItemNavigation(this.itemNavigation.destinations, this.activeItemType,
            this.itemSubfilterMode, this.selectedItemSectionIds);
    },

    itemSubfilterMode() {
        const sources = this.data?.sources?.filter(src => src.type === this.activeItemType) ?? [];
        if (!sources.length) return null;
        if (sources.some(src => src.category)) return 'category';
        const slots = [...new Set(sources.map(src => src.slot).filter(Boolean))];
        return slots.length > 1 ? 'slot' : null;
    },

    itemSubfilterEntries() {
        return itemSubfilters(this, this.filteredItemSources);
    },

    itemSectionCatalog() {
        return itemSubfilters(this, this.data?.sources?.filter(src => src.type === this.activeItemType) ?? []);
    },

    selectedItemSectionIds() {
        if (this.itemSectionAllMode) return [];
        return this.itemSectionCatalog.filter(entry => !this.hiddenItemSections.has(entry.id)).map(entry => entry.id);
    },

    filteredItemSources() {
        if (!this.data?.sources?.length || !this.activeItemType) return [];
        const matches = createSearchMatcher(this.itemSearch);
        return this.data.sources
            .filter(src => src.type === this.activeItemType)
            .filter(src => matches(this.sourceSearchText(src)));
    },

    itemSections() {
        if (!this.filteredItemSources.length) return [];
        if (this.itemSubfilterMode === 'category') {
            return this.itemSubfilterEntries
                .map(filter => ({
                    id: filter.id,
                    label: filter.label,
                    color: filter.color,
                    items: this.filteredItemSources.filter(src =>
                        filter.id === DEFAULT_ITEM_CATEGORY_ID ? !src.category : src.category === filter.id
                    )
                }))
                .filter(section => section.items.length);
        }
        if (this.itemSubfilterMode === 'slot') {
            return this.itemSubfilterEntries
                .map(filter => ({
                    id: filter.id,
                    label: filter.label,
                    color: filter.color,
                    items: this.filteredItemSources.filter(src => src.slot === filter.id)
                }))
                .filter(section => section.items.length);
        }
        const typeDef = this.data?.types?.[this.activeItemType];
        return [{
            id: this.activeItemType,
            label: typeDef?.label ?? this.activeItemType,
            color: typeDef?.tag_style?.color ?? '#888',
            items: this.filteredItemSources
        }];
    },

    visibleItemSections() {
        if (this.itemSectionAllMode) return this.itemSections;
        return this.itemSections.filter(section => !this.hiddenItemSections.has(section.id));
    },

    renderedItemSections() {
        const sections = this.visibleItemSections;
        if (this.activeItemType !== 'base_stats' || !sections.length) return sections;
        return [{
            id: 'base_stats',
            label: this.itemTypeLabel('base_stats'),
            color: this.typeColor('base_stats'),
            items: sections.flatMap(section => section.items)
        }];
    },

    itemSectionPanels() {
        if (!this.activeItemType) return [];
        if (this.activeItemType === 'engineering_production') {
            const rows = Object.entries(this.data?.engineering_stockpiles ?? {})
                .filter(([id, capacity]) => this.isItemSectionVisible(id) && Number.isSafeInteger(capacity))
                .map(([id, capacity]) => ({ id, label: this.categoryLabel(id), value: formatFixedNumber(capacity) }));
            return rows.length ? [{ id: 'engineering_stockpiles', title: 'Production limits', rows }] : [];
        }
        if (this.activeItemType === 'camp_production') {
            const tavern = this.filteredItemSources.find(source => source.id === 'camp_tavern_building');
            const panel = campCatReferencePanel(tavern);
            return panel ? [panel] : [];
        }
        const panelsByType = {
            pet: [this.petReferencePanel()]
        };
        return panelsByType[this.activeItemType]?.filter(Boolean) ?? [];
    },

    allItemSectionsVisible() {
        return this.itemSectionAllMode;
    },

    maxItemsAvail() {
        if (!this.data || !this.selectedBonus) return [];
        return this._applyMaxPanelEdits(this._calcItems(true, this.data._base_sources, 'base'), 'avail', 'base');
    },

    maxItemsActual() {
        if (!this.data || !this.selectedBonus) return [];
        return this._applyMaxPanelEdits(this._calcItems(true, this.data.sources, 'actual'), 'actual', 'actual');
    },

    maxItems() {
        if (this.maxTab === 'actual' && this.saveContext) return this.maxItemsActual;
        return this.maxItemsAvail;
    },

    maxResult() {
        return this._compoundTotal(this.maxItems);
    },

    relevantConditions() {
        if (!this.data || !this.selectedBonus) return this.data?.conditions ?? [];
        const ids = this._resolveBonusIds(this.selectedBonus);
        return this.data.conditions.map(cond => {
            const hasRelevant = Object.values(this.groupedSources)
                .flat()
                .some(({ bonuses }) =>
                    bonuses.some(b => ids.includes(b.bonus) && b.condition === cond.id)
                );
            return { ...cond, disabled: !hasRelevant };
        });
    },
};
