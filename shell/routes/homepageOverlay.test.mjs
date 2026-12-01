import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseFragment } from 'parse5';
import { bindAboutSection, hasHomepageOverlay } from './aboutSection.js';
import { getGuideCardIconSource } from '../ui/guideIcons.js';
import { homepageDetails, homepageGoals, homepageSections } from './homepageContent.js';

class Element extends EventTarget {
    children = [];
    dataset = {};
    attributes = new Map();
    style = {};
    className = '';

    constructor(doc) {
        super();
        this.ownerDocument = doc;
        this.classList = {
            add: (...classes) => { this.className = [this.className, ...classes].filter(Boolean).join(' '); },
            contains: name => this.className.split(' ').includes(name),
            toggle: (name, enabled) => {
                const classes = new Set(this.className.split(' ').filter(Boolean));
                if (enabled) classes.add(name);
                else classes.delete(name);
                this.className = [...classes].join(' ');
            }
        };
    }

    get firstElementChild() { return this.children[0]; }
    get isConnected() { return this === this.ownerDocument.body || Boolean(this.parent?.isConnected); }

    set innerHTML(html) {
        this.markup = html;
        if (html.includes('class="ui-guide-overlay-section-controls"')) {
            this.append(...this.parseChildren(parseFragment(html)));
            return;
        }
        if (!html.startsWith('<div class="popover-header">') && !html.startsWith('<div class="mobile-drawer-header">')) return;
        const [header, title, close] = Array.from({ length: 3 }, () => new Element(this.ownerDocument));
        header.className = html.match(/class="([^"]+)"/)[1];
        close.className = html.match(/<button[^>]*class="([^"]+)"/)[1];
        if (header.className === 'mobile-drawer-header') title.className = 'mobile-drawer-title';
        header.title = title;
        header.close = close;
        header.append(title, close);
        this.append(header);
    }

    parseChildren(node) {
        return node.childNodes.filter(child => child.tagName).map(child => {
            const element = this.ownerDocument.createElement();
            for (const { name, value } of child.attrs) {
                if (name === 'class') element.className = value;
                else element.setAttribute(name, value);
            }
            element.append(...this.parseChildren(child));
            return element;
        });
    }

    append(...children) {
        this.children.push(...children);
        for (const child of children) child.parent = this;
    }

    remove() {
        this.parent.children.splice(this.parent.children.indexOf(this), 1);
        this.parent = undefined;
    }

    querySelector(selector) {
        if (selector === 'strong') return this.label;
        if (selector === 'button') return this.close;
        if (selector === 'span' || selector === '.mobile-drawer-title') return this.title;
        return this.children.find(child => child.classList.contains(selector.slice(1)))
            ?? this.children.map(child => child.querySelector(selector)).find(Boolean);
    }

    querySelectorAll(selector) {
        const attribute = /^\[(data-guide-(?:section|step))\]$/.exec(selector)?.[1];
        if (!attribute) return [];
        return this.children.flatMap(child => [
            ...(child.attributes.has(attribute) ? [child] : []),
            ...child.querySelectorAll(selector)
        ]);
    }
    closest() { return this; }
    getBoundingClientRect() { return { left: 32, bottom: 96, height: 60 }; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    insertAdjacentHTML(_, markup) { this.iconMarkup = markup; }
    focus() {}
}

function fixture(mobile) {
    const doc = new EventTarget();
    const view = new EventTarget();
    const viewport = new EventTarget();
    viewport.matches = mobile;
    Object.assign(view, {
        innerWidth: 1280,
        innerHeight: 800,
        location: new URL('https://evitania.local/'),
        history: { replaceState(_, __, url) { view.location = url; } },
        matchMedia: () => viewport,
        MutationObserver: class {
            observe() {}
            disconnect() {}
        }
    });
    doc.defaultView = view;
    doc.createElement = () => new Element(doc);
    doc.body = doc.createElement();
    doc.getElementById = () => undefined;
    const mount = doc.createElement();
    doc.body.append(mount);
    return { doc, mount };
}

