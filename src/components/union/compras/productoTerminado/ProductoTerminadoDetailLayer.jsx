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
import ShowProductoTerminado from './showProductoTerminado';
import { runMateriaPrimaDetailTransition } from '../materia/materiaPrimaDetailExpand';

const ProductoTerminadoDetailLayer = forwardRef(function ProductoTerminadoDetailLayer(
    { productoId, originRect, containerRef, portalTarget, scrollLockRef, onRequestClose },
    ref
) {
    const panelRef = useRef(null);
    const closingRef = useRef(false);
    const openGenRef = useRef(0);
    const originRectRef = useRef(originRect);
    const [isClosing, setIsClosing] = useState(false);

    useEffect(() => {
        originRectRef.current = originRect;
    }, [originRect]);

    const animateClose = useCallback(async () => {
        if (closingRef.current || !panelRef.current || !containerRef?.current) {
            return;
        }
        closingRef.current = true;
        setIsClosing(true);
        await runMateriaPrimaDetailTransition(
            panelRef.current,
            containerRef.current,
            originRectRef.current,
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
        if (!panel || !container || !productoId) return;

        closingRef.current = false;

        runMateriaPrimaDetailTransition(panel, container, originRectRef.current, 'open').then(() => {
            if (openGenRef.current !== gen) return;
        });
    }, [productoId, containerRef]);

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

    if (!productoId || !portalTarget) return null;

    return createPortal(
        <div
            ref={panelRef}
            className="mp-detail-expand"
            role="dialog"
            aria-modal="true"
            aria-label="Detalle de producto terminado"
        >
            <ShowProductoTerminado
                productoId={productoId}
                isClosing={isClosing}
                onRequestClose={handleRequestClose}
            />
        </div>,
        portalTarget
    );
});

export default ProductoTerminadoDetailLayer;
