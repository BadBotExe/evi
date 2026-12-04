import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { openOverlay } from './overlays.js';
import { closeShellTextPopover, toggleShellPopover, toggleShellTextPopover } from '../layout/shellLayout.js';

class Element extends EventTarget {
    attributes = new Map();
    children = [];
    className = '';
    style = {};
    tabIndex = 0;
    offsetWidth = 100;
    offsetHeight = 80;
    inert = false;

    constructor(doc) {
        super();
        this.ownerDocument = doc;
    }

    get firstElementChild() { return this.children[0]; }
    get isConnected() { return this === this.ownerDocument.body || !!this.parent?.isConnected; }
    get offsetLeft() { return Math.round(parseFloat(this.style.left) || 0); }
    get offsetTop() { return Math.round(parseFloat(this.style.top) || 0); }
    get classList() {
        return {
            add: token => { this.className += ' ' + token; },
            contains: token => this.className.split(/\s+/).includes(token)
        };
    }

    set innerHTML(_) {
        const header = new Element(this.ownerDocument);
        header.append(new Element(this.ownerDocument), new Element(this.ownerDocument));
        this.append(header);
    }

    append(...children) {
        this.children.push(...children);
        for (const child of children) child.parent = this;
    }
    remove() {
        if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
        this.parent = null;
    }
    setAttribute(name, value) { this.attributes.set(name, value); }
    getAttribute(name) { return this.attributes.get(name); }
    getBoundingClientRect() {
        const left = parseFloat(this.style.left) || 0;
        const top = parseFloat(this.style.top) || 0;
        return { left, top, bottom: top + this.offsetHeight, height: this.offsetHeight };
    }
    querySelector(selector) { return this.children[selector === 'button' ? 1 : 0]; }
    querySelectorAll() { return this.tabbable ?? []; }
    contains(child) { return child === this || this.children.some(element => element.contains(child)); }
    focus() { this.ownerDocument.activeElement = this; }
    matches() { return false; }
    closest() { return this.inert ? this : this.parent?.closest(); }
    getClientRects() { return [this.getBoundingClientRect()]; }
}

function fixture(mobile = false) {
    const doc = new EventTarget();
    const view = new EventTarget();
    const viewport = new EventTarget();
    const observers = [];
    class Observer {
        constructor(callback) { this.callback = callback; observers.push(this); }
        observe(element) { this.element = element; }
        disconnect() { this.disconnected = true; }
    }

    viewport.matches = mobile;
    Object.assign(view, {
        innerWidth: 300,
        innerHeight: 220,
        matchMedia: () => viewport,
        ResizeObserver: Observer,
        MutationObserver: Observer,
        getComputedStyle: () => ({ visibility: 'visible' })
    });
    doc.defaultView = view;
    doc.createElement = () => new Element(doc);
    doc.body = doc.createElement();
    const trigger = doc.createElement();
    trigger.style.left = '270px';
    trigger.style.top = '110px';
    doc.body.append(trigger);
    return { doc, view, viewport, observers, trigger };
}

function key(target, name, shiftKey = false) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key: name, shiftKey });
    target.dispatchEvent(event);
    return event;
}

