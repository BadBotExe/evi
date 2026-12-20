# Shared UI library

Use the shared classes for Vue templates and DOM-rendered markup. Keep feature state, content, and page layout with the route that owns them.

## Structure and loading

Application pages load [shell/style.css](../style.css). Its imports load in this order:

1. [app-theme.css](../app-theme.css) defines the reset, palette, typography, and layout and component tokens.
2. [controls.css](controls.css) styles form fields and buttons.
3. [surfaces.css](surfaces.css) styles panels and cards.
4. [overlays.css](overlays.css) styles popover and drawer chrome.

The rest of the shell rules follow those imports. The [route stylesheet loader](../loading/routeStyles.js) swaps the route stylesheet after the shell stylesheet. Keep route layout and intentional variants in route CSS. [overlays.js](overlays.js) is a browser ES module with no Vue dependency. The sibling `*.test.mjs` files run through `npm test`.

## Design tokens

| Purpose | CSS custom properties |
| --- | --- |
| Fills | `--bg-deep`, `--bg-panel`, `--bg-row`, `--bg-stat` |
| Text, edges, and accents | `--text`, `--muted`, `--hint`, `--hint-old`, `--border`, `--gold`, `--gold-lt` |
| Control radii | `--control-radius` (14px), `--control-compact-radius` (7px), `--control-button-radius` (12px) |
| Compact and filled controls | `--control-compact-border`, `--control-filled-bg`, `--control-button-hover-border` |
| Surface radii | `--surface-radius-sm` (12px), `--surface-radius-md` (16px), `--surface-radius-lg` (18px), `--surface-radius-xl` (22px) |
| Shell layout | `--app-page-background-image`, `--app-header-height`, `--app-header-border-width`, `--app-layout-top-padding`, `--app-panel-sticky-offset`, `--app-panel-max-height`, `--app-page-gutter`, `--app-mobile-gutter`, `--app-mobile-header-height`, `--app-mobile-topbar-height`, `--app-mobile-panel-gap`, `--app-mobile-content-top`, `--app-page-bottom`, `--app-page-max-wide` |

Set `--section-color` on an accented surface to override its leading border color. Set `--popover-background` on shared overlay chrome to override its panel fill. Both have defaults in the shared styles.

## Controls

| Class | Use |
| --- | --- |
| `ui-field`, `ui-field-label` | Stacked field wrapper and label text |
| `ui-input` | Base input or select |
| `ui-input-surface`, `ui-input-filled`, `ui-input-full` | Compact border and radius, filled background, and full width. Compose with `ui-input` as needed. |
| `ui-number-input` | Compact surface and fill together. Pair with `ui-input` for the base field. |
| `ui-mobile-catalog-toolbar`, `ui-mobile-catalog-filter` | Mobile catalog row with the shared `global-search-field` on the left and a filter button with its count on the right. |
| `ui-mobile-catalog-summary` | Visible result count and reset action below the toolbar. |
| `ui-mobile-browse-search`, `ui-mobile-browse-content` | Sticky mobile search row in a scrollable browse panel and its list spacing. |
| `ui-desktop-browse-content` | Shared spacing between desktop catalog groups. |
| `ui-section-heading ui-catalog-section-heading` | Shared category heading for grouped desktop and mobile catalogs. |
| `ui-button-choice` | Choice button. Add `active` for the selected appearance and set the appropriate accessible selection state. |
| `ui-button-help`, `ui-button-help-icon` | Help button and its icon-size modifier |
| `ui-button-surface` | Row-colored button with a shared hover border. Pair with `ui-button-square`, `ui-button-close`, or `ui-button-action` for size and spacing. |

```html
<label class="ui-field">
    <span class="ui-field-label">Quantity</span>
    <input type="number" min="1" class="ui-input ui-number-input ui-input-full">
</label>
<button type="button" class="ui-button-surface ui-button-action">Apply</button>
```

Use `.ui-contextual-link` for related destinations and text buttons that open guide popovers. Its trailing arrow comes from CSS. Use `.ui-stat-link` for stat references and `.ui-calculator-link` for calculator destinations. The shared calculator renderer adds the leading decorative icon. All three share hover and keyboard focus behavior.

## Surfaces

Compose fill, border, radius, and padding as needed. Set layout through the owning component.

| Class | Use |
| --- | --- |
| `ui-surface-panel`, `ui-surface-row`, `ui-surface-bordered` | Panel fill, row fill, and standard border |
| `ui-surface-radius-sm`, `ui-surface-radius-md`, `ui-surface-radius-lg`, `ui-surface-radius-xl` | Shared corner sizes |
| `ui-surface-pad-sm`, `ui-surface-pad-md` | 12px and 16px padding |
| `ui-surface-accented` | Bordered panel with a colored leading edge |
| `ui-surface-roomy` | Panel fill with 18px vertical and 16px horizontal padding |
| `ui-surface-inset` | Translucent result-card treatment |
| `ui-surface-link` | Interactive gradient surface with hover lift and shadow |

