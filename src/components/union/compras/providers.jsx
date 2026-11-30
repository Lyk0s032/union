import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AiOutlinePlus } from 'react-icons/ai';
import { HiOutlineChevronRight } from 'react-icons/hi2';
import ModalNewProvider from './modal/provider';
import ModalUpdateProvider from './modal/updateProvider';
import ProveedorDetailLayer from './proveedor/ProveedorDetailLayer';
import ComprasCatalogSearch from './ComprasCatalogSearch';
import ComprasCatalogRowSkeleton from './utils/ComprasCatalogRowSkeleton';
import ItemProveedorCatalog from './itemProveedorCatalog';
import { useProgressiveList } from './utils/useProgressiveList';
import { filterProvidersList } from './utils/filterProviders';
import { tokenizeSearchQuery } from './utils/searchMateriaPrima.jsx';
import * as actions from '../../store/action/action';

function ExcelIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="3" width="18" height="18" rx="2" fill="#217346" />
            <path
                d="M7 7h4.2l1.8 2.6L15 7H19v10H7V7z"
                fill="#fff"
                fillOpacity="0.95"
            />
            <path
                d="M9.2 9.5L11 12.2 9.2 14.8H10.6L11.7 12.9 12.8 14.8H14.2L12.4 12.2 14.2 9.5H12.8L11.7 11.4 10.6 9.5H9.2z"
                fill="#217346"
            />
        </svg>
    );
}

const EMPTY_MENTION_GROUPS = [];

