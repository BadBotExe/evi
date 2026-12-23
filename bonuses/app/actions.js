import { nextTick } from 'vue';
import { preservePublishedHref, resolvePublishedPath } from '../../shell/routing/routeResolver.js?v=d6c3ab1a1a';
import { activatePublishedLink, publishedEntityLink, publishedLinkHref, syncPublishedMetadata } from '../../shell/routing/publishedRoutes.js?v=3773ce5e78';
import { bonusRouteValue, DEFAULT_ITEM_CATEGORY_ID, DEFAULT_ITEM_CATEGORY_KEY } from '../lib/utils.js?v=c411872a46';
import {
    BONUS_TYPE_ALL_SUBFILTER,
    buildBonusTypeSubfilterEntries,
    filterBonusTypeEntries,
    resolveActiveBonusTypeSubfilter,
    shouldShowBonusTypeSubfilters
} from './bonusTypeSubfilters.js?v=2e8f40dcee';

export const actionsMethods = {
    _navigateWithinShellRoute(routeKey) {
        if (window.EvitaniaShell?.navigateToRoute) {
            window.EvitaniaShell.navigateToRoute(routeKey);
            return true;
        }
        return false;
    },

    _navigateWithinShell(path) {
        if (window.EvitaniaShell?.navigate) {
            window.EvitaniaShell.navigate(path);
            return true;
        }
        return false;
    },

    goToAboutRoute() {
        this.closeMobilePanels();
        if (!this._navigateWithinShellRoute('about')) {
            window.location.assign('/');
        }
    },

    goToCardsRoute() {
        this.closeMobilePanels();
        if (!this._navigateWithinShellRoute('cards')) {
            window.location.assign('/cards');
        }
    },

    closeMobilePanels() {
        this.mobileNavOpen = false;
        this.mobileSettingsOpen = false;
        this.mobileSearchPopoverOpen = false;
        this.syncShellMobileActions?.();
    },

    openMobileNav() {
        this.mobileSettingsOpen = false;
        this.mobileSearchPopoverOpen = false;
        this.mobileNavOpen = true;
        this.syncShellMobileActions?.();
    },

    openMobileSettings() {
        this.mobileNavOpen = false;
        this.mobileSearchPopoverOpen = false;
        this.mobileSettingsOpen = true;
        this.syncShellMobileActions?.();
    },

    closeMobileSettings() {
        this.mobileSettingsOpen = false;
        this.syncShellMobileActions?.();
    },

    toggleMobileSettings(event) {
        event?.stopPropagation?.();
        if (this.mobileSettingsOpen) {
            this.closeMobileSettings();
            return;
        }
        this.openMobileSettings();
    },

    syncShellMobileActions() {
        if (!this.useShellChrome || this.hostContainer?.classList.contains('shell-hidden')) return;

        const slot = document.getElementById('shell-mobile-inline-actions');
        const shellButton = document.getElementById('shell-mobile-search');
        const shellBadge = document.getElementById('shell-mobile-search-badge');
        const supportsSearch = this.viewMode === 'bonus' || this.viewMode === 'item';
        if (slot) {
            slot.innerHTML = '';
            slot.classList.remove('bonuses-shell-inline-actions-visible');
            slot.classList.add('shell-hidden');
        }
        if (!shellButton) return;
        if (!supportsSearch) {
            shellButton.classList.add('shell-hidden');
            if (shellBadge) {
                shellBadge.textContent = '';
                shellBadge.classList.add('shell-hidden');
            }
            return;
        }
        shellButton.classList.remove('shell-hidden');
        shellButton.classList.toggle('active', this.hasActiveMobileSearchFilters);
        shellButton.classList.toggle('open', this.mobileSearchPopoverOpen);
        shellButton.setAttribute(
            'aria-label',
            this.viewMode === 'item'
                ? (this.hasActiveMobileSearchFilters ? 'Open item search and filters. Filters are active.' : 'Open item search and filters')
                : (this.hasActiveMobileSearchFilters ? 'Open source search. Filters are active.' : 'Open source search')
        );
        if (shellBadge) {
            if (this.hasActiveMobileSearchFilters) {
                shellBadge.textContent = this.mobileSearchFilterIndicator;
                shellBadge.classList.remove('shell-hidden');
            } else {
                shellBadge.textContent = '';
                shellBadge.classList.add('shell-hidden');
            }
        }
    },

    setMobileTab(val) {
        const nextTab = val === 'sources' ? 'sources' : 'avail';
        this.mobileTab = nextTab;
        this.syncUrl();
        let idx;
        switch (nextTab) {
            case 'sources': idx = 0; break;
            case 'avail': idx = 1; break;
            default: idx = 1; break;
        }
        if (this._scrollTo) this._scrollTo(idx);
    },

    _bindMobileScroll() {
        const scroller = this.viewMode === 'bonus' && this.isMobileViewport ? this.$refs.mobileScroll : null;
        if (this._mobileScrollEl === scroller && this._scrollTo) return;
        if (this._mobileScrollEl && this._mobileScrollEndHandler) {
            this._mobileScrollEl.removeEventListener('scrollend', this._mobileScrollEndHandler);
        }
        this._mobileScrollEl = scroller;
        this._scrollTo = null;
        this._mobileScrollEndHandler = null;
        if (!scroller) return;
        this._scrollTo = idx => {
            scroller.scrollTo({ left: idx * window.innerWidth, behavior: 'smooth' });
        };
        this._mobileScrollEndHandler = () => {
            if (this.viewMode !== 'bonus') return;
            const idx = Math.round(scroller.scrollLeft / window.innerWidth);
            this.mobileTab = ['sources', 'avail'][idx] ?? 'sources';
        };
        scroller.addEventListener('scrollend', this._mobileScrollEndHandler);
    },

    bonusPublicHref(bonus) {
        return publishedEntityLink('bonuses', 'b', bonusRouteValue(bonus, this.data.bonus_types));
    },

    selectBonusLink(event, bonus) {
        if (!activatePublishedLink(event)) return;
        this.selectBonus(bonus.id);
        this.dropdownOpen = false;
    },

    async selectBonus(id) {
        const loaded = await this.ensureDataLoaded();
        if (!loaded) return;
        const shouldPush = this.viewMode !== 'bonus' || this.selectedBonus !== id || this.sectionKind === 'tools';
        this.viewMode = 'bonus';
        this.selectedBonus = id;
        this.closeMobilePanels();
        this.itemTypeDropdownOpen = false;
        this.openDetails = new Set();
        this.syncUrl({ push: shouldPush });
    },

    async setViewMode(mode) {
        if (this.sectionKind === 'tools' && mode !== 'calc') {
            this.closeMobilePanels();
            const routeKey = mode === 'item' ? 'item' : 'bonus';
            if (!this._navigateWithinShellRoute(routeKey)) {
                window.location.assign(mode === 'item' ? '/bonuses?v=i' : '/bonuses');
            }
            return;
        }
        if (this.sectionKind !== 'tools' && mode === 'calc') {
            this.closeMobilePanels();
            if (!this._navigateWithinShellRoute('tools')) {
                window.location.assign('/tools');
            }
            return;
        }
        if (['bonus', 'item', 'calc'].includes(mode)) {
            const loaded = await this.ensureDataLoaded();
            if (!loaded) return;
        }
        const shouldPush = this.viewMode !== mode;
        this.viewMode = mode;
        this.closeMobilePanels();
        this.dropdownOpen = false;
        this.itemTypeDropdownOpen = false;
        if (mode === 'item' && !this.itemType) {
            this.itemType = this.activeItemType;
        }
        if (mode === 'calc' && !this.selectedCalc) {
            this.selectedCalc = this.calcEntries[0]?.id ?? null;
        }
        if (mode === 'bonus') {
            nextTick(() => {
                this._bindMobileScroll();
                this._scrollTo?.(['sources', 'avail'].indexOf(this.mobileTab));
            });
        } else {
            this._scrollTo = null;
        }
        this.syncUrl({ push: shouldPush });
    },

    async selectCalc(id) {
        const loaded = await this.ensureDataLoaded();
        if (!loaded) return;
        const shouldPush = this.viewMode !== 'calc' || this.selectedCalc !== id;
        this.viewMode = 'calc';
        this.selectedCalc = id;
        this.closeMobilePanels();
        this.dropdownOpen = false;
        this.itemTypeDropdownOpen = false;
        this._scrollTo = null;
        this.syncUrl({ push: shouldPush });
    },

    selectItemNavigation(target) {
        return this.selectItemType(target.typeId, { sectionId: target.section?.id, pushSectionChange: true });
    },

    async selectItemType(type, { sectionId = null, pushSectionChange = false } = {}) {
        const loaded = await this.ensureDataLoaded();
        if (!loaded) return;
        const selected = this.selectedItemSectionIds;
        const sectionChanged = sectionId === null
            ? !this.itemSectionAllMode
            : selected.length !== 1 || selected[0] !== sectionId;
        const shouldPush = this.viewMode !== 'item' || this.activeItemType !== type ||
            (pushSectionChange && sectionChanged);
        this.viewMode = 'item';
        this.itemType = type;
        this.closeMobilePanels();
        this.itemTypeDropdownOpen = false;
        this.setItemSection(sectionId);
        this.syncUrl({ push: shouldPush });
    },

    normalizeHiddenItemSections(hiddenIds) {
        const validIds = new Set(this.itemSectionCatalog.map(entry => entry.id));
        const normalized = new Set(
            [...hiddenIds].filter(id => validIds.has(id))
        );
        if (validIds.size && normalized.size >= validIds.size) {
            return new Set();
        }
        return normalized;
    },

    setItemSection(id) {
        const sectionIds = this.itemSectionCatalog.map(entry => entry.id);
        this.itemSectionAllMode = !sectionIds.includes(id);
        this.hiddenItemSections = this.itemSectionAllMode
            ? new Set()
            : new Set(sectionIds.filter(sectionId => sectionId !== id));
    },

    toggleItemSection(id) {
        this.setItemSection(id);
        this.syncUrl();
    },

    showAllItemSections() {
        this.setItemSection(null);
        this.syncUrl();
    },

    isItemSectionVisible(id) {
        return this.itemSectionAllMode || !this.hiddenItemSections.has(id);
    },

    isItemSectionSelected(id) {
        return !this.itemSectionAllMode && !this.hiddenItemSections.has(id);
    },

    toggleSection(type) {
        const s = new Set(this.collapsedSections);
        s.has(type) ? s.delete(type) : s.add(type);
        this.collapsedSections = s;
        this.syncUrl();
    },

    itemSectionKey(section) {
        return `item:${this.activeItemType}:${section.id}`;
    },

    toggleDetail(srcId) {
        const s = new Set(this.openDetails);
        s.has(srcId) ? s.delete(srcId) : s.add(srcId);
        this.openDetails = s;
    },

    toggleCondition(condId) {
        const s = new Set(this.activeConditions);
        s.has(condId) ? s.delete(condId) : s.add(condId);
        this.activeConditions = s;
    },

    bonusTypeSubfilterEntries(type) {
        return buildBonusTypeSubfilterEntries({
            entries: this.filteredGroupedSources[type] ?? [],
            dataCategories: this.data?.categories ?? [],
            defaultCategoryId: DEFAULT_ITEM_CATEGORY_ID,
            type,
            categoryLabel: id => this.categoryLabel(id),
            categoryColor: id => this.categoryColor(id),
            itemTypeLabel: id => this.itemTypeLabel(id),
            typeColor: id => this.typeColor(id),
            slotLabel: id => this.slotLabel(id),
            slotColor: id => this.slotColor(id)
        });
    },

    activeBonusTypeSubfilter(type) {
        return resolveActiveBonusTypeSubfilter(
            this.bonusTypeSubfilters?.[type],
            this.bonusTypeSubfilterEntries(type)
        );
    },

    isBonusTypeSubfilterSelected(type, id = BONUS_TYPE_ALL_SUBFILTER) {
        return this.activeBonusTypeSubfilter(type) === id;
    },

    shouldShowBonusTypeSubfilters(type) {
        return shouldShowBonusTypeSubfilters(
            this.collapsedSections.has(type),
            this.bonusTypeSubfilterEntries(type)
        );
    },

    setBonusTypeSubfilter(type, id = BONUS_TYPE_ALL_SUBFILTER) {
        const nextId = id ?? BONUS_TYPE_ALL_SUBFILTER;
        this.bonusTypeSubfilters = {
            ...(this.bonusTypeSubfilters ?? {}),
            [type]: nextId
        };
    },

    columnEntries(type) {
        return filterBonusTypeEntries(
            this.filteredGroupedSources[type] ?? [],
            this.activeBonusTypeSubfilter(type),
            DEFAULT_ITEM_CATEGORY_ID
        );
    },

    itemSectionStyle(section) {
        return { '--section-color': section.color };
    },

    _buildBonusViewParams() {
        const params = new URLSearchParams();
        params.set('v', 'b');
        if (this.bonusSourceSearch) params.set('bq', this.bonusSourceSearch);
        if (this.selectedBonus) {
            const bt = this.data.bonus_types.find(b => b.id === this.selectedBonus);
            const value = bonusRouteValue(bt, this.data.bonus_types);
            if (value) params.set('b', value);
        }
        if (this.selectedClass) {
            const cls = this.data.classes.find(c => c.id === this.selectedClass);
            if (cls?.key) params.set('c', cls.key);
        }
        this.parameters.forEach(p => {
            const def = p.default ?? p.min ?? 0;
            p.value !== def
                ? params.set(p.key, p.value)
                : params.delete(p.key);
        });
        if (this.activeConditions.size) {
            params.set('cd', [...this.activeConditions].map(id =>
                this.data.conditions?.find(c => c.id === id)?.key ?? id
            ).join('-'));
        }
        const visCollapsed = [...this.collapsedSections].filter(t => !!this.groupedSources[t]);
        if (visCollapsed.length) {
            params.set('s', visCollapsed.map(t => this.data.types[t]?.key ?? t).join('-'));
        }
        if (this.mobileTab !== 'sources') {
            params.set('t', 'a');
        }
        return params;
    },

    _buildItemViewParams() {
        const params = new URLSearchParams();
        params.set('v', 'i');
        if (this.itemSearch) params.set('iq', this.itemSearch);
        if (this.itemType) params.set('iy', this.data.types[this.itemType]?.key);
        const selected = this.selectedItemSectionIds;
        if (selected.length === 1) {
            const selectedItemSectionKey = this.itemSectionUrlKey(selected[0]);
            if (selectedItemSectionKey) params.set('is', selectedItemSectionKey);
        } else if (selected.length > 1) {
            const hidden = [...this.hiddenItemSections].map(id => this.itemSectionUrlKey(id)).filter(Boolean);
            if (hidden.length) params.set('ih', hidden.join('-'));
        }
        return params;
    },

    itemSectionUrlKey(id) {
        if (this.itemSubfilterMode === 'slot') {
            return this.data.slot_types?.find(slot => slot.id === id)?.key ?? id;
        }
        if (this.itemSubfilterMode !== 'category') return id;
        if (id === DEFAULT_ITEM_CATEGORY_ID) return DEFAULT_ITEM_CATEGORY_KEY;
        return this.data.categories?.find(category => category.id === id)?.key;
    },

    _buildCalcViewParams() {
        const params = new URLSearchParams();
        if (this.sectionKind !== 'tools') {
            params.set('v', 'c');
        }
        return params;
    },

    _buildCurrentViewUrl() {
        const params = this.viewMode === 'item'
            ? this._buildItemViewParams()
            : this.viewMode === 'calc'
                ? this._buildCalcViewParams()
                : this._buildBonusViewParams();
        const modifierValues = this.getPersistedResourceBreakdownModifierValues();
        for (const [modifierId, value] of Object.entries(modifierValues)) {
            const modifier = this.resourceBreakdownModifierDefinitionsById().get(modifierId);
            if (!modifier?.key) continue;
            params.set(modifier.key, value);
        }
        const query = params.toString();
        const pathname = resolvePublishedPath(window.location.pathname) ? '/bonuses' : window.location.pathname;
        return publishedLinkHref(`${pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    },

    syncUrl({ push = false } = {}) {
        if (!this.data && ['bonus', 'item', 'calc'].includes(this.viewMode)) return;
        const url = preservePublishedHref(this._buildCurrentViewUrl());
        if (push) {
            history.pushState(null, '', url);
        } else history.replaceState(null, '', url);
        syncPublishedMetadata();
    },
};
