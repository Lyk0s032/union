export const PV_DETAIL_SLIDE_DURATION_MS = 320;
export const PV_DETAIL_SLIDE_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

function prefersReducedMotion() {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fullPanelRect(containerRect) {
    return {
        top: 0,
        left: 0,
        width: containerRect.width,
        height: containerRect.height,
    };
}

/** Panel completamente a la derecha del área de contenido (fuera de vista). */
function offScreenRightRect(containerRect) {
    const full = fullPanelRect(containerRect);
    return {
        ...full,
        left: containerRect.width,
    };
}

function keyframe(rect) {
    return {
        top: `${rect.top}px`,
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        borderRadius: '0',
    };
}

function applyPanelRect(panel, rect) {
    panel.style.position = 'absolute';
    panel.style.top = `${rect.top}px`;
    panel.style.left = `${rect.left}px`;
    panel.style.width = `${rect.width}px`;
    panel.style.height = `${rect.height}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    panel.style.borderRadius = '0';
    delete panel.dataset.mpDetailMode;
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
 * Entrada/salida del detalle de proveedor: desliza desde la derecha hacia la izquierda
 * y al cerrar vuelve hacia la derecha.
 *
 * @param {HTMLElement} panel
 * @param {HTMLElement} container
 * @param {'open' | 'close'} direction
 */
export function runProveedorDetailSlideTransition(panel, container, direction) {
    if (direction === 'close') {
        restorePanelBeforeCloseAnimation(panel);
    }

    const containerRect = container.getBoundingClientRect();
    const full = fullPanelRect(containerRect);
    const offRight = offScreenRightRect(containerRect);

    const from = direction === 'open' ? offRight : full;
    const to = direction === 'open' ? full : offRight;

    panel.classList.add('mp-detail-expand--animating');

    if (prefersReducedMotion()) {
        if (direction === 'open') {
            applyPanelOpenLayout(panel, container);
        } else {
            applyPanelRect(panel, to);
        }
        panel.classList.remove('mp-detail-expand--animating');
        return Promise.resolve();
    }

    applyPanelRect(panel, from);

    const animation = panel.animate([keyframe(from), keyframe(to)], {
        duration: PV_DETAIL_SLIDE_DURATION_MS,
        easing: PV_DETAIL_SLIDE_EASING,
        fill: 'forwards',
    });

    return animation.finished
        .then(() => {
            if (direction === 'open') {
                applyPanelOpenLayout(panel, container);
            } else {
                applyPanelRect(panel, to);
            }
        })
        .finally(() => {
            panel.classList.remove('mp-detail-expand--animating');
        });
}
