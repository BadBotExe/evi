import { t } from '../../i18n/locale.js?v=2505fcfca3';
import { resolveDisplayLabel } from './display.js?v=bc96b94c09';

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
const progressSections = ids => ids.map(id => section('progression', 'category', 'progression_' + id));

export const itemNavigation = {
    defaultEntryId: 'type:base_stats',
    groups: [
        group('character', [
            view('base_stats', undefined, [
                'character', 'gathering', 'world', 'camp', 'bonfire', 'smithing',
                'runes', 'curios', 'vendors', 'hunter', 'pets', 'hourglass'
            ].map(id => section('base_stats', 'category', 'base_stats_' + id,
                id === 'curios' ? message('curioLimits') : undefined))),
            view('progression', message('progress'), [
                group('classes', progressSections(['novice', 'warrior', 'rogue', 'mage'])),
                group('professions', progressSections(['mining', 'woodcutting', 'fishing']))
            ]),
            view('lone_wolf')
        ]),
        group('equipment', [
            view('gear', undefined, [
                'weapon', 'helmet', 'chest', 'gloves', 'boots', 'ring',
                'belt', 'necklace', 'pickaxe', 'axe', 'fishing_rod', 'trinket'
            ].map(id => section('gear', 'slot', id))),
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
            view('hourglass', undefined, [
                section('hourglass', 'category', 'hourglass_timeline'),
                section('hourglass', 'category', 'hourglass_awakening'),
                section('hourglass', 'category', 'hourglass_rift'),
                section('hourglass', 'category', 'hourglass_shop')
            ])
        ]),
        group('shop', [view('gem_shop')])
    ]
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
        groups: itemNavigation.groups.map(group => resolve(group)).filter(Boolean),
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
