const CLOSE_POPOVER_ICON = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8m0-8-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

export function renderDrawerHeader({ closeAttributes = '', titleAttributes = '', title = '', closeIcon = '&times;' }) {
    return `<div class="mobile-drawer-header">
            <div class="mobile-drawer-handle"></div>
            <button${closeAttributes} class="mobile-drawer-close" type="button">${closeIcon}</button>
            <div class="mobile-drawer-title"${titleAttributes}>${title}</div>
        </div>`;
}

const MOBILE_VIEWPORT = '(max-width: 900px)';
const EDGE_GAP = 8;
const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]';
let activeOverlay;

export function closeShellTextPopover(restoreFocus = false, within) {
    if (within && activeOverlay && !within.contains(activeOverlay.trigger)) return;
    activeOverlay?.close({ restoreFocus });
}

export { toggleShellPopover as toggleShellTextPopover };

export function toggleShellPopover(trigger, settings) {
    if (activeOverlay?.trigger === trigger) {
        closeShellTextPopover();
        return;
    }

    const overlay = showOverlay(trigger, settings, false);
    return { ...overlay, close: (restoreFocus = false) => overlay.close({ restoreFocus }) };
}

export function openOverlay(trigger, settings) {
    return showOverlay(trigger, settings, true);
}

export function createActionSheetSubpage(overlay, { settings, content, reset, settingsTitle, title, backLabel }) {
    const { panel, header, body } = overlay;
    const heading = header.querySelector('.shell-popover-title');
    const storage = content.parentNode;
    const backButton = panel.ownerDocument.createElement('button');
    backButton.type = 'button';
    backButton.className = 'ui-button-text ui-action-sheet-back';
    backButton.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">' +
        '<path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2" ' +
        'stroke-linecap="round" stroke-linejoin="round"/></svg>';
    backButton.hidden = true;
    heading.before(backButton);
    settings.classList.add('ui-action-sheet-settings');

    let trigger = null;
    let settingsScroll = 0;

    function refresh() {
        heading.textContent = trigger ? title() : settingsTitle();
        panel.setAttribute('aria-label', heading.textContent);
        backButton.setAttribute('aria-label', backLabel());
    }

    function show(source) {
        if (trigger) return;
        trigger = source;
        settingsScroll = body.scrollTop;
        settings.hidden = true;
        body.append(content);
        backButton.hidden = false;
        reset.hidden = true;
        panel.classList.add('ui-action-sheet-subpage-open');
        trigger.setAttribute('aria-expanded', 'true');
        refresh();
        body.scrollTop = 0;
        backButton.focus({ preventScroll: true });
    }

    function back({ restoreFocus = true } = {}) {
        if (!trigger) return;
        const previousTrigger = trigger;
        trigger = null;
        content.remove();
        storage?.append(content);
        settings.hidden = false;
        backButton.hidden = true;
        reset.hidden = false;
        panel.classList.remove('ui-action-sheet-subpage-open');
        previousTrigger.setAttribute('aria-expanded', 'false');
        refresh();
        body.scrollTop = settingsScroll;
        if (restoreFocus) previousTrigger.focus({ preventScroll: true });
    }

    backButton.addEventListener('click', () => back());
    refresh();
    return { get active() { return Boolean(trigger); }, show, back, refresh };
}

