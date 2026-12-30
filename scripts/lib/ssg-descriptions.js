import { sourceDescriptions, statDescriptions, calculationSuffix } from '../../i18n/metadata-ru.js';
export { sourceDescriptions, statDescriptions };
import { publicSlug } from './ssg-pages.js';

const statWithCalculation = new Set(['attack', 'attack_speed', 'fishing_power', 'respawn_time']);

export function bonusPageDescription(page, locale) {
    const index = locale === 'ru' ? 0 : 1;
    if (page.kind === 'bonus-source') return sourceDescriptions[publicSlug(page.id)]?.[index];
    const description = statDescriptions[page.id]?.[index];
    if (!description || statWithCalculation.has(page.id)) return description;
    return description + (locale === 'ru' ? calculationSuffix : ' Calculate the maximum achievable value.');
}
