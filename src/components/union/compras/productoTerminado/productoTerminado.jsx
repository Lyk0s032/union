import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useNavigate, useSearchParams } from 'react-router-dom';

import ModalNewProducto from '../modal/producto';

import ProductoTerminadoDetailLayer from './ProductoTerminadoDetailLayer';

import { useDispatch, useSelector } from 'react-redux';

import * as actions from './../../../store/action/action';

import ItemProductoTerminado from './itemProductoTerminado';

import ComprasCatalogRowSkeleton from '../utils/ComprasCatalogRowSkeleton';

import {
    filterProductoTerminadoList,
    tokenizeSearchQuery,
    TAG_GROUP_CATEGORY,
    TAG_GROUP_LINE,
    formatSentenceCase,
} from '../utils/filterProductoTerminado';

import { useProgressiveList } from '../utils/useProgressiveList';

import { AiOutlinePlus } from 'react-icons/ai';
import { HiOutlineChevronRight } from 'react-icons/hi2';

import ComprasCatalogSearch from '../ComprasCatalogSearch';

function ExcelIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="3" width="18" height="18" rx="2" fill="#217346" />
            <path d="M7 7h4.2l1.8 2.6L15 7H19v10H7V7z" fill="#fff" fillOpacity="0.95" />
            <path
                d="M9.2 9.5L11 12.2 9.2 14.8H10.6L11.7 12.9 12.8 14.8H14.2L12.4 12.2 14.2 9.5H12.8L11.7 11.4 10.6 9.5H9.2z"
                fill="#217346"
            />
        </svg>
    );
}