```html
<section class="ui-surface-panel ui-surface-bordered ui-surface-radius-lg ui-surface-pad-md">
    <h2>Resources</h2>
    <p>Choose a source to see how to obtain it.</p>
</section>
<a class="ui-surface-link" href="/items">Browse the item catalog</a>
```

## Homepage guides

| Primitive | Use |
| --- | --- |
| `.ui-guide-overlay` | Shared desktop and mobile guide chrome through `openOverlay` |
| `.ui-guide-heading`, `.ui-guide-sprite`, `.ui-guide-divider` | Headings, sprite variants and dividers |
| `.ui-guide-panel`, `.ui-guide-pair`, `.ui-guide-stack`, `.ui-guide-section` | Panel, comparison, stack and section layout |
| `.ui-guide-cell`, `.ui-diagram-flow`, `.ui-diagram-step` | Diagram cells, flows and steps |
| `.ui-diagram-arrow-*`, `.ui-diagram-text`, `.ui-diagram-symbol` | Shared arrows, diagram labels and symbols |
| `.ui-bar-track`, `.ui-bar`, `.ui-comparison-table` | Bars and comparison tables |
| `.ui-numeric-cell` | Right-aligned, tabular numerical cells and their column headers in comparison tables |
| `.ui-panel-with-icon-centered` | Vertically centered icon and text in a single-line icon row |
| `.ui-resource-chain`, `.ui-numeric-rows` | Resource chains and numerical breakdowns |
| `.ui-rarity-*`, `.ui-guide-positive`, `.ui-guide-critical` | Semantic colors backed by theme tokens |

Put mechanic and goal guides in the `homepageDetails` definitions in [homepageContent.js](../routes/homepageContent.js). Each definition supplies a non-empty `blocks` array. The shared entry point in [aboutSection.js](../routes/aboutSection.js) uses `renderDetailPanel` for the article and `renderDetailBlock` for every declared block. Initial rendering and locale refresh use the same overlay body renderer.

Use named visual fragments within blocks for specialized diagrams. Render headings, sprites, links, panels and sections through the shared rendering path. Visual fragments supply their SVG coordinates and feature layout while using shared diagram primitives and theme colors. Keep independent article wrappers, overlay controllers and guide-specific overrides out of feature renderers.

Run `npm test` when changing either the homepage or the shared UI library. [The homepage architecture test](homepageArchitecture.test.mjs) checks stylesheets, JavaScript templates, generated guide markup in both locales, and the actual guide rendering path. Failures report the source or generated fragment, line, column, rule and expected implementation. Use `rem` typography tokens and theme variables or shared semantic classes for semantic colors. Pixel spacing, sprite dimensions and specialized SVG geometry are supported.

### Homepage popover presentation

- Use `.ui-guide-tool` for a tool link and its localized purpose. The shared component aligns the description beneath the link text. Use compact links on homepage cards.
- Section and panel contents start at the containing block edge, and dividers span the section. The title, section and panel components center visible heading artwork on the first line. Popover titles inherit the icon from their homepage card or chip. Use shared SVG icons or game sprites for decoration and preserve meaningful mathematical and gameplay symbols.
- The icon tokens in `app-theme.css` size inline icons at 16 px, heading icons at 20 px, informational row icons at 24 px, and diagram and comparison icons at 36 px. Use `.ui-guide-info-row` to align informational graphics to the first line. These sizes apply to the longest visible artwork dimension. Shared rendering uses measured alpha bounds in `guideIcons.js` to center padded sprites and preserve their aspect ratio.
- Visible text has a 0.95rem minimum. Ordinary diagram text uses 1rem. The architecture checks follow font shorthands, properties, token references, calculations, responsive declarations, generated HTML and SVG, and reject text shrinkage through relative units or scaling.
- Use `.ui-diagram-scroll` and `.ui-diagram-canvas` when the diagram needs room for unscaled text. Keep label placement in `.ui-diagram-label` and responsive SVG geometry in its own layer. Narrow popovers can scroll the diagram without shrinking its labels.

## Overlays

Call `openOverlay(trigger, options)` with a connected trigger and a `title`. Options include `closeLabel` (defaults to ?Close?), `text` for plain text, `panelClass` and `bodyClass` for one class each, `onClose` for teardown, and `mobilePresentation` (`sheet` by default or `fullscreen`). Pass localized labels when the caller has them.

