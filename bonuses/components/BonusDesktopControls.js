import { MobileSectionOptions } from './MobileSectionPicker.js?v=4592cea32f';
import { searchIcon } from '../../shell/layout/shellLayout.js?v=9f6bbeafc8';
import { markRaw } from 'vue';
import { openOverlay } from '../../shell/ui/overlays.js?v=dde5391c8e';
import { ItemNavigation } from './ItemNavigation.js?v=cb5956612a';
import { SpriteImage } from './SpriteImage.js?v=a6508ec846';
import { t } from '../../i18n/locale.js?v=e3a59bbaf9';

const bonusCategories = [
    ['Combat Stats', ['attack', 'attack_speed', 'crit_chance', 'crit_damage', 'phys_defence', 'magic_defence', 'movement_speed']],
    ['Attributes', ['strength', 'dexterity', 'intelligence', 'con', 'men']],
    ['Health and Mana', ['hp', 'hp_regeneration', 'mana', 'mana_regeneration']],
    ['Loot', ['drop_quantity', 'combat_multiloot', 'card_drop_chance', 'rune_drop_chance', 'gold_multiplier']],
    ['Experience and AFK', ['all_experience', 'combat_experience', 'offline_gains', 'combat_offline_gains']],
    ['World', ['respawn_time', 'portal_kills']],
    ['Mining', ['mining_power', 'mining_crit_chance', 'mining_crit_damage', 'mining_speed', 'mining_multiloot', 'mining_experience', 'mining_offline_gains']],
    ['Woodcutting', ['woodcutting_power', 'woodcutting_crit_chance', 'woodcutting_crit_damage', 'woodcutting_speed', 'woodcutting_multiloot', 'woodcutting_experience', 'woodcutting_offline_gains']],
    ['Fishing', ['fishing_power', 'fishing_speed', 'fishing_weight', 'fishing_multiloot', 'fishing_manual_multiloot', 'fishing_focus_multiloot', 'fishing_experience', 'fishing_offline_gains']],
    ['Camp', /^camp_/],
    ['Engineering', /^engineer_/],
    ['Bonfire', /^(fuel_|ash_|chance_to_get_1_ash|sacrifice)/],
    ['Smithing', /^smeltery_/],
    ['Hunter', /^hunt/],
    ['Runes', /^(rune_|premium_rune|maximum_rune)/],
    ['Curios', /^(curio_|daily_fate_spiral)/],
    ['Pets', /^pet_/],
    ['Vendors', /^vendor_/],
    ['Hourglass', /^(hourglass_|sand_|timeline_engine|awakening_amplifier|rift_worker)/],
    ['Other', /./]
];

const navigationSections = [
    ['character', ['Combat Stats', 'Attributes', 'Health and Mana']],
    ['progression', ['Loot', 'Experience and AFK']],
    ['professions', ['Mining', 'Woodcutting', 'Fishing']],
    ['equipment', ['Runes', 'Pets']],
    ['mechanics', ['World', 'Camp', 'Engineering', 'Bonfire', 'Smithing', 'Hunter', 'Curios', 'Hourglass', 'Other']],
    ['shop', ['Vendors']]
];

export function groupBonusNavigation(bonuses) {
    const remaining = new Map(bonuses.map(bonus => [bonus.id, bonus]));
    const groups = [];
    for (const [label, selector] of bonusCategories) {
        const entries = Array.isArray(selector)
            ? selector.map(id => remaining.get(id)).filter(Boolean)
            : [...remaining.values()].filter(bonus => selector.test(bonus.id));
        if (!entries.length) continue;
        groups.push({ label, bonuses: entries });
        for (const bonus of entries) remaining.delete(bonus.id);
    }
    return groups;
}

const BonusSearch = {
    props: ['app'],
    template: `
            <div class="global-search-field">
                ${searchIcon}
                <input class="global-search-input ui-input" type="search" placeholder="Search bonuses…"
                    aria-label="Search bonuses…" autocomplete="off" spellcheck="false" v-model="app.bonusSearch">
            </div>
    `
};

export const BonusNavigation = {
    components: { ItemNavigation, BonusSearch, MobileSectionOptions },
    props: { app: Object, mobile: Boolean },
    computed: {
        mobileEntries() {
            return this.navigation.groups.flatMap(section => section.children.map(category => ({
                ...category,
                count: category.children.length
            })));
        },
        emptyLabel() { return t('search.empty'); },
        navigation() {
            const categories = new Map(groupBonusNavigation(this.app.filteredBonusTypes).map(group => [group.label, {
                kind: 'entry', id: 'bonus-category:' + group.label.toLowerCase().replaceAll(' ', '-'),
                label: group.label === 'Curios' ? t('catalog.usage.curios') : this.$label(group.label),
                children: group.bonuses.map(bonus => ({
                    kind: 'entry', id: 'bonus:' + bonus.id, label: this.$label(bonus.label),
                    target: bonus, href: this.app.bonusPublicHref(bonus)
                }))
            }]));
            return {
                label: this.$label('Bonuses'),
                groups: navigationSections.map(([id, labels]) => ({
                    kind: 'group', id: 'bonus-section:' + id,
                    label: id === 'progression' ? this.$label('Progression') : t('bonuses.itemNav.' + id),
                    children: labels.map(label => categories.get(label)).filter(Boolean)
                })).filter(section => section.children.length)
            };
        },
        active() {
            const id = 'bonus:' + this.app.selectedBonus;
            const group = this.navigation.groups.flatMap(section => section.children)
                .find(group => group.children.some(node => node.id === id));
            return group ? { id, ancestors: [group.id] } : null;
        }
    },
    template: `
        <template v-if="mobile">
            <bonus-search :app="app"></bonus-search>
            <mobile-section-options v-if="mobileEntries.length" :entries="mobileEntries"
                :selected-id="active?.id" v-model:expanded="app.expandedMobileBonuses" :expand-all="!!app.bonusSearch"
                @select="(node, event) => app.selectBonusLink(event, node.target)"></mobile-section-options>
            <p v-else role="status">{{ emptyLabel }}</p>
        </template>
        <item-navigation v-else class="bonus-navigation" :navigation="navigation" :active="active"
            :allow-collapse-active="true" :open-active-ancestors="true" :scroll-groups="true"
            :initial-expanded-ids="['bonus-category:combat-stats']" :expand-all="!!app.bonusSearch"
            @select="(bonus, event) => app.selectBonusLink(event, bonus)">
            <bonus-search :app="app"></bonus-search>
        </item-navigation>
    `
};

