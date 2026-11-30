import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { MdArrowBack, MdOutlineEdit, MdOutlineMoreVert } from 'react-icons/md';
import {
    HiOutlineArrowDownTray,
    HiOutlineCube,
    HiOutlineCurrencyDollar,
    HiOutlineDocumentText,
    HiOutlineEnvelope,
    HiOutlineHashtag,
    HiOutlineMapPin,
    HiOutlinePhone,
    HiOutlineStar,
    HiStar,
} from 'react-icons/hi2';
import ModalUpdateProvider from '../modal/updateProvider';
import ComprasCatalogSearch from '../ComprasCatalogSearch';
import * as actions from '../../../store/action/action';
import { providerTypeLabel } from '../utils/filterProviders';
import {
    departmentCodeFromMunicipalityCode,
    resolveDepartmentName,
    resolveMunicipalityName,
} from '../utils/colombiaDaneLabels';
import { formatCop } from '../materia/mpPriceDisplayUtils';
import { getPrecioBaseSinIva } from '../utils/proveedorPriceUtils';
import {
    formatSentenceCase,
    HighlightSearchText,
    resolveMateriaCategoriaName,
    resolveMateriaLineaName,
    tokenizeSearchQuery,
} from '../utils/searchMateriaPrima.jsx';
import {
    resolveProductoCategoriaName,
    resolveProductoLineaName,
} from '../utils/searchProductoTerminadoCatalog.jsx';
import { stripAbandonedMentions } from '../utils/comprasCatalogMentionUtils';
import {
    ProveedorOrdenCompraProceso,
    ProveedorOrdenCompraRowSkeleton,
} from './ProveedorOrdenCompraProceso';

const TABS = {
    COMPRAS: 'compras',
    PENDIENTES: 'pendientes',
    CATALOGO: 'catalogo',
    HISTORIAL: 'historial',
};

const BADGE_PALETTE = [
    { bg: '#046290', fg: '#fff' },
    { bg: '#0d6e7c', fg: '#fff' },
    { bg: '#5c4b8a', fg: '#fff' },
    { bg: '#8b4513', fg: '#fff' },
    { bg: '#2d6a4f', fg: '#fff' },
    { bg: '#b85c00', fg: '#fff' },
    { bg: '#5f0f40', fg: '#fff' },
    { bg: '#1b4332', fg: '#fff' },
];

function hashToIndex(str, mod) {
    let h = 0;
    const s = String(str ?? '');
    for (let i = 0; i < s.length; i += 1) {
        h = (h * 31 + s.charCodeAt(i)) >>> 0;
    }
    return mod ? h % mod : h;
}

function getPrecioConIva(priceRecord) {
    if (!priceRecord) return 0;
    const conIva = Number(priceRecord.valor ?? priceRecord.price ?? 0);
    if (conIva > 0) return conIva;
    const base = getPrecioBaseSinIva(priceRecord);
    return base > 0 ? Math.round(base * 1.19) : 0;
}

function normalizeFilterHay(hay) {
    return (hay ?? '')
        .toString()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase();
}

function rowMatchesDetailSearch(row, hayNorm, tokens) {
    if (!tokens.length) return true;
    return tokens.every((t) => {
        const tn = normalizeFilterHay(t);
        if (!tn) return true;
        return hayNorm.includes(tn);
    });
}

const CATALOG_LINE_NONE_ID = '__pv_cat_line_none__';
const CATALOG_CAT_NONE_ID = '__pv_cat_cat_none__';

