// Ordered guide fragments adapted from fishing-final-template-v3.html.
import {
    FISHING_BUCKET_COUNT, FISHING_BUCKET_SECONDS, FISHING_FOCUS_INTERVAL_SECONDS,
    FISHING_FOCUS_MAX_STACKS, FISHING_MANUAL_LIMIT
} from './homepageFishingMath.js?v=987227dad1';

const focusIntervalMinutes = FISHING_FOCUS_INTERVAL_SECONDS / 60;

export const fishingTemplate = [
    [
        String.raw`<p>Рыбалка позволяет добывать рыбу в специальных местах ловли, расположенных в игровых локациях.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Места ловли</h3>`,
        String.raw`<p>В каждом акте есть три места ловли и четыре вида рыб. В каждом месте можно поймать два вида, причём некоторые виды встречаются сразу в двух местах.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<div class="home-fishing-row">
<div style="flex:1">Место ловли 1</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--muted)"><span data-fishing-sprite="/items/images/materials/fishing/grey_bream.png?v=8eed54236f"></span><br>Рыба 1</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--gold-lt)"><span data-fishing-sprite="/items/images/materials/fishing/orange_snapper.png?v=de3461023a"></span><br>Рыба 2</div>
</div>
<div class="home-fishing-row">
<div style="flex:1">Место ловли 2</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--gold-lt)"><span data-fishing-sprite="/items/images/materials/fishing/orange_snapper.png?v=de3461023a"></span><br>Рыба 2</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--link-accent)"><span data-fishing-sprite="/items/images/materials/fishing/toot_tang.png?v=6ed6f47239"></span><br>Рыба 3</div>
</div>
<div class="home-fishing-row">
<div style="flex:1">Место ловли 3</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--link-accent)"><span data-fishing-sprite="/items/images/materials/fishing/toot_tang.png?v=6ed6f47239"></span><br>Рыба 3</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--guide-positive)"><span data-fishing-sprite="/items/images/materials/fishing/daisy_scad.png?v=21c0c06e96"></span><br>Рыба 4</div>
</div>
<div class="home-fishing-caption">Распределение видов рыб в пределах одного акта.</div>
</div>`,
        String.raw`<p style="margin-top:12px">Первый вид рыбы в каждом месте ловится чаще второго.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-row">
<div style="flex:1;text-align:center">🎣<br>Место ловли</div>
<svg class="home-fishing-branch-arrow" viewBox="0 0 42 100" preserveAspectRatio="none" aria-hidden="true">
<path d="M2 50H18V25H38 M18 50V75H38 M32 19L38 25L32 31 M32 69L38 75L32 81" fill="none" stroke="var(--muted)">
</path>
</svg>
<div class="ui-guide-stack ui-guide-stack-tight home-fishing-wide-branch">
<div class="ui-guide-cell home-fishing-cell">
<b class="ui-guide-positive">🐟 Первый вид</b>
<div>Более высокая вероятность</div>
</div>
<div class="ui-guide-cell home-fishing-cell">
<b class="home-fishing-secondary">🐟 Второй вид</b>
<div>Более низкая вероятность</div>
</div>
</div>
</div>`,
        String.raw`<p style="margin-top:12px">Если нужная рыба встречается в двух местах, выбирайте то, в котором она является первым видом, при условии достаточной силы рыбалки.</p>`,
        String.raw`<a class="ui-contextual-link" href="/cards?f=fishing" data-shell-link>Места ловли и вероятность поимки →</a>`,
        String.raw`<hr class="ui-guide-divider">`,
        { guideBlock: 'modes' },
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Лимит поимок при ручной рыбалке</h3>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-pair">
<div style="text-align:center">
<div class="home-fishing-value home-fishing-accent">${FISHING_MANUAL_LIMIT}</div>Успешных ручных поимок рыбы</div>
<div style="text-align:center">
<div class="home-fishing-value">${FISHING_BUCKET_COUNT * FISHING_BUCKET_SECONDS / 60} мин</div>Скользящее окно</div>
</div>`,
        String.raw`<p>Каждая успешная ручная поимка рыбы расходует одну единицу лимита. Неудачные попытки, улов без рыбы и дополнительные рыбы от Multiloot лимит не расходуют. При достижении лимита игра переключает рыбалку в автоматический режим, а концентрация продолжает накапливаться. Когда истекут старые интервалы и освободится лимит, можно выйти из автоматического режима и снова ловить вручную. Автоматическая онлайн-рыбалка и офлайн-рыбалка освобождены от этого лимита.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Концентрация рыбалки</h3>`,
        String.raw`<p>Каждые 10 минут непрерывной онлайн-рыбалки добавляется один уровень концентрации. Максимум в шесть уровней достигается через 60 минут.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow">
<svg data-fishing-chart="focus" aria-label="Бонусы концентрации при двух навыках" role="img" viewBox="0 0 350 210">
<rect fill="var(--guide-positive)" height="1" rx="3" width="30" x="10" y="158">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="25" y="148">+0%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="25" y="174">+0%</text>
<text fill="var(--muted)" text-anchor="middle" x="25" y="193" data-focus-label="minute">0</text>
<rect fill="var(--guide-positive)" height="19" rx="3" width="30" x="60" y="139">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="75" y="129">+20%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="75" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="75" y="193" data-focus-label="minute">${1 * focusIntervalMinutes}</text>
<rect fill="var(--guide-positive)" height="38" rx="3" width="30" x="110" y="120">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="125" y="110">+40%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="125" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="125" y="193" data-focus-label="minute">${2 * focusIntervalMinutes}</text>
<rect fill="var(--guide-positive)" height="57" rx="3" width="30" x="160" y="101">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="175" y="91">+60%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="175" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="175" y="193" data-focus-label="minute">${3 * focusIntervalMinutes}</text>
<rect fill="var(--guide-positive)" height="76" rx="3" width="30" x="210" y="82">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="225" y="72">+80%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="225" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="225" y="193" data-focus-label="minute">${4 * focusIntervalMinutes}</text>
<rect fill="var(--guide-positive)" height="95" rx="3" width="30" x="260" y="63">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="275" y="53">+100%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="275" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="275" y="193" data-focus-label="minute">${5 * focusIntervalMinutes}</text>
<rect fill="var(--guide-positive)" height="114" rx="3" width="30" x="310" y="44">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="325" y="34">+120%</text>
<text fill="var(--gold-lt)" text-anchor="middle" x="325" y="174">+2%</text>
<text fill="var(--muted)" text-anchor="middle" x="325" y="193" data-focus-label="minute">${6 * focusIntervalMinutes}</text>
<text fill="var(--muted)" text-anchor="middle" x="175" y="207" data-focus-label="axis">Минуты рыбалки</text>
</svg>
<div class="home-fishing-caption">
<span class="ui-guide-positive">● Fishing Multiloot</span>   <span class="home-fishing-accent">● Fish Weight</span>
<br>Оба навыка концентрации изучены.</div>
</div>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th>Навыки</th>
<th>Макс. Multiloot</th>
<th>Вес</th>
</tr></thead>
<tbody>
<tr>
<td>Без навыков</td>
<td>0%</td>
<td>×1</td>
</tr>
<tr>
<td>Fishing Focus</td>
<td>+60%</td>
<td>×1.01</td>
</tr>
<tr>
<td>Оба навыка</td>
<td>+120%</td>
<td>×1.02</td>
</tr>
</tbody>
</table>`,
        String.raw`<p>Бонус к весу применяется полностью уже при первом уровне концентрации. При завершении рыбалки концентрация полностью сбрасывается. В офлайн-режиме её бонусы не действуют.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Влияние Magic Find</h3>`,
        String.raw`<p>Magic Find увеличивает вероятность выпадения второго вида рыбы и дополнительных предметов за счёт первого вида.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<div>
<span class="ui-guide-positive">● Первый вид</span>　<span class="home-fishing-secondary">● Второй вид</span>　<span class="home-fishing-caption">● Без улова</span>
</div>
<b>Magic Find: 0</b>
<div class="ui-bar-track home-fishing-bar" data-fishing-overview-mf="0"></div>
<b>Magic Find: 100</b>
<div class="ui-bar-track home-fishing-bar" data-fishing-overview-mf="100"></div>
<b>Magic Find: 300</b>
<div class="ui-bar-track home-fishing-bar" data-fishing-overview-mf="300"></div>
<div class="home-fishing-caption">River Shallows, акт 2. Без улова включает ботинок (неудачная попытка), карту и рецепт.</div>
</div>`,
        String.raw`<h3 style="margin-top:12px" class="ui-guide-heading">Почему уменьшаются показатели в окне AFK?</h3>`,
        String.raw`<p>Окно AFK показывает добычу и опыт для первого вида рыбы. При повышении Magic Find часть улова перераспределяется в пользу второго вида, поэтому отображаемые показатели могут снижаться.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Fishing Power</h3>`,
        String.raw`<p>При автоматической рыбалке каждые 100 единиц Fishing Power позволяют поймать рыбу весом до 1 кг.</p>`,
        String.raw`<div class="ui-guide-formula">Максимальный вес (кг) = Fishing Power / 100</div>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<b>Пример: Fishing Power = 1000</b>
<div class="home-fishing-row">
<span class="ui-guide-positive">🐟</span>
<span style="flex:1">Рыба весом 5 кг</span>
<b class="ui-guide-positive">100% ✓</b>
</div>
<div class="home-fishing-row">
<span class="ui-guide-positive">🐟</span>
<span style="flex:1">Рыба весом 10 кг</span>
<b class="ui-guide-positive">100% ✓</b>
</div>
<div class="home-fishing-row">
<span class="ui-guide-critical">🐟</span>
<span style="flex:1">Рыба весом 12 кг</span>
<b class="ui-guide-critical">0% ×</b>
</div>
</div>`,
        String.raw`<p>Промежуточная вероятность поимки вида объясняется случайным весом рыбы: часть рыб оказывается слишком тяжёлой. Увеличение Fish Weight и бонусов трофеев без соответствующего увеличения Fishing Power может снижать эффективность автоматической рыбалки. Для мини-игры действуют другие правила.</p>`,
        String.raw`<a class="ui-contextual-link" href="/cards?f=fishing" data-shell-link>Требования к Fishing Power и вероятность поимки →</a>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Вес рыбы</h3>`,
        String.raw`<p>Добыча измеряется в килограммах. Fishing Multiloot и Fish Weight увеличивают итоговый улов, но работают по-разному.</p>`,
        String.raw`<div class="ui-guide-pair">
<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<b>Fishing Multiloot</b>Повышает шанс получить дополнительную рыбу.<div class="home-fishing-row">
<div class="ui-guide-cell home-fishing-cell">🐟<br>5 кг</div>
<div class="ui-guide-cell home-fishing-cell">🐟<br>5 кг</div>
</div>
<b class="ui-guide-positive">Общий улов: 10 кг</b>Самая тяжёлая рыба: 5 кг</div>
<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<b>Fish Weight</b>Увеличивает вес отдельной рыбы.<div class="ui-guide-cell home-fishing-cell">🐟<br>10 кг</div>
<b class="ui-guide-positive">Общий улов: 10 кг</b>Самая тяжёлая рыба: 10 кг</div>
</div>`,
        String.raw`<h3 style="margin-top:12px" class="ui-guide-heading">Почему не обновляется рекорд?</h3>`,
        String.raw`<p>Игра показывает суммарный вес улова, а трофей учитывает вес отдельной рыбы. При рекорде 6 кг в первом примере он не изменится, во втором вырастет до 10 кг.</p>`,
        String.raw`<h3 class="ui-guide-heading">Получение опыта</h3>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<div class="home-fishing-row">
<b class="home-fishing-accent" style="flex:1;text-align:center">100 г</b> → <b class="ui-guide-positive" style="flex:1;text-align:center">1 XP</b>
</div>
<div class="home-fishing-row">
<b class="home-fishing-accent" style="flex:1;text-align:center">1 кг</b> → <b class="ui-guide-positive" style="flex:1;text-align:center">10 XP</b>
</div>
<div class="home-fishing-row">
<b class="home-fishing-accent" style="flex:1;text-align:center">10 кг</b> → <b class="ui-guide-positive" style="flex:1;text-align:center">100 XP</b>
</div>
</div>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Рыболовные трофеи</h3>`,
        String.raw`<p>Для каждого вида отдельно сохраняется максимальный вес пойманной рыбы. Начиная с определённого веса, рекорд даёт постоянный бонус к весу рыб этого вида.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow">
<svg viewBox="0 0 320 166" data-fishing-chart="trophy">
<rect fill="var(--bg-guide)" height="48" rx="6" stroke="var(--muted)" width="140" x="5" y="5">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="75" y="33">Новый рекорд</text>
<rect fill="var(--bg-guide)" height="48" rx="6" stroke="var(--muted)" width="140" x="175" y="5">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="245" y="33">Бонус к весу</text>
<rect fill="var(--bg-guide)" height="48" rx="6" stroke="var(--muted)" width="140" x="175" y="109">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="245" y="137">Более тяжёлые рыбы</text>
<rect fill="var(--bg-guide)" height="48" rx="6" stroke="var(--muted)" width="140" x="5" y="109">
</rect>
<text fill="var(--guide-positive)" text-anchor="middle" x="75" y="137">Шанс побить рекорд</text>
<path d="M149 29H171 M165 23L171 29L165 35 M245 57V105 M239 99L245 105L251 99 M171 133H149 M155 127L149 133L155 139 M75 105V57 M69 63L75 57L81 63" fill="none" stroke="var(--muted)">
</path>
</svg>
</div>`,
        String.raw`<h3 class="ui-guide-heading">Уровни трофеев</h3>`,
        String.raw`<p>Необходимый вес зависит от базового веса вида. Бонус растёт и между звёздами.</p>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th>Трофей</th>
<th>Базовый вес ×</th>
<th>Бонус на пороге</th>
</tr></thead>
<tbody>
<tr>
<td class="home-fishing-accent">★</td>
<td>1</td>
<td class="ui-guide-positive">+0%</td>
</tr>
<tr>
<td class="home-fishing-accent">★★</td>
<td>1.5</td>
<td class="ui-guide-positive">+20%</td>
</tr>
<tr>
<td class="home-fishing-accent">★★★</td>
<td>2</td>
<td class="ui-guide-positive">+40%</td>
</tr>
<tr>
<td class="home-fishing-accent">★★★★</td>
<td>12</td>
<td class="ui-guide-positive">+460%</td>
</tr>
<tr>
<td class="home-fishing-accent">Максимум</td>
<td>36</td>
<td class="ui-guide-positive">+1500%</td>
</tr>
</tbody>
</table>`,
        String.raw`<p>Рекорды обновляются онлайн и офлайн. Офлайн-рыбалка учитывает новый рекорд уже при следующих попытках в той же сессии. Multiloot не создаёт дополнительных бросков на трофей. Для более тяжёлых рыб повышайте Fishing Power.</p>`,
        { guideBlock: 'resources' },
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<button type="button" class="ui-guide-section-reference ui-contextual-link" data-guide-reference="1">∑ Формулы для нердов →</button>`,
        String.raw`<p class="home-fishing-caption">Точные формулы вероятностей, веса, бонусов трофеев и других механик рыбалки.</p>`
    ],
    [
        String.raw`<p class="home-fishing-caption">Лимит ручной рыбалки и концентрация проверены в Evitania Online 0.324.1, сборка 26955651. Остальные данные основаны на игровом коде и конфигурации от 25 ноября 2026 года.</p>`,
        String.raw`<p>При каждой поклёвке выбирается первый или второй вид рыбы, ботинок, карта или рецепт. Drop Quantity уменьшает вероятность первого вида и увеличивает вероятность остальных. Magic Find определяет, какая рыба клюнет, а Fishing Power определяет, сможет ли персонаж её выловить автоматически.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>D</td>
<td>Drop Quantity, единицы</td>
</tr>
<tr>
<td>b₀</td>
<td>Базовая вероятность первого вида</td>
</tr>
<tr>
<td>bᵢ</td>
<td>Базовая вероятность результата i, доля от 0 до 1</td>
</tr>
</tbody>
</table>`,
        String.raw`<details class="ui-surface-row ui-surface-pad-sm ui-surface-radius-sm">
<summary>Базовые вероятности выпадения</summary>
</details>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Коэффициенты результатов</h4>`,
        String.raw`<div class="ui-guide-formula">\[q_0=1\]</div>`,
        String.raw`<div class="ui-guide-formula">\[q_i=\frac{b_i(100+D)}{100b_0+b_iD}\]</div>`,
        String.raw`<p>qᵢ: относительный коэффициент результата, i: индекс результата.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Итоговые вероятности</h4>`,
        String.raw`<div class="ui-guide-formula">\[P_i=\frac{q_i}{\sum_j q_j}\]</div>`,
        String.raw`<p>Pᵢ: вероятность результата; сумма включает все коэффициенты, j: индекс результата.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="1">
<div class="home-fishing-fields">
<label class="ui-field">Акт<select name="act" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Сложность<select name="difficulty" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Место ловли<select name="location" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Drop Quantity<input min="0" name="D" step="any" type="number" value="300" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<div class="home-fishing-presets" data-field="D">
<button type="button" class="ui-button-surface ui-button-action ui-button-form">0</button>
<button type="button" class="ui-button-surface ui-button-action ui-button-form">100</button>
<button type="button" class="ui-button-surface ui-button-action ui-button-form">200</button>
<button type="button" class="ui-button-surface ui-button-action ui-button-form">300</button>
</div>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Явного верхнего ограничения Drop Quantity нет.</p>`
    ],
    [
        String.raw`<p>Рекорд увеличивает вес будущих рыб того же вида. Бонус растёт непрерывно, а не только при получении звёзд.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>R</td>
<td>Текущий рекорд, кг</td>
</tr>
<tr>
<td>K</td>
<td>Базовый вес вида, кг</td>
</tr>
</tbody>
</table>`,
        String.raw`<details class="ui-surface-row ui-surface-pad-sm ui-surface-radius-sm">
<summary>Базовые веса рыб</summary>
</details>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Отношение рекорда к базовому весу</h4>`,
        String.raw`<div class="ui-guide-formula">\[r=\frac{R}{K}\]</div>`,
        String.raw`<p>r: отношение рекорда к базовому весу.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Бонус веса</h4>`,
        String.raw`<div class="ui-guide-formula">\[B=\begin{cases}
0&amp;r\le1\\40(r-1)&amp;1&lt;r\le2\\42r-44&amp;2&lt;r\le12\\
\frac{130r-180}{3}&amp;12&lt;r&lt;36\\1500&amp;r\ge36\end{cases}\]</div>`,
        String.raw`<p>B: бонус веса данного вида, %.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="2">
<div class="home-fishing-fields">
<label class="ui-field">Вид рыбы<select name="species" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select></label>
<label class="ui-field">Рекорд, кг<input name="R" type="number" min="0" step="any" value="9.5" class="ui-input ui-input-filled ui-input-surface ui-input-full"></label>
<div class="home-fishing-presets" data-field="R">
<button class="ui-button-surface ui-button-action ui-button-form" type="button">1.9</button>
<button class="ui-button-surface ui-button-action ui-button-form" type="button">3.8</button>
<button class="ui-button-surface ui-button-action ui-button-form" type="button">9.5</button>
<button class="ui-button-surface ui-button-action ui-button-form" type="button">22.8</button>
<button class="ui-button-surface ui-button-action ui-button-form" type="button">68.4</button>
</div>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div class="home-fishing-result" aria-live="polite"></div>
</div>`,
        String.raw`<p>Максимум +1500%. Рекорды обновляются онлайн и офлайн.</p>`
    ],
    [
        String.raw`<p>Вес определяется случайно при каждой поклёвке.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>K</td>
<td>Базовый вес, кг</td>
</tr>
<tr>
<td>W</td>
<td>Сумма бонусов Fish Weight без трофейного бонуса данного вида, %</td>
</tr>
<tr>
<td>B</td>
<td>Трофейный бонус, %</td>
</tr>
<tr>
<td>d</td>
<td>Множитель сложности</td>
</tr>
<tr>
<td>F</td>
<td>Множитель концентрации</td>
</tr>
</tbody>
</table>`,
        String.raw`<details class="ui-surface-row ui-surface-pad-sm ui-surface-radius-sm">
<summary>Игровые параметры веса</summary>
</details>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Центральное значение</h4>`,
        String.raw`<div class="ui-guide-formula">\[C=\frac{KdF}{2}\left(1+\frac{W+B}{100}\right)\]</div>`,
        String.raw`<p>C: медиана веса до ограничений и округления, кг.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Случайный вес</h4>`,
        String.raw`<div class="ui-guide-formula">\[w=Ce^{0.2z}\]</div>`,
        String.raw`<p>z: случайное число стандартного нормального распределения; e: основание натурального логарифма; 0.2: коэффициент разброса.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 3. Ограничение и округление</h4>`,
        String.raw`<div class="ui-guide-formula">\[w_{limited}=\min(36K,\max(0.05K,w))\]</div>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<tbody>
<tr>
<td>Вес</td>
<td>Шаг округления</td>
</tr>
<tr>
<td>Менее 100 кг</td>
<td>0.1 кг</td>
</tr>
<tr>
<td>100–999.999 кг</td>
<td>1 кг</td>
</tr>
<tr>
<td>От 1000 кг</td>
<td>10 кг</td>
</tr>
</tbody>
</table>`,
        String.raw`<p>Минимум 0.1 кг, середины округляются от нуля.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="3">
<div class="home-fishing-fields">
<label class="ui-field">Вид рыбы<select name="species" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Сложность<select name="d" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Fish Weight, %<input min="0" name="W" step="any" type="number" value="100" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Трофейный рекорд, кг<input min="0" name="R" step="any" type="number" value="3.8" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Бонус концентрации<select name="focus" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">Нет</option>
<option value="1">Один навык</option>
<option value="2">Оба навыка</option>
</select>
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Увеличение веса без Fishing Power может снизить вероятность поимки.</p>`
    ],
    [
        String.raw`<p>Вероятность зависит от распределения веса выбранного вида.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>K</td>
<td>Базовый вес, кг</td>
</tr>
<tr>
<td>C</td>
<td>Центральный вес, кг</td>
</tr>
<tr>
<td>T</td>
<td>Порог трофея, кг</td>
</tr>
</tbody>
</table>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Трофей</th>
<th scope="col">Порог</th>
</tr></thead>
<tbody>
<tr>
<td>★</td>
<td>K</td>
</tr>
<tr>
<td>★★</td>
<td>1.5K</td>
</tr>
<tr>
<td>★★★</td>
<td>2K</td>
</tr>
<tr>
<td>★★★★</td>
<td>12K</td>
</tr>
</tbody>
</table>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Учёт округления</h4>`,
        String.raw`<p>L: минимальный сырой вес, округляющийся до нужного порога. Например, 1.85 кг округляется до 1.9 кг.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Вероятность</h4>`,
        String.raw`<div class="ui-guide-formula">\[P=1-\Phi(5\ln(\frac{L}{C}))\]</div>`,
        String.raw`<p>Φ: функция стандартного нормального распределения; ln: натуральный логарифм; 5 = 1/0.2; P: вероятность достижения порога или выше.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="4">
<div class="home-fishing-fields">
<label class="ui-field">Вид рыбы<select name="species" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Сложность<select name="d" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Fish Weight, %<input min="0" name="W" step="any" type="number" value="100" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Трофейный рекорд, кг<input min="0" name="R" step="any" type="number" value="3.8" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Бонус концентрации<select name="focus" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">Нет</option>
<option value="1">Один навык</option>
<option value="2">Оба навыка</option>
</select>
</label>
<label class="ui-field">Желаемый трофей<select name="tier" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="1">★</option>
<option value="1.5">★★</option>
<option value="2">★★★</option>
<option value="12">★★★★</option>
</select>
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Magic Find и Fishing Power не учитываются. Для получения трофея рыбу ещё нужно выловить.</p>`
    ],
    [
        String.raw`<p>Для конкретного веса автоматическая поимка имеет вероятность 0% или 100%.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>FP</td>
<td>Fishing Power</td>
</tr>
<tr>
<td>w</td>
<td>Округлённый вес, кг</td>
</tr>
</tbody>
</table>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Требуемая сила</h4>`,
        String.raw`<div class="ui-guide-formula">\[FP_{min}=100w\]</div>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Вероятность</h4>`,
        String.raw`<div class="ui-guide-formula">\[P=\begin{cases}0&amp;FP&lt;100w\\1&amp;FP\ge100w\end{cases}\]</div>`,
        String.raw`<div class="ui-guide-formula">\[w_{max}=\frac{FP}{100}\]</div>`,
        String.raw`<p>FPmin: необходимая сила; wmax: предельный вес.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="5">
<div class="home-fishing-fields">
<label class="ui-field">Fishing Power<input min="0" name="FP" step="any" type="number" value="1000" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Вес рыбы, кг<input min="0" name="w" step="any" type="number" value="8" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow">При Fishing Power 1000 рыбы весом 6, 8, 9 кг вылавливаются, 12 кг нет. В этом условном примере успешны 3 из 4 поимок (75%).</div>`,
        String.raw`<h3 class="ui-guide-heading">Вероятность поимки вида рыбы</h3>`,
        String.raw`<p>Часть рыб одного вида может оказаться слишком тяжёлой.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>FP</td>
<td>Fishing Power</td>
</tr>
<tr>
<td>C</td>
<td>Центральный вес, кг</td>
</tr>
<tr>
<td>K</td>
<td>Базовый вес, кг</td>
</tr>
</tbody>
</table>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 1. Предельный вес</h4>`,
        String.raw`<div class="ui-guide-formula">\[w_{max}=\frac{FP}{100}\]</div>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 2. Учёт округления</h4>`,
        String.raw`<p>L: минимальный сырой вес, при котором поимка невозможна. При FP=200 это 2.05 кг.</p>`,
        String.raw`<h4 class="ui-guide-heading">Шаг 3. Вероятность</h4>`,
        String.raw`<div class="ui-guide-formula">\[P=\Phi(5\ln(\frac{L}{C}))\]</div>`,
        String.raw`<p>Φ: стандартная нормальная функция распределения; ln: натуральный логарифм. Если все веса доступны, P=1; если ни один, P=0.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="5b">
<div class="home-fishing-fields">
<label class="ui-field">Вид рыбы<select name="species" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Сложность<select name="d" class="ui-input ui-input-filled ui-input-surface ui-input-full"></select>
</label>
<label class="ui-field">Fish Weight, %<input min="0" name="W" step="any" type="number" value="100" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Трофейный рекорд, кг<input min="0" name="R" step="any" type="number" value="3.8" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Бонус концентрации<select name="focus" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">Нет</option>
<option value="1">Один навык</option>
<option value="2">Оба навыка</option>
</select>
</label>
<label class="ui-field">Fishing Power<input min="0" name="FP" step="any" type="number" value="200" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<h4 class="ui-guide-heading">Вероятность за одну попытку</h4>`,
        String.raw`<div class="ui-guide-formula">\[P_{catch}=P_{bite}P_{land}\]</div>`,
        String.raw`<p>Вероятность поклёвки вида × вероятность его вылавливания. Например, 20% × 75% = 15%. Cards оценивает вылавливание по 16 точкам распределения.</p>`
    ],
    [
        String.raw`<p>Дополнительные рыбы имеют одинаковый вид и вес. Трофейный рекорд учитывает один вес.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>M</td>
<td>Итоговый Multiloot, %</td>
</tr>
<tr>
<td>w</td>
<td>Вес одной рыбы, кг</td>
</tr>
<tr>
<td>R</td>
<td>Обычный Multiloot без концентрации и мини-игры</td>
</tr>
<tr>
<td>n</td>
<td>Количество навыков Focus</td>
</tr>
<tr>
<td>S</td>
<td>Уровень концентрации</td>
</tr>
<tr>
<td>r₁,r₄</td>
<td>Уровни двух навыков мини-игры, 0–4</td>
</tr>
</tbody>
</table>`,
        String.raw`<div class="ui-guide-formula">\[M=R+10nS+5(r_1+r_4)\]</div>`,
        String.raw`<p>Последнее слагаемое только при успешной ручной поимке. Каждый из двух навыков даёт +5 п.п. за уровень, максимум +40 п.п. вместе. В офлайне оба дополнительных слагаемых равны нулю.</p>`,
        String.raw`<h4 class="ui-guide-heading">Гарантированное количество и шанс дополнительной рыбы</h4>`,
        String.raw`<div class="ui-guide-formula">\[N=1+\left\lfloor\frac{M}{100}\right\rfloor\]</div>`,
        String.raw`<div class="ui-guide-formula">\[P=M\bmod100\]</div>`,
        String.raw`<div class="ui-guide-formula">\[E=1+\frac{M}{100}\]</div>`,
        String.raw`<div class="ui-guide-formula">\[Q=w(1+\frac{M}{100})\]</div>`,
        String.raw`<p>N: гарантированное количество; P: шанс ещё одной, %; E: среднее количество; Q: средний общий вес, кг; floor округляет вниз, mod означает остаток.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="6">
<div class="home-fishing-fields">
<label class="ui-field">Fishing Multiloot, %<input min="0" name="R" step="any" type="number" value="150" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Вес рыбы, кг<input min="0" name="w" step="any" type="number" value="5" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Способ поимки<select name="mode" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">Онлайн автоматически</option>
<option value="2">Офлайн</option>
</select>
</label>
<label class="ui-field home-fishing-manual">Онлайн мини-игра<input type="checkbox" name="manual"></label>
<label class="ui-field">Навыки Focus<select name="n" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">Нет</option>
<option value="1">Один</option>
<option value="2">Оба</option>
</select>
</label>
<label class="ui-field">Время онлайн, мин<input min="0" name="minutes" step="any" type="number" value="${3 * focusIntervalMinutes}" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Первый навык мини-игры<select name="r1" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">0</option>
<option value="1">1</option>
<option value="2">2</option>
<option value="3">3</option>
<option value="4">4</option>
</select>
</label>
<label class="ui-field">Второй навык мини-игры<select name="r4" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="0">0</option>
<option value="1">1</option>
<option value="2">2</option>
<option value="3">3</option>
<option value="4">4</option>
</select>
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Качество мини-игры не влияет на Multiloot. Дополнительные рыбы увеличивают общий вес и XP без дополнительного расхода ручного лимита и без новых бросков трофея.</p>`
    ],
    [
        String.raw`<p>Один уровень за 10 минут непрерывной онлайн-рыбалки, максимум 6 через 60 минут.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>t</td>
<td>Время непрерывной онлайн-рыбалки, секунды</td>
</tr>
<tr>
<td>n</td>
<td>Количество навыков Focus, 0–2</td>
</tr>
</tbody>
</table>`,
        String.raw`<div class="ui-guide-formula">\[S=\min(${FISHING_FOCUS_MAX_STACKS},\lfloor \frac{t}{${FISHING_FOCUS_INTERVAL_SECONDS}}\rfloor)\]</div>`,
        String.raw`<div class="ui-guide-formula">\[M_{focus}=10nS\]</div>`,
        String.raw`<div class="ui-guide-formula">\[F=\begin{cases}1&amp;S=0\\1+0.01n&amp;S\ge1\end{cases}\]</div>`,
        String.raw`<p>S: уровень; Mfocus: бонус Multiloot в п.п.; F: множитель веса. Вес получает полный бонус с первого уровня.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="7">
<div class="home-fishing-fields">
<label class="ui-field">Навыки<select name="n" class="ui-input ui-input-filled ui-input-surface ui-input-full">
<option value="2">Оба</option>
<option value="1">Один</option>
<option value="0">Нет</option>
</select>
</label>
<label class="ui-field">Время, мин<input min="0" name="minutes" step="any" type="number" value="${3 * focusIntervalMinutes}" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Концентрация сохраняется при переходе в автоматический режим по достижении лимита. При завершении сеанса она сбрасывается, а офлайн её бонусы не действуют.</p>`
    ],
    [
        String.raw`<p>180 успешных ручных поимок рыбы в шести десятиминутных интервалах.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>bᵢ</td>
<td>Успешные ручные поимки рыбы в интервале i, где 0 самый новый</td>
</tr>
<tr>
<td>e</td>
<td>Секунды с начала текущего интервала</td>
</tr>
</tbody>
</table>`,
        String.raw`<div class="ui-guide-formula">\[A=\max(0,${FISHING_MANUAL_LIMIT}-\sum_{i=0}^{${FISHING_BUCKET_COUNT - 1}}b_i)\]</div>`,
        String.raw`<div class="ui-guide-formula">\[T=\max(0,${FISHING_BUCKET_SECONDS}k-e)\]</div>`,
        String.raw`<p>A: оставшийся лимит. k: минимальное число старейших интервалов, которые должны истечь, чтобы сумма стала меньше 180. T: ожидание в секундах.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="8">
<div class="home-fishing-fields">
<label class="ui-field">Интервал 5<input min="0" name="b5" step="any" type="number" value="100" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Интервал 4<input min="0" name="b4" step="any" type="number" value="0" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Интервал 3<input min="0" name="b3" step="any" type="number" value="0" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Интервал 2<input min="0" name="b2" step="any" type="number" value="0" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Интервал 1<input min="0" name="b1" step="any" type="number" value="0" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Интервал 0<input min="0" name="b0" step="any" type="number" value="${FISHING_MANUAL_LIMIT - 100}" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Прошло минут текущего интервала<input min="0" name="e" step="any" type="number" value="7" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Лимит учитывает только успешные ручные поимки рыбы. Неудачные попытки, улов без рыбы и дополнительные рыбы от Multiloot лимит не расходуют. По достижении лимита включается автоматическая рыбалка, а концентрация сохраняется. Когда освобождается лимит, можно выйти из автоматического режима и снова ловить вручную. Автоматические и офлайн-поимки освобождены от лимита. Для интервалов используется синхронизированное время.</p>`
    ],
    [
        String.raw`<p>Каждые 100 граммов суммарного улова дают 1 базовый XP. Количество отдельных рыб не важно.</p>`,
        String.raw`<h4 class="ui-guide-heading">Исходные данные</h4>`,
        String.raw`<table class="ui-comparison-table ui-comparison-table-start ui-comparison-table-mobile-compact">
<thead><tr>
<th scope="col">Символ</th>
<th scope="col">Описание</th>
</tr></thead>
<tbody>
<tr>
<td>Q</td>
<td>Суммарный вес улова, кг</td>
</tr>
<tr>
<td>A</td>
<td>All XP, %</td>
</tr>
<tr>
<td>F</td>
<td>Fishing XP, %</td>
</tr>
</tbody>
</table>`,
        String.raw`<div class="ui-guide-formula">\[XP=10Q\left(1+\frac{A+F}{100}\right)\]</div>`,
        String.raw`<p>Бонусы складываются. Устаревший XP Multiplier имеет стандартное значение 100%, действующих источников изменений не найдено.</p>`,
        String.raw`<h4 class="ui-guide-heading">Интерактивный пример расчёта</h4>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-example" data-calc="9">
<div class="home-fishing-fields">
<label class="ui-field">Суммарный вес, кг<input min="0" name="Q" step="any" type="number" value="10" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">All XP, %<input min="0" name="A" step="any" type="number" value="15" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
<label class="ui-field">Fishing XP, %<input min="0" name="F" step="any" type="number" value="30" class="ui-input ui-input-filled ui-input-surface ui-input-full">
</label>
</div>
<button class="ui-button-surface ui-button-action ui-button-form home-fishing-reset" type="button">Сбросить</button>
<hr class="ui-guide-divider">
<div aria-live="polite" class="home-fishing-result">
</div>
</div>`,
        String.raw`<p>Офлайн временные баффы исключаются. Опыт начисляется с дробной точностью. Три навыка Fishing XP дают до +320%.</p>`
    ]
];