function showOverlay(trigger, {
    title, text, closeLabel = 'Close', panelClass, bodyClass, onClose, mobilePresentation = 'sheet', desktopVerticalBounds, mobileViewport = MOBILE_VIEWPORT, desktopPresentation, fullscreenBackdrop = true
}, isolateMobile) {
    closeShellTextPopover();

    const doc = trigger.ownerDocument;
    doc.dispatchEvent(new Event('shell:overlay-open'));
    const view = doc.defaultView;
    const viewport = view.matchMedia(mobileViewport);
    const mobile = viewport.matches;
    const centered = !mobile && desktopPresentation === 'centered';
    const modal = centered || (mobile && isolateMobile);
    const fullscreen = mobile && modal && mobilePresentation === 'fullscreen';
    const { panel, header, body, closeButton, backdrop } = mountOverlayFrame(doc, {
        title, text, closeLabel, panelClass, bodyClass, mobile, modal, fullscreen, centered,
        showBackdrop: centered || (mobile && (!fullscreen || fullscreenBackdrop))
    });

    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const clampPosition = (left, top) => clampPanel(panel, view, desktopVerticalBounds, left, top);
    let dragged = false;
    let resizeObserver;
    let releaseModal;
    const overlay = {
        trigger,
        panel,
        body,
        header,
        closeButton,
        mobile,
        position() {
            if (mobile || centered || !panel.isConnected) return;
            if (dragged) {
                clampPosition();
                return;
            }
            const anchor = trigger.getBoundingClientRect();
            clampPosition(anchor.left, anchor.bottom + EDGE_GAP);
        },
        close({ restoreFocus = false, outsideTarget } = {}) {
            if (activeOverlay !== overlay) return;
            activeOverlay = null;
            listeners.abort();
            resizeObserver?.disconnect();
            releaseModal?.();
            backdrop?.remove();
            panel.remove();
            trigger.setAttribute('aria-expanded', 'false');
            if (restoreFocus && trigger.isConnected && !trigger.closest('[inert]') && !trigger.matches(':disabled')) {
                trigger.focus({ preventScroll: true });
            }
            onClose?.(outsideTarget);
        }
    };
    activeOverlay = overlay;

    const dismiss = () => overlay.close({ restoreFocus: true });
    trigger.setAttribute('aria-expanded', 'true');
    closeButton.addEventListener('click', dismiss, options);
    backdrop?.addEventListener('click', dismiss, options);
    doc.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        overlay.close({ restoreFocus: mobile || centered });
    }, { ...options, capture: true });
    viewport.addEventListener('change', () => overlay.close(), options);

    if (modal) releaseModal = isolateModal(doc, view, panel, backdrop, closeButton, options);
    if (!mobile && !centered) {
        configureAnchoredOverlay({ doc, view, panel, header, trigger, overlay, options, clampPosition, onDrag: () => { dragged = true; } });
        if (view.ResizeObserver) {
            resizeObserver = new view.ResizeObserver(() => clampPosition());
            resizeObserver.observe(panel);
            if (desktopVerticalBounds) resizeObserver.observe(desktopVerticalBounds.topBoundary);
        }
        overlay.position();
    }

    (mobile ? closeButton : panel).focus({ preventScroll: true });
    return overlay;
}

function mountOverlayFrame(doc, {
    title, text, closeLabel, panelClass, bodyClass, mobile, modal, fullscreen, centered, showBackdrop
}) {
    const panel = doc.createElement('div');
    panel.className = mobile ? 'mobile-drawer item-sheet'
        : centered ? 'ui-overlay-centered' : 'item-popover floating-panel ui-overlay-anchored';
    panel.classList.add('shell-popover-panel');
    if (panelClass) panel.classList.add(panelClass);
    if (modal) panel.classList.add('ui-overlay-modal');
    if (fullscreen) panel.classList.add('ui-overlay-fullscreen');
    panel.setAttribute('role', 'dialog');
    if (!mobile) panel.tabIndex = -1;
    panel.setAttribute('aria-label', title);
    if (modal) panel.setAttribute('aria-modal', 'true');

    panel.innerHTML = mobile
        ? renderDrawerHeader({ closeIcon: CLOSE_POPOVER_ICON })
        : '<div class="popover-header"><span></span><button type="button" class="popover-close">' + CLOSE_POPOVER_ICON + '</button></div>';
    const header = panel.firstElementChild;
    const heading = header.querySelector(mobile ? '.mobile-drawer-title' : 'span');
    heading.classList.add('shell-popover-title');
    heading.textContent = title;
    const closeButton = header.querySelector('button');
    closeButton.classList.add('ui-overlay-close');
    closeButton.setAttribute('aria-label', closeLabel);

    const body = doc.createElement('div');
    body.className = mobile ? 'mobile-drawer-body' : 'shell-text-popover-body';
    if (bodyClass) body.classList.add(bodyClass);
    if (text != null) body.textContent = text;
    panel.append(body);

    const backdrop = showBackdrop ? doc.createElement('div') : null;
    if (backdrop) {
        backdrop.className = centered ? 'ui-overlay-centered-backdrop' : 'mobile-drawer-overlay open';
        if (modal) backdrop.classList.add('ui-overlay-backdrop');
        doc.body.append(backdrop);
    }
    doc.body.append(panel);
    if (mobile) {
        // Resolve the closed position before starting the shared drawer transition.
        panel.getBoundingClientRect();
        panel.classList.add('open');
    } else if (!centered) {
        panel.classList.add('shell-text-popover');
    }
    return { panel, header, body, closeButton, backdrop };
}

function configureAnchoredOverlay({ doc, view, panel, header, trigger, overlay, options, clampPosition, onDrag }) {
    doc.addEventListener('pointerdown', event => {
        if (!panel.contains(event.target) && !trigger.contains(event.target)) {
            const plainClick = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
            overlay.close({ outsideTarget: plainClick ? event.target : undefined });
        }
    }, options);
    view.addEventListener('resize', () => clampPosition(), options);
    installPopoverDrag(panel, header, clampPosition, onDrag, options);
}