const characterFieldGroups = [
    { title: 'Levels', fields: [
        { id: 'level', label: 'Character', source: 'base_stats_character' },
        { id: 'mining_level', label: 'Mining', item: 'copper_pickaxe' },
        { id: 'woodcutting_level', label: 'Woodcutting', item: 'copper_axe' },
        { id: 'fishing_level', label: 'Fishing', item: 'ash_fishing_rod' }
    ] },
    { title: 'Stats', fields: [{ id: 'str' }, { id: 'dex' }, { id: 'int' }] },
    { title: 'Additional', fields: [
        { id: 'heat', source: 'base_stats_bonfire' },
        { id: 'achievements', source: 'engineer_upgrades_blueprint_achievement_hunter' }
    ] }
];

export const CharacterSettingsFields = {
    components: { SpriteImage },
    props: ['app'],
    computed: {
        groups() {
            const parameters = new Map(this.app.parameters.map(parameter => [parameter.id, parameter]));
            return characterFieldGroups.map(group => ({
                title: group.title,
                fields: group.fields.filter(field => parameters.has(field.id)).map(field => ({
                    parameter: parameters.get(field.id),
                    label: field.label ?? parameters.get(field.id).label,
                    icon: field.item ? this.app.data.items.get(field.item)?.icon
                        : field.source && this.app.data.sources.find(source => source.id === field.source)?.image
                }))
            })).filter(group => group.fields.length);
        }
    },
    template: `
        <section v-for="group in groups" :key="group.title" class="bonus-settings-group">
            <h2 class="ui-section-heading">{{ group.title }}</h2>
            <div class="ui-calculation-fields-grid" :class="{ 'bonus-settings-stats': group.title === 'Stats' }">
                <label v-for="field in group.fields" :key="field.parameter.id" class="bonus-settings-field ui-number-input">
                    <sprite-image v-if="field.icon" :image="field.icon" alt="" aria-hidden="true"
                        img-class="ui-guide-sprite ui-guide-sprite-heading"></sprite-image>
                    <span class="ui-field">
                        <span class="ui-field-label">{{ field.label }}</span>
                        <input class="ui-input ui-input-full" type="number" inputmode="numeric"
                            :min="field.parameter.min ?? 0" :max="field.parameter.max"
                            v-model.number="field.parameter.value" @change="app.syncUrl()" @focus="e => e.target.select()">
                    </span>
                </label>
            </div>
        </section>
    `
};

export const CharacterSettingsButton = {
    props: { app: Object, mobile: Boolean },
    emits: ['target'],
    data: () => ({ overlay: null }),
    computed: {
        classLabel() { return this.app.classLabel(this.app.selectedClass) ?? ''; },
        level() { return this.app.parameters.find(parameter => parameter.id === 'level')?.value; }
    },
    methods: {
        async toggle(event) {
            if (this.overlay) {
                this.overlay.close({ restoreFocus: true });
                return;
            }
            const opened = openOverlay(event.currentTarget, {
                title: this.$label('Character Settings'),
                closeLabel: this.$label('Close'),
                panelClass: this.mobile ? 'ui-action-sheet' : 'bonus-character-popover',
                bodyClass: this.mobile ? 'ui-action-sheet-body' : undefined,
                mobileViewport: this.mobile ? 'all' : undefined,
                onClose: () => {
                    this.overlay = null;
                    this.$emit('target', null);
                }
            });
            this.overlay = markRaw(opened);
            this.$emit('target', opened.body);
            await this.$nextTick();
            opened.position();
        }
    },
    beforeUnmount() { this.overlay?.close(); },
    deactivated() { this.overlay?.close(); },
    template: `
        <button v-if="!mobile" type="button" class="ui-button-surface bonus-character-button" aria-haspopup="dialog"
            :aria-expanded="!!overlay" @click="toggle">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0 2c-5 0-9 3-9 7v1h18v-1c0-4-4-7-9-7Z"/></svg>
            <span>Character Settings<small>{{ classLabel }} · {{ $label('Lvl {0}', [level]) }}</small></span>
            <span class="item-sidebar-chevron" aria-hidden="true"></span>
        </button>
    `
};
