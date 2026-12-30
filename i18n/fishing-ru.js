// Ordered guide fragments adapted from fishing-final-template-v3.html.
import {
    FISHING_BUCKET_COUNT, FISHING_BUCKET_SECONDS, FISHING_FOCUS_INTERVAL_SECONDS,
    FISHING_FOCUS_MAX_STACKS, FISHING_MANUAL_LIMIT
} from '../shell/routes/homepageFishingMath.js';

const focusIntervalMinutes = FISHING_FOCUS_INTERVAL_SECONDS / 60;

export const fishingTemplate = [
    [
        String.raw`<p>Рыбалка позволяет добывать рыбу в специальных местах ловли, расположенных в игровых локациях.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Места ловли</h3>`,
        String.raw`<p>В каждом акте есть три места ловли и четыре вида рыб. В каждом месте можно поймать два вида, причём некоторые виды встречаются сразу в двух местах.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow ui-guide-stack ui-guide-stack-tight">
<div class="home-fishing-row">
<div style="flex:1">Место ловли 1</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--muted)"><span data-fishing-sprite="/items/images/materials/fishing/grey_bream.png"></span><br>Рыба 1</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--gold-lt)"><span data-fishing-sprite="/items/images/materials/fishing/orange_snapper.png"></span><br>Рыба 2</div>
</div>
<div class="home-fishing-row">
<div style="flex:1">Место ловли 2</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--gold-lt)"><span data-fishing-sprite="/items/images/materials/fishing/orange_snapper.png"></span><br>Рыба 2</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--link-accent)"><span data-fishing-sprite="/items/images/materials/fishing/toot_tang.png"></span><br>Рыба 3</div>
</div>
<div class="home-fishing-row">
<div style="flex:1">Место ловли 3</div> → <div class="ui-guide-cell home-fishing-cell" style="color:var(--link-accent)"><span data-fishing-sprite="/items/images/materials/fishing/toot_tang.png"></span><br>Рыба 3</div>
<div class="ui-guide-cell home-fishing-cell" style="color:var(--guide-positive)"><span data-fishing-sprite="/items/images/materials/fishing/daisy_scad.png"></span><br>Рыба 4</div>
</div>
<div class="home-fishing-caption">Распределение видов рыб в пределах одного акта.</div>
</div>`,
        String.raw`<p style="margin-top:12px">Первый вид рыбы в каждом месте ловится чаще второго.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow home-fishing-row">
<div style="flex:1;text-align:center">🎣<br>Место ловли</div>
<span class="ui-diagram-geometry home-fishing-branch-arrow" aria-hidden="true"></span>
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
<div class="home-fishing-value ui-guide-value home-fishing-accent">${FISHING_MANUAL_LIMIT}</div>Успешных ручных поимок рыбы</div>
<div style="text-align:center">
<div class="home-fishing-value ui-guide-value">${FISHING_BUCKET_COUNT * FISHING_BUCKET_SECONDS / 60} мин</div>Скользящее окно</div>
</div>`,
        String.raw`<p>Каждая успешная ручная поимка рыбы расходует одну единицу лимита. Неудачные попытки, улов без рыбы и дополнительные рыбы от Multiloot лимит не расходуют. При достижении лимита игра переключает рыбалку в автоматический режим, а концентрация продолжает накапливаться. Когда истекут старые интервалы и освободится лимит, можно выйти из автоматического режима и снова ловить вручную. Автоматическая онлайн-рыбалка и офлайн-рыбалка освобождены от этого лимита.</p>`,
        String.raw`<hr class="ui-guide-divider">`,
        String.raw`<h3 class="ui-guide-heading">Концентрация рыбалки</h3>`,
        String.raw`<p>Каждые 5 минут непрерывной онлайн-рыбалки добавляется один уровень концентрации. Максимум в шесть уровней достигается через 30 минут.</p>`,
        String.raw`<div class="ui-guide-panel ui-guide-panel-flow">
<figure data-guide-figure data-width="350" data-height="210" data-fishing-chart="focus" aria-label="Бонусы концентрации при двух навыках" role="img" data-shapes="rect|--guide-positive|||||10|158|30|1|3
rect|--guide-positive|||||60|139|30|19|3
rect|--guide-positive|||||110|120|30|38|3
rect|--guide-positive|||||160|101|30|57|3
rect|--guide-positive|||||210|82|30|76|3
rect|--guide-positive|||||260|63|30|95|3
rect|--guide-positive|||||310|44|30|114|3">
<span data-plot-label fill="var(--guide-positive)" x="25" y="148">+0%</span>
<span data-plot-label fill="var(--gold-lt)" x="25" y="174">+0%</span>
<span data-plot-label fill="var(--muted)" x="25" y="193" data-focus-label="minute">0</span>
<span data-plot-label fill="var(--guide-positive)" x="75" y="129">+20%</span>
<span data-plot-label fill="var(--gold-lt)" x="75" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="75" y="193" data-focus-label="minute">${1 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--guide-positive)" x="125" y="110">+40%</span>
<span data-plot-label fill="var(--gold-lt)" x="125" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="125" y="193" data-focus-label="minute">${2 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--guide-positive)" x="175" y="91">+60%</span>
<span data-plot-label fill="var(--gold-lt)" x="175" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="175" y="193" data-focus-label="minute">${3 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--guide-positive)" x="225" y="72">+80%</span>
<span data-plot-label fill="var(--gold-lt)" x="225" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="225" y="193" data-focus-label="minute">${4 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--guide-positive)" x="275" y="53">+100%</span>
<span data-plot-label fill="var(--gold-lt)" x="275" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="275" y="193" data-focus-label="minute">${5 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--guide-positive)" x="325" y="34">+120%</span>
<span data-plot-label fill="var(--gold-lt)" x="325" y="174">+2%</span>
<span data-plot-label fill="var(--muted)" x="325" y="193" data-focus-label="minute">${6 * focusIntervalMinutes}</span>
<span data-plot-label fill="var(--muted)" x="175" y="207" data-focus-label="axis">Минуты рыбалки</span>
</figure>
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
<figure data-guide-figure data-width="320" data-height="166" data-fishing-chart="trophy" data-shapes="rect|--bg-guide|--muted||||5|5|140|48|6
rect|--bg-guide|--muted||||175|5|140|48|6
rect|--bg-guide|--muted||||175|109|140|48|6
rect|--bg-guide|--muted||||5|109|140|48|6
path||--muted||||M149 29H171 M165 23L171 29L165 35 M245 57V105 M239 99L245 105L251 99 M171 133H149 M155 127L149 133L155 139 M75 105V57 M69 63L75 57L81 63">
<span data-plot-label fill="var(--guide-positive)" x="75" y="33">Новый рекорд</span>
<span data-plot-label fill="var(--guide-positive)" x="245" y="33">Бонус к весу</span>
<span data-plot-label fill="var(--guide-positive)" x="245" y="137">Более тяжёлые рыбы</span>
<span data-plot-label fill="var(--guide-positive)" x="75" y="137">Шанс побить рекорд</span>
</figure>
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
        String.raw`<p>Один уровень за 5 минут непрерывной онлайн-рыбалки, максимум 6 через 30 минут.</p>`,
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

export const fishingCopy = new Map([
    ["Лимит ручной рыбалки и концентрация проверены в Evitania Online 0.324.1, сборка 26955651. Остальные данные основаны на игровом коде и конфигурации от 25 ноября 2026 года.", "The manual catch limit and Focus were verified in Evitania Online 0.324.1, build 26955651. The other data is based on game code and configuration from November 25, 2026."],
    ["Рыбалка позволяет добывать рыбу в специальных местах ловли, расположенных в игровых локациях.", "Fishing lets you catch fish at fishing spots in game locations."],
    ["Места ловли", "Fishing Spots"],
    ["В каждом акте есть три места ловли и четыре вида рыб. В каждом месте можно поймать два вида, причём некоторые виды встречаются сразу в двух местах.", "Each act has three fishing spots and four fish species. Two species can be caught at each spot, and some species appear at two spots."],
    ["Место ловли 1", "Fishing Spot 1"],
    ["Рыба 1", "Fish 1"],
    ["Рыба 2", "Fish 2"],
    ["Место ловли 2", "Fishing Spot 2"],
    ["Рыба 3", "Fish 3"],
    ["Место ловли 3", "Fishing Spot 3"],
    ["Рыба 4", "Fish 4"],
    ["Распределение видов рыб в пределах одного акта.", "Distribution of fish species within one act."],
    ["Первый вид рыбы в каждом месте ловится чаще второго.", "The primary species at each spot bites more often than the secondary species."],
    ["Место ловли", "Fishing Spot"],
    ["Первый вид", "Primary Species"],
    ["Более высокая вероятность", "Higher probability"],
    ["Второй вид", "Secondary Species"],
    ["Более низкая вероятность", "Lower probability"],
    ["Если нужная рыба встречается в двух местах, выбирайте то, в котором она является первым видом, при условии достаточной силы рыбалки.", "If a fish appears at two spots, choose the spot where it is the primary species, provided you have enough Fishing Power."],
    ["Места ловли и вероятность поимки", "Fishing spots and catch probabilities"],
    ["Режимы рыбалки", "Fishing Modes"],
    ["Онлайн", "Online"],
    ["Персонаж автоматически рыбачит. Игрок может участвовать в мини-игре, получая дополнительный Multiloot от навыков.", "The character fishes automatically. Playing the minigame can add Multiloot from talents."],
    ["Офлайн", "Offline"],
    ["Используется средняя эффективность автоматической поимки и множитель Fishing Offline Gains. Временные баффы и концентрация не учитываются.", "Offline fishing uses average automatic landing efficiency and the Fishing Offline Gains multiplier. Temporary buffs and Focus do not apply."],
    ["Лимит поимок при ручной рыбалке", "Manual Fishing Catch Limit"],
    ["Успешных ручных поимок рыбы", "Successful manual fish catches"],
    ["60 мин", "60 min"],
    ["Скользящее окно", "Rolling window"],
    ["Каждая успешная ручная поимка рыбы расходует одну единицу лимита. Неудачные попытки, улов без рыбы и дополнительные рыбы от Multiloot лимит не расходуют. При достижении лимита игра переключает рыбалку в автоматический режим, а концентрация продолжает накапливаться. Когда истекут старые интервалы и освободится лимит, можно выйти из автоматического режима и снова ловить вручную. Автоматическая онлайн-рыбалка и офлайн-рыбалка освобождены от этого лимита.", "Each successful manual fish catch uses one slot. Failed attempts, non-fish catches, and extra fish from Multiloot use zero slots. At the limit, the game switches to automatic fishing and Focus keeps building. When old buckets expire and capacity returns, you can exit automatic fishing and resume manual fishing. Automatic online and offline fishing are exempt."],
    ["Концентрация рыбалки", "Fishing Focus"],
    ["Каждые 5 минут непрерывной онлайн-рыбалки добавляется один уровень концентрации. Максимум в шесть уровней достигается через 30 минут.", "Continuous online fishing gains one Focus stack every 5 minutes and reaches six stacks after 30 minutes."],
    ["Минуты рыбалки", "Minutes spent fishing"],
    ["Оба навыка концентрации изучены.", "Both Focus talents learned."],
    ["Бонусы концентрации при двух навыках", "Fishing Focus bonuses with both talents"],
    ["Навыки", "Talents"],
    ["Макс. Multiloot", "Max Multiloot"],
    ["Вес", "Weight"],
    ["Без навыков", "No talents"],
    ["Оба навыка", "Both talents"],
    ["Бонус к весу применяется полностью уже при первом уровне концентрации. При завершении рыбалки концентрация полностью сбрасывается. В офлайн-режиме её бонусы не действуют.", "The full weight bonus applies from the first Focus stack. Focus resets when fishing ends. Its bonuses do not apply offline."],
    ["Влияние Magic Find", "Effect of Magic Find"],
    ["Magic Find увеличивает вероятность выпадения второго вида рыбы и дополнительных предметов за счёт первого вида.", "Magic Find increases the chance of the secondary species and extra items at the expense of the primary species."],
    ["● Первый вид", "● Primary species"],
    ["● Второй вид", "● Secondary species"],
    ["● Без улова", "● No fish"],
    ["River Shallows, акт 2. Без улова включает ботинок (неудачная попытка), карту и рецепт.", "River Shallows, Act 2. No fish includes the boot (failed attempt), card, and recipe."],
    ["Почему уменьшаются показатели в окне AFK", "Why do the numbers decrease in the AFK window"],
    ["Окно AFK показывает добычу и опыт для первого вида рыбы. При повышении Magic Find часть улова перераспределяется в пользу второго вида, поэтому отображаемые показатели могут снижаться.", "The AFK window shows loot and experience for the primary species. Increasing Magic Find shifts part of the catch to the secondary species, so the displayed values may decrease."],
    ["При автоматической рыбалке каждые 100 единиц Fishing Power позволяют поймать рыбу весом до 1 кг.", "In automatic fishing, every 100 Fishing Power lets you land fish weighing up to 1 kg."],
    ["Максимальный вес (кг) = Fishing Power / 100", "Maximum weight (kg) = Fishing Power / 100"],
    ["Пример: Fishing Power = 1000", "Example: Fishing Power = 1000"],
    ["Рыба весом 5 кг", "5 kg fish"],
    ["Рыба весом 10 кг", "10 kg fish"],
    ["Рыба весом 12 кг", "12 kg fish"],
    ["Промежуточная вероятность поимки вида объясняется случайным весом рыбы: часть рыб оказывается слишком тяжёлой. Увеличение Fish Weight и бонусов трофеев без соответствующего увеличения Fishing Power может снижать эффективность автоматической рыбалки. Для мини-игры действуют другие правила.", "A species can have an intermediate catch probability because some rolls are too heavy. Increasing Fish Weight or trophy bonuses without corresponding Fishing Power can reduce automatic fishing efficiency. The minigame follows different rules."],
    ["Требования к Fishing Power и вероятность поимки", "Fishing Power requirements and catch probabilities"],
    ["Вес рыбы", "Fish Weight"],
    ["Добыча измеряется в килограммах. Fishing Multiloot и Fish Weight увеличивают итоговый улов, но работают по-разному.", "Loot is measured in kilograms. Fishing Multiloot and Fish Weight increase total catch weight in different ways."],
    ["Повышает шанс получить дополнительную рыбу.", "Increases the chance of getting an extra fish."],
    ["5 кг", "5 kg"],
    ["Общий улов: 10 кг", "Total catch: 10 kg"],
    ["Самая тяжёлая рыба: 5 кг", "Heaviest fish: 5 kg"],
    ["Увеличивает вес отдельной рыбы.", "Increases the weight of an individual fish."],
    ["10 кг", "10 kg"],
    ["Самая тяжёлая рыба: 10 кг", "Heaviest fish: 10 kg"],
    ["Почему не обновляется рекорд", "Why did the record stay the same"],
    ["Игра показывает суммарный вес улова, а трофей учитывает вес отдельной рыбы. При рекорде 6 кг в первом примере он не изменится, во втором вырастет до 10 кг.", "The game displays total catch weight. Trophies count the weight of one fish. With a 6 kg record, the first example leaves the record unchanged, and the second raises it to 10 kg."],
    ["Получение опыта", "Gaining Experience"],
    ["100 г", "100 g"],
    ["1 кг", "1 kg"],
    ["Рыболовные трофеи", "Fishing Trophies"],
    ["Для каждого вида отдельно сохраняется максимальный вес пойманной рыбы. Начиная с определённого веса, рекорд даёт постоянный бонус к весу рыб этого вида.", "Each species tracks the heaviest fish caught. Above a certain weight, the record permanently increases the weight of future catches of that species."],
    ["Новый рекорд", "New record"],
    ["Бонус к весу", "Weight bonus"],
    ["Более тяжёлые рыбы", "Heavier fish"],
    ["Шанс побить рекорд", "Chance to beat record"],
    ["Уровни трофеев", "Trophy Tiers"],
    ["Необходимый вес зависит от базового веса вида. Бонус растёт и между звёздами.", "The required weight depends on the species’ base weight. The bonus also grows between stars."],
    ["Трофей", "Trophy"],
    ["Базовый вес ×", "Base weight ×"],
    ["Бонус на пороге", "Bonus at threshold"],
    ["Максимум", "Maximum"],
    ["Рекорды обновляются онлайн и офлайн. Офлайн-рыбалка учитывает новый рекорд уже при следующих попытках в той же сессии. Multiloot не создаёт дополнительных бросков на трофей. Для более тяжёлых рыб повышайте Fishing Power.", "Records update online and offline. Offline fishing applies a new record to later attempts in the same session. Multiloot gives no additional trophy rolls. Raise Fishing Power to land heavier fish."],
    ["∑ Формулы для нердов", "∑ Formulas for Nerds"],
    ["Точные формулы вероятностей, веса, бонусов трофеев и других механик рыбалки.", "Exact formulas for probabilities, weight, trophy bonuses, and other fishing mechanics."],
    ["При каждой поклёвке выбирается первый или второй вид рыбы, ботинок, карта или рецепт. Drop Quantity уменьшает вероятность первого вида и увеличивает вероятность остальных. Magic Find определяет, какая рыба клюнет, а Fishing Power определяет, сможет ли персонаж её выловить автоматически.", "Each bite selects the primary or secondary species, a boot, a card, or a recipe. Drop Quantity decreases the probability of the primary species and increases the other probabilities. Magic Find determines which fish bites, and Fishing Power determines whether the character can land it automatically."],
    ["Исходные данные", "Inputs"],
    ["Символ", "Symbol"],
    ["Описание", "Description"],
    ["Базовая вероятность первого вида", "Base probability of the primary species"],
    ["Базовая вероятность результата i, доля от 0 до 1", "Base probability of outcome i, as a fraction from 0 to 1"],
    ["Базовые вероятности выпадения", "Base drop probabilities"],
    ["Результат", "Outcome"],
    ["Вероятность", "Probability"],
    ["Доля", "Fraction"],
    ["Шаг 1. Коэффициенты результатов", "Step 1. Outcome weights"],
    ["qᵢ: относительный коэффициент результата, i: индекс результата.", "qᵢ: relative outcome weight, with outcome index i."],
    ["Шаг 2. Итоговые вероятности", "Step 2. Final probabilities"],
    ["Pᵢ: вероятность результата; сумма включает все коэффициенты, j: индекс результата.", "Pᵢ: outcome probability. The sum includes all weights, with outcome index j."],
    ["Интерактивный пример расчёта", "Interactive calculation example"],
    ["Акт", "Act"],
    ["Сложность", "Difficulty"],
    ["Сбросить", "Reset"],
    ["Явного верхнего ограничения Drop Quantity нет.", "Drop Quantity has no explicit upper limit."],
    ["Рекорд увеличивает вес будущих рыб того же вида. Бонус растёт непрерывно, а не только при получении звёзд.", "A record increases the weight of future catches of the same species. The bonus grows continuously between stars."],
    ["Текущий рекорд, кг", "Current record, kg"],
    ["Базовый вес вида, кг", "Species base weight, kg"],
    ["Базовые веса рыб", "Base fish weights"],
    ["Вид", "Species"],
    ["1.9 кг", "1.9 kg"],
    ["Шаг 1. Отношение рекорда к базовому весу", "Step 1. Ratio of record weight to base weight"],
    ["r: отношение рекорда к базовому весу.", "r: ratio of record weight to base weight."],
    ["Шаг 2. Бонус веса", "Step 2. Weight bonus"],
    ["Вес определяется случайно при каждой поклёвке.", "Weight is rolled randomly for each bite."],
    ["Базовый вес, кг", "Base weight, kg"],
    ["Сумма бонусов Fish Weight без трофейного бонуса данного вида, %", "Total Fish Weight bonus excluding this species’ trophy bonus, %"],
    ["Трофейный бонус, %", "Trophy bonus, %"],
    ["Множитель сложности", "Difficulty multiplier"],
    ["Множитель концентрации", "Focus multiplier"],
    ["Игровые параметры веса", "Game weight parameters"],
    ["Концентрация", "Focus"],
    ["Шаг 1. Центральное значение", "Step 1. Central weight"],
    ["C: медиана веса до ограничений и округления, кг.", "C: median weight before clamping and rounding, kg."],
    ["Шаг 2. Случайный вес", "Step 2. Random weight"],
    ["z: случайное число стандартного нормального распределения; e: основание натурального логарифма; 0.2: коэффициент разброса.", "z: standard normal random variate. e: base of the natural logarithm. 0.2: spread coefficient."],
    ["Шаг 3. Ограничение и округление", "Step 3. Clamping and rounding"],
    ["Шаг округления", "Rounding increment"],
    ["Менее 100 кг", "Below 100 kg"],
    ["0.1 кг", "0.1 kg"],
    ["100–999.999 кг", "100–999.999 kg"],
    ["От 1000 кг", "1000 kg and above"],
    ["Минимум 0.1 кг, середины округляются от нуля.", "Minimum 0.1 kg. Midpoints round away from zero."],
    ["Вид рыбы", "Fish species"],
    ["Трофейный рекорд, кг", "Trophy record, kg"],
    ["Бонус концентрации", "Focus bonus"],
    ["Нет", "None"],
    ["Один навык", "One talent"],
    ["Увеличение веса без Fishing Power может снизить вероятность поимки.", "Increasing weight without increasing Fishing Power can reduce catch probability."],
    ["Вероятность зависит от распределения веса выбранного вида.", "The probability depends on the selected species’ weight distribution."],
    ["Центральный вес, кг", "Central weight, kg"],
    ["Порог трофея, кг", "Trophy threshold, kg"],
    ["Порог", "Threshold"],
    ["Шаг 1. Учёт округления", "Step 1. Accounting for rounding"],
    ["L: минимальный сырой вес, округляющийся до нужного порога. Например, 1.85 кг округляется до 1.9 кг.", "L: minimum raw weight that rounds to the required threshold. For example, 1.85 kg rounds to 1.9 kg."],
    ["Шаг 2. Вероятность", "Step 2. Probability"],
    ["Φ: функция стандартного нормального распределения; ln: натуральный логарифм; 5 = 1/0.2; P: вероятность достижения порога или выше.", "Φ: standard normal cumulative distribution function. ln: natural logarithm. 5 = 1/0.2. P: probability of reaching or exceeding the threshold."],
    ["Желаемый трофей", "Target trophy"],
    ["Magic Find и Fishing Power не учитываются. Для получения трофея рыбу ещё нужно выловить.", "This calculation excludes Magic Find and Fishing Power. The fish still has to be landed to earn the trophy."],
    ["Для конкретного веса автоматическая поимка имеет вероятность 0% или 100%.", "For a fixed weight, the automatic landing probability is 0% or 100%."],
    ["Округлённый вес, кг", "Rounded weight, kg"],
    ["Шаг 1. Требуемая сила", "Step 1. Required power"],
    ["FPmin: необходимая сила; wmax: предельный вес.", "FPmin: required power. wmax: maximum weight."],
    ["Вес рыбы, кг", "Fish weight, kg"],
    ["При Fishing Power 1000 рыбы весом 6, 8, 9 кг вылавливаются, 12 кг нет. В этом условном примере успешны 3 из 4 поимок (75%).", "With 1000 Fishing Power, fish weighing 6, 8, and 9 kg can be landed, while a 12 kg fish cannot. In this example, 3 of 4 catches succeed (75%)."],
    ["Вероятность поимки вида рыбы", "Species Landing Probability"],
    ["Часть рыб одного вида может оказаться слишком тяжёлой.", "Some rolls for a species can be too heavy to land."],
    ["Шаг 1. Предельный вес", "Step 1. Maximum weight"],
    ["Шаг 2. Учёт округления", "Step 2. Accounting for rounding"],
    ["L: минимальный сырой вес, при котором поимка невозможна. При FP=200 это 2.05 кг.", "L: minimum raw weight that cannot be landed. At FP=200, it is 2.05 kg."],
    ["Шаг 3. Вероятность", "Step 3. Probability"],
    ["Φ: стандартная нормальная функция распределения; ln: натуральный логарифм. Если все веса доступны, P=1; если ни один, P=0.", "Φ: standard normal cumulative distribution function. ln: natural logarithm. If all weights can be landed, P=1. If none can be landed, P=0."],
    ["Вероятность за одну попытку", "Probability Per Attempt"],
    ["Вероятность поклёвки вида × вероятность его вылавливания. Например, 20% × 75% = 15%. Cards оценивает вылавливание по 16 точкам распределения.", "Species bite probability × landing probability. For example, 20% × 75% = 15%. Cards estimates landing probability using 16 points from the distribution."],
    ["Дополнительные рыбы имеют одинаковый вид и вес. Трофейный рекорд учитывает один вес.", "Additional fish share the original fish’s species and weight. The trophy record counts only one fish’s weight."],
    ["Итоговый Multiloot, %", "Total Multiloot, %"],
    ["Вес одной рыбы, кг", "Weight per fish, kg"],
    ["Обычный Multiloot без концентрации и мини-игры", "Base Multiloot excluding Focus and the minigame"],
    ["Количество навыков Focus", "Number of Focus talents"],
    ["Уровень концентрации", "Focus stacks"],
    ["Уровни двух навыков мини-игры, 0–4", "Ranks of the two minigame talents, 0–4"],
    ["Последнее слагаемое только при успешной ручной поимке. Каждый из двух навыков даёт +5 п.п. за уровень, максимум +40 п.п. вместе. В офлайне оба дополнительных слагаемых равны нулю.", "The last term applies only after a successful manual catch. Each talent gives 5 percentage points per rank, up to 40 combined. Both additional terms are zero offline."],
    ["Гарантированное количество и шанс дополнительной рыбы", "Guaranteed Quantity and Chance of an Extra Fish"],
    ["N: гарантированное количество; P: шанс ещё одной, %; E: среднее количество; Q: средний общий вес, кг; floor округляет вниз, mod означает остаток.", "N: guaranteed quantity. P: chance of one extra, %. E: average quantity. Q: average total weight, kg. Floor rounds down and mod gives the remainder."],
    ["Способ поимки", "Fishing Mode"],
    ["Онлайн автоматически", "Online"],
    ["Онлайн мини-игра", "Play minigame"],
    ["Навыки Focus", "Focus talents"],
    ["Один", "One"],
    ["Оба", "Both"],
    ["Время онлайн, мин", "Time online, min"],
    ["Первый навык мини-игры", "First minigame talent"],
    ["Второй навык мини-игры", "Second minigame talent"],
    ["Качество мини-игры не влияет на Multiloot. Дополнительные рыбы увеличивают общий вес и XP без дополнительного расхода ручного лимита и без новых бросков трофея.", "Minigame quality does not affect Multiloot. Extra fish increase total weight and XP without using additional manual catch capacity or generating trophy rolls."],
    ["Один уровень за 5 минут непрерывной онлайн-рыбалки, максимум 6 через 30 минут.", "One stack per 5 minutes of continuous online fishing, up to six stacks after 30 minutes."],
    ["Время непрерывной онлайн-рыбалки, секунды", "Continuous online fishing time, seconds"],
    ["Количество навыков Focus, 0–2", "Number of Focus talents, 0–2"],
    ["S: уровень; Mfocus: бонус Multiloot в п.п.; F: множитель веса. Вес получает полный бонус с первого уровня.", "S: stacks. Mfocus: Multiloot bonus in percentage points. F: weight multiplier. The full weight bonus applies from the first stack."],
    ["Время, мин", "Time, min"],
    ["Концентрация сохраняется при переходе в автоматический режим по достижении лимита. При завершении сеанса она сбрасывается, а офлайн её бонусы не действуют.", "Focus continues through the automatic switch at the manual limit. It resets when fishing ends and its bonuses do not apply offline."],
    ["180 успешных ручных поимок рыбы в шести десятиминутных интервалах.", "180 successful manual fish catches across six ten-minute buckets."],
    ["Успешные ручные поимки рыбы в интервале i, где 0 самый новый", "Successful manual fish catches in bucket i, with bucket 0 the newest"],
    ["Секунды с начала текущего интервала", "Seconds since the start of the current bucket"],
    ["A: оставшийся лимит. k: минимальное число старейших интервалов, которые должны истечь, чтобы сумма стала меньше 180. T: ожидание в секундах.", "A: manual catches remaining. k: fewest oldest buckets that must expire to bring the total below 180. T: wait in seconds."],
    ["Интервал 5", "Bucket 5"],
    ["Интервал 4", "Bucket 4"],
    ["Интервал 3", "Bucket 3"],
    ["Интервал 2", "Bucket 2"],
    ["Интервал 1", "Bucket 1"],
    ["Интервал 0", "Bucket 0"],
    ["Прошло минут текущего интервала", "Minutes elapsed in current bucket"],
    ["Лимит учитывает только успешные ручные поимки рыбы. Неудачные попытки, улов без рыбы и дополнительные рыбы от Multiloot лимит не расходуют. По достижении лимита включается автоматическая рыбалка, а концентрация сохраняется. Когда освобождается лимит, можно выйти из автоматического режима и снова ловить вручную. Автоматические и офлайн-поимки освобождены от лимита. Для интервалов используется синхронизированное время.", "Only successful manual fish catches count. Failed attempts, non-fish catches, and extra fish from Multiloot use zero slots. At the limit, automatic fishing takes over and Focus continues. When capacity returns, you can exit automatic fishing and resume manual fishing. Automatic online and offline catches are exempt. The buckets use synchronized time."],
    ["Каждые 100 граммов суммарного улова дают 1 базовый XP. Количество отдельных рыб не важно.", "Every 100 grams of total catch weight gives 1 base XP. The number of individual fish does not affect XP."],
    ["Суммарный вес улова, кг", "Total catch weight, kg"],
    ["Бонусы складываются. Устаревший XP Multiplier имеет стандартное значение 100%, действующих источников изменений не найдено.", "The bonuses are additive. The obsolete XP Multiplier has a default value of 100%, with no known active modifiers."],
    ["Суммарный вес, кг", "Total weight, kg"],
    ["Офлайн временные баффы исключаются. Опыт начисляется с дробной точностью. Три навыка Fishing XP дают до +320%.", "Offline fishing excludes temporary buffs. XP is awarded with fractional precision. The three Fishing XP talents grant up to +320%."],
]);

export const extraCopy = new Map([
    ['B: бонус веса данного вида, %.', 'B: weight bonus for this species, %.'],
    ['Рекорд, кг', 'Record, kg'],
    ['Максимум +1500%. Рекорды обновляются онлайн и офлайн.', 'The maximum is +1500%. Records update online and offline.'],
    ['Игровой код и конфигурация от 25 ноября 2026 года.', 'Game code and configuration as of November 25, 2026.'],
    ['Drop Quantity, единицы', 'Drop Quantity, points']
]);
export const questionPrefix = /^(Почему |Why )/;
export const powerExample = 'Сила рыбалки = 1000';
export const fishingNotation = /20% × 75% = 15%|5 = 1\/0\.2|(?:Fishing Power|Сила рыбалки) = 1000|FP=200|P=[01]|FPmin|wmax|Mfocus|[bqP]ᵢ|b₀|r[₁₄]|Φ|\b[A-DRSTQekrz](?=:)|(?<=^)\d+(?:\.\d+)?K(?=$)/gu;
