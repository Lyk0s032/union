import { getPrecioBaseSinIva } from '../utils/proveedorPriceUtils';

const MS_DAY = 86400000;
const STALE_PRICE_DAYS = 183;
const RECENT_CHANGE_MAX_DAYS = 90;

export function getPriceRecordDate(priceRecord) {
    const raw = priceRecord?.updatedAt || priceRecord?.createdAt;
    if (!raw) return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : d;
}

export function formatRelativePriceAge(priceRecord) {
    const date = getPriceRecordDate(priceRecord);
    if (!date) return { label: 'Sin fecha', stale: false, days: null };

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const days = Math.max(0, Math.round((startOfToday - startOfDate) / MS_DAY));

    if (days === 0) return { label: 'Actualizado hoy', stale: false, days };
    if (days === 1) return { label: 'Actualizado hace 1 día', stale: false, days };

    const stale = days >= STALE_PRICE_DAYS;
    return {
        label: `Actualizado hace ${days} días`,
        stale,
        days,
    };
}

function numericFromRecord(record) {
    return getPrecioBaseSinIva(record);
}

/**
 * Variación vs. el precio anterior en el historial (solo si el último cambio es reciente).
 */
export function variationFromPriceHistory(history) {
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

    const latestDate = getPriceRecordDate(latest);
    if (!latestDate) return null;

    const daysSinceUpdate = Math.floor((Date.now() - latestDate.getTime()) / MS_DAY);
    if (daysSinceUpdate > RECENT_CHANGE_MAX_DAYS) return null;

    return {
        pct,
        direction: pct > 0 ? 'up' : 'down',
    };
}

export function formatCop(value, options = {}) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
        ...options,
    }).format(n);
}

/** Solo dígitos, para enviar a la API (sin separadores de miles). */
export function parsePriceInputDigits(raw) {
    if (raw == null || raw === '') return '';
    return String(raw).replace(/\D/g, '');
}

/** Muestra miles con punto (es-CO), sin símbolo de moneda. */
export function formatPriceInputThousands(digits) {
    const only = parsePriceInputDigits(digits);
    if (!only) return '';
    return only.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Proveedores/precios: el agregado o actualizado más reciente primero. */
export function sortMateriaPricesNewestFirst(prices) {
    if (!Array.isArray(prices) || !prices.length) return [];
    return [...prices].sort((a, b) => {
        const ta = new Date(a.createdAt || a.updatedAt || 0).getTime();
        const tb = new Date(b.createdAt || b.updatedAt || 0).getTime();
        const aValid = Number.isFinite(ta);
        const bValid = Number.isFinite(tb);
        if (aValid && bValid && tb !== ta) return tb - ta;
        if (aValid && !bValid) return -1;
        if (!aValid && bValid) return 1;
        return Number(b.id ?? 0) - Number(a.id ?? 0);
    });
}

export function averageWithAndWithoutIva(prices) {
    if (!prices?.length) return { conIva: null, sinIva: null };
    const conIva =
        prices.reduce((acc, p) => acc + Number(p.valor || 0), 0) / prices.length;
    const sinIva =
        prices.reduce((acc, p) => acc + Number(getPrecioBaseSinIva(p)), 0) /
        prices.length;
    return { conIva, sinIva };
}
