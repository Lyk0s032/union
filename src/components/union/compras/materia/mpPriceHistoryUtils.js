import axios from 'axios';
import { getPrecioBaseSinIva } from '../utils/proveedorPriceUtils';
import { getPriceRecordDate } from './mpPriceDisplayUtils';

function numericFromRecord(record) {
    return getPrecioBaseSinIva(record);
}

export function latestPairVariationFromHistory(history) {
    if (!history?.length || history.length < 2) return null;

    const sorted = [...history].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const latest = sorted[0];
    const previous = sorted[1];
    const currentBase = numericFromRecord(latest);
    const previousBase = numericFromRecord(previous);

    if (!previousBase || previousBase <= 0) return null;

    const pct = ((currentBase - previousBase) / previousBase) * 100;
    if (!Number.isFinite(pct) || Math.abs(pct) < 0.01) return null;

    return {
        pct,
        direction: pct > 0 ? 'up' : 'down',
    };
}

/** Puntos para gráfica: un registro por cambio, orden cronológico ascendente. */
export function chartPointsFromPriceHistory(history) {
    if (!history?.length) return [];

    return [...history]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .map((item) => ({
            ...item,
            precio: numericFromRecord(item),
            createdAt: item.createdAt,
        }));
}

/**
 * Filas de cambios (todos los proveedores), más reciente primero.
 * @param {Record<string, Array>} historyByProveedor
 * @param {Record<string, { nombre: string, nit?: string }>} providerById
 */
export function buildMergedPriceChangeRows(historyByProveedor, providerById = {}) {
    const rows = [];

    Object.entries(historyByProveedor || {}).forEach(([proveedorId, history]) => {
        if (!Array.isArray(history) || !history.length) return;

        const sorted = [...history].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const provider = providerById[proveedorId] || {};

        sorted.forEach((record, index) => {
            const precioNuevo = numericFromRecord(record);
            const prevRecord = sorted[index + 1];
            const precioAnterior = prevRecord ? numericFromRecord(prevRecord) : null;

            let variation = null;
            if (precioAnterior != null && precioAnterior > 0) {
                const pct = ((precioNuevo - precioAnterior) / precioAnterior) * 100;
                if (Number.isFinite(pct) && Math.abs(pct) >= 0.01) {
                    variation = {
                        pct,
                        direction: pct > 0 ? 'up' : 'down',
                    };
                }
            }

            rows.push({
                key: `${proveedorId}-${record.id ?? index}`,
                date: getPriceRecordDate(record) || new Date(record.createdAt),
                dateIso: record.createdAt,
                proveedorId,
                proveedorNombre: provider.nombre || `Proveedor ${proveedorId}`,
                proveedorNit: provider.nit,
                precioAnterior,
                precioNuevo,
                variation,
            });
        });
    });

    return rows.sort((a, b) => {
        const ta = a.date instanceof Date ? a.date.getTime() : 0;
        const tb = b.date instanceof Date ? b.date.getTime() : 0;
        return tb - ta;
    });
}

export async function fetchAllProviderPriceHistories(itemId, prices, options = {}) {
    const buildUrl =
        typeof options.historyUrl === 'function'
            ? options.historyUrl
            : (mId, pId) => `/api/materia/get/prices/all/${mId}/${pId}`;

    if (!itemId || !prices?.length) {
        return { historyByProveedor: {}, providerById: {} };
    }

    const results = await Promise.all(
        prices.map((p) => {
            const proveedorId = p.proveedor?.id;
            if (!proveedorId) {
                return Promise.resolve({
                    proveedorId: null,
                    history: [],
                    proveedor: p.proveedor,
                });
            }
            return axios
                .get(buildUrl(itemId, proveedorId))
                .then((res) => ({
                    proveedorId,
                    history: Array.isArray(res.data) ? res.data : [],
                    proveedor: p.proveedor,
                }))
                .catch(() => ({
                    proveedorId,
                    history: [],
                    proveedor: p.proveedor,
                }));
        })
    );

    const historyByProveedor = {};
    const providerById = {};

    results.forEach(({ proveedorId, history, proveedor }) => {
        if (!proveedorId) return;
        historyByProveedor[proveedorId] = history;
        providerById[proveedorId] = {
            nombre: proveedor?.nombre,
            nit: proveedor?.nit,
        };
    });

    return { historyByProveedor, providerById };
}
