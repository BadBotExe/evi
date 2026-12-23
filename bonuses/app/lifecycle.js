import { clampPopover, observePopoverResize } from '../lib/utils.js?v=c411872a46';
import { installTabRestoreRecovery } from '../lib/restore.js?v=eb86b87c5d';
import { SAVE_TOOL_TOGGLE_CODE } from './saveMappings.js?v=0a04b533a8';
import { effectiveRouteSearch, resolveTopLevelRoute } from '../../shell/routing/routeResolver.js?v=d6c3ab1a1a';

const popoverResizeObservers = new WeakMap();

export const clampPopoverOnResize = {
    mounted(el) {
        popoverResizeObservers.set(el, observePopoverResize(el));
    },
    unmounted(el) {
        popoverResizeObservers.get(el)?.();
        popoverResizeObservers.delete(el);
    }
};

export class BonusAppLifecycle {
    constructor(app) {
        this.app = app;
    }

    _saveCodeBuffer = '';
    _floatingPopovers = new Map();

    registerFloatingPopover(element, dismiss) {
        this._floatingPopovers.set(element, dismiss);
        const stopWatchingSize = observePopoverResize(element);
        return () => {
            stopWatchingSize();
            this._floatingPopovers.delete(element);
        };
    }

    dismissTopFloatingPopover() {
        let top = null;
        for (const element of this._floatingPopovers.keys()) {
            if (!element.isConnected) continue;
            if (!top || Number(element.style.zIndex) > Number(top.style.zIndex)) top = element;
        }
        if (!top) return false;
        this._floatingPopovers.get(top)();
        return true;
    }

    install() {
        window.addEventListener('resize', this.handleResize);
        window.addEventListener('popstate', this.handlePopstate);

        installTabRestoreRecovery({
            rehydrate: () => {
                if (!this.app.data) return false;
                this.app._applyUrlState(effectiveRouteSearch());
                this.clampAllPopovers();
                return true;
            }
        });

        document.addEventListener('click', this.handleDocumentClick);
        document.addEventListener('keydown', this.handleKeydown);
    }

    clampAllPopovers() {
        clampPopover(document.getElementById('item-popover'));
        clampPopover(document.getElementById('popover'));
        clampPopover(document.getElementById('price-breakdown-popover'));
        clampPopover(document.getElementById('data-table-popover'));
        clampPopover(document.getElementById('quantity-popover'));
        clampPopover(document.getElementById('tier-popover'));
        for (const element of this._floatingPopovers.keys()) clampPopover(element);
    }

    handleResize = () => {
        this.app.isMobileViewport = window.matchMedia('(max-width: 900px)').matches;
        if (!this.app.isMobileViewport) {
            this.app.mobileSearchPopoverOpen = false;
        }
        this.clampAllPopovers();
        this.app.syncShellMobileActions?.();
    };

    handlePopstate = async () => {
        if (this.app.useShellChrome && resolveTopLevelRoute(window.location.pathname) !== this.app.sectionKind) return;
        const search = effectiveRouteSearch();
        const params = new URLSearchParams(search);
        const nextView = this.app.sectionKind === 'tools'
            ? 'calc'
            : params.get('v') === 'i'
                ? 'item'
                : 'bonus';

        if (!this.app.data && ['bonus', 'item', 'calc'].includes(nextView)) {
            const loaded = await this.app.ensureDataLoaded();
            if (!loaded) return;
        }

        if (!this.app.data) {
            this.app.viewMode = nextView;
            return;
        }

        this.app._applyUrlState(search);
    };

    handleDocumentClick = (event) => {
        const desktop = document.querySelector('.sidebar-left .bonus-select-wrap');
        const mobile = document.querySelector('.mobile-bonus-wrap');
        if (!desktop?.contains(event.target) && !mobile?.contains(event.target)) {
            this.app.dropdownOpen = false;
            this.app.itemTypeDropdownOpen = false;
        }
        this.app.popoverEntry = null;
        if (!document.getElementById('item-popover')?.contains(event.target)) {
            this.app.itemPopoverEntry = null;
        }
        if (!document.getElementById('tier-popover')?.contains(event.target)) {
            this.app.tierPopoverEntry = null;
        }
        if (!document.getElementById('price-breakdown-popover')?.contains(event.target)) {
            this.app.priceBreakdownEntry = null;
        }
        if (!document.getElementById('data-table-popover')?.contains(event.target)) {
            this.app.dataTableEntry = null;
        }
        if (!document.getElementById('quantity-popover')?.contains(event.target)) {
            this.app.quantityPopoverEntry = null;
        }
    };

    handleKeydown = (event) => {
        if (event.key?.length === 1 && /[a-z]/i.test(event.key)) {
            this._saveCodeBuffer = (this._saveCodeBuffer + event.key.toLowerCase()).slice(-SAVE_TOOL_TOGGLE_CODE.length);
            if (this._saveCodeBuffer === SAVE_TOOL_TOGGLE_CODE) {
                this.app.saveToolsVisible = !this.app.saveToolsVisible;
                localStorage.setItem('evitania_bonuses_save_tools', this.app.saveToolsVisible ? '1' : '0');
                this._saveCodeBuffer = '';
            }
        }
        if (event.key !== 'Escape') return;
        if (this.app.tierSheetEntry) { this.app.closeTierPopover(); return; }
        if (this.app.quantitySheetOpen) { this.app.closeQuantityPopover(); return; }
        if (this.app.dataTableSheetOpen) { this.app.closeDataTablePopover(); return; }
        if (this.app.priceBreakdownSheetOpen) { this.app.closePriceBreakdownPopover(); return; }
        if (this.app.itemSheetOpen) { this.app.closeItemPopover(); return; }
        if (this.app.quantityPopoverEntry) { this.app.closeQuantityPopover(); return; }
        if (this.app.dataTableEntry) { this.app.closeDataTablePopover(); return; }
        if (this.app.tierPopoverEntry) { this.app.closeTierPopover(); return; }
        if (this.app.priceBreakdownEntry) { this.app.closePriceBreakdownPopover(); return; }
        if (this.app.itemPopoverEntry) { this.app.closeItemPopover(); return; }
        if (this.app.popoverEntry) { this.app.closePopover(); return; }
        if (this.dismissTopFloatingPopover()) { event.preventDefault(); return; }
        if (this.app.mobileSearchPopoverOpen) { this.app.mobileSearchPopoverOpen = false; return; }
        if (this.app.mobileSettingsOpen) { this.app.mobileSettingsOpen = false; return; }
        if (this.app.mobileNavOpen) { this.app.mobileNavOpen = false; return; }
    };
}