test('homepage mechanics and goals use the same frame in each existing presentation mode', async t => {
    t.mock.method(globalThis, 'fetch', async url => ({
        ok: true,
        json: async () => url === '/bonuses/bonuses.json' ? { bonus_types: [] } : []
    }));
    const compactEntries = homepageSections.flatMap(({ cards }, section) =>
        cards.flatMap((card, index) => (!card.detail || card.detail === 'fishing') && hasHomepageOverlay(card)
            ? [{ dataset: { homeCard: [section, index].join(':') }, fullscreen: Boolean(card.fullscreen), card }]
            : []));
    const guideCards = [...homepageSections.flatMap(section => section.cards), ...homepageGoals];
    const entries = [
        ...Object.keys(homepageDetails).map(id => ({
            dataset: { homeDetail: id }, fullscreen: true, card: guideCards.find(card => card.detail === id)
        })),
        ...compactEntries
    ];
    assert.ok(compactEntries.length > 0);

    for (const mobile of [false, true]) {
        const { doc, mount } = fixture(mobile);
        const section = bindAboutSection(mount);
        for (const { dataset, fullscreen, card } of entries) {
            const trigger = doc.createElement();
            trigger.dataset = dataset;
            trigger.label = { textContent: 'Mechanic' };
            mount.append(trigger);
            const event = new Event('click');
            Object.defineProperty(event, 'target', { value: trigger });
            mount.dispatchEvent(event);

            const panel = doc.body.children.at(-1);
            const [header, body] = panel.children;
            assert.equal(panel.attributes.get('role'), 'dialog');
            assert.ok(panel.classList.contains('ui-guide-overlay'));
            assert.equal(panel.classList.contains('ui-overlay-fullscreen'), mobile && fullscreen);
            assert.equal(header.className, mobile ? 'mobile-drawer-header' : 'popover-header');
            assert.ok(header.title.classList.contains('shell-popover-title'));
            assert.match(header.title.iconMarkup, /^<span class="ui-guide-overlay-icon" aria-hidden="true">/);
            assert.match(header.title.iconMarkup, /ui-guide-sprite-heading/);
            assert.ok(header.title.iconMarkup.includes('src="' + getGuideCardIconSource(card.icon) + '"'));
            for (const name of ['ui-overlay-close', 'ui-button-close', 'ui-button-surface']) {
                assert.ok(header.close.classList.contains(name), name);
            }
            assert.equal(body.className, (mobile ? 'mobile-drawer-body' : 'shell-text-popover-body') + ' home-overlay-content');
            assert.ok(body.markup.trim());
            section.close();
            assert.equal(trigger.attributes.get('aria-expanded'), 'false');
        }
    }
});

test('shared guide CSS owns the shell and homepage CSS leaves it alone', () => {
    const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
    const shared = read('../ui/overlays.css');
    const homepage = read('../style.css');
    assert.match(shared, /\.ui-guide-overlay\.ui-overlay-anchored\s*\{\s*width: 760px/);
    assert.match(shared, /\.ui-guide-overlay\s*\{\s*--popover-background: var\(--bg-guide\)/);
    assert.match(shared, /border-bottom: 1px solid var\(--guide-divider\)/);
    assert.match(shared, /font: var\(--ui-guide-title\)/);
    assert.match(shared, /overflow: hidden auto/);
    assert.doesNotMatch(homepage, /(?:\.home-detail-overlay\b|\.home-detail-content\b|\.home-camp-content\b|\.ui-guide-overlay\b|\.home-overlay\b(?!-)|--class-guide-inset\b|\bwidth:\s*740px\b)/);
    assert.doesNotMatch(homepage, /\.home-overlay-content(?![\w-])\s*(?:\{|:has\()/);
    assert.doesNotMatch(read('./homepageContent.js'), /\bpanelVariant\b/);
});
