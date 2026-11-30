import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useNavigate, useSearchParams } from "react-router-dom";

import ModalNewMp from "./modal/mp";

import ModaUpdateMp from "./modal/updateMp";

import MateriaPrimaDetailLayer from "./materia/MateriaPrimaDetailLayer";

import { useDispatch, useSelector } from "react-redux";

import * as actions from './../../store/action/action';

import ItemMP from "./itemMp";

import ComprasCatalogRowSkeleton from "./utils/ComprasCatalogRowSkeleton";

import {

    filterMateriaPrimaList,

    tokenizeSearchQuery,

    formatSentenceCase,

} from "./utils/filterMateriaPrima";

import { useProgressiveList } from "./utils/useProgressiveList";

import { AiOutlinePlus } from "react-icons/ai";
import { HiOutlineChevronRight } from "react-icons/hi2";

import MateriaPrimaCatalogSearch from "./MateriaPrimaCatalogSearch";



function ExcelIcon() {

    return (

        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">

            <rect x="3" y="3" width="18" height="18" rx="2" fill="#217346" />

            <path

                d="M7 7h4.2l1.8 2.6L15 7H19v10H7V7z"

                fill="#fff"

                fillOpacity="0.95"

            />

            <path d="M9.2 9.5L11 12.2 9.2 14.8H10.6L11.7 12.9 12.8 14.8H14.2L12.4 12.2 14.2 9.5H12.8L11.7 11.4 10.6 9.5H9.2z" fill="#217346" />

        </svg>

    );

}



