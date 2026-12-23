import { createApp, nextTick } from 'vue';
import { installVueLocale, localizeComponents } from '../i18n/vueLocale.js?v=538287fa94';
import { bonusMethods } from './app/bonuses.js?v=79764d8829';
import { displayMethods } from './app/display.js?v=28868b1185';
import { itemBonusMethods } from './app/ItemBonus.js?v=ef87939e0b';
import { resourceBreakdownMethods } from './app/resourceBreakdown.js?v=03c329a065';
import { actionsMethods } from './app/actions.js?v=78bc259ce7';
import { formulaMethods } from './app/formula.js?v=791d4ab466';
import { petReferenceMethods } from './app/petReference.js?v=34088cf07e';
import { popoverMethods } from './app/popovers.js?v=546d21f6ce';
import { EmptyState } from './components/EmptyState.js?v=62cae79893';
import { SourceRow } from './components/SourceRow.js?v=72010e5fa8';
import { TooltipMixin } from './components/TooltipMixin.js?v=0adc6b8624';
import { MixedBreakdown } from './components/MixedBreakdown.js?v=c68ec99571';
import { MaxPanel } from './components/MaxPanel.js?v=a3f569a6a8';
import { ItemPopoverContent } from './components/ItemPopoverContent.js?v=25498f73b4';
import { PriceBreakdownPopover } from './components/PriceBreakdownPopover.js?v=4e65f158e0';
import { ItemSectionPanel } from './components/ItemSectionPanel.js?v=643a29502b';
import { ItemNavigation } from './components/ItemNavigation.js?v=0a8c8eb67b';
import { DataTablePopover } from './components/DataTablePopover.js?v=34fa05cf9d';
import { QuantityPopover } from './components/QuantityPopover.js?v=6b2ea974ac';
import { FormulaSections } from './components/FormulaSections.js?v=c12ef4c725';
import { TotalsCalculator } from './components/TotalsCalculator.js?v=1d46e05bde';
import { SpriteImage } from './components/SpriteImage.js?v=a6508ec846';
import { BonusSourceResolver } from './app/sourceResolver.js?v=78dadad4eb';
import { BonusDataLoader } from './app/dataLoader.js?v=7ac30b6edc';
import { BonusUrlState, resolveSelectedClassId } from './app/urlState.js?v=c89b494031';
import { BonusAppLifecycle, clampPopoverOnResize } from './app/lifecycle.js?v=fad1342cdd';
import { BonusSaveIntegration } from './app/saveIntegration.js?v=784a98fa96';
import { saveActionMethods } from './app/saveActions.js?v=26f957f1f6';
import { resolveInitialViewMode, mountBonusesSection as mountBonusesSectionImpl } from './app/sectionMount.js?v=032d2c35d2';
import { viewStateComputed } from './app/viewState.js?v=7666833051';
import { runWithGlobalShellLoader } from '../shell/loading/shellLoader.js?v=55923b6437';
import { effectiveRouteSearch } from '../shell/routing/routeResolver.js?v=d6c3ab1a1a';

const BONUSES_BASE_URL = new URL('./', import.meta.url);