export default function Providers() {
    const [params, setParams] = useSearchParams();
    const dispatch = useDispatch();

    const searchInputRef = useRef(null);
    const catalogKeyboardRef = useRef({
        hasModalOpen: false,
        onNavigateResults: null,
    });
    const activeRowRef = useRef(null);
    const catalogRef = useRef(null);
    const detailLayerRef = useRef(null);
    const detailCloseInProgressRef = useRef(false);
    /** Evita que el efecto vuelva a montar el layer si ?provider= sigue un instante en la URL tras cerrar. */
    const providerDetailClosingRef = useRef(false);
    const columnRef = useRef(null);
    const scrollLockRef = useRef(null);
    const [detailPortalTarget, setDetailPortalTarget] = useState(null);
    const [layerProviderId, setLayerProviderId] = useState(null);
    const prov = useSelector((store) => store.provider);
    const { providers, loadingProviders } = prov;

    const usuario = useSelector((store) => store.usuario);
    const { user: usuarioLogin } = usuario;

    const [word, setWord] = useState('');
    const [activeIndex, setActiveIndex] = useState(-1);
    const [mentionActive, setMentionActive] = useState(false);
    const [copyToast, setCopyToast] = useState(null);
    const copyToastTimerRef = useRef(null);

    const showCopyToast = useCallback((message) => {
        if (!message) return;
        if (copyToastTimerRef.current) {
            window.clearTimeout(copyToastTimerRef.current);
        }
        setCopyToast(message);
        copyToastTimerRef.current = window.setTimeout(() => {
            setCopyToast(null);
            copyToastTimerRef.current = null;
        }, 2200);
    }, []);

    useEffect(
        () => () => {
            if (copyToastTimerRef.current) {
                window.clearTimeout(copyToastTimerRef.current);
            }
        },
        []
    );

    const tab = params.get('pvTab') === 'analisis' ? 'analisis' : 'lista';

    const userFirstName = useMemo(() => {
        const raw = usuarioLogin?.user?.name;
        if (!raw || typeof raw !== 'string') return null;
        const first = raw.trim().split(/\s+/)[0];
        return first || null;
    }, [usuarioLogin]);

    const subtitleText = useMemo(() => {
        const base =
            'Crea, edita o gestiona tus proveedores desde aquí';
        return userFirstName ? `${base}, ${userFirstName}` : `${base}.`;
    }, [userFirstName]);

    const searchTokens = useMemo(() => tokenizeSearchQuery(word), [word]);

    const filtered = useMemo(
        () => filterProvidersList(providers, { word }),
        [providers, word]
    );

    const initialLoading = loadingProviders || !providers || providers === 404;
    const { listRef, sentinelRef, visibleItems, hasMore, ensureIndexVisible } = useProgressiveList(
        filtered,
        {
            enabled: tab === 'lista' && !initialLoading,
        }
    );

    const totalCount = Array.isArray(providers) && providers !== 404 ? providers.length : 0;
    const activeId =
        activeIndex >= 0 && activeIndex < filtered.length ? filtered[activeIndex].id : null;

    useEffect(() => {
        setActiveIndex(-1);
    }, [word, tab]);

    useEffect(() => {
        if (activeIndex < 0) return;
        ensureIndexVisible(activeIndex);
        activeRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, [activeIndex, ensureIndexVisible]);

    useEffect(() => {
        if (providers) {
            dispatch(actions.axiosToGetProviders(false));
        } else {
            dispatch(actions.axiosToGetProviders(true));
        }
    }, [dispatch, providers]);

    const finishDetailClose = useCallback(() => {
        setLayerProviderId(null);
    }, []);

    const requestCloseDetail = useCallback(() => {
        if (detailCloseInProgressRef.current) return;
        if (!layerProviderId && !params.get('provider')) return;
        if (detailLayerRef.current?.isClosing?.()) return;

        detailCloseInProgressRef.current = true;
        providerDetailClosingRef.current = true;
        void (async () => {
            try {
                await detailLayerRef.current?.animateClose?.();
                /** Quitar el layer antes de limpiar la URL: si ?provider= desaparece primero,
                 * el efecto de sync interpreta "cierre externo" y dispara otra animateClose. */
                finishDetailClose();
                const next = new URLSearchParams(params);
                if (next.get('provider')) {
                    next.delete('provider');
                    next.delete('prima');
                    next.delete('producto');
                    next.delete('graph');
                    setParams(next, { replace: true });
                }
            } finally {
                detailCloseInProgressRef.current = false;
            }
        })();
    }, [layerProviderId, params, setParams, finishDetailClose]);

    const providerParam = params.get('provider');

    useEffect(() => {
        if (!providerParam) {
            providerDetailClosingRef.current = false;
        }
    }, [providerParam]);

    useEffect(() => {
        if (providerParam) {
            if (detailCloseInProgressRef.current) return;
            if (providerDetailClosingRef.current) return;
            const id = String(providerParam);
            setLayerProviderId((prev) => (prev === id ? prev : id));
            return;
        }

        if (!layerProviderId) return;
        if (detailCloseInProgressRef.current) return;

        const layer = detailLayerRef.current;
        if (!layer || layer.isClosing?.()) return;

        detailCloseInProgressRef.current = true;
        if (typeof layer.animateClose !== 'function') {
            finishDetailClose();
            detailCloseInProgressRef.current = false;
            return;
        }
        layer
            .animateClose()
            .then(() => {
                finishDetailClose();
            })
            .finally(() => {
                detailCloseInProgressRef.current = false;
            });
    }, [providerParam, layerProviderId, finishDetailClose]);

    useLayoutEffect(() => {
        const column = catalogRef.current?.closest('.ProduccionUX') ?? null;
        columnRef.current = column;
        scrollLockRef.current = column;
        setDetailPortalTarget((prev) => (prev === column ? prev : column));
    });

    const handleNavigateResults = useCallback(
        (e) => {
            if (mentionActive || tab !== 'lista' || !filtered.length) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (prev <= 0 ? -1 : prev - 1));
            } else if (e.key === 'Enter') {
                if (activeIndex >= 0 && filtered[activeIndex]) {
                    e.preventDefault();
                    const next = new URLSearchParams(params);
                    next.set('provider', String(filtered[activeIndex].id));
                    setParams(next);
                }
            }
        },
        [mentionActive, tab, filtered, activeIndex, params, setParams]
    );

    catalogKeyboardRef.current.hasModalOpen = Boolean(params.get('w') || layerProviderId);
    catalogKeyboardRef.current.onNavigateResults = handleNavigateResults;

    useEffect(() => {
        const onDocKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (document.activeElement === searchInputRef.current) return;
            if (params.get('provider') || layerProviderId) return;
            setActiveIndex(-1);
        };
        document.addEventListener('keydown', onDocKeyDown, true);
        return () => document.removeEventListener('keydown', onDocKeyDown, true);
    }, [params, layerProviderId]);

    const handleExportarCsv = () => {
        if (!Array.isArray(providers) || !providers.length) return;
        const source = filtered.length ? filtered : providers;
        const encabezados = [
            'Nombre',
            'Teléfono',
            'Tipo',
            'Correo',
            'NIT',
            'Ciudad',
            'Departamento',
            'País',
        ];
        const escape = (v) => {
            const s = String(v ?? '').replace(/"/g, '""');
            return `"${s}"`;
        };
        const typeLabel = (t) => {
            if (t === 'MP') return 'Materia prima';
            if (t === 'Comercial') return 'Producto terminado';
            return t ?? '';
        };
        const tel = (p) => [p.phone, p.fijo].find((x) => x != null && String(x).trim() !== '') ?? '';
        const filas = source.map((p) =>
            [
                escape(p.nombre),
                escape(tel(p)),
                escape(typeLabel(p.type)),
                escape(p.email),
                escape(p.nit),
                escape(p.ciudad),
                escape(p.departamento),
                escape(p.pais),
            ].join(',')
        );
        const csvContent = `\uFEFFsep=,\n${encabezados.join(',')}\n${filas.join('\n')}`;
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'proveedores.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const setTab = (next) => {
        const nextParams = new URLSearchParams(params);
        if (next === 'analisis') {
            nextParams.set('pvTab', 'analisis');
        } else {
            nextParams.delete('pvTab');
        }
        setParams(nextParams, { replace: true });
    };

    return (
        <div
            ref={catalogRef}
            className={`compras-catalog compras-catalog--flat compras-catalog--mp compras-catalog--providers${
                layerProviderId ? ' compras-catalog--detail-open' : ''
            }`}
        >
                <div className="compras-catalog__providers-nav">
                    <div className="compras-catalog__providers-nav-center">
                        <div className="compras-catalog__tabs" role="tablist" aria-label="Sección de proveedores">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={tab === 'lista'}
                                className={`compras-catalog__tab${tab === 'lista' ? ' is-active' : ''}`}
                                onClick={() => setTab('lista')}
                            >
                                Lista
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={tab === 'analisis'}
                                className={`compras-catalog__tab${tab === 'analisis' ? ' is-active' : ''}`}
                                onClick={() => setTab('analisis')}
                            >
                                Análisis de proveedores
                            </button>
                        </div>
                    </div>
                </div>
            {tab === 'lista' ? (
                <>
                    <header className="compras-catalog__header compras-catalog__header--welcome compras-catalog__header--providers-hero">
                        <div className="compras-catalog__header-copy">
                            <h1 className="compras-catalog__heading">Mis proveedores</h1>
                            <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-tagline">
                                {initialLoading ? 'Cargando…' : subtitleText}
                            </p>
                            <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-count">
                                {initialLoading ? (
                                    '…'
                                ) : (
                                    <span className="compras-catalog__subtitle-row">
                                        <span>
                                            {totalCount.toLocaleString('es-CO')} proveedores en total
                                        </span>
                                        <HiOutlineChevronRight
                                            className="compras-catalog__subtitle-sep"
                                            aria-hidden
                                        />
                                        <span>
                                            Mostrando {visibleItems.length.toLocaleString('es-CO')} de{' '}
                                            {filtered.length.toLocaleString('es-CO')}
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
                                className="compras-catalog__btn compras-catalog__btn--providers-csv-export"
                                onClick={handleExportarCsv}
                                disabled={initialLoading || !totalCount}
                            >
                                <ExcelIcon />
                                <span>Exportar lista CSV</span>
                            </button>
                            <button
                                type="button"
                                className="compras-catalog__btn compras-catalog__btn--primary compras-catalog__btn--icon"
                                title="Nuevo proveedor"
                                aria-label="Nuevo proveedor"
                                onClick={() => {
                                    const next = new URLSearchParams(params);
                                    next.set('w', 'newProvider');
                                    setParams(next);
                                }}
                            >
                                <AiOutlinePlus className="compras-catalog__btn-icon" aria-hidden />
                            </button>
                        </div>
                    </header>

                    <div className="compras-catalog__toolbar compras-catalog__toolbar--search-only compras-catalog__toolbar--providers-toolbar">
                        <ComprasCatalogSearch
                            catalogTags={[]}
                            onCatalogTagsChange={() => {}}
                            searchText={word}
                            onSearchTextChange={setWord}
                            mentionGroups={EMPTY_MENTION_GROUPS}
                            inputRef={searchInputRef}
                            onMentionActiveChange={setMentionActive}
                            onNavigateResults={handleNavigateResults}
                            catalogKeyboardShortcutsRef={catalogKeyboardRef}
                            listId="proveedores-list"
                            placeholderNoTags="Encuentra tus proveedores"
                        />
                    </div>

                    <div
                        id="proveedores-list"
                        className="compras-catalog__list"
                        ref={listRef}
                        role="listbox"
                        aria-label="Lista de proveedores"
                    >
                        {initialLoading ? (
                            <ComprasCatalogRowSkeleton rows={10} />
                        ) : filtered.length === 0 ? (
                            <div className="compras-catalog__empty">
                                No hay proveedores que coincidan con la búsqueda.
                            </div>
                        ) : (
                            <>
                                {visibleItems.map((pv) => (
                                    <ItemProveedorCatalog
                                        key={pv.id}
                                        pv={pv}
                                        searchTokens={searchTokens}
                                        isActive={pv.id === activeId}
                                        rowRef={pv.id === activeId ? activeRowRef : undefined}
                                        onCopyFeedback={showCopyToast}
                                    />
                                ))}
                                {hasMore ? (
                                    <div
                                        ref={sentinelRef}
                                        className="compras-catalog__sentinel"
                                        aria-hidden="true"
                                    />
                                ) : null}
                            </>
                        )}
                    </div>
                </>
            ) : (
                <section
                    className="compras-catalog__analisis-placeholder"
                    aria-labelledby="proveedores-analisis-title"
                >
                    <h2 id="proveedores-analisis-title" className="compras-catalog__heading">
                        Análisis de proveedores
                    </h2>
                    <p className="compras-catalog__subtitle">
                        Pronto podrás ver indicadores y comparativas de tus proveedores aquí.
                    </p>
                </section>
            )}

            {layerProviderId ? (
                <ProveedorDetailLayer
                    key={layerProviderId}
                    ref={detailLayerRef}
                    providerId={layerProviderId}
                    containerRef={columnRef}
                    portalTarget={detailPortalTarget}
                    scrollLockRef={scrollLockRef}
                    onRequestClose={requestCloseDetail}
                />
            ) : null}
            {params.get('w') === 'newProvider' ? <ModalNewProvider /> : null}
            {params.get('w') === 'updateProvider' ? <ModalUpdateProvider /> : null}

            <div
                className={`compras-catalog__copy-toast${copyToast ? ' is-visible' : ''}`}
                role="status"
                aria-live="polite"
                aria-atomic="true"
            >
                {copyToast ?? ''}
            </div>
        </div>
    );
}
