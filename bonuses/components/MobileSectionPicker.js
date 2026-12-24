export const MobileSectionPicker = {
    props: { modelValue: Boolean, label: String, placeholder: Boolean },
    emits: ['update:modelValue'],
    template: `
        <div class="mobile-bonus-wrap" @keydown.esc="$emit('update:modelValue', false)">
            <button type="button" class="bonus-select-box" :class="{ open: modelValue }"
                    :aria-expanded="modelValue" @click="$emit('update:modelValue', !modelValue)">
                <span class="bonus-select-label" :class="{ placeholder }">{{ label }}</span>
                <span class="bonus-select-chevron" aria-hidden="true">&#9660;</span>
            </button>
            <div v-if="modelValue" class="bonus-dropdown mobile-dropdown open" @click.stop>
                <slot></slot>
            </div>
        </div>
    `
};

const MobileSectionLink = {
    props: ['option', 'selectedId'],
    emits: ['select'],
    template: `
        <a class="bonus-option item-type-option" :class="{ selected: option.id === selectedId }"
           :href="option.href" :role="option.href ? null : 'button'" :tabindex="option.href ? null : 0"
           :aria-current="option.id === selectedId ? 'true' : null"
           @keydown.enter.prevent="$event.currentTarget.click()" @keydown.space.prevent="$event.currentTarget.click()"
           @click="$emit('select', option, $event)">
            <span>{{ option.label }}</span>
            <span v-if="option.count != null" class="item-type-option-count">{{ option.count }}</span>
        </a>
    `
};

export const MobileSectionOptions = {
    components: { MobileSectionLink },
    props: ['entries', 'selectedId', 'expanded', 'expandAll'],
    emits: ['select', 'update:expanded'],
    computed: {
        selectedParentId() {
            return this.entries.find(entry => entry.children?.some(child =>
                child.id === this.selectedId || child.children?.some(node => node.id === this.selectedId)
            ))?.id;
        }
    },
    watch: {
        selectedParentId: {
            immediate: true,
            handler(id) {
                if (id && !this.expanded.has(id)) this.$emit('update:expanded', new Set(this.expanded).add(id));
            }
        }
    },
    mounted() {
        this.$nextTick(() => {
            this.$el.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
        });
    },
    methods: {
        forwardSelection(option, event) {
            this.$emit('select', option, event);
        },
        toggle(id) {
            const next = new Set(this.expanded);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            this.$emit('update:expanded', next);
        }
    },
    template: `
        <div class="bonus-options">
            <template v-for="entry in entries" :key="entry.id">
                <div class="bonus-option item-type-option" role="button" tabindex="0"
                     :class="{ selected: !entry.children && selectedId === entry.id }"
                     :aria-current="!entry.children && selectedId === entry.id ? 'true' : null"
                     :aria-expanded="entry.children ? expandAll || expanded.has(entry.id) : undefined"
                     @click="entry.children ? toggle(entry.id) : $emit('select', entry)"
                     @keydown.enter.prevent="$event.currentTarget.click()" @keydown.space.prevent="$event.currentTarget.click()">
                    <span>{{ entry.label }}</span>
                    <span class="item-type-option-count">{{ entry.count }}</span>
                </div>
                <div class="item-sidebar-submenu" v-if="entry.children && (expandAll || expanded.has(entry.id))">
                    <template v-for="child in entry.children" :key="child.id">
                        <div v-if="child.kind === 'group'" class="item-sidebar-group">
                            <div class="ui-section-heading item-sidebar-heading">{{ child.label }}</div>
                            <div class="item-sidebar-submenu" role="group" :aria-label="child.label">
                                <mobile-section-link v-for="option in child.children" :key="option.id"
                                    :option="option" :selected-id="selectedId" @select="forwardSelection" />
                            </div>
                        </div>
                        <mobile-section-link v-else :option="child" :selected-id="selectedId" @select="forwardSelection" />
                    </template>
                </div>
            </template>
        </div>
    `
};