test('shell loads overlay chrome after controls and surfaces', async () => {
    const read = name => readFile(new URL(name, import.meta.url), 'utf8');
    const shell = await read('../style.css');
    assert.match(shell, /@import url\('\/shell\/ui\/surfaces\.css(?:\?v=[a-f0-9]+)?'\);\s*@import url\('\/shell\/ui\/overlays\.css(?:\?v=[a-f0-9]+)?'\);/);
    const css = await read('./overlays.css');
    assert.match(css, /\.ui-overlay-anchored,\s*\.shell-text-popover\s*\{/);
    assert.match(css, /\.ui-overlay-close,\s*\.popover-close,\s*\.mobile-drawer-close\s*\{/);
    assert.doesNotMatch(shell, /^\.shell-text-popover\s*\{/m);
});

test('anchored overlays clamp to the viewport and clean up resize and Escape', () => {
    const { doc, view, observers, trigger } = fixture();
    let closed = 0;
    const overlay = openOverlay(trigger, { title: 'Help', onClose: () => { closed++; } });
    assert.equal(overlay.panel.style.left, '192px');
    assert.equal(overlay.panel.style.top, '132px');
    assert.equal(overlay.panel.getAttribute('role'), 'dialog');
    assert.equal(doc.activeElement, overlay.panel);
    assert.equal(overlay.panel.tabIndex, -1);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');

    view.innerWidth = 260;
    observers[0].callback();
    assert.equal(overlay.panel.style.left, '152px');
    assert.equal(key(doc, 'Escape').defaultPrevented, true);
    assert.equal(overlay.panel.isConnected, false);
    assert.equal(observers[0].disconnected, true);
    assert.notEqual(doc.activeElement, trigger);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    overlay.close({ restoreFocus: true });
    assert.equal(key(doc, 'Escape').defaultPrevented, false);
    assert.equal(closed, 1);

    const reopened = openOverlay(trigger, { title: "Help" });
    assert.equal(doc.activeElement, reopened.panel);
    reopened.close();
});

test('opt-in desktop bounds follow the navigation edge and constrain height on resize', () => {
    const { doc, view, observers, trigger } = fixture();
    const navigation = doc.createElement();
    let navBottom = 64;
    navigation.getBoundingClientRect = () => ({ bottom: navBottom });
    const overlay = openOverlay(trigger, {
        title: 'Details',
        desktopVerticalBounds: { topBoundary: navigation, inset: 16 }
    });
    const { panel } = overlay;
    assert.equal(observers[0].element, navigation);
    assert.equal(panel.style.maxHeight, '124px');
    assert.equal(panel.style.top, '124px');
    assert.equal(panel.style.left, '192px');

    panel.style.left = '100.5px';
    panel.style.top = '-30px';
    observers[0].callback();
    assert.equal(panel.style.top, '80px');
    assert.equal(panel.style.left, '100.5px');

    navBottom = 100;
    observers[0].callback();
    assert.equal(panel.style.top, '116px');
    assert.equal(panel.style.maxHeight, '88px');

    panel.offsetHeight = 60;
    view.innerHeight = 210;
    view.dispatchEvent(new Event('resize'));
    assert.equal(panel.style.top, '116px');
    assert.equal(panel.style.maxHeight, '78px');
    overlay.close();
    assert.equal(observers[0].disconnected, true);
});

test('legacy callers retain text, same-trigger toggling and boolean close', () => {
    const { doc, viewport, trigger } = fixture(true);
    assert.equal(toggleShellTextPopover, toggleShellPopover);
    const settings = { title: 'Help', text: 'A description' };
    let legacy = toggleShellTextPopover(trigger, settings);
    assert.equal(legacy.mobile, true);
    assert.equal(legacy.body.textContent, settings.text);
    assert.equal(legacy.panel.getAttribute('aria-modal'), undefined);
    assert.equal(toggleShellPopover(trigger, settings), undefined);
    assert.equal(legacy.panel.isConnected, false);
    legacy = toggleShellPopover(trigger, settings);
    legacy.close(true);
    assert.equal(doc.activeElement, trigger);
    legacy = toggleShellPopover(trigger, settings);
    viewport.dispatchEvent(new Event('change'));
    assert.equal(legacy.panel.isConnected, false);
    closeShellTextPopover();
});

test('closing overlays within a section keeps overlays opened from outside it', () => {
    const { doc, trigger } = fixture(true);
    const section = doc.createElement();
    const sectionTrigger = doc.createElement();
    section.append(sectionTrigger);
    doc.body.append(section);
    const external = openOverlay(trigger, { title: 'Search', mobilePresentation: 'fullscreen' });
    closeShellTextPopover(false, section);
    assert.equal(external.panel.isConnected, true);
    external.close();

    const internal = toggleShellTextPopover(sectionTrigger, { title: 'Help' });
    closeShellTextPopover(false, section);
    assert.equal(internal.panel.isConnected, false);
});

test('fullscreen isolates the background, wraps Tab and restores original inert state', () => {
    const { doc, observers, trigger } = fixture(true);
    const alreadyInert = doc.createElement();
    alreadyInert.inert = true;
    doc.body.append(alreadyInert);
    const overlay = openOverlay(trigger, { title: 'Details', mobilePresentation: 'fullscreen' });
    assert.equal(overlay.panel.classList.contains('ui-overlay-fullscreen'), true);
    assert.equal(overlay.panel.getAttribute('aria-modal'), 'true');
    assert.equal(trigger.inert, true);

    const close = overlay.panel.firstElementChild.querySelector('button');
    const link = doc.createElement();
    overlay.body.append(link);
    overlay.panel.tabbable = [close, link];
    assert.equal(key(overlay.panel, 'Tab', true).defaultPrevented, true);
    assert.equal(doc.activeElement, link);
    assert.equal(key(overlay.panel, 'Tab').defaultPrevented, true);
    assert.equal(doc.activeElement, close);

    const inserted = doc.createElement();
    doc.body.append(inserted);
    observers[0].callback();
    assert.equal(inserted.inert, true);
    overlay.close({ restoreFocus: true });
    assert.equal(observers[0].disconnected, true);
    assert.equal(trigger.inert, false);
    assert.equal(inserted.inert, false);
    assert.equal(alreadyInert.inert, true);
    assert.equal(doc.activeElement, trigger);
});

