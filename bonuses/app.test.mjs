import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractSectionRootMarkup } from './app/sectionMount.js';

const html = readFileSync(new URL('./section.html', import.meta.url), 'utf8');
assert.doesNotMatch(html, /<script\b[^>]*\bsrc=["'](?:\.\/|\/bonuses\/)?app\.js(?:\?[^"']*)?["']/i,
    'The section template must not import its own loader through app.js');
const markup = extractSectionRootMarkup(html);
const controls = readFileSync(new URL('./components/BonusDesktopControls.js', import.meta.url), 'utf8');
assert.match(controls, /BrowserSearchField = [^]*?global-search-field">\$\{searchIcon\}<slot>/);
assert.match(markup, /<browser-search-field>\s*<input class="global-search-input ui-input"[^>]*bonusSourceSearch/);
assert.match(markup, /<browser-search-field>\s*<input class="global-search-input ui-input"[^>]*itemSearch/);

assert.equal(
    markup.includes('v-cloak'),
    false,
    'section root markup must not keep v-cloak after extraction'
);

assert.equal(
    markup.includes('id="app"'),
    true,
    'section root markup keeps the application mount node'
);

assert.equal(
    /<template>\s*<!-- DESKTOP LAYOUT -->/.test(markup),
    false,
    'section root markup must not wrap the main content in a raw template element'
);

assert.equal(
    markup.slice(markup.indexOf('class="mobile-max-panel')).includes(':max-items="saveContext ? maxItems : maxItemsAvail"') &&
    markup.slice(markup.indexOf('class="mobile-max-panel')).includes(`:max-tab="saveContext ? maxTab : 'avail'"`),
    true,
    'mobile MAX defaults to available items and follows the selected save tab'
);

assert.equal(
    markup.includes(`<max-panel :max-items="maxItemsAll" :max-tab="'all'" :app="appRef"`),
    false,
    'mobile all max panel must not render'
);

assert.equal(
    markup.includes(`<button v-if="showAllTab" class="max-tab-btn"`),
    false,
    'section markup must not expose the removed all tab prop'
);

assert.equal(
    markup.includes(`Max (Avail)`),
    false,
    'mobile max tab uses the generic max label'
);

assert.equal(
    markup.includes(`v-model="bonusSourceSearch"`),
    true,
    'bonus source search input must be present in the section markup'
);

assert.equal(markup.includes('mobile-header-search-btn'), false, 'no local search action in the mobile header');
assert.equal(markup.includes('mobile-header-btn-badge'), false, 'no mobile filter badge');
assert.equal(markup.includes('mobileSearchPopoverInput'), false, 'no mobile filter input');

assert.equal(
    markup.includes(`@click="toggleMobileSettings($event)"`) && markup.includes(`@click="closeMobileSettings()"`),
    true,
    'mobile settings controls should use the shared toggle and close handlers'
);

assert.equal(
    markup.includes('ref="mobileCharacterSettings"') && markup.match(/<character-settings-fields/g)?.length === 1 &&
    !markup.includes('stat-inputs-wrap'),
    true,
    'mobile and desktop character settings share one grouped form'
);

assert.equal(
    markup.includes(`mobile-drawer item-sheet`) && markup.includes(`:class="{ open: mobileSettingsOpen }"`),
    true,
    'mobile settings retain the teleported sheet structure'
);

assert.equal(markup.includes('mobileSearchPopoverOpen'), false, 'mobile filter drawer removed');

console.log('bonuses/app.test.mjs passed');