/* ==========================================
   MAIN APP
========================================== */
function createBonusesApp({ sectionKind = 'bonuses', hostContainer = document.body, useShellChrome = false } = {}) {
const app = createApp({
    mixins: [TooltipMixin],
    components: {
        ...localizeComponents({ SourceRow, MaxPanel, EmptyState, ItemPopoverContent, MixedBreakdown, PriceBreakdownPopover, ItemSectionPanel, DataTablePopover, QuantityPopover, FormulaSections, TotalsCalculator, SpriteImage }),
        ItemNavigation,
        SectionView: { template: '<slot></slot>' }
    },

    directives: {
        clampPopoverOnResize,
        clickOutside: {
            mounted(el, binding) {
                el._clickOutside = (e) => { if (!el.contains(e.target)) binding.value(e); };
                document.addEventListener('click', el._clickOutside);
            },
            unmounted(el) {
                document.removeEventListener('click', el._clickOutside);
            }
        }
    },

    data() {
        return {
            data: null,
            catalogItemPanels: new Map(),
            catalogDetailOverlay: null,
            catalogItemSheet: null,
            isDataReady: false,
            isDataLoading: false,
            dataLoadError: '',
            sectionKind,
            useShellChrome,
            hostContainer,
            bonusesBaseUrl: BONUSES_BASE_URL.href,
            viewMode: sectionKind === 'tools' ? 'calc' : 'bonus',
            selectedCalc: null,
            selectedBonus: null,
            selectedClass: null,
            dropdownOpen: false,
            itemTypeDropdownOpen: false,
            bonusSearch: '',
            bonusSourceSearch: '',
            itemSearch: '',
            itemType: null,
            hiddenItemSections: new Set(),
            itemSectionAllMode: true,
            bonusTypeSubfilters: {},
            conditionPanelOpen: true,
            activeConditions: new Set(),
            collapsedSections: new Set(),
            openDetails: new Set(),
            maxTab: 'avail',
            popoverEntry: null,
            popoverOpenDetails: new Set(),
            parameters: [],
            mobileTab: 'sources',
            mobileNavOpen: false,
            mobileSettingsOpen: false,
            mobileSearchPopoverOpen: false,
            itemPopoverEntry: null,
            itemSheetOpen: false,
            tierPopoverEntry: null,
            tierSheetEntry: null,
            quantityPopoverEntry: null,
            quantitySheetOpen: false,
            maxPanelEdits: {
                avail: { counts: {}, tiers: {}, disabled: {} },
                actual: { counts: {}, tiers: {}, disabled: {} }
            },
            resourceBreakdownModifierValues: {},
            priceBreakdownEntry: null,
            priceBreakdownSheetOpen: false,
            dataTableEntry: null,
            dataTableSheetOpen: false,
            tierTabSelections: {},
            tierPreviewExpansions: {},
            _resourceBreakdownCumulativeCache: new WeakMap(),
            isMobileViewport: window.matchMedia('(max-width: 900px)').matches,
            _zCounter: 600,
            tierPopoverColThreshold: 10,
            saveToolsVisible: false,
            saveContext: null,
            saveError: '',
            selectedSaveHeroIndex: null
        };
    },

    computed: viewStateComputed,

    watch: {
        itemSheetOpen(open) {
            if (open || !this.catalogItemSheet) return;
            const sheet = this.catalogItemSheet;
            this.catalogItemSheet = null;
            sheet.onClose();
        },
        dropdownOpen(val) {
            if (val) nextTick(() => this.$refs.bonusSearchInput?.focus());
        },
        itemTypeDropdownOpen(val) {
            if (val) this.dropdownOpen = false;
        },
        bonusSourceSearch() {
            this.syncShellMobileActions?.();
        },
        itemSearch() {
            this.syncShellMobileActions?.();
        },
        itemSectionAllMode() {
            this.syncShellMobileActions?.();
        },
        hiddenItemSections() {
            this.syncShellMobileActions?.();
        },
        viewMode() {
            this.syncShellMobileActions?.();
        },
        mobileSearchPopoverOpen() {
            this.syncShellMobileActions?.();
        },
        isMobileViewport() {
            nextTick(() => {
                this._bindMobileScroll();
                if (this.viewMode === 'bonus') this._scrollTo?.(['sources', 'avail'].indexOf(this.mobileTab));
            });
        }
    },

    created() {
        this._calcCache = {};
        this._sourceResolver = new BonusSourceResolver(this);
        this._dataLoader = new BonusDataLoader(this);
        this._urlState = new BonusUrlState(this);
        this._lifecycle = new BonusAppLifecycle(this);
        this._saveIntegration = new BonusSaveIntegration(this);
    },

    async mounted() {
        const initialSearch = effectiveRouteSearch();
        this.saveToolsVisible = localStorage.getItem('evitania_bonuses_save_tools') === '1';
        const initialParams = new URLSearchParams(initialSearch);
        this.viewMode = resolveInitialViewMode(this.sectionKind, initialParams.get('v'));
        const loaded = await this.ensureDataLoaded();
        if (!loaded) return;
        this._applyUrlState(initialSearch);
        if (!this.useShellChrome || /^\/bonuses(?:\/|$)/.test(window.location.pathname)) this.syncUrl();
        this.syncShellMobileActions?.();
        this._lifecycle.install();
    },

    methods: {
        ...actionsMethods,
        ...displayMethods,
        ...bonusMethods,
        ...itemBonusMethods,
        ...formulaMethods,
        ...petReferenceMethods,
        ...resourceBreakdownMethods,
        ...popoverMethods,
        ...saveActionMethods,
        async ensureDataLoaded() {
            if (this.isDataReady) return true;
            if (this._dataLoadPromise) {
                await this._dataLoadPromise;
                return this.isDataReady;
            }

            this.isDataLoading = true;
            this.dataLoadError = '';
            this._dataLoadPromise = (async () => {
                try {
                    await runWithGlobalShellLoader(async () => {
                        await this._dataLoader.load();
                        this.isDataReady = true;
                        await this._restorePersistedSave();
                        this.selectedClass = resolveSelectedClassId(this.data?.classes, this.selectedClass);
                    });
                } catch (error) {
                    console.error(error);
                    this.dataLoadError = 'Could not load bonuses data';
                    this.hostContainer.innerHTML = '<p style="color:#f88;padding:2rem;font-size:16px">Could not load bonuses.json</p>';
                } finally {
                    this.isDataLoading = false;
                }
            })();

            await this._dataLoadPromise;
            return this.isDataReady;
        },
        _resolveRelativeAssetPath(baseFilePath, assetPath) {
            return this._sourceResolver.resolveRelativeAssetPath(baseFilePath, assetPath);
        },
        _resolveItemFileRefs(file, filePath) {
            return this._sourceResolver.resolveItemFileRefs(file, filePath);
        },
        _resolveItemSourceFileRefs(file) {
            return this._sourceResolver.resolveItemSourceFileRefs(file);
        },
        _resolveItemSources(item) {
            return this._sourceResolver.resolveItemSources(item);
        },
        itemSourceDisplayEntries(src) {
            return this._sourceResolver.itemSourceDisplayEntries(src);
        },
        _applyUrlState(search = effectiveRouteSearch()) {
            this._urlState.apply(search);
        },
        _bonusEntriesForBonusView(src, bonusIds) {
            return this._sourceResolver.bonusEntriesForBonusView(src, bonusIds);
        },
        _expandDerivedBonuses(bonuses) {
            return this._sourceResolver.expandDerivedBonuses(bonuses);
        },
        _buildDerivedBonusEntry(baseBonus, derivedDef) {
            return this._sourceResolver.buildDerivedBonusEntry(baseBonus, derivedDef);
        },
        _scaleDerivedValue(value, multiplier) {
            return this._sourceResolver.scaleDerivedValue(value, multiplier);
        },
        _scaleDerivedFormula(formula, multiplier) {
            return this._sourceResolver.scaleDerivedFormula(formula, multiplier);
        },
        tierPopoverNotice(entry) {
            return this._sourceResolver.tierPopoverNotice(entry);
        },
    }
});
installVueLocale(app);
return app;
}

export async function mountBonusesSection({ container, sectionKind = 'bonuses' } = {}) {
    return mountBonusesSectionImpl({
        container,
        sectionKind,
        createBonusesApp
    });
}
