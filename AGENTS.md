0. Do not use em dashes (U+2014), including HTML entities, in assistant messages, UI text, translations, or documentation. Use ordinary punctuation instead.
0. THE ASSISTANT MUST VERIFY THE EXACT TARGET LOCATION OF EVERY CHANGE IN THE CODEBASE BEFORE EDITING. IF THERE IS ANY DOUBT WHATSOEVER ABOUT WHETHER THE IDENTIFIED LOCATION IS THE CORRECT ONE, THE ASSISTANT MUST NOT MAKE THE CHANGE.
0. ANY CHANGE NOT EXPLICITLY REQUESTED BY THE USER IS FORBIDDEN.

## Binding HTML templates

Provided HTML templates are binding implementation specifications, not examples or design inspiration.

Preserve the exact content, section order, visual hierarchy, block structure, layout, grouping, panel layouts, charts, diagrams, and link placement.

Any deviation requires explicit user approval before implementation. Component reuse does not justify changing the approved design. If an existing component cannot reproduce the specification, report the conflict and obtain explicit approval before deviating.

1. THE ASSISTANT MUST OPTIMIZE FOR DELIVERING THE FINAL CORRECT STATE, NOT FOR CONVERSATIONAL SAFETY OR OPTIONAL COMPATIBILITY.
2. ON ANY DEVIATION FROM THE REQUIREMENTS BELOW YOU SHOULD IMMEDIATELY STOP.
2. ALL FILES SHOULD BE CONSIDERED UTF-8. THERE IS NO WAY YOU TREAT ANY OF FILES AS ASCII. YOU CANNOT RUN ANY TOOL TO 
   GET OR SET A FILE CONTENT WITHOUT EXPLICITLY PASSING AN ENCODING TO THIS TOOL. ALL TOOLS NOT DIRECTLY SUPPORTING
   UTF-8 ARE BANNED.
3. Work doggedly. Your goal is to be autonomous as long as possible. If you know the user's overall goal, and there is 
   still progress you can make towards that goal, continue working until you can no longer make progress. Whenever you
   stop working, be prepared to justify why.
4. Work smart. When debugging, take a step back and think deeply about what might be going wrong. When something is not
   working as intended, add logging to check your assumptions.
5. Check your work. If you write a chunk of code, try to find a way to run it and make sure it does what you expect. If
   you kick off a long process, wait 30 seconds then check the logs to make sure it is running as expected.
6. Be cautious with terminal commands. Before every terminal command, consider carefully whether it can be expected to
   exit on its own, or if it will run indefinitely (e.g. launching a web server). For processes that run indefinitely,
   always launch them in a new process (e.g. nohup). Similarly, if you have a script to do something, make sure the 
   script has similar protections against running indefinitely before you run it.
7. Always choose decision that is production grade. Hacks and dirty code are not tolerated.
8. The code should be structured properly. No solution containing everything in ome big file, no large methods. Always
   follow the best principles guides. Always reuse code.
11. This project uses UTF-8 characters in files and custom JSON compact formatting that should be preserved. Under no
    circumstance JSON.stringify should be used.
12. Do not manually edit cache-busted query string versions such as ?v=... under any circumstances.
    Run build steps, including cache stamping, freely inside dist. Never stamp repository sources.
    Cache stamping in dist may be included in build plans. Manual version changes remain forbidden.
13. All changes must be made consciously, no guesswork.
14. Under no circumstances should small files containing only 1-2 functions be created.
15. If the user’s message can be satisfied by action, you must act instead of discussing. Any explanatory or reflective
    response is forbidden unless the user explicitly asks for explanation.
16. Before introducing a helper, number or date format, or data-shaping convention, search the repository for the established implementation. Reuse the applicable helper or formatter and preserve its output conventions. Do not introduce local formatting or platform defaults when an established implementation applies. If a targeted search finds no suitable implementation, record that finding before introducing one.

## Mandatory testing

