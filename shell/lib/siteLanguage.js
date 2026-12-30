import { setLocale, SITE_LOCALES } from '../../i18n/locale.js';
import { resolvePublishedPath } from '../routing/routeResolver.js';
import { hasPagePath, publicPath, setPageLocale, unprefixedPath } from '../routing/navigation.js';

export { SITE_LOCALES };

const DEFAULT_LOCALE = 'en';

export function resolveSiteLocale(preference, browserLanguages = [], available = SITE_LOCALES) {
    if (Object.hasOwn(available, preference)) return preference;

    const locales = new Map(Object.keys(available).map(locale => [locale.toLowerCase(), locale]));
    for (const language of browserLanguages) {
        let tag = language.toLowerCase();
        while (tag) {
            if (locales.has(tag)) return locales.get(tag);
            const separator = tag.lastIndexOf('-');
            tag = separator === -1 ? '' : tag.slice(0, separator);
        }
        const base = language.toLowerCase().split('-')[0];
        const related = [...locales].filter(([locale]) => locale.split('-')[0] === base);
        if (related.length === 1) return related[0][1];
    }
    return DEFAULT_LOCALE;
}

export function renderLanguageSelect(className, { compact = false } = {}) {
    const options = Object.entries(SITE_LOCALES)
        .map(([locale, label]) => `<option value="${locale}" lang="${locale}">${compact ? locale.toUpperCase() : label}</option>`)
        .join('');
    const browserOption = '<option value="" data-i18n="shell.browserLanguage">Browser language</option>';
    const inputClass = compact ? 'ui-input' : 'engineering-input';
    const controlClass = compact ? 'site-language-home' : `${className}-control`;
    return `<div class="site-language-control ${controlClass}">
        <svg class="site-language-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/>
            <ellipse cx="12" cy="12" rx="4" ry="9"/>
            <path d="M3 12h18"/>
        </svg>
        <select class="${inputClass} ${className}" data-site-language${compact ? ' data-site-language-resolved' : ''} aria-label="Site language" data-i18n-aria-label="shell.language">
            ${compact ? '' : browserOption}
            ${options}
        </select>
    </div>`;
}

export function installSiteLanguage(
    doc = document,
    browser = navigator,
    available = SITE_LOCALES
) {
    const controls = [...doc.querySelectorAll('[data-site-language]')];
    const languages = browser.languages?.length ? browser.languages : [browser.language].filter(Boolean);
    const automatic = resolveSiteLocale('', languages, available);


    function applyPreference(value) {
        const preference = Object.hasOwn(available, value) ? value : '';
        const locale = preference || automatic;
        setPageLocale(preference);
        doc.documentElement.lang = locale;
        setLocale(locale);
        controls.forEach(control => {
            control.value = control.hasAttribute?.('data-site-language-resolved') ? locale : preference;
        });
    }

    const location = doc.defaultView?.location;
    const published = location && resolvePublishedPath(location.pathname);
    const publishedPage = hasPagePath(doc) || published?.locale;
    applyPreference(published?.locale);
    controls.forEach(control => {
        if (published?.locale === automatic && control.hasAttribute?.('data-site-language-resolved')) {
            const option = doc.createElement('option');
            option.value = '';
            option.dataset.i18n = 'shell.browserLanguage';
            option.textContent = 'Browser language';
            control.prepend(option);
        }
        control.addEventListener('change', () => {
            const nextPreference = Object.hasOwn(available, control.value) ? control.value : '';
            const prefix = nextPreference === automatic ? '' : nextPreference;
            if (location && publishedPage) {
                const current = location.pathname + location.search + location.hash;
                const path = unprefixedPath(location.pathname);
                const destination = publicPath(path, prefix) + location.search + location.hash;
                if (destination !== current) {
                    location.assign(destination);
                    return;
                }
            }
            applyPreference(prefix);
        });
    });
}