export default function MateriaPrima(){

    const [params, setParams] = useSearchParams();

    const searchInputRef = useRef(null);

    const catalogKeyboardRef = useRef({
        hasModalOpen: false,
        onNavigateResults: null,
    });

    const activeRowRef = useRef(null);

    const catalogRef = useRef(null);

    const detailLayerRef = useRef(null);

    /** Evita reabrir el detalle mientras la URL aún tiene ?prima= durante el cierre. */
    const detailCloseInProgressRef = useRef(false);

    /** true si el detalle se abrió con push en el historial (lista → ítem). */
    const mpDetailHistoryPushRef = useRef(false);

    const navigate = useNavigate();

    const detailOriginRectRef = useRef(null);

    const scrollLockRef = useRef(null);

    const columnRef = useRef(null);

    const [detailPortalTarget, setDetailPortalTarget] = useState(null);

    const [layerPrimaId, setLayerPrimaId] = useState(null);



    const dispatch = useDispatch();

    const pm = useSelector(store => store.prima); 

    const { primas, loadingPrimas } = pm;



    const system = useSelector(store => store.system); 

    const { lineas } = system;



    const [word, setWord] = useState('');

    const [lineTags, setLineTags] = useState([]);

    const [activeIndex, setActiveIndex] = useState(-1);

    const [mentionActive, setMentionActive] = useState(false);



    const lineasMp = useMemo(

        () => lineas?.filter((c) => c.type === 'MP') || [],

        [lineas]

    );



    const lineasById = useMemo(() => {

        const map = new Map();

        lineasMp.forEach((l) => map.set(String(l.id), l));

        return map;

    }, [lineasMp]);



    const lineOptions = useMemo(

        () => lineasMp.map((l) => ({

            id: String(l.id),

            label: formatSentenceCase(l.name),

        })),

        [lineasMp]

    );



    const searchTokens = useMemo(() => tokenizeSearchQuery(word), [word]);



    const filtered = useMemo(

        () =>

            filterMateriaPrimaList(primas, {

                word,

                lineTags,

                lineasById,

            }),

        [primas, word, lineTags, lineasById]

    );



    const initialLoading = loadingPrimas || !primas || primas === 404;

    const { listRef, sentinelRef, visibleItems, hasMore, ensureIndexVisible } = useProgressiveList(filtered, {

        enabled: !initialLoading,

    });



    const totalCount = Array.isArray(primas) && primas !== 404 ? primas.length : 0;

    const activeId = activeIndex >= 0 && activeIndex < filtered.length ? filtered[activeIndex].id : null;



    useEffect(() => {

        setActiveIndex(-1);

    }, [word, lineTags]);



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
        const target = list.querySelector('.compras-catalog-row:hover')
            || list.querySelector('.compras-catalog-row:focus-within');
        if (target) {
            detailOriginRectRef.current = target.getBoundingClientRect();
        }
    };

    const finishDetailClose = useCallback(() => {
        setLayerPrimaId(null);
    }, []);

    const clearPrimaSearchParams = useCallback(() => {
        const next = new URLSearchParams(params);
        if (!next.get('prima')) return false;
        next.delete('prima');
        next.delete('graph');
        next.delete('materia');
        if (next.get('u') === 'now') next.delete('u');
        setParams(next, { replace: true });
        return true;
    }, [params, setParams]);

    const markDetailOpenedWithHistory = useCallback(() => {
        mpDetailHistoryPushRef.current = true;
    }, []);

    const requestCloseDetail = useCallback(() => {
        if (detailCloseInProgressRef.current) return;
        if (!layerPrimaId && !params.get('prima')) return;
        if (detailLayerRef.current?.isClosing?.()) return;

        if (mpDetailHistoryPushRef.current) {
            mpDetailHistoryPushRef.current = false;
            navigate(-1);
            return;
        }

        detailCloseInProgressRef.current = true;
        void (async () => {
            try {
                await detailLayerRef.current?.animateClose?.();
                clearPrimaSearchParams();
                finishDetailClose();
            } finally {
                detailCloseInProgressRef.current = false;
            }
        })();
    }, [layerPrimaId, params, navigate, clearPrimaSearchParams, finishDetailClose]);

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

    const primaParam = params.get('prima');

    useEffect(() => {
        if (primaParam) {
            if (detailCloseInProgressRef.current) return;
            const id = String(primaParam);
            setLayerPrimaId((prev) => (prev === id ? prev : id));
            return;
        }

        if (!layerPrimaId) return;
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
    }, [primaParam, layerPrimaId, finishDetailClose]);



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

                    params.set('prima', filtered[activeIndex].id);

                    setParams(params);

                }

            }

        },

        [mentionActive, filtered, activeIndex, params, setParams, markDetailOpenedWithHistory]

    );

    catalogKeyboardRef.current.hasModalOpen =
        params.get('w') === 'newMp' || params.get('w') === 'updateMp';

    catalogKeyboardRef.current.onNavigateResults = handleNavigateResults;

    useEffect(() => {

        const onDocKeyDown = (e) => {

            if (e.key !== 'Escape') return;

            // Dejar que el input del buscador gestione Escape (quitar foco)
            if (document.activeElement === searchInputRef.current) return;

            if (primaParam) {

                e.preventDefault();

                requestCloseDetail();

                return;

            }

            setActiveIndex(-1);

        };

        document.addEventListener('keydown', onDocKeyDown, true);

        return () => document.removeEventListener('keydown', onDocKeyDown, true);

    }, [primaParam, requestCloseDetail]);



    const handleExportarExcel = () => {

        if (!Array.isArray(primas) || !primas.length) return;



        const source = filtered.length ? filtered : primas;

        const encabezados = ['Código', 'Nombre', 'Descripción', 'Medida', 'Unidad'];



        const filas = source.map((materia) =>

            [

                materia.id,

                materia.item.replace(/,/g, ''),

                materia.description.replace(/,/g, ''),

                materia.medida,

                materia.unidad,

            ].join(',')

        );



        const encabezadosCSV = encabezados.join(',');

        const filasCSV = filas.join('\n');

        const csvContent = '\uFEFF' + 'sep=,\n' + encabezadosCSV + '\n' + filasCSV;



        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

        const link = document.createElement("a");

        const url = URL.createObjectURL(blob);



        link.setAttribute("href", url);

        link.setAttribute("download", "materia_prima.csv");

        document.body.appendChild(link);

        link.click();

        document.body.removeChild(link);

        URL.revokeObjectURL(url);

    };



    useEffect(() => {

        if(primas){

            dispatch(actions.axiosToGetPrimas(false)); 

        }else{

            dispatch(actions.axiosToGetPrimas(true)); 

        }

    }, []);



    return (

        <div
            ref={catalogRef}
            className={`compras-catalog compras-catalog--flat compras-catalog--mp${
                layerPrimaId ? ' compras-catalog--detail-open' : ''
            }`}
        >

            <header className="compras-catalog__header compras-catalog__header--welcome">

                <div className="compras-catalog__header-copy">

                    <h1 className="compras-catalog__heading">Materia prima</h1>

                    <p className="compras-catalog__subtitle">
                        {initialLoading ? (
                            'Cargando catálogo…'
                        ) : (
                            <span className="compras-catalog__subtitle-row">
                                <span>
                                    {totalCount.toLocaleString('es-CO')} ítems en el sistema
                                </span>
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

                        <span>Exportar CSV</span>

                    </button>

                    <button

                        type="button"

                        className="compras-catalog__btn compras-catalog__btn--primary compras-catalog__btn--icon"

                        title="Nueva materia prima"

                        aria-label="Nueva materia prima"

                        onClick={() => {

                            params.set('w', 'newMp');

                            setParams(params);

                        }}

                    >

                        <AiOutlinePlus className="compras-catalog__btn-icon" aria-hidden />

                    </button>

                </div>

            </header>



            <div className="compras-catalog__toolbar compras-catalog__toolbar--search-only">

                <MateriaPrimaCatalogSearch

                    lineTags={lineTags}

                    onLineTagsChange={setLineTags}

                    searchText={word}

                    onSearchTextChange={setWord}

                    lineOptions={lineOptions}

                    inputRef={searchInputRef}

                    onMentionActiveChange={setMentionActive}

                    onNavigateResults={handleNavigateResults}

                    catalogKeyboardShortcutsRef={catalogKeyboardRef}

                />

            </div>



            <div className="compras-catalog__list-head" aria-hidden="true">

                <span>Ítem</span>

                <span className="compras-catalog__head-price">Precio prom.</span>

                <span />

            </div>



            <div

                id="materia-prima-list"

                className="compras-catalog__list"

                ref={listRef}

                role="listbox"

                aria-label="Lista de materia prima"

            >

                {initialLoading ? (

                    <ComprasCatalogRowSkeleton rows={12} />

                ) : filtered.length === 0 ? (

                    <div className="compras-catalog__empty">

                        No hay ítems que coincidan con la búsqueda o los filtros de línea.

                    </div>

                ) : (

                    <>

                        {visibleItems.map((pv) => (

                            <ItemMP

                                key={pv.id}

                                pv={pv}

                                layout="row"

                                searchTokens={searchTokens}

                                lineasById={lineasById}

                                isActive={pv.id === activeId}

                                rowRef={pv.id === activeId ? activeRowRef : undefined}

                                onOpenDetail={markDetailOpenedWithHistory}

                            />

                        ))}

                        {hasMore ? <div ref={sentinelRef} className="compras-catalog__sentinel" aria-hidden="true" /> : null}

                    </>

                )}

            </div>



            {layerPrimaId ? (
                <MateriaPrimaDetailLayer
                    key={layerPrimaId}
                    ref={detailLayerRef}
                    primaId={layerPrimaId}
                    originRect={detailOriginRectRef.current}
                    containerRef={columnRef}
                    portalTarget={detailPortalTarget}
                    scrollLockRef={scrollLockRef}
                    onRequestClose={requestCloseDetail}
                />
            ) : null}



            {params.get('w') === 'newMp' ? <ModalNewMp /> : null}

            {params.get('w') === 'updateMp' ? <ModaUpdateMp /> : null}

        </div>

    );

}