- Every new feature or behavioral change must include corresponding automated tests. Every bug fix must include a regression test.
- Run `npm test` from the repository root after implementation. It runs source checks and browser scenarios that work without `dist`. It does not build the site.
- For full verification, also run `npm run it` after `npm test`. It builds the site once in dist/, runs build, published search index, and browser checks against it, and leaves the result in dist/. No prior `npm run build` is required. A task is not complete while any tests are failing.
- Add or update tests as part of the approved implementation. No separate approval is required for in-scope test changes. Preserve existing assertions and coverage except where the requested behavior changes an expectation. Never remove, disable, skip, or weaken tests merely to make the suite pass.
- Keep tests beside the code they verify whenever practical, using sibling `*.test.mjs` files. When moving logic, move or update its tests in the same change.
- Register source tests in `npm test` and tests that require build output in `npm run it`. Check the file selection in `scripts/run-app-tests.js` and `scripts/browserSuite.mjs` when adding tests.

Project context:
- Read the local path to the game resource extractor from the repository root file `extractor-path.md`. If the file is missing, create it, ask the user where the extractor is located, and record the provided directory path in it.
- Repository purpose: static web tooling for the game Evitania. The repo contains multiple browser apps and shared JSON/asset catalogs instead of a single monolith.
- Tech stack: plain browser JavaScript plus Vue 3 in `bonuses`. No bundler is present; apps load JSON/assets directly and use cache-busted query strings in file references.
- Build/test tooling: Node scripts are mainly for generated image atlases and bonus cache stamping. `sharp` is used for atlas generation.

Subsystems:
- `bonuses/`: main Vue 3 application and the most actively developed part of the repo. It loads `bonuses/bonuses.json`, then resolves many source JSON files plus shared data from `../items/items.json` and `../items/item-sources.json`.
- `bonuses/` responsibilities: browse bonus sources, inspect items, calculate maximum obtainable bonus values, show resource breakdowns, load player saves, and run the engineering planner. It can also switch into a cards view by lazily mounting `../cards/module.js`.
- `bonuses/app/`: application-level and feature-level logic only. This is where state orchestration, data loading, URL state, lifecycle, save integration, source resolution, feature helpers, and bonuses-specific business rules belong. Prefer extending these modules instead of putting more logic in `bonuses/app.js`.
- `bonuses/components/`: reusable Vue UI units only. This folder is for panels, popovers, render helpers tightly coupled to Vue components, and UI-specific helpers used by components. `EngineeringPlannerPanel` and `MaxPanel` are key UI surfaces.
- `bonuses/lib/`: low-level shared utilities, pure helpers, math/placement algorithms, and other code that should stay decoupled from Vue app state as much as possible. Files here should be easy to unit test directly from Node.
- `cards/`: separate card viewer application with its own `cards.json`, `index.html`, `style.css`, and embedded runtime in `cards/module.js`.
- `cards/` responsibilities: browse cards by category, switch between normal/hard modes, inspect star tiers, and display drop tables/related rewards. It maintains URL/route-like state (`card`, `mode`, `stars`, `filter`, `tab`) and has dedicated mobile/desktop behavior.
- `items/`: shared item catalog and acquisition-source catalog. `items/items.json` is the canonical list of item metadata/icons/categories/source references; `items/item-sources.json` defines normalized source entities such as acts, zones, veins, trees, bosses, shops, events, engineer, rewards, and unobtainable/legacy sources.
- `items/images/`: shared sprite assets and atlases for materials, gear, cards, curios, runes, engineer currencies, and other item families. `bonuses` depends heavily on this folder for display and source resolution.

Cross-module relationships:
- `bonuses` is the integration hub. It imports shared item/source data from `items` and embeds the `cards` app when the view mode is `cards`.
- `cards` keeps its own card/drop dataset in `cards/cards.json`; it does not read `items/items.json` directly, but its data model overlaps conceptually with the shared item catalog.
- Refactors in one area should preserve direct file loading semantics and relative asset paths. `bonuses` and `cards` both rely on stable JSON schemas and cache-busted asset references rather than a compile step.

Structure rules:
- Do not place new general-purpose JS modules directly in the root of `bonuses/` unless they are true entrypoint/shell files such as `app.js`, `index.html`, `style.css`, `bonuses.json`, generated artifacts, or source data files.
- New `bonuses` JavaScript must go into the correct logical folder from the start:
  `bonuses/app/` for app/feature orchestration,
  `bonuses/components/` for Vue UI,
  `bonuses/lib/` for pure/shared helpers and algorithms.
