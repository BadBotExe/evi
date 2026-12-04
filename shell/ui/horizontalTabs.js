export function connectTabNavigation(tabs) {
    tabs.addEventListener('keydown', event => {
        if (!event.target.matches('[role="tab"]')) return;
        const buttons = [...tabs.querySelectorAll('[role="tab"]')];
        const index = buttons.indexOf(event.target);
        const next = {
            ArrowLeft: (index + buttons.length - 1) % buttons.length,
            ArrowRight: (index + 1) % buttons.length,
            Home: 0,
            End: buttons.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        buttons[next].click();
        tabs.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true });
    });
}

export function connectTabScrolling(tabs, { horizontalWheel = false } = {}) {
    const hasOverflow = () => tabs.scrollWidth > tabs.clientWidth;
    tabs.addEventListener('wheel', event => {
        const { deltaMode, deltaX, deltaY } = event;
        if (event.defaultPrevented || event.ctrlKey || event.shiftKey || (!horizontalWheel && deltaX) || !hasOverflow()) return;
        const delta = horizontalWheel && Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
        if (!delta) return;
        const unit = deltaMode === WheelEvent.DOM_DELTA_LINE ? parseFloat(getComputedStyle(tabs).fontSize)
            : deltaMode === WheelEvent.DOM_DELTA_PAGE ? tabs.clientWidth : 1;
        const previous = tabs.scrollLeft;
        tabs.scrollLeft += delta * unit;
        if (tabs.scrollLeft !== previous) event.preventDefault();
    }, { passive: false });

    let press = null;
    let suppressClick = false;
    tabs.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        suppressClick = false;
        if (hasOverflow()) press = { id: event.pointerId, x: event.clientX, offset: tabs.scrollLeft };
    });
    tabs.addEventListener('pointermove', event => {
        if (press?.id !== event.pointerId) return;
        if (!(event.buttons & 1)) {
            finishDrag(event);
            return;
        }
        const distance = event.clientX - press.x;
        if (!suppressClick) {
            if (Math.abs(distance) < 5) return;
            tabs.setPointerCapture(event.pointerId);
            suppressClick = true;
            tabs.classList.add('is-dragging');
        }
        tabs.scrollLeft = press.offset - distance;
    });

    function finishDrag(event) {
        if (press?.id !== event.pointerId) return;
        press = null;
        tabs.classList.remove('is-dragging');
    }
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        tabs.addEventListener(type, finishDrag);
    }
    tabs.addEventListener('pointerleave', event => {
        if (!suppressClick) finishDrag(event);
    });
    tabs.addEventListener('click', event => {
        if (!suppressClick || !event.detail) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
}


export function createTabScrollButtons(node, tabs) {
    const previous = node('button', '‹', 'ui-button-surface ui-button-compact');
    const next = node('button', '›', 'ui-button-surface ui-button-compact');
    for (const [button, left] of [[previous, -160], [next, 160]]) {
        button.type = 'button';
        button.addEventListener('click', () => tabs.scrollBy({ left, behavior: 'smooth' }));
    }

    function updateLabels(left, right) {
        previous.setAttribute('aria-label', left);
        next.setAttribute('aria-label', right);
    }

    return { previous, next, updateLabels };
}

export function revealHorizontalTab(strip, tab) {
    const bounds = tab.getBoundingClientRect();
    const track = strip.getBoundingClientRect();
    const { scrollPaddingInlineStart, scrollPaddingInlineEnd } = getComputedStyle(strip);
    const startInset = parseFloat(scrollPaddingInlineStart) || 0;
    const endInset = parseFloat(scrollPaddingInlineEnd) || 0;
    if (bounds.left < track.left + startInset) strip.scrollLeft -= Math.ceil(track.left + startInset - bounds.left);
    else if (bounds.right > track.right - endInset) strip.scrollLeft += Math.ceil(bounds.right - track.right + endInset);
}
