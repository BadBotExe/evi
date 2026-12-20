import { markRaw } from 'vue';
import { gameTerm } from '../../i18n/locale.js?v=4b38534be7';
import { SpriteImage } from '../../bonuses/components/SpriteImage.js?v=a6508ec846';
import { formatFixedNumber } from '../../bonuses/lib/utils.js?v=5f3b0e9795';
import { paintGuidePlots } from '../../shell/ui/guidePlots.js?v=7824861aa3';
import { persistOfflineFishingInputs } from '../app/offlineFishingState.js?v=07ba43de9f';
import { offlineCastsPerHour, offlineFishingPlan, offlineFishingRun, offlinePondDrops } from '../lib/offlineFishing.js?v=eccaac5ba2';
import {
    formatFishingChance, formatFishingTime, formatFishingWeight, nearestRecordPoint, offlineFishingResults, offlineRecordPlot,
    recordPlotBounds
} from './offlineFishingResults.js?v=4dc524d9a4';
import { ToolsField } from './ToolsField.js?v=2eb2cb50a8';

const fields = [
    { key: 'days', label: 'Simulation days', help: 'One day means 24 hours of offline fishing.', required: true },
    { key: 'power', label: 'Fishing Power', help: 'Higher power lets you land heavier fish.', required: true },
    { key: 'weight', label: 'Fish Weight, %', help: 'Enter the weight bonus from your stats. Use 0 for no bonus.' },
    { key: 'multiloot', label: 'Fishing Multiloot, %', help: '15% means a 15% chance of one extra fish of the same weight.' },
    { key: 'dr', label: 'Drop Quantity', help: 'Enter the stat as shown in the game. It changes the chance of each catch type.' },
    { key: 'efficiency', label: 'Fishing Offline Gains, %', help: '100% gives 80 casts per hour at base speed.', required: true },
    { key: 'speed', label: 'Fishing Speed, %', help: 'Enter the speed bonus. Use 0 for the base cast rate.' }
];
const recordFields = ['primaryRecord', 'secondaryRecord'];

