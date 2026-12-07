const ItemNavigationNode = {
    name: 'ItemNavigationNode',
    props: ['node', 'active', 'expandedIds'],
    emits: ['select', 'toggle'],
    computed: {
        selected() {
            return this.node.id === this.active?.id;
        },
        requiredOpen() {
            return !this.node.target && (this.active?.ancestors.includes(this.node.id) ?? false);
        },
        expanded() {
            return this.requiredOpen || this.expandedIds.has(this.node.id);
        },
        submenuId() {
            return 'item-nav-' + this.node.id;
        }
    },
    template: `
        <li :class="'item-sidebar-' + node.kind">
            <template v-if="node.kind === 'group'">
                <div v-if="node.label" class="ui-section-heading item-sidebar-heading">{{ node.label }}</div>
                <ul :aria-label="node.label">
                    <item-navigation-node v-for="child in node.children" :key="child.id"
                        :node="child" :active="active" :expanded-ids="expandedIds"
                        @select="$emit('select', $event)" @toggle="$emit('toggle', $event)" />
                </ul>
            </template>
            <template v-else>
                <div class="item-sidebar-row" :class="{ 'is-selected': selected }" :data-nav-id="node.id">
                    <button v-if="node.target" type="button" class="item-nav-btn ui-button-compact"
                        :aria-current="selected ? 'true' : null" @click="$emit('select', node.target)">
                        <span class="item-nav-label">{{ node.label }}</span>
                    </button>
                    <button v-if="node.children?.length" type="button" class="ui-button-compact"
                        :class="node.target ? 'item-sidebar-toggle' : 'item-nav-btn item-sidebar-disclosure'"
                        :aria-label="node.label" :aria-expanded="expanded" :aria-controls="submenuId"
                        :aria-disabled="requiredOpen ? 'true' : null"
                        @click="!requiredOpen && $emit('toggle', node.id)">
                        <span v-if="!node.target" class="item-nav-label">{{ node.label }}</span>
                        <span class="item-sidebar-chevron" aria-hidden="true"></span>
                    </button>
                </div>
                <ul v-if="node.children?.length" v-show="expanded" :id="submenuId"
                    class="item-sidebar-submenu" :aria-label="node.label">
                    <item-navigation-node v-for="child in node.children" :key="child.id"
                        :node="child" :active="active" :expanded-ids="expandedIds"
                        @select="$emit('select', $event)" @toggle="$emit('toggle', $event)" />
                </ul>
            </template>
        </li>
    `
};

export const ItemNavigation = {
    components: { ItemNavigationNode },
    props: ['navigation', 'active'],
    emits: ['select'],
    data: () => ({ expandedIds: new Set() }),
    watch: {
        'active.id': {
            immediate: true,
            handler() {
                if (!this.active?.target.section) return;
                for (const id of this.active.ancestors) this.expandedIds.add(id);
            }
        }
    },
    methods: {
        toggle(id) {
            if (this.expandedIds.has(id)) this.expandedIds.delete(id);
            else this.expandedIds.add(id);
        }
    },
    template: `
        <nav class="item-nav-panel item-sidebar-nav" :aria-label="navigation.label">
            <ul>
                <item-navigation-node v-for="group in navigation.groups" :key="group.id"
                    :node="group" :active="active" :expanded-ids="expandedIds"
                    @select="$emit('select', $event)" @toggle="toggle" />
            </ul>
        </nav>
    `
};
