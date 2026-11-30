import React, {
    forwardRef,
    useCallback,
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import ShowProveedor from './showProveedor';
import { runProveedorDetailSlideTransition } from './proveedorDetailSlide';

const ProveedorDetailLayer = forwardRef(function ProveedorDetailLayer(
    { providerId, containerRef, portalTarget, scrollLockRef, onRequestClose },
    ref
) {
    const panelRef = useRef(null);
    const closingRef = useRef(false);
    const openGenRef = useRef(0);
    const [isClosing, setIsClosing] = useState(false);

    const animateClose = useCallback(async () => {
        if (closingRef.current || !panelRef.current || !containerRef?.current) {
            return;
        }
        closingRef.current = true;
        setIsClosing(true);
        await runProveedorDetailSlideTransition(
            panelRef.current,
            containerRef.current,
            'close'
        );
    }, [containerRef]);

    useImperativeHandle(ref, () => ({
        animateClose,
        isClosing: () => closingRef.current,
    }));

    useLayoutEffect(() => {
        if (closingRef.current) return;

        const gen = ++openGenRef.current;
        const panel = panelRef.current;
        const container = containerRef?.current;
        if (!panel || !container || !providerId) return;

        closingRef.current = false;

        runProveedorDetailSlideTransition(panel, container, 'open').then(() => {
            if (openGenRef.current !== gen) return;
        });
    }, [providerId, containerRef]);

    const handleRequestClose = useCallback(() => {
        if (onRequestClose) {
            onRequestClose();
            return;
        }
        animateClose();
    }, [onRequestClose, animateClose]);

    useEffect(() => {
        const scrollEl = scrollLockRef?.current;
        if (!scrollEl) return;
        const prevOverflow = scrollEl.style.overflow;
        const prevOverflowX = scrollEl.style.overflowX;
        const prevOverflowY = scrollEl.style.overflowY;
        const prevScrollTop = scrollEl.scrollTop;
        scrollEl.style.overflowY = 'hidden';
        scrollEl.style.overflowX = 'visible';
        return () => {
            scrollEl.style.overflow = prevOverflow;
            scrollEl.style.overflowX = prevOverflowX;
            scrollEl.style.overflowY = prevOverflowY;
            scrollEl.scrollTop = prevScrollTop;
        };
    }, [scrollLockRef]);

    if (!providerId || !portalTarget) return null;

    return createPortal(
        <div
            ref={panelRef}
            className="mp-detail-expand"
            role="dialog"
            aria-modal="true"
            aria-label="Detalle de proveedor"
        >
            <ShowProveedor
                providerId={providerId}
                isClosing={isClosing}
                onRequestClose={handleRequestClose}
            />
        </div>,
        portalTarget
    );
});

export default ProveedorDetailLayer;