export const OfflineFishingCalculatorPanel = {
    props: ['app'],
    components: { SpriteImage, ToolsField },
    data() {
        return {
            revision: 0, busy: false, error: '', result: null, selectedPoints: [], inputsChanged: false
        };
    },
    computed: {
        fields: () => fields,
        inputs() {
            return this.app.offlineFishingInputs;
        },
        catalog() {
            return { ...this.app.data.cards, items: this.app.data.items };
        },
        fishing() {
            return this.catalog.fishing;
        },
        ponds() {
            this.$label('Offline Fishing Calculator');
            const cards = this.catalog.categories.find(category => category.id === 'fishing').cards;
            return cards.filter(({ id }) => Object.hasOwn(this.fishing.ponds, id)).map(({ id, name, item_id, modes }) => ({
                id, cardItem: item_id, modes,
                label: this.$label('Act {0} {1}', [this.fishing.ponds[id].act, gameTerm('card', id, name)])
            }));
        },
        plan() {
            if (!this.inputs.pond || !this.inputs.difficulty) return null;
            return offlineFishingPlan(this.fishing, {
                ...this.inputs,
                ...Object.fromEntries(fields.map(({ key }) => [key, Number(this.inputs[key])])),
                cardItem: this.ponds.find(spot => spot.id === this.inputs.pond)?.cardItem,
                records: recordFields.map(key => Number(this.inputs[key]))
            });
        },
        pondDrops() {
            const spot = this.ponds.find(pond => pond.id === this.inputs.pond);
            return spot ? offlinePondDrops(this.fishing, spot.id, Number(this.inputs.dr), spot.cardItem) : [];
        },
        fishAtSpot() {
            this.$label('Offline Fishing Calculator');
            return this.pondDrops.filter(drop => drop.base !== undefined).map(({ id, base, chance }, index) => {
                const item = this.catalog.items.get(id);
                const name = gameTerm('item', id, item?.name ?? id);
                return {
                    id, name,
                    image: item?.image, base: formatFishingWeight(base),
                    chance: formatFishingChance(chance), record: recordFields[index]
                };
            });
        },
        castRate() {
            this.$label('Offline Fishing Calculator');
            return this.inputs.efficiency === '' ? '' :
                formatFixedNumber(offlineCastsPerHour(Number(this.inputs.speed), Number(this.inputs.efficiency)));
        },
        difficulties() {
            this.$label('Offline Fishing Calculator');
            const spot = this.ponds.find(pond => pond.id === this.inputs.pond);
            if (!spot) return [];
            return Object.keys(this.fishing.weightByDifficulty)
                .filter(id => Object.hasOwn(spot.modes, id))
                .map(id => ({
                    id, label: gameTerm('difficulty', id) + ' · ' +
                        this.$label('Weight ×{0}', [formatFixedNumber(this.fishing.weightByDifficulty[id])])
                }));
        },
        catchResults() {
            this.$label('Offline Fishing Calculator');
            return this.result ? offlineFishingResults(this.result.plan, this.result.runs, this.catalog) : null;
        },
        recordCharts() {
            if (!this.result) return [];
            this.$label('Offline Fishing Calculator');
            return this.result.plan.fish.map(({ id }, index) => {
                const item = this.catalog.items.get(id);
                const name = gameTerm('item', id, item?.name ?? id);
                return {
                    id, name, image: item?.image,
                    ...offlineRecordPlot(this.result.plan, this.result.runs, index, name)
                };
            });
        }
    },
    created() {
        if (!Object.hasOwn(this.fishing.ponds, this.inputs.pond)) {
            this.inputs.pond = '';
            this.inputs.primaryRecord = '';
            this.inputs.secondaryRecord = '';
        }
        if (!this.difficulties.some(mode => mode.id === this.inputs.difficulty)) this.inputs.difficulty = '';
    },
    updated() {
        paintGuidePlots(this.$el);
    },
    beforeUnmount() {
        this.revision++;
    },
    methods: {
        markInputsChanged() {
            this.error = '';
            this.inputsChanged = this.busy || Boolean(this.result);
            persistOfflineFishingInputs(this.inputs);
        },
        changePond() {
            if (!this.difficulties.some(mode => mode.id === this.inputs.difficulty)) this.inputs.difficulty = '';
            this.inputs.primaryRecord = '';
            this.inputs.secondaryRecord = '';
        },
        selectChartPoint(event, index) {
            if (event.type === 'pointermove' && event.pointerType === 'touch') return;
            const rect = event.currentTarget.querySelector('canvas').getBoundingClientRect();
            if (!rect.width || event.clientY < rect.top || event.clientY > rect.bottom) return;
            const { width, left, right } = recordPlotBounds;
            const fraction = ((event.clientX - rect.left) / rect.width * width - left) / (right - left);
            const chart = this.recordCharts[index];
            this.selectedPoints[index] = nearestRecordPoint(chart.records, fraction * chart.duration);
        },
        chartMarker(index) {
            const point = this.recordCharts[index].records[this.selectedPoints[index]];
            return { '--fishing-chart-marker': point.chartX + '%', '--fishing-chart-point': point.chartY + '%' };
        },
        moveChartPoint(index, step) {
            const last = this.recordCharts[index].records.length - 1;
            this.selectedPoints[index] = Math.min(last, Math.max(0, this.selectedPoints[index] + step));
        },
        chartValue(chart, index) {
            const point = chart.records[this.selectedPoints[index]];
            return this.$label('{0} of fishing · Median {1} · Range {2} to {3}',
                [formatFishingTime(point.day), formatFishingWeight(point.median),
                    formatFishingWeight(point.low), formatFishingWeight(point.high)]);
        },
        async simulate() {
            if (this.busy || !this.plan) return;
            const request = ++this.revision;
            this.error = '';
            const plan = this.plan;
            if (!Number.isSafeInteger(plan.casts)) {
                this.busy = false;
                this.error = 'The cast count is too large to calculate accurately. Reduce the duration or cast rate.';
                return;
            }
            if (!plan.checkpoints.length) {
                this.busy = false;
                this.error = 'Shorten the simulation to keep the chart within 5,000 points.';
                return;
            }
            this.inputsChanged = false;
            this.busy = true;
            const runs = [];
            const pause = async () => {
                await new Promise(resolve => setTimeout(resolve, 0));
                return this.revision === request;
            };
            for (let i = 0; i < 100; i++) {
                if (!await pause()) return;
                const run = await offlineFishingRun(plan, Math.imul(i + 1, 0x9E3779B1), pause);
                if (!run) return;
                runs.push(run);
            }
            const previousCharts = this.recordCharts;
            const { checkpoints } = plan;
            this.selectedPoints = plan.fish.map(({ id }) => {
                const previous = previousCharts.findIndex(chart => chart.id === id);
                const selected = this.selectedPoints[previous];
                const oldPoints = previousCharts[previous]?.records;
                return oldPoints && selected < oldPoints.length - 1
                    ? nearestRecordPoint(checkpoints, oldPoints[selected].day) : checkpoints.length - 1;
            });
            this.result = { plan, runs: markRaw(runs) };
            this.busy = false;
        }
    },
    template: `
        <section class="source-section engineering-planner-panel" data-offline-fishing>
            <div class="section-header engineering-planner-header"><span>Offline Fishing Calculator</span></div>
            <div class="engineering-planner-body">
                <form class="tools-compact-panel" @input="markInputsChanged" @change="markInputsChanged" @submit.prevent="simulate">
                    <div class="tools-fishing-location">
                        <tools-field label="Fishing spot" select>
                            <select class="ui-input ui-input-filled ui-input-surface ui-input-full"
                                    name="pond" v-model="inputs.pond" @change="changePond" required>
                                <option value="" disabled>Select a fishing spot</option>
                                <option v-for="spot in ponds" :key="spot.id" :value="spot.id">{{ spot.label }}</option>
                            </select>
                        </tools-field>
                        <tools-field label="Difficulty" select>
                            <select class="ui-input ui-input-filled ui-input-surface ui-input-full"
                                    name="difficulty" v-model="inputs.difficulty" :disabled="!inputs.pond" required>
                                <option value="" disabled>Select a difficulty</option>
                                <option v-for="mode in difficulties" :key="mode.id" :value="mode.id">{{ mode.label }}</option>
                            </select>
                        </tools-field>
                    </div>
                    <div v-if="fishAtSpot.length" class="tools-result-grid">
                        <article v-for="fish in fishAtSpot" :key="fish.id" :data-fishing-species="fish.id"
                                 class="ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-sm tools-compact-panel">
                            <div class="tools-fishing-fish-heading">
                                <span class="tools-fishing-fish-icon"><sprite-image :image="fish.image" alt="" img-class="tools-item-image"></sprite-image></span>
                                <div><strong>{{ fish.name }}</strong>
                                    <div>{{ $label('Chance per cast: {0}', [fish.chance]) }} · {{ $label('Base weight: {0}', [fish.base]) }}</div>
                                </div>
                            </div>
                            <tools-field :label="$label('Current record, kg')">
                                <input class="ui-input ui-input-filled ui-input-surface tools-fishing-number"
                                       :name="fish.record" v-model.number="inputs[fish.record]" type="number" step="any" min="0">
                            </tools-field>
                        </article>
                    </div>
                    <template v-if="fishAtSpot.length">
                        <p>Base weight is the species reference weight for trophies. The chance shown is to hook the fish. Fishing Power determines whether you can land it.</p>
                        <p>Enter your current record for each fish. New records raise the weight of later catches of that species.</p>
                    </template>
                    <div class="tools-fishing-settings">
                        <div v-for="field in fields" :key="field.key" class="tools-fishing-setting">
                            <tools-field :label="$label(field.label)">
                                <input class="ui-input ui-input-filled ui-input-surface tools-fishing-number"
                                       :name="field.key" v-model.number="inputs[field.key]" type="number" step="any" min="0" :required="field.required">
                            </tools-field>
                            <small class="tools-fishing-hint">{{ $label(field.help) }}</small>
                        </div>
                    </div>
                    <p>Empty bonus and record fields count as zero.</p>
                    <div><button class="ui-button-surface ui-button-action ui-button-form"
                                 type="submit" :disabled="busy">Calculate</button>
                        <span v-if="castRate !== ''" class="tools-fishing-rate">{{ $label('{0} casts/hour', [castRate]) }}</span>
                    </div>
                </form>
                <div class="ui-guide" aria-live="polite">
                    <p v-if="busy">{{ result ? $label('Updating results…') : $label('Simulating fishing…') }}</p>
                    <p v-if="error">{{ error }}</p>
                    <p v-else-if="inputsChanged && result && !busy">Inputs changed. Click Calculate to update the results.</p>
                    <template v-if="catchResults">
                        <p>{{ catchResults.summary }}</p>
                        <table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
                            <thead><tr><th>Fish</th><th>Bite chance</th><th>Median catch</th><th>Median record</th></tr></thead>
                            <tbody>
                                <tr v-for="fish in catchResults.fish" :key="fish.id" :data-fishing-result="fish.id">
                                    <td>
                                        <span class="tools-fishing-fish-heading">
                                            <span v-if="fish.image" class="tools-fishing-result-icon">
                                                <sprite-image :image="fish.image" alt="" img-class="tools-item-image"></sprite-image>
                                            </span>
                                            <span>{{ fish.name }}</span>
                                        </span>
                                    </td>
                                    <td>{{ fish.chance }}</td><td>{{ fish.catchWeight }}</td><td>{{ fish.record }}</td>
                                </tr>
                                <tr><td>All fish</td><td></td><td>{{ catchResults.totalWeight }}</td><td></td></tr>
                            </tbody>
                        </table>
                        <table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
                            <thead><tr><th>Item</th><th>Expected quantity over the period</th></tr></thead>
                            <tbody>
                                <tr v-for="item in catchResults.items" :key="item.id" :data-fishing-drop="item.id">
                                    <td>
                                        <span class="tools-fishing-fish-heading">
                                            <span v-if="item.image" class="tools-fishing-result-icon">
                                                <sprite-image :image="item.image" alt="" img-class="tools-item-image"></sprite-image>
                                            </span>
                                            <span>{{ item.name }}</span>
                                        </span>
                                    </td>
                                    <td>{{ item.count }}</td>
                                </tr>
                            </tbody>
                        </table>
                        <div class="tools-result-grid">
                            <article v-for="(chart, index) in recordCharts" :key="chart.id" :data-fishing-chart="chart.id"
                                     class="ui-surface-panel ui-surface-bordered ui-surface-radius-sm ui-surface-pad-sm tools-compact-panel">
                                <div class="tools-fishing-fish-heading">
                                    <span class="tools-fishing-fish-icon"><sprite-image :image="chart.image" alt="" img-class="tools-item-image"></sprite-image></span>
                                    <strong>{{ chart.name }}</strong>
                                </div>
                                <div class="tools-fishing-chart" :style="chartMarker(index)"
                                     role="group" tabindex="0" :aria-label="chartValue(chart, index)"
                                     @keydown.left.prevent="moveChartPoint(index, -1)" @keydown.right.prevent="moveChartPoint(index, 1)"
                                     @pointermove="selectChartPoint($event, index)" @pointerdown="selectChartPoint($event, index)"
                                     v-html="chart.markup"></div>
                                <p class="home-fishing-accent">{{ chart.limitLabel }}</p>
                                <p>{{ chartValue(chart, index) }}</p>
                            </article>
                        </div>
                        <p>The line shows the median record by day. The band covers the middle 80% of simulations.</p>
                    </template>
                </div>
            </div>
        </section>`
};
