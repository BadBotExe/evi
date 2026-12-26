import { formatFixedNumber } from '../../bonuses/lib/utils.js';
import { searchIcon } from '../layout/shellLayout.js';

const raw = [`Бой|Убей [Кабанов](/cards?c=bo) ×3|Автобой|0
Бой|Убей больше [Кабанов](/cards?c=bo) ×7|[Кость животного](/items?i=anbo), [Мясо кабана](/items?i=bome) ×5|0
Город|Войди в город||100
Крафт|Создай оружие||1000
Бой|Собери добычу с [Ос](/cards?c=wa) ×4|[Соломенная шляпа](/items?i=stha)|5000
Горное дело|Добудь [медную руду](/items?i=coor) ×4|Опыт горного дела ×300, [Твёрдое топливо](/items?i=sofu) ×2, [Телепорт в город](/items?i=tpt)|0
Плавильня|Выплави [медные слитки](/items?i=cbr) ×2|[Телепорт в город](/items?i=tpt) ×5|10000
Крафт|Создай [медные сапоги](/items?i=cbt)|Карта|10000
Бой|Убей [Камешков](/cards?c=pe) ×30|[Телепорт в город](/items?i=tpt) ×5|10000
Охотник|Улучши любой навык у Охотника ×3|[Песочные часы на 1 час](/items?i=1hh)|20000
Песочные часы|Используй Песочные Часы|[Ключ охоты](/items?i=hk) ×3, [Телепорт в город](/items?i=tpt) ×5|20000
Босс|Убей босса [Вестника Смерти](/cards?c=bd)|[Кольцо силы](/items?i=ros)|20000
Город|Иди в город|[Карта Вестника Смерти](/items?i=bd)|20000
Крафт|Создай любое медное оружие|[Камень усиления I](/items?i=es1) ×5|20000
Экипировка|Экипируй оружие III+ уровня||20000
Персонаж|Достигни уровня персонажа · 20||20000
Башня|Достигни этажа башни · 3||20000
Бой|Собери [фрукты](/items?i=fr) с [Гноллов](/cards?c=gn) ×60||20000
Башня|Достигни этажа башни · 34|[Жёлтое перо](/items?i=yefe) ×2|20000
Башня|Достигни этажа башни · 6||20000
Крафт|Создай [бронзовую кирку](/items?i=bpx)|[Твёрдое топливо](/items?i=sofu) ×10|20000
Бой|Собери [пыль летучих мышей](/items?i=badu) ×10|[Летучая мышь](/items?i=baba)|20000
Башня|Достигни этажа башни · 10|[Камень усиления I](/items?i=es1) ×5|20000
Персонаж|Достигни уровня персонажа · 35|[Камень усиления I](/items?i=es1) ×20, [Камень усиления II](/items?i=es2) ×20|20000
Экипировка|Экипируй оружие V уровня||20000
Охотник|Улучши любой навык у Охотника ×60||20000
Бой|Собери [огненную эссенцию](/items?i=fies) с [огненных элементалей](/cards?c=fe) ×100|[Ключ охоты](/items?i=hk) ×3|20000
Босс|Убей [Ирсейнира, Чемпиона Красных](/cards?c=yr)|[Пояс любви](/items?i=bol)|20000
Город|Иди в город Акта 2|[Место в Хранилище](/items?i=sts)|0`,
`Костёр|Зажги костёр в городе Акта 2|[Пепел](/items?i=as) ×10|50000
Рубка|Наруби [Железное дерево](/items?i=irlo) ×2||50000
Костёр|Улучшения [Пепла](/items?i=as) ×5|[Песочные часы на 1 час](/items?i=1hh)|100000
Бой|Собери предметы со [Шлемов](/cards?c=he) ×100||100000
Город|Иди в город Акта 2|[GOR](/items?i=rugo), [MU](/items?i=rumu), [HAS](/items?i=ruha)|0
Руны|Вставь Рунное Слово|[RYS](/items?i=rury)|0
Персонаж|Достигни уровня персонажа · 60|[Ключ охоты](/items?i=hk) ×3|100000
Босс|Убей босса [Мамонта](/cards?c=im)||100000
Костёр|Принеси [душу Мамонта](/items?i=maso) в жертву костру||100000
Костёр|Соверши любые жертвоприношения у костра ×5||100000
Персонаж|Достигни уровня персонажа · 70|[Ключ охоты](/items?i=hk) ×3|100000
Босс|Убей босса [Йотуна](/cards?c=jo)||100000
Лагерь|Отправляйся в Лагерь|[Ясеневая удочка](/items?i=ashfr)|100000
Лагерь|Построй Шахту в Лагере||100000
Лагерь|Поймай рыбу в пруду Лагеря||100000
Босс|Убей [Маэвата, Чемпиона Синих](/cards?c=mv)|Бросок диковинки|0`,
`Город|Иди в город Акта 3||750000
Диковинки|Открой сундук диковинок в городе Акта 3|Бросок диковинки ×5|0
Бой|Убей [Солнечных Парней](/cards?c=sb) ×300||250000
Бой|Доберись до [Навозных Жуков](/cards?c=db)||400000
Песочные часы|Повысь уровень Песочных часов · 2||400000
Бой|Доберись до [Мам-кактусов](/cards?c=cm)||500000
Диковинки|Повысь уровень любой Диковинки · 5||500000
Экипировка|Экипируй [Ториевый Топор](/items?i=tax)||500000
Плавильня|Выплавь [Палм Фейсы](/items?i=plf) ×56||500000
Бой|Доберись до [Кенгуру](/cards?c=ka)||650000
Песочные часы|Начни новую Линию времени в Песочных часах||650000
Бой|Разрушь [Врата Шай-Халуда](/cards?c=zh)|[Ключ охоты](/items?i=hk) ×3|900000
Экипировка|Экипируй [Ториевую Кирку](/items?i=tpx)||900000
Горное дело|Добудь [Солнечную Руду](/items?i=suor) ×480||900000
Плавильня|Выплавь [Солнечный Слиток](/items?i=sub)||1000000
Бой|Доберись до [Бандиффов](/cards?c=bf)||1100000
Бой|Доберись до [Жуктельменов](/cards?c=bm)||1200000
Песочные часы|Повысь уровень Песочных часов · 5||1200000
Босс|Убей [Чойссиадира, Чемпиона Времени](/cards?c=ch)|[Ключ охоты](/items?i=hk) ×3|1400000
Крафт|Создай [Солнечную Кирку](/items?i=upx)||1500000
Крафт|Создай [Солнечные Сапоги](/items?i=ubt)||1500000
Бой|Доберись до [Джинна](/cards?c=dj)||1600000
Песочные часы|Повысь уровень Песочных часов · 6||1600000
Крафт|Создай Солнечное оружие||1800000
Босс|Убей [Кеприю, Сокрушительницу разума](/cards?c=kep)||2000000`];
const reference = /\[([^\]]+)\]\(([^)]+)\)/g;

export const acts = raw.map(source => {
    const rows = source.split('\n').map((line, i) => {
        const [category, title, reward, amount] = line.split('|');
        const searchText = [i + 1, category, title, reward, amount].join(' ').replace(reference, '$1').toLowerCase();
        return { number: i + 1, category, title, reward, amount: Number(amount), searchText };
    });
    return {
        rows,
        total: rows.reduce((sum, row) => sum + row.amount, 0),
        rewards: rows.filter(row => row.reward).length
    };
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
        <div data-summary>Всего золота: ${formatFixedNumber(act.total)} · Заданий с другими наградами: ${act.rewards}</div>
        <nav class="ui-guide-overlay-section-nav ui-guide-overlay-section-nav-stretch" data-filters>${choice('Все задания', true)}${choice('Предметные награды', false)}</nav>
        <div class="global-search-field">
            ${searchIcon}
            <input type="search" class="global-search-input ui-input" autocomplete="off" spellcheck="false"
                placeholder="Поиск задания или награды…" aria-label="Поиск задания или награды">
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
    empty.textContent = 'Ничего не найдено';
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