function providerInitials(name) {
    const n = String(name ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    if (!n.length) return '?';
    if (n.length === 1) return n[0].slice(0, 2).toLocaleUpperCase('es');
    return `${n[0][0] ?? ''}${n[1][0] ?? ''}`.toLocaleUpperCase('es');
}

function countryLabel(pais) {
    if (pais == null || String(pais).trim() === '') return null;
    const raw = String(pais).trim();
    if (/^[A-Za-z]{2}$/.test(raw)) {
        try {
            const dn = new Intl.DisplayNames(['es'], { type: 'region' });
            return dn.of(raw.toUpperCase()) || raw;
        } catch {
            return raw;
        }
    }
    return formatSentenceCase(raw);
}

function municipalityDisplay(ciudad) {
    if (ciudad == null || String(ciudad).trim() === '') return null;
    const s = String(ciudad).trim();
    if (/^\d{5}$/.test(s)) {
        return resolveMunicipalityName(s) ?? s;
    }
    return s;
}

function departmentDisplay(departamento, ciudad) {
    const ciudadStr = ciudad != null ? String(ciudad).trim() : '';
    const inferredDept = /^\d{5}$/.test(ciudadStr)
        ? departmentCodeFromMunicipalityCode(ciudadStr)
        : null;
    const inferredName = inferredDept ? resolveDepartmentName(inferredDept) : null;

    if (departamento != null && String(departamento).trim() !== '') {
        const d = String(departamento).trim();
        if (/^\d{1,2}$/.test(d)) {
            if (inferredName && (d === '00' || d === '0')) {
                return inferredName;
            }
            return resolveDepartmentName(d) ?? d;
        }
        return d;
    }
    return inferredName;
}

function formatDetailDate(raw) {
    if (!raw) return '—';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

function ordenMonto(orden) {
    const items = orden?.comprasCotizacionItems || [];
    return items.reduce((acc, it) => acc + Number(it.precioTotal || 0), 0);
}

function ordenProductoCount(orden) {
    const items = orden?.comprasCotizacionItems;
    return Array.isArray(items) ? items.length : 0;
}

function ordenProductosLabel(count) {
    const n = Number(count) || 0;
    return n === 1 ? '1 producto' : `${n} productos`;
}

/** El endpoint getAllOrdenesComprasFiltro responde `{ data: orden[], resumen }` o a veces un array directo. */
function ordenesFromApiPayload(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
}

/** Borrador / recién creada (sin pasar a compras). */
function ordenEsSinAprobar(o) {
    return o?.estadoPago == null || o.estadoPago === '';
}

/** En revisión de compras (pendiente de aprobación). */
function ordenEsPendienteAprobacion(o) {
    return o?.estadoPago === 'compras';
}

/** Ya aprobada / en ejecución del proceso de compra. */
function ordenEsIniciada(o) {
    const e = o?.estadoPago;
    return e === 'comprado' || e === 'entregado';
}

function ordenEstadoEtiqueta(o) {
    if (ordenEsSinAprobar(o)) return 'Borrador';
    if (ordenEsPendienteAprobacion(o)) return 'Pendiente de aprobación';
    if (o?.estadoPago === 'comprado') return o.proceso ? String(o.proceso) : 'En proceso';
    if (o?.estadoPago === 'entregado') return 'Entregado';
    if (o?.estadoPago === 'remove') return 'Anulada';
    return o?.estadoPago ? String(o.estadoPago) : '—';
}

function parseHistoryPricesPayload(data) {
    if (!Array.isArray(data)) return [];
    return data
        .map((row) => {
            const precioNuevo = getPrecioBaseSinIva(row);
            const at = row.updatedAt || row.createdAt;
            return { row, precioNuevo, at: at ? new Date(at).getTime() : 0 };
        })
        .sort((a, b) => b.at - a.at);
}

function CatalogoRowSkeleton() {
    return (
        <div
            className="compras-catalog-row compras-catalog-row--skeleton"
            aria-hidden="true"
        >
            <div className="compras-catalog-row__main">
                <div className="compras-catalog-row__lead">
                    <span className="compras-catalog-skeleton compras-catalog-skeleton--badge" />
                    <div className="compras-catalog-row__body">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--title" />
                        <div className="compras-catalog-row__details compras-catalog-row__details--skeleton">
                            <span className="compras-catalog-skeleton compras-catalog-skeleton--detail compras-catalog-skeleton--detail-unit" />
                        </div>
                    </div>
                </div>
            </div>
            <div className="compras-catalog-row__price-col">
                <span className="compras-catalog-skeleton compras-catalog-skeleton--price" />
            </div>
        </div>
    );
}

function OrdenRowSkeleton() {
    return (
        <div
            className="compras-catalog-row compras-catalog-row--skeleton"
            aria-hidden="true"
        >
            <div className="compras-catalog-row__main">
                <div className="compras-catalog-row__lead">
                    <span className="compras-catalog-skeleton compras-catalog-skeleton--badge" />
                    <div className="compras-catalog-row__body">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--title" />
                        <div className="compras-catalog-row__details compras-catalog-row__details--skeleton">
                            <span className="compras-catalog-skeleton compras-catalog-skeleton--detail compras-catalog-skeleton--detail-unit" />
                            <span className="compras-catalog-skeleton compras-catalog-skeleton--detail compras-catalog-skeleton--detail-line" />
                        </div>
                    </div>
                </div>
            </div>
            <div className="compras-catalog-row__price-col">
                <span className="compras-catalog-skeleton compras-catalog-skeleton--price" />
            </div>
        </div>
    );
}

function ProveedorDetailMenu({ onEdit, disabled }) {
    const [open, setOpen] = useState(false);
    const [menuPos, setMenuPos] = useState(null);
    const triggerRef = useRef(null);

    const updateMenuPosition = () => {
        const el = triggerRef.current;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
            top: rect.bottom + 4,
            left: Math.max(8, rect.right - 220),
        };
    };

    useLayoutEffect(() => {
        if (!open) return undefined;
        const reposition = () => {
            const next = updateMenuPosition();
            if (next) setMenuPos(next);
        };
        reposition();
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        return () => {
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
        };
    }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const handleClickOutside = (event) => {
            if (
                !event.target.closest('.pv-detail-header-menu') &&
                !event.target.closest('.pv-detail-header-menu__dropdown')
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, [open]);

    const dropdownPanel = (
        <div
            className="menu-dropdown pv-detail-header-menu__dropdown"
            role="menu"
            aria-orientation="vertical"
            style={
                menuPos
                    ? {
                          top: menuPos.top,
                          left: menuPos.left,
                      }
                    : { visibility: 'hidden' }
            }
            onClick={(e) => e.stopPropagation()}
        >
            <div className="panel">
                <nav>
                    <ul>
                        <li
                            onClick={() => {
                                setOpen(false);
                                onEdit();
                            }}
                        >
                            <div>
                                <MdOutlineEdit className="icon" aria-hidden />
                                <span>Editar</span>
                            </div>
                        </li>
                    </ul>
                </nav>
            </div>
        </div>
    );

    return (
        <div className="pv-detail-header-menu mp-detail-header-menu menu-containerCatalog">
            <button
                ref={triggerRef}
                type="button"
                className="btnOptions"
                disabled={disabled}
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (open) {
                        setOpen(false);
                        return;
                    }
                    const nextPos = updateMenuPosition();
                    if (nextPos) setMenuPos(nextPos);
                    setOpen(true);
                }}
                aria-haspopup="true"
                aria-expanded={open}
                aria-label="Opciones del proveedor"
            >
                <MdOutlineMoreVert className="icon" aria-hidden />
            </button>
            {open ? createPortal(dropdownPanel, document.body) : null}
        </div>
    );
}

function VisualStars() {
    return (
        <span
            className="pv-detail__stars"
            aria-hidden="true"
            title="Calificación (visual)"
        >
            {[1, 2, 3, 4, 5].map((i) => (
                <HiStar key={i} className="pv-detail__star" />
            ))}
        </span>
    );
}

export default function ShowProveedor({
    providerId: providerIdProp,
    onRequestClose,
    isClosing = false,
} = {}) {
    const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const pvStore = useSelector((store) => store.provider);
    const { provider, loadingProvider } = pvStore;

    const system = useSelector((store) => store.system);
    const { lineas, categorias } = system;

    const lineasMpById = useMemo(() => {
        const map = new Map();
        const list = (lineas || []).filter((l) => l.type === 'MP');
        list.forEach((l) => map.set(String(l.id), l));
        return map;
    }, [lineas]);

    const lineasPtById = useMemo(() => {
        const map = new Map();
        const list = (lineas || []).filter((c) => c.type === 'comercial');
        list.forEach((l) => map.set(String(l.id), l));
        return map;
    }, [lineas]);

    /** Categorías MP usan el mismo catálogo global que el formulario (no solo type comercial). */
    const categoriasAllById = useMemo(() => {
        const map = new Map();
        (categorias || []).forEach((c) => map.set(String(c.id), c));
        return map;
    }, [categorias]);

    const categoriasPtById = useMemo(() => {
        const map = new Map();
        const list = (categorias || []).filter((c) => c.type === 'comercial');
        list.forEach((c) => map.set(String(c.id), c));
        return map;
    }, [categorias]);

    const providerIdParam = params.get('provider');
    const resolvedProviderId = providerIdProp ?? providerIdParam;

    const [activeTab, setActiveTab] = useState(TABS.COMPRAS);
    const [ordenes, setOrdenes] = useState([]);
    const [ordenesLoading, setOrdenesLoading] = useState(false);
    const [favOn, setFavOn] = useState(false);

    const [historialRows, setHistorialRows] = useState([]);
    const [historialLoading, setHistorialLoading] = useState(false);

    const prevProviderIdRef = useRef(null);
    const detailSearchInputRef = useRef(null);
    const detailSearchKeyboardRef = useRef({ hasModalOpen: false });
    const [detailSearchText, setDetailSearchText] = useState('');
    const [detailCatalogTags, setDetailCatalogTags] = useState([]);
    const [detailHistorialTags, setDetailHistorialTags] = useState([]);
    const [mentionActiveDetail, setMentionActiveDetail] = useState(false);

    useEffect(() => {
        if (!resolvedProviderId) return;
        dispatch(actions.axiosToGetProvider(true, resolvedProviderId));
    }, [dispatch, resolvedProviderId]);

    useEffect(() => {
        if (String(prevProviderIdRef.current) !== String(resolvedProviderId)) {
            prevProviderIdRef.current = resolvedProviderId;
            setActiveTab(TABS.COMPRAS);
            setOrdenes([]);
            setHistorialRows([]);
            setFavOn(false);
            setDetailSearchText('');
            setDetailCatalogTags([]);
        }
    }, [resolvedProviderId]);

    const clearProviderSearchParams = useCallback(() => {
        const next = new URLSearchParams(params);
        if (!next.get('provider')) return false;
        next.delete('provider');
        next.delete('prima');
        next.delete('producto');
        next.delete('graph');
        setParams(next, { replace: true });
        return true;
    }, [params, setParams]);

    const closeDetail = useCallback(() => {
        if (typeof onRequestClose === 'function') {
            onRequestClose();
            return;
        }
        clearProviderSearchParams();
    }, [onRequestClose, clearProviderSearchParams]);

    const openEditModal = useCallback(() => {
        const next = new URLSearchParams(params);
        next.set('w', 'updateProvider');
        setParams(next);
    }, [params, setParams]);

    const openOrdenCompra = useCallback(
        (ordenId) => {
            if (ordenId == null) return;
            navigate(`/compras/req/?open=projects&view=ordenes&openOrden=${ordenId}`);
        },
        [navigate]
    );

    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (params.get('w')) return;
            e.preventDefault();
            closeDetail();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [closeDetail, params]);

    useEffect(() => {
        const id = provider?.id;
        if (!id) return undefined;

        let cancelled = false;
        setOrdenesLoading(true);

        axios
            .get('/api/requisicion/get/filter/compras/getAllOrden', {
                params: { proveedorIds: String(id) },
            })
            .then((res) => {
                if (cancelled) return;
                setOrdenes(ordenesFromApiPayload(res.data));
            })
            .catch(() => {
                if (!cancelled) setOrdenes([]);
            })
            .finally(() => {
                if (!cancelled) setOrdenesLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [provider?.id]);

    useEffect(() => {
        if (activeTab !== TABS.HISTORIAL || !provider?.id) return undefined;
        const prices = provider.prices || [];
        const productPrices = provider.productPrices || [];
        if (!prices.length && !productPrices.length) {
            setHistorialRows([]);
            setHistorialLoading(false);
            return undefined;
        }

        let cancelled = false;
        setHistorialLoading(true);

        const tasks = [];

        prices.forEach((pr) => {
            const mid = pr.materiumId ?? pr.materiaId ?? pr.materium?.id ?? pr.materia?.id;
            if (!mid) return;
            tasks.push(
                axios
                    .get(`/api/materia/get/prices/all/${mid}/${provider.id}`)
                    .then((res) => ({
                        kind: 'MP',
                        itemId: mid,
                        itemLabel: pr.materium || pr.materia,
                        data: res.data,
                    }))
                    .catch(() => null)
            );
        });

        productPrices.forEach((pp) => {
            const pid = pp.productoId ?? pp.producto?.id;
            if (!pid) return;
            tasks.push(
                axios
                    .get(`/api/materia/get/productoPrice/all/${pid}/${provider.id}`)
                    .then((res) => ({
                        kind: 'PT',
                        itemId: pid,
                        itemLabel: pp.producto,
                        data: res.data,
                    }))
                    .catch(() => null)
            );
        });

        Promise.all(tasks).then((results) => {
            if (cancelled) return;
            const merged = [];

            results.filter(Boolean).forEach((block) => {
                const parsed = parseHistoryPricesPayload(block.data);
                for (let i = 0; i < parsed.length; i += 1) {
                    const cur = parsed[i];
                    const prev = parsed[i + 1];
                    const precioNuevo = cur.precioNuevo;
                    const precioAnt = prev ? prev.precioNuevo : null;
                    let variacion = null;
                    if (precioAnt != null && precioAnt > 0 && precioNuevo != null) {
                        variacion = ((precioNuevo - precioAnt) / precioAnt) * 100;
                    }

                    let itemNombre = 'Ítem';
                    if (block.kind === 'MP' && block.itemLabel) {
                        itemNombre =
                            block.itemLabel.description ||
                            block.itemLabel.item ||
                            `Materia #${block.itemId}`;
                    } else if (block.kind === 'PT' && block.itemLabel) {
                        itemNombre =
                            block.itemLabel.item ||
                            block.itemLabel.description ||
                            `Producto #${block.itemId}`;
                    }

                    merged.push({
                        key: `${block.kind}-${block.itemId}-${cur.row.id ?? i}-${cur.at}`,
                        filterKey: `${block.kind}-${block.itemId}`,
                        itemNombre,
                        fecha: cur.row.updatedAt || cur.row.createdAt,
                        precioAnt,
                        precioNuevo,
                        variacion,
                    });
                }
            });

            merged.sort((a, b) => {
                const ta = new Date(a.fecha || 0).getTime();
                const tb = new Date(b.fecha || 0).getTime();
                return tb - ta;
            });

            setHistorialRows(merged);
            setHistorialLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [activeTab, provider]);

    const viewProvider = useMemo(() => {
        if (!provider || provider === 404 || provider === 'notrequest') return null;
        if (String(provider.id) !== String(resolvedProviderId)) return null;
        return provider;
    }, [provider, resolvedProviderId]);

    const badgeStyle = useMemo(() => {
        if (!viewProvider) return BADGE_PALETTE[0];
        const idx = hashToIndex(`pv-${viewProvider.id}-${viewProvider.nombre}`, BADGE_PALETTE.length);
        return BADGE_PALETTE[idx];
    }, [viewProvider]);

    const displayName = (viewProvider?.nombre ?? '').trim() || 'Sin nombre';
    const initials = useMemo(() => providerInitials(displayName), [displayName]);

    const phoneDisplay = [viewProvider?.phone, viewProvider?.fijo].find(
        (x) => x != null && String(x).trim() !== ''
    );
    const phoneText = phoneDisplay != null ? String(phoneDisplay).trim() : null;

    const typeLabel = providerTypeLabel(viewProvider?.type);

    const locationOneLine = useMemo(() => {
        if (!viewProvider) return null;
        const mun = municipalityDisplay(viewProvider.ciudad);
        const dept = departmentDisplay(viewProvider.departamento, viewProvider.ciudad);
        const country = countryLabel(viewProvider.pais);
        const parts = [mun, dept, country].filter(Boolean);
        return parts.length ? parts.join(', ') : null;
    }, [viewProvider]);

    const ciudadShort = useMemo(() => {
        if (!viewProvider) return null;
        return municipalityDisplay(viewProvider.ciudad) || String(viewProvider.ciudad || '').trim() || null;
    }, [viewProvider]);

    const ordenesCompras = useMemo(
        () => (ordenes || []).filter(ordenEsIniciada).sort((a, b) => {
            const da = new Date(a.dayCompras || a.fecha || a.createdAt || 0).getTime();
            const db = new Date(b.dayCompras || b.fecha || b.createdAt || 0).getTime();
            return db - da;
        }),
        [ordenes]
    );

    const ordenesSinAprobar = useMemo(
        () =>
            (ordenes || [])
                .filter((o) => ordenEsSinAprobar(o) || ordenEsPendienteAprobacion(o))
                .sort((a, b) => {
                    const da = new Date(a.createdAt || 0).getTime();
                    const db = new Date(b.createdAt || 0).getTime();
                    return db - da;
                }),
        [ordenes]
    );

    const catalogoRows = useMemo(() => {
        if (!viewProvider) return [];
        const out = [];
        (viewProvider.prices || []).forEach((pr) => {
            const mat = pr.materia || pr.materium;
            const label =
                mat?.description ||
                mat?.item ||
                (mat?.id ? `Materia #${mat.id}` : 'Materia prima');
            const lineaResolved = resolveMateriaLineaName(mat || {}, lineasMpById);
            const catResolved = resolveMateriaCategoriaName(mat || {}, categoriasAllById);
            const lineaId =
                mat?.linea?.id != null
                    ? String(mat.linea.id)
                    : mat?.lineaId != null
                      ? String(mat.lineaId)
                      : CATALOG_LINE_NONE_ID;
            const categoriaId =
                mat?.categorium?.id != null
                    ? String(mat.categorium.id)
                    : mat?.categoria?.id != null
                      ? String(mat.categoria.id)
                      : mat?.categoriumId != null
                        ? String(mat.categoriumId)
                        : CATALOG_CAT_NONE_ID;
            const lineaLabel = lineaResolved
                ? formatSentenceCase(lineaResolved)
                : lineaId === CATALOG_LINE_NONE_ID
                  ? 'Sin línea'
                  : `Línea ${lineaId}`;
            const categoriaLabel = catResolved
                ? formatSentenceCase(catResolved)
                : categoriaId === CATALOG_CAT_NONE_ID
                  ? 'Sin categoría'
                  : `Categoría ${categoriaId}`;
            const fecha = pr.updatedAt || pr.createdAt;
            const materiaIdRaw =
                mat?.id ?? pr.materiumId ?? pr.materiaId ?? pr.materium?.id ?? pr.materia?.id;
            const itemFilterId =
                materiaIdRaw != null ? `MP-${String(materiaIdRaw)}` : `mp-price-${String(pr.id)}`;
            out.push({
                key: `mp-${pr.id}`,
                kind: 'MP',
                label,
                itemFilterId,
                precioBase: getPrecioBaseSinIva(pr),
                precioIva: getPrecioConIva(pr),
                fecha,
                lineaId,
                lineaLabel,
                categoriaId,
                categoriaLabel,
                haystack: `${label} ${lineaLabel} ${categoriaLabel} materia prima mp`,
            });
        });
        (viewProvider.productPrices || []).forEach((pp) => {
            const prod = pp.producto;
            const label =
                prod?.item ||
                prod?.description ||
                (prod?.id ? `Producto #${prod.id}` : 'Producto');
            const lineaResolved = resolveProductoLineaName(prod || {}, lineasPtById);
            const catResolved = resolveProductoCategoriaName(prod || {}, categoriasPtById);
            const lineaId =
                prod?.linea?.id != null
                    ? String(prod.linea.id)
                    : prod?.lineaId != null
                      ? String(prod.lineaId)
                      : CATALOG_LINE_NONE_ID;
            const categoriaId =
                prod?.categorium?.id != null
                    ? String(prod.categorium.id)
                    : prod?.categoria?.id != null
                      ? String(prod.categoria.id)
                      : prod?.categoriumId != null
                        ? String(prod.categoriumId)
                        : CATALOG_CAT_NONE_ID;
            const lineaLabel = lineaResolved
                ? formatSentenceCase(lineaResolved)
                : lineaId === CATALOG_LINE_NONE_ID
                  ? 'Sin línea'
                  : `Línea ${lineaId}`;
            const categoriaLabel = catResolved
                ? formatSentenceCase(catResolved)
                : categoriaId === CATALOG_CAT_NONE_ID
                  ? 'Sin categoría'
                  : `Categoría ${categoriaId}`;
            const fecha = pp.updatedAt || pp.createdAt;
            const productoIdRaw = prod?.id ?? pp.productoId ?? pp.producto?.id;
            const itemFilterId =
                productoIdRaw != null ? `PT-${String(productoIdRaw)}` : `pt-price-${String(pp.id)}`;
            out.push({
                key: `pt-${pp.id}`,
                kind: 'PT',
                label,
                itemFilterId,
                precioBase: getPrecioBaseSinIva(pp),
                precioIva: getPrecioConIva(pp),
                fecha,
                lineaId,
                lineaLabel,
                categoriaId,
                categoriaLabel,
                haystack: `${label} ${lineaLabel} ${categoriaLabel} producto terminado pt`,
            });
        });
        return out;
    }, [viewProvider, lineasMpById, lineasPtById, categoriasAllById, categoriasPtById]);

    const catalogoLineOptions = useMemo(() => {
        const map = new Map();
        catalogoRows.forEach((row) => {
            if (!map.has(row.lineaId)) {
                map.set(row.lineaId, { id: row.lineaId, label: row.lineaLabel });
            }
        });
        return Array.from(map.values()).sort((a, b) =>
            String(a.label).localeCompare(String(b.label), 'es', { sensitivity: 'base' })
        );
    }, [catalogoRows]);

    const catalogoCategoriaOptions = useMemo(() => {
        const map = new Map();
        catalogoRows.forEach((row) => {
            if (!map.has(row.categoriaId)) {
                map.set(row.categoriaId, { id: row.categoriaId, label: row.categoriaLabel });
            }
        });
        return Array.from(map.values()).sort((a, b) =>
            String(a.label).localeCompare(String(b.label), 'es', { sensitivity: 'base' })
        );
    }, [catalogoRows]);

    const catalogCardMetaPrimary = useCallback((row) => {
        if (row.kind === 'MP') {
            return row.lineaLabel || formatSentenceCase('Sin línea');
        }
        return row.categoriaLabel || formatSentenceCase('Sin categoría');
    }, []);

    const catalogCardMetaSecondary = useCallback((row) => {
        if (row.kind === 'MP') {
            const cat = row.categoriaLabel;
            const generic =
                !cat ||
                cat === 'Sin categoría' ||
                /^categoría\s/i.test(String(cat)) ||
                /^(materia prima|insumos)$/i.test(String(cat).trim());
            if (generic) return null;
            return cat;
        }
        return row.lineaLabel || formatSentenceCase('Sin línea');
    }, []);

    const detailMentionGroups = useMemo(() => {
        if (activeTab !== TABS.CATALOGO || !catalogoRows.length) return [];
        return [
            {
                groupId: 'line',
                sectionTitle: 'Líneas',
                options: catalogoLineOptions.map((o) => ({ id: o.id, label: o.label })),
            },
            {
                groupId: 'category',
                sectionTitle: 'Categorías',
                options: catalogoCategoriaOptions.map((o) => ({ id: o.id, label: o.label })),
            },
        ];
    }, [activeTab, catalogoRows, catalogoLineOptions, catalogoCategoriaOptions]);

    const historialItemMentionOptions = useMemo(() => {
        const map = new Map();
        catalogoRows.forEach((row) => {
            if (!row.itemFilterId || map.has(row.itemFilterId)) return;
            const kindTag = row.kind === 'MP' ? 'Materia prima' : 'Producto';
            map.set(row.itemFilterId, {
                id: row.itemFilterId,
                label: `${kindTag}: ${row.label}`,
            });
        });
        return Array.from(map.values()).sort((a, b) =>
            String(a.label).localeCompare(String(b.label), 'es', { sensitivity: 'base' })
        );
    }, [catalogoRows]);

    const detailHistorialMentionGroups = useMemo(() => {
        if (activeTab !== TABS.HISTORIAL || !historialItemMentionOptions.length) return [];
        return [
            {
                groupId: 'item',
                sectionTitle: 'Ítems del catálogo',
                options: historialItemMentionOptions,
            },
        ];
    }, [activeTab, historialItemMentionOptions]);

    const detailSearchTokens = useMemo(
        () => tokenizeSearchQuery(stripAbandonedMentions(detailSearchText)),
        [detailSearchText]
    );

    const ordenesComprasFiltradas = useMemo(() => {
        return ordenesCompras.filter((orden) => {
            const hay = normalizeFilterHay(
                `${orden.name ?? ''} ${orden.id ?? ''} ${ordenEstadoEtiqueta(orden)} ${formatDetailDate(
                    orden.dayCompras || orden.fecha || orden.createdAt
                )} ${formatCop(Math.round(ordenMonto(orden)))}`
            );
            return rowMatchesDetailSearch(orden, hay, detailSearchTokens);
        });
    }, [ordenesCompras, detailSearchTokens]);

    const ordenesSinAprobarFiltradas = useMemo(() => {
        return ordenesSinAprobar.filter((orden) => {
            const hay = normalizeFilterHay(
                `${orden.name ?? ''} ${orden.id ?? ''} ${ordenEstadoEtiqueta(orden)} ${formatDetailDate(
                    orden.createdAt
                )} ${formatCop(Math.round(ordenMonto(orden)))}`
            );
            return rowMatchesDetailSearch(orden, hay, detailSearchTokens);
        });
    }, [ordenesSinAprobar, detailSearchTokens]);

    const catalogoRowsFiltrados = useMemo(() => {
        const lineFilter = new Set(
            detailCatalogTags.filter((t) => t.group === 'line').map((t) => String(t.id))
        );
        const catFilter = new Set(
            detailCatalogTags.filter((t) => t.group === 'category').map((t) => String(t.id))
        );
        return catalogoRows.filter((row) => {
            if (lineFilter.size && !lineFilter.has(String(row.lineaId))) return false;
            if (catFilter.size && !catFilter.has(String(row.categoriaId))) return false;
            const hay = normalizeFilterHay(row.haystack);
            return rowMatchesDetailSearch(row, hay, detailSearchTokens);
        });
    }, [catalogoRows, detailCatalogTags, detailSearchTokens]);

    const historialRowsFiltrados = useMemo(() => {
        const itemFilter = new Set(
            detailHistorialTags.filter((t) => t.group === 'item').map((t) => String(t.id))
        );
        return historialRows.filter((r) => {
            if (itemFilter.size) {
                const key = r.filterKey || '';
                if (!itemFilter.has(key)) return false;
            }
            const hay = normalizeFilterHay(
                `${r.itemNombre} ${formatDetailDate(r.fecha)} ${r.precioAnt ?? ''} ${r.precioNuevo ?? ''} ${
                    r.variacion ?? ''
                }`
            );
            return rowMatchesDetailSearch(r, hay, detailSearchTokens);
        });
    }, [historialRows, detailHistorialTags, detailSearchTokens]);

    useEffect(() => {
        setDetailCatalogTags([]);
        setDetailHistorialTags([]);
        setDetailSearchText('');
    }, [activeTab]);

    useEffect(() => {
        detailSearchKeyboardRef.current.hasModalOpen = Boolean(params.get('w')) || mentionActiveDetail;
    }, [params, mentionActiveDetail]);

    if (!resolvedProviderId) {
        return null;
    }

    if (!viewProvider) {
        if (!loadingProvider && !isClosing && (provider == 404 || provider == 'notrequest')) {
            return (
                <div className="showProveedor showProveedor--mpNotion">
                    <div className="containerShow">
                        <div className="loading">
                            <div className="dataLoading">
                                <span>Presiona Esc para cancelar</span>
                                <h1>No hemos encontrado esto</h1>
                            </div>
                        </div>
                    </div>
                </div>
            );
        }
        return (
            <div className="showProveedor showProveedor--mpNotion">
                <div className="containerShow">
                    <div className="loading">
                        <div className="dataLoading">
                            <span>Presiona Esc para cancelar</span>
                            <h1>Cargando...</h1>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    const imgUrl = viewProvider.img && String(viewProvider.img).trim() !== '' ? viewProvider.img : null;

    return (
        <div className="showProveedor showProveedor--mpNotion">
            <div className="containerShow">
                <div className="topProvider topProvider--backOnly">
                    <div className="divideTop divideTop--toolbar">
                        <button type="button" onClick={closeDetail} aria-label="Regresar">
                            <MdArrowBack className="icon" />
                        </button>
                        <div className="pv-detail__toolbar-right">
                            <button
                                type="button"
                                className="pv-detail__icon-btn"
                                aria-label="Favorito"
                                aria-pressed={favOn}
                                onClick={() => setFavOn((v) => !v)}
                            >
                                {favOn ? (
                                    <HiStar className="pv-detail__icon-star pv-detail__icon-star--on" />
                                ) : (
                                    <HiOutlineStar className="pv-detail__icon-star" />
                                )}
                            </button>
                            <ProveedorDetailMenu onEdit={openEditModal} disabled={false} />
                        </div>
                    </div>
                </div>

                <div className="bodyProvider">
                    <div className="containerBodyProvider mp-detail-content pv-detail">
                        <header className="pv-detail__header">
                            <div className="pv-detail__header-main">
                                <div
                                    className="pv-detail__avatar"
                                    style={
                                        !imgUrl
                                            ? { background: badgeStyle.bg, color: badgeStyle.fg }
                                            : undefined
                                    }
                                >
                                    {imgUrl ? (
                                        <img src={imgUrl} alt="" className="pv-detail__avatar-img" />
                                    ) : (
                                        <span className="pv-detail__avatar-initials">{initials}</span>
                                    )}
                                </div>
                                <div className="pv-detail__identity">
                                    <h1 className="pv-detail__title">{displayName}</h1>
                                    <div className="pv-detail__contact">
                                        <span className="compras-catalog-row__detail compras-catalog-row__detail--provider-sketch">
                                            <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                                                <HiOutlinePhone className="compras-catalog-row__detail-icon" />
                                            </span>
                                            <span className="pv-detail__contact-text">
                                                {phoneText || (
                                                    <span className="compras-catalog-row__faint-dash">—</span>
                                                )}
                                            </span>
                                        </span>
                                        <span className="compras-catalog-row__detail compras-catalog-row__detail--provider-sketch">
                                            <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                                                <HiOutlineEnvelope className="compras-catalog-row__detail-icon" />
                                            </span>
                                            <span className="pv-detail__contact-text">
                                                {viewProvider.email?.trim() ? (
                                                    viewProvider.email
                                                ) : (
                                                    <span className="compras-catalog-row__faint-dash">—</span>
                                                )}
                                            </span>
                                        </span>
                                        <span className="compras-catalog-row__detail compras-catalog-row__detail--provider-sketch">
                                            <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                                                <HiOutlineMapPin className="compras-catalog-row__detail-icon" />
                                            </span>
                                            <span className="pv-detail__contact-text">
                                                {viewProvider.direccion?.trim() ? (
                                                    viewProvider.direccion
                                                ) : (
                                                    <span className="compras-catalog-row__faint-dash">—</span>
                                                )}
                                            </span>
                                        </span>
                                    </div>
                                    <div className="pv-detail__meta-line">
                                        <span className="pv-detail__meta-pill">{typeLabel || '—'}</span>
                                        <span className="pv-detail__meta-sep" aria-hidden>
                                            ·
                                        </span>
                                        <span className="pv-detail__meta-pill">
                                            {ciudadShort || (
                                                <span className="compras-catalog-row__faint-dash">—</span>
                                            )}
                                        </span>
                                        <span className="pv-detail__meta-sep" aria-hidden>
                                            ·
                                        </span>
                                        <VisualStars />
                                    </div>
                                    <div className="pv-detail__actions">
                                        <button
                                            type="button"
                                            className="compras-catalog__btn compras-catalog__btn--primary"
                                        >
                                            Comprar
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="pv-detail__header-aside">
                                <button
                                    type="button"
                                    className="compras-catalog__btn pv-detail__download-btn"
                                    aria-label="Descargar ficha del proveedor"
                                >
                                    <HiOutlineArrowDownTray className="pv-detail__download-ic" aria-hidden />
                                    <span className="pv-detail__download-label">Descargar ficha</span>
                                </button>
                            </div>
                        </header>

                        <div className="pv-detail__tabs-search-row">
                            <nav
                                className="compras-catalog--providers compras-catalog__providers-nav pv-detail__tabs-wrap pv-detail__tabs-wrap--left"
                                aria-label="Secciones del proveedor"
                            >
                                <div className="pv-detail__tabs-inner">
                                    <div className="compras-catalog__tabs" role="tablist">
                                        {[
                                            [TABS.COMPRAS, 'Compras'],
                                            [TABS.PENDIENTES, 'Órdenes de compra sin aprobar'],
                                            [TABS.CATALOGO, 'Catálogo'],
                                            [TABS.HISTORIAL, 'Historial de precios'],
                                        ].map(([id, label]) => (
                                            <button
                                                key={id}
                                                type="button"
                                                role="tab"
                                                aria-selected={activeTab === id}
                                                className={`compras-catalog__tab${activeTab === id ? ' is-active' : ''}`}
                                                onClick={() => setActiveTab(id)}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </nav>
                            <div className="pv-detail__tabs-search">
                                <ComprasCatalogSearch
                                    variant="detail-inline"
                                    catalogTags={
                                        activeTab === TABS.CATALOGO
                                            ? detailCatalogTags
                                            : activeTab === TABS.HISTORIAL
                                              ? detailHistorialTags
                                              : []
                                    }
                                    onCatalogTagsChange={
                                        activeTab === TABS.CATALOGO
                                            ? setDetailCatalogTags
                                            : activeTab === TABS.HISTORIAL
                                              ? setDetailHistorialTags
                                              : () => {}
                                    }
                                    searchText={detailSearchText}
                                    onSearchTextChange={setDetailSearchText}
                                    mentionGroups={
                                        activeTab === TABS.CATALOGO
                                            ? detailMentionGroups
                                            : activeTab === TABS.HISTORIAL
                                              ? detailHistorialMentionGroups
                                              : []
                                    }
                                    inputRef={detailSearchInputRef}
                                    onMentionActiveChange={setMentionActiveDetail}
                                    catalogKeyboardShortcutsRef={detailSearchKeyboardRef}
                                    listId="pv-detail-search"
                                    placeholderNoTags={
                                        activeTab === TABS.CATALOGO
                                            ? 'Buscar catálogo… (@ línea o categoría)'
                                            : activeTab === TABS.COMPRAS
                                              ? 'Buscar en compras…'
                                              : activeTab === TABS.PENDIENTES
                                                ? 'Buscar en órdenes sin aprobar…'
                                                : 'Buscar historial… (@ producto del catálogo)'
                                    }
                                />
                            </div>
                        </div>

                        <section className="pv-detail__panel" aria-live="polite">
                            {activeTab === TABS.COMPRAS ? (
                                <>
                                    {ordenesLoading ? (
                                        <>
                                            <ProveedorOrdenCompraRowSkeleton />
                                            <ProveedorOrdenCompraRowSkeleton />
                                            <ProveedorOrdenCompraRowSkeleton />
                                        </>
                                    ) : ordenesCompras.length === 0 ? (
                                        <p className="compras-catalog__empty">
                                            No hay órdenes de compra aprobadas o en proceso para este proveedor.
                                        </p>
                                    ) : ordenesComprasFiltradas.length ? (
                                        ordenesComprasFiltradas.map((orden) => (
                                            <div
                                                key={orden.id}
                                                role="button"
                                                tabIndex={0}
                                                className="compras-catalog-row pv-detail__orden-row pv-detail__orden-row--proceso"
                                                onClick={() => openOrdenCompra(orden.id)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        openOrdenCompra(orden.id);
                                                    }
                                                }}
                                            >
                                                <div className="pv-detail__orden-head">
                                                    <span
                                                        className="pv-detail__orden-doc-icon"
                                                        aria-hidden
                                                    >
                                                        <HiOutlineDocumentText />
                                                    </span>
                                                    <div className="pv-detail__orden-head-text">
                                                        <div className="pv-detail__orden-title-row">
                                                            <p className="pv-detail__orden-nombre">
                                                                <HighlightSearchText
                                                                    text={
                                                                        orden.name?.trim() ||
                                                                        `Orden #${orden.id}`
                                                                    }
                                                                    tokens={detailSearchTokens}
                                                                    className="compras-catalog-row__name-highlight"
                                                                />
                                                            </p>
                                                            <span className="pv-detail__orden-estado">
                                                                {ordenEstadoEtiqueta(orden)}
                                                            </span>
                                                        </div>
                                                        <div className="pv-detail__orden-meta">
                                                            <span className="pv-detail__orden-meta-item pv-detail__orden-meta-item--id">
                                                                <HiOutlineHashtag
                                                                    className="pv-detail__orden-meta-icon"
                                                                    aria-hidden
                                                                />
                                                                <span>{orden.id}</span>
                                                            </span>
                                                            <span className="pv-detail__orden-meta-item pv-detail__orden-meta-item--qty">
                                                                <HiOutlineCube
                                                                    className="pv-detail__orden-meta-icon"
                                                                    aria-hidden
                                                                />
                                                                <span>
                                                                    {ordenProductosLabel(
                                                                        ordenProductoCount(orden)
                                                                    )}
                                                                </span>
                                                            </span>
                                                            <span className="pv-detail__orden-meta-item pv-detail__orden-meta-item--valor">
                                                                <HiOutlineCurrencyDollar
                                                                    className="pv-detail__orden-meta-icon"
                                                                    aria-hidden
                                                                />
                                                                <span>
                                                                    {formatCop(
                                                                        Math.round(
                                                                            ordenMonto(orden)
                                                                        )
                                                                    )}
                                                                </span>
                                                            </span>
                                                        </div>
                                                        <ProveedorOrdenCompraProceso orden={orden} />
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="compras-catalog__empty">
                                            Ninguna orden coincide con la búsqueda.
                                        </p>
                                    )}
                                </>
                            ) : null}

                            {activeTab === TABS.PENDIENTES ? (
                                <>
                                    {ordenesLoading ? (
                                        <>
                                            <OrdenRowSkeleton />
                                            <OrdenRowSkeleton />
                                        </>
                                    ) : ordenesSinAprobar.length === 0 ? (
                                        <p className="compras-catalog__empty">
                                            No hay órdenes pendientes de aprobación para este proveedor.
                                        </p>
                                    ) : ordenesSinAprobarFiltradas.length ? (
                                        ordenesSinAprobarFiltradas.map((orden) => (
                                            <div
                                                key={orden.id}
                                                className="compras-catalog-row compras-catalog-row--static pv-detail__orden-row"
                                            >
                                                <div className="compras-catalog-row__main">
                                                    <div className="compras-catalog-row__lead">
                                                        <span
                                                            className="compras-catalog-row__id-badge"
                                                            aria-hidden
                                                        >
                                                            #
                                                            {orden.id}
                                                        </span>
                                                        <div className="compras-catalog-row__body">
                                                            <p className="compras-catalog-row__name">
                                                                <HighlightSearchText
                                                                    text={
                                                                        orden.name?.trim() ||
                                                                        `Orden #${orden.id}`
                                                                    }
                                                                    tokens={detailSearchTokens}
                                                                    className="compras-catalog-row__name-highlight"
                                                                />
                                                            </p>
                                                            <div className="compras-catalog-row__details compras-catalog-row__details--stack">
                                                                <span className="compras-catalog-row__detail">
                                                                    {formatDetailDate(orden.createdAt)}
                                                                </span>
                                                                <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                                                    {ordenEstadoEtiqueta(orden)}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="compras-catalog-row__price-col">
                                                    <span className="compras-catalog-row__price">
                                                        {formatCop(Math.round(ordenMonto(orden)))}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="compras-catalog__empty">
                                            Ninguna orden coincide con la búsqueda.
                                        </p>
                                    )}
                                </>
                            ) : null}

                            {activeTab === TABS.CATALOGO ? (
                                <>
                                    {loadingProvider ? (
                                        <>
                                            <CatalogoRowSkeleton />
                                            <CatalogoRowSkeleton />
                                        </>
                                    ) : catalogoRows.length ? (
                                        catalogoRowsFiltrados.length ? (
                                            <div className="pv-detail__catalog-grid">
                                                {catalogoRowsFiltrados.map((row) => {
                                                    const badgeIdx = hashToIndex(
                                                        `${row.key}-${row.label}`,
                                                        BADGE_PALETTE.length
                                                    );
                                                    const badge = BADGE_PALETTE[badgeIdx];
                                                    const initials = providerInitials(row.label);
                                                    const precioShow =
                                                        row.precioIva > 0
                                                            ? row.precioIva
                                                            : row.precioBase;
                                                    const metaSecondary = catalogCardMetaSecondary(row);
                                                    return (
                                                        <div
                                                            key={row.key}
                                                            className="pv-detail__catalog-card"
                                                        >
                                                            <div
                                                                className="pv-detail__catalog-card-thumb"
                                                                style={{
                                                                    background: badge.bg,
                                                                    color: badge.fg,
                                                                }}
                                                                aria-hidden
                                                            >
                                                                <span className="pv-detail__catalog-card-initials">
                                                                    {initials}
                                                                </span>
                                                            </div>
                                                            <div className="pv-detail__catalog-card-body">
                                                                <p className="pv-detail__catalog-card-name">
                                                                    <HighlightSearchText
                                                                        text={row.label}
                                                                        tokens={detailSearchTokens}
                                                                        className="compras-catalog-row__name-highlight"
                                                                    />
                                                                </p>
                                                                <p className="pv-detail__catalog-card-meta">
                                                                    <HighlightSearchText
                                                                        text={catalogCardMetaPrimary(row)}
                                                                        tokens={detailSearchTokens}
                                                                        className="compras-catalog-row__name-highlight"
                                                                    />
                                                                </p>
                                                                {metaSecondary ? (
                                                                    <p className="pv-detail__catalog-card-meta pv-detail__catalog-card-meta--muted">
                                                                        <HighlightSearchText
                                                                            text={metaSecondary}
                                                                            tokens={detailSearchTokens}
                                                                            className="compras-catalog-row__name-highlight"
                                                                        />
                                                                    </p>
                                                                ) : null}
                                                                <p className="pv-detail__catalog-card-date">
                                                                    Últ. actualización:{' '}
                                                                    {formatDetailDate(row.fecha)}
                                                                </p>
                                                            </div>
                                                            <div className="pv-detail__catalog-card-price">
                                                                <span className="compras-catalog-row__price compras-catalog-row__price--hero">
                                                                    {precioShow > 0
                                                                        ? formatCop(Math.round(precioShow))
                                                                        : '—'}
                                                                </span>
                                                                {row.precioIva > 0 ? (
                                                                    <span className="pv-detail__catalog-card-price-hint">
                                                                        con IVA
                                                                    </span>
                                                                ) : null}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p className="compras-catalog__empty">
                                                Ningún ítem coincide con la búsqueda o los filtros.
                                            </p>
                                        )
                                    ) : (
                                        <p className="compras-catalog__empty">
                                            Este proveedor aún no tiene ítems en su catálogo.
                                        </p>
                                    )}
                                </>
                            ) : null}

                            {activeTab === TABS.HISTORIAL ? (
                                <>
                                    {historialLoading ? (
                                        <>
                                            <OrdenRowSkeleton />
                                            <OrdenRowSkeleton />
                                            <OrdenRowSkeleton />
                                        </>
                                    ) : historialRows.length ? (
                                        historialRowsFiltrados.length ? (
                                            <div className="pv-detail__hist-table" role="table">
                                                <div className="pv-detail__hist-head" role="row">
                                                    <span role="columnheader">Ítem</span>
                                                    <span role="columnheader">Fecha</span>
                                                    <span role="columnheader">Precio ant.</span>
                                                    <span role="columnheader">Precio nuevo</span>
                                                    <span role="columnheader">Variación</span>
                                                </div>
                                                {historialRowsFiltrados.map((r) => (
                                                    <div key={r.key} className="pv-detail__hist-row" role="row">
                                                        <span className="pv-detail__hist-cell pv-detail__hist-cell--item">
                                                            <HighlightSearchText
                                                                text={r.itemNombre}
                                                                tokens={detailSearchTokens}
                                                                className="compras-catalog-row__name-highlight"
                                                            />
                                                        </span>
                                                        <span className="pv-detail__hist-cell">
                                                            {formatDetailDate(r.fecha)}
                                                        </span>
                                                        <span className="pv-detail__hist-cell">
                                                            {r.precioAnt != null && r.precioAnt > 0
                                                                ? formatCop(Math.round(r.precioAnt))
                                                                : '—'}
                                                        </span>
                                                        <span className="pv-detail__hist-cell">
                                                            {r.precioNuevo > 0
                                                                ? formatCop(Math.round(r.precioNuevo))
                                                                : '—'}
                                                        </span>
                                                        <span className="pv-detail__hist-cell">
                                                            {r.variacion != null
                                                                ? `${r.variacion >= 0 ? '+' : ''}${r.variacion.toFixed(1)} %`
                                                                : '—'}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="compras-catalog__empty">
                                                Ningún registro coincide con la búsqueda.
                                            </p>
                                        )
                                    ) : (
                                        <p className="compras-catalog__empty">
                                            No hay cambios de precio registrados para este proveedor.
                                        </p>
                                    )}
                                </>
                            ) : null}
                        </section>

                        {locationOneLine ? (
                            <p className="compras-catalog__results-hint pv-detail__location-hint">
                                {locationOneLine}
                            </p>
                        ) : null}

                        {params.get('w') === 'updateProvider' ? (
                            <ModalUpdateProvider />
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}
