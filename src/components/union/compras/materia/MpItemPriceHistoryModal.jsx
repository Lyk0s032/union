import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HiArrowDown, HiArrowUp } from 'react-icons/hi2';
import MpQueryModalShell from './MpQueryModalShell';
import { formatCop } from './mpPriceDisplayUtils';
import {
    buildMergedPriceChangeRows,
    fetchAllProviderPriceHistories,
} from './mpPriceHistoryUtils';

const BATCH_SIZE = 40;
const SKELETON_ROWS = 8;

function formatRowDate(date) {
    if (!date) return '—';
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function HistorySkeletonRows() {
    return (
        <div className="mp-price-history-table__body">
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
                <div
                    key={i}
                    className="mp-price-history-table__row mp-price-history-table__row--skeleton"
                    aria-hidden
                >
                    <span className="compras-catalog-skeleton mp-price-history-table__sk" />
                    <span className="compras-catalog-skeleton mp-price-history-table__sk mp-price-history-table__sk--wide" />
                    <span className="compras-catalog-skeleton mp-price-history-table__sk" />
                    <span className="compras-catalog-skeleton mp-price-history-table__sk" />
                    <span className="compras-catalog-skeleton mp-price-history-table__sk mp-price-history-table__sk--short" />
                </div>
            ))}
        </div>
    );
}

const defaultHistoryUrl = (itemId, proveedorId) =>
    `/api/materia/get/prices/all/${itemId}/${proveedorId}`;

export default function MpItemPriceHistoryModal({
    itemName,
    materiaId,
    prices,
    onClose,
    historyUrl = defaultHistoryUrl,
}) {
    const [loading, setLoading] = useState(true);
    const [rows, setRows] = useState([]);
    const [providerFilter, setProviderFilter] = useState('');
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
    const loadMoreRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setRows([]);
        setVisibleCount(BATCH_SIZE);

        fetchAllProviderPriceHistories(materiaId, prices, { historyUrl }).then(
            ({ historyByProveedor, providerById }) => {
                if (cancelled) return;
                const merged = buildMergedPriceChangeRows(historyByProveedor, providerById);
                setRows(merged);
                setLoading(false);
            }
        );

        return () => {
            cancelled = true;
        };
    }, [materiaId, prices, historyUrl]);

    const filteredRows = useMemo(() => {
        const q = providerFilter.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter((r) => {
            const name = (r.proveedorNombre || '').toLowerCase();
            const nit = (r.proveedorNit || '').toLowerCase();
            return name.includes(q) || nit.includes(q);
        });
    }, [rows, providerFilter]);

    useEffect(() => {
        setVisibleCount(BATCH_SIZE);
    }, [providerFilter, rows.length]);

    const visibleRows = filteredRows.slice(0, visibleCount);
    const hasMore = visibleCount < filteredRows.length;

    const loadMore = useCallback(() => {
        setVisibleCount((c) => Math.min(c + BATCH_SIZE, filteredRows.length));
    }, [filteredRows.length]);

    useEffect(() => {
        if (loading || !hasMore) return undefined;
        const node = loadMoreRef.current;
        if (!node) return undefined;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) loadMore();
            },
            { root: null, rootMargin: '120px', threshold: 0 }
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [loading, hasMore, loadMore, visibleRows.length]);

    const titleId = 'mp-item-price-history-title';
    const totalChanges = rows.length;

    return (
        <MpQueryModalShell
            titleId={titleId}
            panelClassName="mp-price-query-modal__panel mp-price-query-modal__panel--history"
            onClose={onClose}
        >
            <header className="mp-add-provider-modal__header mp-price-query-modal__header">
                <h2 id={titleId} className="compras-catalog__heading">
                    {itemName || 'Ítem'}
                </h2>
                <p className="compras-catalog__subtitle">
                    {loading
                        ? 'Cargando cambios…'
                        : `${totalChanges} cambio${totalChanges === 1 ? '' : 's'} registrado${
                              totalChanges === 1 ? '' : 's'
                          }`}
                </p>
            </header>

            <div className="mp-add-provider-modal__body mp-price-query-modal__history-body">
                <div className="compras-catalog-search mp-price-query-modal__search">
                    <div className="compras-catalog-search__field">
                        <input
                            type="search"
                            className="compras-catalog-search__input"
                            placeholder="Filtrar por proveedor…"
                            value={providerFilter}
                            onChange={(e) => setProviderFilter(e.target.value)}
                            autoComplete="off"
                            spellCheck={false}
                            disabled={loading}
                        />
                    </div>
                </div>

                <div className="mp-price-history-table" role="table" aria-busy={loading}>
                    <div className="mp-price-history-table__head" role="rowgroup">
                        <div className="mp-price-history-table__row mp-price-history-table__row--head" role="row">
                            <span role="columnheader">Fecha</span>
                            <span role="columnheader">Proveedor</span>
                            <span role="columnheader">Anterior</span>
                            <span role="columnheader">Nuevo</span>
                            <span role="columnheader">Variación</span>
                        </div>
                    </div>
                    {loading ? (
                        <HistorySkeletonRows />
                    ) : filteredRows.length === 0 ? (
                        <p className="compras-catalog__empty">
                            {rows.length === 0
                                ? 'No hay cambios de precio registrados.'
                                : 'Ningún proveedor coincide con la búsqueda.'}
                        </p>
                    ) : (
                        <div className="mp-price-history-table__body" role="rowgroup">
                            {visibleRows.map((row) => (
                                <div
                                    key={row.key}
                                    className="mp-price-history-table__row"
                                    role="row"
                                >
                                    <span role="cell">{formatRowDate(row.date)}</span>
                                    <span role="cell" className="mp-price-history-table__provider">
                                        <span className="compras-catalog-row__name">
                                            {row.proveedorNombre}
                                        </span>
                                        {row.proveedorNit ? (
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                                NIT {row.proveedorNit}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span role="cell" className="mp-price-history-table__num">
                                        {row.precioAnterior != null
                                            ? formatCop(row.precioAnterior)
                                            : '—'}
                                    </span>
                                    <span role="cell" className="mp-price-history-table__num">
                                        {formatCop(row.precioNuevo)}
                                    </span>
                                    <span role="cell">
                                        {row.variation ? (
                                            <span
                                                className={`compras-catalog-row__variation compras-catalog-row__variation--${row.variation.direction}`}
                                            >
                                                {row.variation.direction === 'up' ? (
                                                    <HiArrowUp aria-hidden />
                                                ) : (
                                                    <HiArrowDown aria-hidden />
                                                )}
                                                {Math.abs(row.variation.pct).toFixed(1)}%
                                            </span>
                                        ) : (
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                                —
                                            </span>
                                        )}
                                    </span>
                                </div>
                            ))}
                            {hasMore ? (
                                <div
                                    ref={loadMoreRef}
                                    className="mp-price-history-table__load-more"
                                    aria-hidden
                                />
                            ) : null}
                        </div>
                    )}
                </div>
            </div>
        </MpQueryModalShell>
    );
}