function clampPanel(panel, view, bounds, left, top) {
    const position = panel.getBoundingClientRect();
    left ??= position.left;
    top ??= position.top;
    let minTop = EDGE_GAP;
    let bottom = view.innerHeight - EDGE_GAP;
    if (bounds) {
        minTop = bounds.topBoundary.getBoundingClientRect().bottom + bounds.inset;
        bottom = view.innerHeight - bounds.inset;
        const maxHeight = Math.max(0, bottom - minTop) + 'px';
        if (panel.style.maxHeight !== maxHeight) panel.style.maxHeight = maxHeight;
    }
    const maxLeft = view.innerWidth - panel.offsetWidth - EDGE_GAP;
    const height = bounds ? panel.getBoundingClientRect().height : panel.offsetHeight;
    const maxTop = bottom - height;
    panel.style.left = Math.max(EDGE_GAP, Math.min(left, maxLeft)) + 'px';
    panel.style.top = Math.max(minTop, Math.min(top, maxTop)) + 'px';
}

function installPopoverDrag(panel, header, clampPosition, onDrag, options) {
    let drag;

    header.addEventListener('pointerdown', event => {
        if (event.button !== 0 || drag || event.target.closest('button')) return;
        const position = panel.getBoundingClientRect();
        drag = {
            id: event.pointerId,
            x: event.clientX - position.left,
            y: event.clientY - position.top
        };
        header.setPointerCapture(event.pointerId);
        header.classList.add('shell-popover-dragging');
        event.preventDefault();
    }, options);
    header.addEventListener('pointermove', event => {
        if (drag?.id !== event.pointerId) return;
        onDrag();
        clampPosition(event.clientX - drag.x, event.clientY - drag.y);
    }, options);
    header.addEventListener('lostpointercapture', () => {
        drag = undefined;
        header.classList.remove('shell-popover-dragging');
    }, options);
}

function isolateModal(doc, view, panel, backdrop, closeButton, options) {
    const isolated = new Set();
    const isolateBackground = () => {
        for (const child of doc.body.children) {
            if (child === panel || child === backdrop || child.inert) continue;
            child.inert = true;
            isolated.add(child);
        }
    };

    isolateBackground();
    const observer = new view.MutationObserver(isolateBackground);
    observer.observe(doc.body, { childList: true });
    doc.addEventListener('focusin', event => {
        if (!panel.contains(event.target)) closeButton.focus({ preventScroll: true });
    }, options);
    panel.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || event.defaultPrevented) return;
        const tabbable = [...panel.querySelectorAll(FOCUSABLE)]
            .filter(element => element.tabIndex >= 0
                && !element.matches(':disabled')
                && !element.closest('[inert]')
                && element.getClientRects().length
                && view.getComputedStyle(element).visibility === 'visible')
            .sort((a, b) => (a.tabIndex || Infinity) - (b.tabIndex || Infinity));
        const boundary = event.shiftKey ? tabbable[0] : tabbable.at(-1);
        if (boundary && doc.activeElement !== boundary && tabbable.includes(doc.activeElement)) return;
        event.preventDefault();
        const next = event.shiftKey ? tabbable.at(-1) : tabbable[0];
        (next ?? closeButton).focus();
    }, options);

    return () => {
        observer.disconnect();
        for (const child of isolated) child.inert = false;
    };
}


export function connectInlineDropdown(trigger, panel, { boundary } = {}) {
    const doc = trigger.ownerDocument;
    let listeners;
    trigger.type = 'button';
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');
    panel.hidden = true;

    function fitHeight() {
        const viewportBottom = doc.documentElement.clientHeight;
        const bottom = boundary ? Math.min(viewportBottom, boundary.getBoundingClientRect().bottom) : viewportBottom;
        const height = bottom - panel.getBoundingClientRect().top;
        panel.style.setProperty('--ui-inline-dropdown-available-height', Math.max(0, height) + 'px');
    }

    function close(restoreFocus = false) {
        if (panel.hidden) return;
        listeners.abort();
        panel.hidden = true;
        trigger.setAttribute('aria-expanded', 'false');
        if (restoreFocus) trigger.focus({ preventScroll: true });
    }

    trigger.addEventListener('click', () => {
        if (!panel.hidden) {
            close();
            return;
        }
        panel.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
        listeners = new AbortController();
        const options = { signal: listeners.signal };
        fitHeight();
        doc.defaultView.addEventListener('resize', fitHeight, options);
        doc.defaultView.addEventListener('scroll', fitHeight, options);
        if (boundary) {
            const observer = new ResizeObserver(fitHeight);
            observer.observe(boundary);
            options.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
        }
        doc.addEventListener('pointerdown', event => {
            if (!panel.contains(event.target) && !trigger.contains(event.target)) close();
        }, options);
        doc.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            event.stopPropagation();
            close(true);
        }, { ...options, capture: true });
        const option = panel.querySelector('[aria-current="true"]') ?? panel.querySelector('button');
        option?.focus();
    });
    return { close };
}
