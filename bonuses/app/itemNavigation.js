import { t } from '../../i18n/locale.js?v=59ff68a9c2';
import { resolveDisplayLabel } from './display.js?v=fd587e28db';

const message = id => ({ messageKey: 'bonuses.itemNav.' + id });
const metadata = (metadata, id) => ({ metadata, id });
const group = (id, children) => ({
    kind: 'group', id: 'group:' + id, heading: message(id), children
});
const view = (typeId, label = metadata('type', typeId), children) => ({
    kind: 'entry', id: 'type:' + typeId, label, target: { typeId }, children
});
const disclosure = (id, label, children) => ({
    kind: 'entry', id: 'disclosure:' + id, label, children
});
const section = (typeId, mode, id, label = metadata(mode, id)) => ({
    kind: 'entry', id: 'type:' + typeId + '/' + mode + ':' + id,
    label, target: { typeId, section: { mode, id } }
});
export function itemSectionDefinitions(data, sources, mode) {
    const ids = new Set(sources.map(source => source[mode]).filter(Boolean));
    const definitions = mode === 'slot' ? data.slot_types : data.categories;
    const entries = (definitions ?? []).filter(entry => ids.delete(entry.id));
    if (mode === 'slot') {
        for (const id of ids) entries.push({ id });
    }
    return entries;
}

function navigationSections(data, typeId, mode) {
    const sources = data.sources.filter(source => source.type === typeId);
    const entries = itemSectionDefinitions(data, sources, mode);
    const children = entries.map(({ id }) => section(typeId, mode, id,
        id === 'base_stats_curios' ? message('curioLimits') : undefined));
    if (typeId !== 'progression') return children;
    return ['classes', 'professions'].map(id =>
        group(id, children.filter((child, index) => entries[index].group === id)));
}

export const itemNavigation = {
    defaultEntryId: 'type:base_stats',
    groups(data) {
        const sectionView = (typeId, mode, label) => view(typeId, label, navigationSections(data, typeId, mode));
        return [
            group('character', [
                sectionView('base_stats', 'category'),
                sectionView('progression', 'category', message('progress')),
                view('lone_wolf')
            ]),
            group('equipment', [
                sectionView('gear', 'slot'),
                view('card'), view('runes'), view('pet')
            ]),
            group('mechanics', [
                view('hunter_upgrades', { messageKey: 'home.hunter' }),
                disclosure('engineer', { messageKey: 'home.engineer' }, [
                    view('engineering_production', { messageKey: 'catalog.sourceGroup.production' }),
                    view('engineer_upgrades', { messageKey: 'home.hourglassGuide.0.upgrades' })
                ]),
                disclosure('bonfire', { messageKey: 'home.bonfire' }, [
                    view('bonfire_bonuses', { messageKey: 'nav.bonus' }),
                    view('bonfire_ash', message('ash')),
                    view('bonfire_sacrifice', { messageKey: 'home.bonfire.sacrifice' })
                ]),
                view('camp_production', { messageKey: 'home.camp' }),
                view('curios', { messageKey: 'catalog.usage.curios' }),
                sectionView('hourglass', 'category')
            ]),
            group('shop', [view('gem_shop')])
        ];
    }
};

function navigationMetadata(data, source, id) {
    if (source === 'type') return data.types[id];
    return (source === 'category' ? data.categories : data.slot_types)?.find(entry => entry.id === id);
}

export function resolveNavigationLabel(ref, data, translateLabel) {
    if (!ref) return null;
    if (ref.messageKey) return t(ref.messageKey);
    return resolveDisplayLabel(navigationMetadata(data, ref.metadata, ref.id), ref.id, translateLabel);
}

export function buildItemNavigation(data, typeEntries, translateLabel) {
    const availableTypes = new Set(typeEntries.map(entry => entry.type));
    const destinations = [];

    function resolve(node, ancestors = []) {
        const { target } = node;
        if (target && !availableTypes.has(target.typeId)) return null;
        const filter = target?.section;
        if (filter && !data.sources.some(src => src.type === target.typeId && src[filter.mode] === filter.id)) {
            return null;
        }
        const childAncestors = node.kind === 'entry' ? [...ancestors, node.id] : ancestors;
        const children = node.children?.map(child => resolve(child, childAncestors)).filter(Boolean);
        if (!target && !children?.length) return null;

        const result = {
            ...node,
            children,
            label: resolveNavigationLabel(node.label ?? node.heading, data, translateLabel)
        };
        if (target) {
            destinations.push({ id: node.id, target, ancestors });
        }
        return result;
    }

    return {
        label: t('bonuses.itemNav.label'),
        groups: itemNavigation.groups(data).map(group => resolve(group)).filter(Boolean),
        destinations
    };
}

export function activeItemNavigation(destinations, typeId, mode, selectedSectionIds) {
    const candidates = destinations.filter(entry => entry.target.typeId === typeId);
    const section = selectedSectionIds.length === 1 && candidates.find(({ target }) =>
        target.section?.mode === mode && target.section?.id === selectedSectionIds[0]
    );
    return section || candidates.find(({ target }) => !target.section) || null;
}

export function defaultItemType(typeEntries = []) {
    return typeEntries.find(entry => 'type:' + entry.type === itemNavigation.defaultEntryId)?.type
        ?? typeEntries[0]?.type ?? null;
}
