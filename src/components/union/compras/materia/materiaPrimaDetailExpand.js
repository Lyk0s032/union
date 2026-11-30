export const MP_DETAIL_DURATION_MS = 280;
export const MP_DETAIL_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

export function prefersReducedMotion() {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function rectRelativeToContainer(targetRect, containerRect) {
    return {
        top: targetRect.top - containerRect.top,
        left: targetRect.left - containerRect.left,
        width: targetRect.width,
        height: targetRect.height,
    };
}

function fallbackOriginRect(containerRect) {
    return {
        top: containerRect.height * 0.12,
        left: containerRect.width * 0.04,
        width: Math.min(containerRect.width * 0.92, containerRect.width - 32),
        height: 52,
    };
}

function applyPanelRect(panel, rect, borderRadius) {
    panel.style.position = 'absolute';
    panel.style.top = `${rect.top}px`;
    panel.style.left = `${rect.left}px`;
    panel.style.width = `${rect.width}px`;
    panel.style.height = `${rect.height}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.borderRadius = `${borderRadius}px`;
    delete panel.dataset.mpDetailMode;
}

function fullPanelRect(containerRect) {
    return {
        top: 0,
        left: 0,
        width: containerRect.width,
        height: containerRect.height,
    };
}

function keyframe(rect, borderRadius) {
    return {
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        borderRadius: `${borderRadius}px`,
    };
}

function scrollColumnEl(container) {
    if (!container) return null;
    if (
        container.classList.contains('ProduccionUX') ||
        container.classList.contains('right')
    ) {
        return container;
    }
    return container.closest('.ProduccionUX') || container.closest('.right');
}

/** Padding derecho de la columna donde debe “pegar” la barra de scroll. */
function scrollBleedPx(container) {
    const column = scrollColumnEl(container);
    if (!column) return 0;
    return parseFloat(getComputedStyle(column).paddingRight) || 0;
}

export function applyPanelOpenLayout(panel, container) {
    const bleed = scrollBleedPx(container);
    panel.style.position = 'absolute';
    panel.style.top = '0';
    panel.style.left = '0';
    panel.style.right = '0';
    panel.style.bottom = '0';
    panel.style.width = 'auto';
    panel.style.height = 'auto';
    panel.style.borderRadius = '0';
    if (bleed > 0) {
        panel.dataset.mpDetailMode = 'edge-scroll';
        panel.style.setProperty('--mp-detail-scroll-bleed', `${bleed}px`);
    } else {
        delete panel.dataset.mpDetailMode;
        panel.style.removeProperty('--mp-detail-scroll-bleed');
    }
}

export function restorePanelBeforeCloseAnimation(panel) {
    if (!panel || panel.dataset.mpDetailMode !== 'edge-scroll') return;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.width = '100%';
    panel.style.height = '100%';
    delete panel.dataset.mpDetailMode;
    panel.style.removeProperty('--mp-detail-scroll-bleed');
}

/**
 * @param {HTMLElement} panel
 * @param {HTMLElement} container
 * @param {DOMRect | null} originRect viewport rect of the source row
 * @param {'open' | 'close'} direction
 */
export function runMateriaPrimaDetailTransition(panel, container, originRect, direction) {
    if (direction === 'close') {
        restorePanelBeforeCloseAnimation(panel);
    }

    const containerRect = container.getBoundingClientRect();
    const full = fullPanelRect(containerRect);
    const origin = originRect
        ? rectRelativeToContainer(originRect, containerRect)
        : fallbackOriginRect(containerRect);

    const from = direction === 'open' ? origin : full;
    const to = direction === 'open' ? full : origin;
    const fromRadius = direction === 'open' ? 10 : 0;
    const toRadius = direction === 'open' ? 0 : 10;

    panel.classList.add('mp-detail-expand--animating');

    if (prefersReducedMotion()) {
        if (direction === 'open') {
            applyPanelOpenLayout(panel, container);
        } else {
            applyPanelRect(panel, to, toRadius);
        }
        panel.classList.remove('mp-detail-expand--animating');
        return Promise.resolve();
    }

    applyPanelRect(panel, from, fromRadius);

    const animation = panel.animate(
        [keyframe(from, fromRadius), keyframe(to, toRadius)],
        {
            duration: MP_DETAIL_DURATION_MS,
            easing: MP_DETAIL_EASING,
            fill: 'forwards',
        }
    );

    return animation.finished
        .then(() => {
            if (direction === 'open') {
                applyPanelOpenLayout(panel, container);
            } else {
                applyPanelRect(panel, to, toRadius);
            }
        })
        .finally(() => {
            panel.classList.remove('mp-detail-expand--animating');
        });
}
