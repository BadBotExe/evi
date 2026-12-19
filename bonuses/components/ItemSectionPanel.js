import { SpriteImage } from './SpriteImage.js?v=a6508ec846';

export const ItemSectionPanel = {
    components: { SpriteImage },
    props: ['panel', 'app'],
    template: `
        <section class="item-section-panel" :style="{ '--section-color': panel.color || app.typeColor(app.activeItemType) }">
            <div class="item-section-panel-head">
                <div>
                    <div class="item-section-panel-title">{{ panel.title }}</div>
                    <div v-if="panel.description" class="item-section-panel-desc">{{ panel.description }}</div>
                </div>
            </div>
            <table v-if="panel.rows?.length" class="ui-comparison-table ui-comparison-table-mobile-compact">
                <thead>
                    <tr><th scope="col">Resource</th><th scope="col" class="ui-numeric-cell">Storage Capacity</th></tr>
                </thead>
                <tbody>
                    <tr v-for="row in panel.rows" :key="row.id" :data-resource="row.id">
                        <th scope="row">
                            <span class="ui-panel-with-icon ui-guide-info-row ui-panel-with-icon-centered">
                                <sprite-image :image="app.resourceBreakdownResourceImage(row.id)" alt="" aria-hidden="true" img-class="ui-guide-sprite" placeholder-class="ui-guide-sprite"></sprite-image>
                                <span>{{ row.label }}</span>
                            </span>
                        </th>
                        <td class="ui-numeric-cell">{{ row.value }}</td>
                    </tr>
                </tbody>
            </table>
            <div v-if="panel.actions?.length" class="item-section-panel-actions">
                <button v-for="action in panel.actions"
                        :key="action.id"
                        type="button"
                        class="item-section-panel-btn"
                        @click.stop="app.openDataTablePopover(panel, action, $event)">
                    {{ action.label }}
                </button>
            </div>
        </section>
    `
};