export default function ProductoTerminado() {
    const [params, setParams] = useSearchParams();
    const searchInputRef = useRef(null);
    const catalogKeyboardRef = useRef({
        hasModalOpen: false,
        onNavigateResults: null,
    });
    const activeRowRef = useRef(null);
    const catalogRef = useRef(null);
    const detailLayerRef = useRef(null);
    const detailCloseInProgressRef = useRef(false);
    const ptDetailHistoryPushRef = useRef(false);
    const navigate = useNavigate();
    const detailOriginRectRef = useRef(null);
    const scrollLockRef = useRef(null);
    const columnRef = useRef(null);
    const [detailPortalTarget, setDetailPortalTarget] = useState(null);
    const [layerProductoId, setLayerProductoId] = useState(null);

    const dispatch = useDispatch();
    const pm = useSelector((store) => store.prima);
    const { productos, loadingProductos } = pm;

    const system = useSelector((store) => store.system);
    const { lineas, categorias } = system;

    const [word, setWord] = useState('');
    const [catalogTags, setCatalogTags] = useState([]);
    const [activeIndex, setActiveIndex] = useState(-1);
    const [mentionActive, setMentionActive] = useState(false);

    const lineasPt = useMemo(
        () => lineas?.filter((c) => c.type === 'comercial') || [],
        [lineas]
    );

    const categoriasPt = useMemo(
        () => categorias?.filter((c) => c.type === 'comercial') || [],
        [categorias]
    );

    const lineasById = useMemo(() => {
        const map = new Map();
        lineasPt.forEach((l) => map.set(String(l.id), l));
        return map;
    }, [lineasPt]);

    const categoriasById = useMemo(() => {
        const map = new Map();
        categoriasPt.forEach((c) => map.set(String(c.id), c));
        return map;
    }, [categoriasPt]);

    const lineOptions = useMemo(
        () =>
            lineasPt.map((l) => ({
                id: String(l.id),
                label: formatSentenceCase(l.name),
            })),
        [lineasPt]
    );

    const categoryOptions = useMemo(
        () =>
            categoriasPt.map((c) => ({
                id: String(c.id),
                label: formatSentenceCase(c.name),
            })),
        [categoriasPt]
    );

    const mentionGroups = useMemo(
        () => [
            {
                groupId: TAG_GROUP_CATEGORY,
                sectionTitle: 'Categorías',
                options: categoryOptions,
            },
            {
                groupId: TAG_GROUP_LINE,
                sectionTitle: 'Líneas',
                options: lineOptions,
            },
        ],
        [categoryOptions, lineOptions]
    );

    const searchTokens = useMemo(() => tokenizeSearchQuery(word), [word]);

    const filtered = useMemo(
        () =>
            filterProductoTerminadoList(productos, {
                word,
                catalogTags,
                categoriasById,
                lineasById,
            }),
        [productos, word, catalogTags, categoriasById, lineasById]
    );

    const initialLoading = loadingProductos || !productos || productos === 404;
    const { listRef, sentinelRef, visibleItems, hasMore, ensureIndexVisible } = useProgressiveList(
        filtered,
        {
            enabled: !initialLoading,
        }
    );

    const totalCount = Array.isArray(productos) && productos !== 404 ? productos.length : 0;
    const activeId = activeIndex >= 0 && activeIndex < filtered.length ? filtered[activeIndex].id : null;

    useEffect(() => {
        setActiveIndex(-1);
    }, [word, catalogTags]);

    useEffect(() => {
        if (activeIndex < 0) return;
        ensureIndexVisible(activeIndex);
        activeRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [activeIndex, ensureIndexVisible]);

    const captureDetailOrigin = () => {
        const row = activeRowRef.current;
        if (row) {
            detailOriginRectRef.current = row.getBoundingClientRect();
            return;
        }
        const list = listRef.current;
        if (!list) return;
        const target =
            list.querySelector('.compras-catalog-row:hover') ||
            list.querySelector('.compras-catalog-row:focus-within');
        if (target) {
            detailOriginRectRef.current = target.getBoundingClientRect();
        }
    };

    const finishDetailClose = useCallback(() => {
        setLayerProductoId(null);
    }, []);

    const clearProductoSearchParams = useCallback(() => {
        const next = new URLSearchParams(params);
        if (!next.get('producto')) return false;
        next.delete('producto');
        next.delete('graph');
        if (next.get('u') === 'now') next.delete('u');
        setParams(next, { replace: true });
        return true;
    }, [params, setParams]);

    const markDetailOpenedWithHistory = useCallback(() => {
        ptDetailHistoryPushRef.current = true;
    }, []);

    const requestCloseDetail = useCallback(() => {
        if (detailCloseInProgressRef.current) return;
        if (!layerProductoId && !params.get('producto')) return;
        if (detailLayerRef.current?.isClosing?.()) return;

        if (ptDetailHistoryPushRef.current) {
            ptDetailHistoryPushRef.current = false;
            navigate(-1);
            return;
        }

        detailCloseInProgressRef.current = true;
        void (async () => {
            try {
                await detailLayerRef.current?.animateClose?.();
                clearProductoSearchParams();
                finishDetailClose();
            } finally {
                detailCloseInProgressRef.current = false;
            }
        })();
    }, [layerProductoId, params, navigate, clearProductoSearchParams, finishDetailClose]);

    useLayoutEffect(() => {
        const column = catalogRef.current?.closest('.ProduccionUX') ?? null;
        columnRef.current = column;
        scrollLockRef.current = column;
        setDetailPortalTarget((prev) => (prev === column ? prev : column));
    });

    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const onPointerDownCapture = (e) => {
            const row = e.target.closest?.('.compras-catalog-row');
            if (row) {
                detailOriginRectRef.current = row.getBoundingClientRect();
            }
        };
        list.addEventListener('pointerdown', onPointerDownCapture, true);
        return () => list.removeEventListener('pointerdown', onPointerDownCapture, true);
    }, [initialLoading]);

    const productoParam = params.get('producto');

    useEffect(() => {
        if (productoParam) {
            if (detailCloseInProgressRef.current) return;
            const id = String(productoParam);
            setLayerProductoId((prev) => (prev === id ? prev : id));
            return;
        }

        if (!layerProductoId) return;
        if (detailCloseInProgressRef.current) return;

        const layer = detailLayerRef.current;
        if (!layer || layer.isClosing?.()) return;

        detailCloseInProgressRef.current = true;
        layer
            .animateClose()
            .then(() => {
                finishDetailClose();
            })
            .finally(() => {
                detailCloseInProgressRef.current = false;
            });
    }, [productoParam, layerProductoId, finishDetailClose]);

    const handleNavigateResults = useCallback(
        (e) => {
            if (mentionActive || !filtered.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (prev <= 0 ? -1 : prev - 1));
            } else if (e.key === 'Enter') {
                if (activeIndex >= 0 && filtered[activeIndex]) {
                    e.preventDefault();
                    captureDetailOrigin();
                    markDetailOpenedWithHistory();
                    params.set('producto', filtered[activeIndex].id);
                    setParams(params);
                }
            }
        },
        [
            mentionActive,
            filtered,
            activeIndex,
            params,
            setParams,
            markDetailOpenedWithHistory,
        ]
    );

    catalogKeyboardRef.current.hasModalOpen = Boolean(params.get('w'));
    catalogKeyboardRef.current.onNavigateResults = handleNavigateResults;

    useEffect(() => {
        const onDocKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (document.activeElement === searchInputRef.current) return;
            if (productoParam) {
                e.preventDefault();
                requestCloseDetail();
                return;
            }
            setActiveIndex(-1);
        };
        document.addEventListener('keydown', onDocKeyDown, true);
        return () => document.removeEventListener('keydown', onDocKeyDown, true);
    }, [productoParam, requestCloseDetail]);

    const handleExportarExcel = () => {
        if (!Array.isArray(productos) || !productos.length) return;

        const source = filtered.length ? filtered : productos;
        const encabezados = ['Código', 'Nombre', 'Descripción', 'Medida', 'Unidad'];

        const filas = source.map((p) =>
            [
                p.id,
                String(p.item ?? '').replace(/,/g, ''),
                String(p.description ?? '').replace(/,/g, ''),
                p.medida,
                p.unidad,
            ].join(',')
        );

        const encabezadosCSV = encabezados.join(',');
        const filasCSV = filas.join('\n');
        const csvContent = '\uFEFF' + 'sep=,\n' + encabezadosCSV + '\n' + filasCSV;

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);

        link.setAttribute('href', url);
        link.setAttribute('download', 'producto_terminado.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    useEffect(() => {
        if (productos) {
            dispatch(actions.axiosToGetProductos(false));
        } else {
            dispatch(actions.axiosToGetProductos(true));
        }
    }, []);

    return (
        <div
            ref={catalogRef}
            className={`compras-catalog compras-catalog--flat compras-catalog--mp${
                layerProductoId ? ' compras-catalog--detail-open' : ''
            }`}
        >
            <header className="compras-catalog__header compras-catalog__header--welcome">
                <div className="compras-catalog__header-copy">
                    <h1 className="compras-catalog__heading">Producto terminado</h1>
                    <p className="compras-catalog__subtitle">
                        {initialLoading ? (
                            'Cargando catálogo…'
                        ) : (
                            <span className="compras-catalog__subtitle-row">
                                <span>{totalCount.toLocaleString('es-CO')} ítems en el sistema</span>
                                <HiOutlineChevronRight
                                    className="compras-catalog__subtitle-sep"
                                    aria-hidden
                                />
                                <span>
                                    {filtered.length === totalCount
                                        ? `Mostrando ${visibleItems.length.toLocaleString('es-CO')} de ${filtered.length.toLocaleString('es-CO')}`
                                        : `${filtered.length.toLocaleString('es-CO')} resultados · mostrando ${visibleItems.length.toLocaleString('es-CO')}`}
                                    {filtered.length && activeIndex >= 0 && !mentionActive
                                        ? ' · ↑↓ Enter'
                                        : null}
                                </span>
                            </span>
                        )}
                    </p>
                </div>

                <div className="compras-catalog__actions">
                    <button
                        type="button"
                        className="compras-catalog__btn compras-catalog__btn--excel"
                        onClick={handleExportarExcel}
                        disabled={initialLoading || !totalCount}
                    >
                        <ExcelIcon />
                        <span>Exportar a Excel</span>
                    </button>
                    <button
                        type="button"
                        className="compras-catalog__btn compras-catalog__btn--primary compras-catalog__btn--icon"
                        title="Nuevo producto terminado"
                        aria-label="Nuevo producto terminado"
                        onClick={() => {
                            params.set('w', 'newProduct');
                            setParams(params);
                        }}
                    >
                        <AiOutlinePlus className="compras-catalog__btn-icon" aria-hidden />
                    </button>
                </div>
            </header>

            <div className="compras-catalog__toolbar compras-catalog__toolbar--search-only">
                <ComprasCatalogSearch
                    catalogTags={catalogTags}
                    onCatalogTagsChange={setCatalogTags}
                    searchText={word}
                    onSearchTextChange={setWord}
                    mentionGroups={mentionGroups}
                    inputRef={searchInputRef}
                    onMentionActiveChange={setMentionActive}
                    onNavigateResults={handleNavigateResults}
                    catalogKeyboardShortcutsRef={catalogKeyboardRef}
                    listId="producto-terminado-list"
                    placeholderNoTags="Busca por nombre o #id. Para filtrar escribe @"
                />
            </div>

            <div className="compras-catalog__list-head" aria-hidden="true">
                <span>Ítem</span>
                <span className="compras-catalog__head-price">Precio prom.</span>
                <span />
            </div>

            <div
                id="producto-terminado-list"
                className="compras-catalog__list"
                ref={listRef}
                role="listbox"
                aria-label="Lista de producto terminado"
            >
                {initialLoading ? (
                    <ComprasCatalogRowSkeleton rows={12} />
                ) : filtered.length === 0 ? (
                    <div className="compras-catalog__empty">
                        No hay ítems que coincidan con la búsqueda o los filtros.
                    </div>
                ) : (
                    <>
                        {visibleItems.map((pv) => (
                            <ItemProductoTerminado
                                key={pv.id}
                                pv={pv}
                                layout="row"
                                searchTokens={searchTokens}
                                lineasById={lineasById}
                                categoriasById={categoriasById}
                                isActive={pv.id === activeId}
                                rowRef={pv.id === activeId ? activeRowRef : undefined}
                                onOpenDetail={markDetailOpenedWithHistory}
                            />
                        ))}
                        {hasMore ? (
                            <div ref={sentinelRef} className="compras-catalog__sentinel" aria-hidden="true" />
                        ) : null}
                    </>
                )}
            </div>

            {layerProductoId ? (
                <ProductoTerminadoDetailLayer
                    key={layerProductoId}
                    ref={detailLayerRef}
                    productoId={layerProductoId}
                    originRect={detailOriginRectRef.current}
                    containerRef={columnRef}
                    portalTarget={detailPortalTarget}
                    scrollLockRef={scrollLockRef}
                    onRequestClose={requestCloseDetail}
                />
            ) : null}

            {params.get('w') === 'newProduct' ? <ModalNewProducto /> : null}
        </div>
    );
}
