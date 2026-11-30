import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { HiArrowDown, HiArrowUp } from 'react-icons/hi2';
import {
    ResponsiveContainer,
    LineChart,
    Line,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';
import MpQueryModalShell from './MpQueryModalShell';
import {
    formatCop,
    formatRelativePriceAge,
} from './mpPriceDisplayUtils';
import {
    chartPointsFromPriceHistory,
    latestPairVariationFromHistory,
} from './mpPriceHistoryUtils';

const formatChartDate = (tickItem) => {
    if (!tickItem) return '';
    const date = new Date(tickItem);
    if (Number.isNaN(date.getTime())) return tickItem;
    return date.toLocaleDateString('es-CO', { month: 'short', day: 'numeric' });
};

const formatChartDateLong = (tickItem) => {
    if (!tickItem) return '';
    const date = new Date(tickItem);
    if (Number.isNaN(date.getTime())) return tickItem;
    return date.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
};

const defaultHistoryUrl = (itemId, proveedorId) =>
    `/api/materia/get/prices/all/${itemId}/${proveedorId}`;

export default function MpProviderPriceHistoryModal({
    materiaId,
    proveedor,
    currentPriceRecord,
    initialHistory,
    onClose,
    historyUrl = defaultHistoryUrl,
}) {
    const [history, setHistory] = useState(initialHistory ?? null);
    const [loading, setLoading] = useState(!initialHistory);

    useEffect(() => {
        if (Array.isArray(initialHistory) && initialHistory.length) {
            setHistory(initialHistory);
            setLoading(false);
        }
    }, [initialHistory]);

    useEffect(() => {
        if (!materiaId || !proveedor?.id) return undefined;
        if (Array.isArray(initialHistory) && initialHistory.length) return undefined;

        let cancelled = false;
        setLoading(true);

        axios
            .get(historyUrl(materiaId, proveedor.id))
            .then((res) => {
                if (cancelled) return;
                setHistory(Array.isArray(res.data) ? res.data : []);
            })
            .catch(() => {
                if (!cancelled) setHistory([]);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [materiaId, proveedor?.id, initialHistory, historyUrl]);

    const chartData = useMemo(() => chartPointsFromPriceHistory(history || []), [history]);
    const variation = useMemo(
        () => latestPairVariationFromHistory(history || []),
        [history]
    );
    const relativeAge = formatRelativePriceAge(currentPriceRecord);
    const currentBase = currentPriceRecord?.descuentos ?? chartData[chartData.length - 1]?.precio;

    const titleId = 'mp-provider-price-history-title';

    return (
        <MpQueryModalShell
            titleId={titleId}
            panelClassName="mp-price-query-modal__panel mp-price-query-modal__panel--chart"
            onClose={onClose}
        >
            <header className="mp-add-provider-modal__header mp-price-query-modal__header">
                <h2 id={titleId} className="compras-catalog__heading">
                    {proveedor?.nombre || 'Proveedor'}
                </h2>
                <p className="compras-catalog__subtitle">
                    <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                        NIT {proveedor?.nit || '—'}
                    </span>
                </p>
                <div className="mp-price-query-modal__stats">
                    <div className="mp-price-query-modal__stat">
                        <span className="compras-catalog__results-hint">Precio actual</span>
                        <span className="mp-price-query-modal__stat-value">
                            {formatCop(currentBase)}
                        </span>
                    </div>
                    <div className="mp-price-query-modal__stat">
                        <span className="compras-catalog__results-hint">Variación</span>
                        {variation ? (
                            <span
                                className={`compras-catalog-row__variation compras-catalog-row__variation--${variation.direction}`}
                            >
                                {variation.direction === 'up' ? (
                                    <HiArrowUp aria-hidden />
                                ) : (
                                    <HiArrowDown aria-hidden />
                                )}
                                {Math.abs(variation.pct).toFixed(1)}%
                            </span>
                        ) : (
                            <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                —
                            </span>
                        )}
                    </div>
                    <div className="mp-price-query-modal__stat">
                        <span className="compras-catalog__results-hint">Actualización</span>
                        <span className="compras-catalog-row__detail">{relativeAge.label}</span>
                    </div>
                </div>
            </header>

            <div className="mp-add-provider-modal__body mp-price-query-modal__chart-body">
                {loading ? (
                    <p className="compras-catalog__results-hint mp-price-query-modal__loading">
                        Cargando historial…
                    </p>
                ) : chartData.length === 0 ? (
                    <p className="compras-catalog__empty">No hay precios registrados para este proveedor.</p>
                ) : (
                    <>
                        <ResponsiveContainer width="100%" height={280}>
                            <LineChart
                                data={chartData}
                                margin={{ top: 12, right: 8, left: 0, bottom: 4 }}
                            >
                                <defs>
                                    <linearGradient id="mpPriceHistoryGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#046290" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="#046290" stopOpacity={0.05} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                                <XAxis dataKey="createdAt" tickFormatter={formatChartDate} />
                                <YAxis
                                    tick={false}
                                    width={24}
                                    domain={[
                                        (dataMin) => dataMin * 0.95,
                                        (dataMax) => dataMax * 1.05,
                                    ]}
                                />
                                <Tooltip
                                    formatter={(value) => [formatCop(value), 'Precio']}
                                    labelFormatter={(label) => formatChartDateLong(label)}
                                    contentStyle={{
                                        background: '#fff',
                                        borderRadius: 8,
                                        border: '1px solid #eee',
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="precio"
                                    strokeWidth={0}
                                    fill="url(#mpPriceHistoryGradient)"
                                />
                                <Line
                                    type="monotone"
                                    dataKey="precio"
                                    stroke="#046290"
                                    strokeWidth={2.5}
                                    dot={{ r: 4, fill: '#fff', stroke: '#046290', strokeWidth: 2 }}
                                    activeDot={{ r: 6 }}
                                    name="Precio"
                                />
                            </LineChart>
                        </ResponsiveContainer>
                        {chartData.length === 1 ? (
                            <p className="compras-catalog__results-hint mp-price-query-modal__single-hint">
                                Solo hay un precio registrado
                            </p>
                        ) : null}
                    </>
                )}
            </div>
        </MpQueryModalShell>
    );
}
