import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const CLOSE_MS = 220;

export default function MpQueryModalShell({
    panelClassName = '',
    titleId,
    ariaLabelledBy,
    onClose,
    children,
}) {
    const [closing, setClosing] = useState(false);
    const closingRef = useRef(false);

    const requestClose = useCallback(() => {
        if (closingRef.current) return;
        closingRef.current = true;
        setClosing(true);
        window.setTimeout(() => {
            onClose?.();
        }, CLOSE_MS);
    }, [onClose]);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            requestClose();
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [requestClose]);

    const modalRootClass = [
        'mp-add-provider-modal',
        closing ? 'mp-add-provider-modal--closing' : 'mp-add-provider-modal--open',
    ].join(' ');

    const panelClasses = ['mp-add-provider-modal__panel', panelClassName].filter(Boolean).join(' ');

    const content = (
        <div className={modalRootClass} role="presentation">
            <button
                type="button"
                className="mp-add-provider-modal__backdrop"
                aria-label="Cerrar"
                onClick={requestClose}
            />
            <div
                className={panelClasses}
                role="dialog"
                aria-modal="true"
                aria-labelledby={ariaLabelledBy || titleId}
                onMouseDown={(e) => e.stopPropagation()}
            >
                {typeof children === 'function' ? children({ requestClose }) : children}
            </div>
        </div>
    );

    return createPortal(content, document.body);
}
