import { formatFixedNumber } from '../../bonuses/lib/utils.js?v=c411872a46';
import { searchIcon } from '../layout/shellLayout.js?v=e223c26534';
import { t, onLocaleChange } from '../../i18n/locale.js?v=0457713597';

const reference = /\[([^\]]+)\]\(([^)]+)\)/g;

function questAct(index) {
    const source = t('home.quests.rows' + (index + 1));
    const rows = source.split('\n').map((line, i) => {
        const [category, title, reward, amount] = line.split('|');
        const objective = title.replace(reference, '$1');
        const searchText = [i + 1, category, objective, reward, amount].join(' ').replace(reference, '$1').toLowerCase();
        return { number: i + 1, category, title, objective, reward, amount: Number(amount), searchText };
    });
    return {
        rows,
        total: rows.reduce((sum, row) => sum + row.amount, 0),
        rewards: rows.filter(row => row.reward).length
    };
}

export const acts = [0, 1, 2].map(questAct);
onLocaleChange(() => {
    acts.forEach((_, index) => {
        acts[index] = questAct(index);
    });
});

export const questSections = acts.map((act, index) => ({
    title: 'home.quests.act' + (index + 1),
    caption: { key: 'home.quests.count', params: { count: act.rows.length } },
    articleClasses: 'home-detail-article ui-guide-content-scroll',
    showStatsUnavailable: false,
    blocks: [{ questAct: index }]
}));

export const questNavigation = {
    labels: { navigation: 'home.quests.navigation' },
    prepare() {
        const filters = { query: '', onlyItems: false };
        return { mount: (target, index) => bindQuests(target, acts[index], filters) };
    }
};

export function filterQuests(act, onlyItems, query) {
    const search = query.toLowerCase();
    return act.rows.filter(row => (!onlyItems || row.reward)
        && row.searchText.includes(search));
}

function choice(label, active) {
    return `<button type="button" class="ui-button-choice ui-guide-overlay-section-button${active ? ' active' : ''}" aria-current="${active}">${label}</button>`;
}

function renderRows(rows, link) {
    const inline = text => text.replace(reference, (_, label, destination) => link(label, destination));
    return rows.map(({ number, category, title, reward, amount }) => `
        <div class="home-quest-row">
            <span>${number}</span>
            <div>${inline(title)}<small class="ui-guide-caption">${category}</small>${reward ? `<div class="home-quest-reward">${inline(reward)}</div>` : ''}</div>
            <div class="home-quest-gold">${amount ? '◉ ' + formatFixedNumber(amount) : ''}</div>
        </div>`).join('');
}

export function renderQuests(index, link) {
    const act = acts[index];
    return `<section class="ui-guide-section ui-guide-section-opening home-quests ui-guide-stack">
        <div data-summary>${t('home.quests.summary', { gold: formatFixedNumber(act.total), count: act.rewards })}</div>
        <nav class="ui-guide-overlay-section-nav ui-guide-overlay-section-nav-stretch" data-filters>${choice(t('home.quests.all'), true)}${choice(t('home.quests.items'), false)}</nav>
        <div class="global-search-field">
            ${searchIcon}
            <input type="search" class="global-search-input ui-input" autocomplete="off" spellcheck="false"
                placeholder="${t('home.quests.search')}" aria-label="${t('home.quests.search')}">
        </div>
        <div data-list tabindex="0">${renderRows(act.rows, link)}</div>
    </section>`;
}

function bindQuests(target, act, state) {
    const root = target.querySelector('.home-quests');
    if (!root) return;
    const search = root.querySelector('input');
    const list = root.querySelector('[data-list]');
    const filters = root.querySelector('[data-filters]').children;
    const elements = new Map(act.rows.map((row, i) => [row, list.children[i]]));
    const empty = root.ownerDocument.createElement('p');
    empty.textContent = t('home.quests.empty');
    search.value = state.query;

    function refresh() {
        Array.from(filters).forEach((button, index) => {
            const active = index === Number(state.onlyItems);
            button.classList.toggle('active', active);
            button.setAttribute('aria-current', String(active));
        });
        const rows = filterQuests(act, state.onlyItems, state.query);
        list.replaceChildren(...(rows.length ? rows.map(row => elements.get(row)) : [empty]));
    }

    if (state.query || state.onlyItems) refresh();
    search.addEventListener('input', () => {
        state.query = search.value;
        refresh();
    });
    Array.from(filters).forEach((button, index) => {
        button.addEventListener('click', () => {
            state.onlyItems = index === 1;
            refresh();
        });
    });
}