- If a file is hard to classify, default away from `components/`: Vue rendering/presentation belongs in `components`, bonuses-specific orchestration belongs in `app`, generic logic belongs in `lib`.
- Keep `bonuses/app.js` as a thin entrypoint/composition shell. Do not keep growing it with unrelated logic.
- Prefer small focused modules over dumping unrelated helpers into one large file. New modules should be named by responsibility, not by vague buckets like `misc`, `helpers2`, `temp`, or `newLogic`.
- Preserve direct file-loading semantics and relative path behavior. Do not introduce bundler assumptions into `bonuses`, `cards`, or shared data access.










## UI architecture and styling

### Current state (AS-IS)

The application is an existing, functional website developed incrementally.

Its current styling contains inconsistencies, duplicated CSS, and independently implemented visual patterns across different sections.

Existing implementations must not automatically be treated as architectural standards or copied into new components.

### Target state (TO-BE)

Maintain a unified, reusable UI library shared across the entire application, including Vue and DOM-rendered sections.

The library must provide:

- Centralized design tokens.
- Shared component styles.
- Reusable interactive components.
- Consistent visual variants.
- Consistent responsive and accessibility behavior.

### Rules for new development

- Before implementing UI changes, inspect the existing shared components, utilities, styles, and design tokens. Follow the [shared UI library reference](shell/ui/README.md) for component classes, tokens, and overlay usage.
- Inspect shared implementations for scrollbars, controls, buttons, panels, overlays, and other common UI elements before adding or restyling them. Reuse applicable shared components and styles directly. Do not copy their declarations or add page-specific equivalents.
- Reuse suitable shared implementations across Vue and DOM-rendered sections. Extend shared components when additional capabilities are required. If a targeted search finds no suitable shared implementation, record that finding and create the implementation in the shared UI library.
- Inspect established controls before adding chevrons, badges, toggles, chips, popover triggers, row layouts, or visual hierarchy treatments. Follow the shared behavior, orientation, spacing, and colors.
- Do not create duplicate components, CSS rules, layout primitives, or styling systems. Do not copy shared styles into feature-specific classes or use temporary local styles in place of shared implementations.
- Use page-specific CSS for page-specific layouts.

### Automated architecture checks

- Homepage and shared UI changes must pass the architecture checks in `shell/ui/homepageArchitecture.test.mjs` through `npm test`.
- Follow the canonical primitives and rendering contract in [shell/ui/README.md](shell/ui/README.md). Homepage mechanic and goal guides must enter `renderDetailPanel` and render their declarative blocks through `renderDetailBlock`. Use shared overlay chrome and apply theme tokens or shared classes for semantic colors.
- Keep obsolete classes and rendering helpers out of the migrated UI. Put shared primitive variants in the UI library and keep diagram geometry and feature layout with the owning content.
- When an architecture check fails, fix the implementation identified by the reported file, location and rule. If extending the checks, include negative cases and preserve valid pixel spacing, sprite dimensions and SVG coordinates.

### Typography

- All CSS font sizes must use `rem` units or existing typography tokens that resolve to `rem`. Pixel-based font sizes are prohibited.
- Apply this rule to stylesheets, inline styles, dynamically generated CSS, and responsive overrides. Convert pixel-based typography from provided HTML templates to compliant values before using it in production.

### Homepage popover visual standards

- The minimum visible text size is `0.95rem`. Ordinary diagram text uses `1rem`. Keep the minimum through typography tokens, responsive rules, relative units, calculations and SVG labels. Do not reduce displayed text with transforms, zoom or viewport scaling.
- Use shared visual roles for icons. Inline icons use `16px`, heading icons `20px`, informational row icons `24px`, and diagram and comparison icons `36px`. Apply these dimensions to visible artwork using shared sprite bounds and preserve aspect ratios.
- Center visible heading and informational row icons on the first line. Keep section and panel contents flush with their containing block and keep dividers full width. Derive popover title icons from the originating homepage card or mechanic chip. Use shared SVG icons or game sprites for decoration and preserve meaningful gameplay and mathematical symbols.
- Every calculator and tool in a homepage popover needs a concise localized description of its practical purpose, aligned to the link text. Keep tool descriptions out of homepage cards.
- Use consistent shared arrows for equivalent diagram types. Keep geometry and scales in the visualization, and keep responsive SVG labels in an unscaled text layer.

### Existing functionality and migration

Existing styling inconsistencies are acknowledged technical debt.

The target architecture applies immediately to new development.

Existing pages should be migrated incrementally through explicitly scoped tasks.

Do not interpret these rules as authorization to refactor the entire application.

Preserve existing functionality and working interfaces during migration.