The returned handle exposes `trigger`, `panel`, `body`, `mobile`, `position()`, and `close({ restoreFocus })`. Use `createActionSheetSubpage` for a dependent view inside the same mobile sheet. It provides the shared back button and restores the settings content, scroll position and focus. Append content to `body` or use it as a Vue Teleport target. Call `position()` after adding or rendering content when the desktop panel needs to fit the updated dimensions. Use `close({ restoreFocus: true })` for an explicit close that returns focus. Unmount and route cleanup can call `close()`.

### DOM example

```js
import { openOverlay } from '/shell/ui/overlays.js';

const trigger = document.querySelector('#source-help');
trigger.addEventListener('click', () => {
    const overlay = openOverlay(trigger, { title: 'Source details' });
    const description = document.createElement('p');
    description.textContent = 'Browse available acquisition sources by item.';
    const link = document.createElement('a');
    link.href = '/items';
    link.textContent = 'Open item catalog';
    overlay.body.append(description, link);
    overlay.position();
});
```

### Vue example

```vue
<script setup>
import { nextTick, onBeforeUnmount, shallowRef } from 'vue';
import { openOverlay } from '/shell/ui/overlays.js';

const overlay = shallowRef(null);

async function showHelp(event) {
    const opened = openOverlay(event.currentTarget, {
        title: 'Source details',
        mobilePresentation: 'fullscreen',
        onClose() { overlay.value = null; }
    });
    overlay.value = opened;
    await nextTick();
    opened.position();
}

onBeforeUnmount(() => overlay.value?.close());
</script>

<template>
    <button type="button" class="ui-button-help" aria-haspopup="dialog" @click="showHelp">
        Help
    </button>
    <Teleport v-if="overlay" :to="overlay.body">
        <section>
            <h3>Acquisition</h3>
            <p>Find locations and requirements in the item catalog.</p>
            <a href="/items">Open item catalog</a>
        </section>
    </Teleport>
</template>
```

The Vue example uses single-file component syntax for illustration. In this repository, use the same logic in a browser Vue component module and place the markup in its template string.

The controller applies `ui-overlay-anchored` to desktop panels, `ui-overlay-close` to close buttons, and `ui-overlay-modal`, `ui-overlay-backdrop`, and optionally `ui-overlay-fullscreen` to new mobile overlays. These classes style the generated frame.

## Compatibility and remaining implementations

- Controls retain the `engineering-field`, `engineering-field-label`, `engineering-input`, `engineering-mode-btn`, `engineering-planner-help-btn`, and `engineering-planner-help-btn-icon` aliases. The `tools-input-*`, `tools-number-input`, and Smithing and Tools smeltery button classes also share declarations with neutral classes.
- Surface aliases include `source-section`, `engineering-card`, `about-card`, `item-card`, `item-section-panel`, `item-catalog`, `catalog-card`, the Smithing detail, browser, and item surfaces, Cards' `drop-panel` and `browser-panel`, and Tools' `tools-result-card` and `tools-per-item-card`.
- Overlay chrome retains `shell-text-popover`, `shell-popover-panel`, `popover-header`, `popover-close`, `mobile-drawer*`, and the shared item panel classes. [shellLayout.js](../layout/shellLayout.js) still exports `toggleShellPopover`, `toggleShellTextPopover`, and `closeShellTextPopover`. Legacy callers keep same-trigger toggling and the boolean `close(restoreFocus)` signature.
- Catalog keeps its [independent multi-window lifecycle](../../items/app.js), including draggable panels and topmost dismissal. Bonuses detail overlays, the Smithing smeltery overlay, Tools pickers and Curio overlays, and the shell navigation drawer retain feature-owned behavior. Cards artwork and thumbnails, tables, and tabs remain outside this library.

## Responsive behavior and limitations

- Shared overlays use anchored desktop popovers above 900px and mobile sheets or fullscreen panels at 900px and below. A breakpoint change closes an open shared overlay. Cards and Smithing keep their own route layout thresholds.
- Desktop popovers are nonmodal and draggable. The controller clamps them to viewport bounds and preserves the dragged position when repositioned. Outside pointer dismissal and route teardown leave focus to the next interaction.
- Mobile overlays opened through `openOverlay()` isolate the background and contain keyboard focus. The body scrolls independently, with safe-area padding in fullscreen. Close and Escape restore focus when the trigger is still usable. Legacy mobile callers retain their previous focus behavior.
- The controller manages one shared overlay at a time. Opening another replaces it. Catalog's separate window stack provides simultaneous item panels.
- Browser verification covered Chrome on desktop and with touch emulation. Physical devices, other browser engines, screen readers, and hosted web fonts were outside that sample.
