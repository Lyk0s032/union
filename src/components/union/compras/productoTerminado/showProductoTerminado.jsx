import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import * as actions from '../../../store/action/action';
import { useDispatch, useSelector } from 'react-redux';
import { MdArrowBack } from 'react-icons/md';
import { HiOutlineCube } from 'react-icons/hi2';
import { HiFolder } from 'react-icons/hi2';
import { TbRulerMeasure } from 'react-icons/tb';
import { AiOutlinePlus } from 'react-icons/ai';
import AddPrice from '../materia/addPrice';
import NewProviderPrice from '../materia/newProvider';
import ModaUpdateProducto from '../modal/updateProduct';
import MpProviderPriceHistoryModal from '../materia/MpProviderPriceHistoryModal';
import MpItemPriceHistoryModal from '../materia/MpItemPriceHistoryModal';
import PtDetailHeaderMenu from './PtDetailHeaderMenu';
import {
    formatSentenceCase,
    getProductoTerminadoDisplayNames,
    resolveProductoCategoriaName,
    resolveProductoLineaName,
} from '../utils/searchProductoTerminadoCatalog.jsx';
import { averageWithAndWithoutIva, formatCop } from '../materia/mpPriceDisplayUtils';

const ptHistoryUrl = (productoId, proveedorId) =>
    `/api/materia/get/productoPrice/all/${productoId}/${proveedorId}`;

function optionalMetaValue(raw) {
    const text = raw != null && String(raw).trim() !== '' ? String(raw).trim() : null;
    return { text, empty: !text };
}

export default function ShowProductoTerminado({
    onRequestClose,
    productoId: productoIdProp,
    isClosing = false,
}) {
    const [params, setParams] = useSearchParams();
    const resolvedProductoId = productoIdProp ?? params.get('producto');
    const frozenProductoRef = useRef(null);

    const closeDetail = useCallback(() => {
        if (onRequestClose) {
            onRequestClose();
            return;
        }
        const next = new URLSearchParams(params);
        if (!next.get('producto')) return;
        next.delete('producto');
        next.delete('graph');
        if (next.get('u') === 'now') next.delete('u');
        setParams(next, { replace: true });
    }, [onRequestClose, params, setParams]);

    const [includeProvider, setIncludeProvider] = useState(false);
    const [menuLoading, setMenuLoading] = useState(false);
    const [providerHistoryModal, setProviderHistoryModal] = useState(null);
    const [itemHistoryModalOpen, setItemHistoryModalOpen] = useState(false);

    const dispatch = useDispatch();
    const mt = useSelector((store) => store.prima);
    const { producto, loadingProducto } = mt;
    const usuario = useSelector((store) => store.usuario);
    const { user } = usuario;
    const system = useSelector((store) => store.system);
    const { lineas, categorias } = system;

    const lineasById = useMemo(() => {
        const map = new Map();
        (lineas || [])
            .filter((l) => l.type === 'comercial')
            .forEach((l) => map.set(String(l.id), l));
        return map;
    }, [lineas]);

    const categoriasById = useMemo(() => {
        const map = new Map();
        (categorias || []).forEach((c) => map.set(String(c.id), c));
        return map;
    }, [categorias]);

    useEffect(() => {
        if (isClosing || !resolvedProductoId) return;
        dispatch(actions.axiosToGetProducto(true, resolvedProductoId));
    }, [resolvedProductoId, dispatch, isClosing]);

    const productoReady =
        producto &&
        producto !== 404 &&
        producto !== 'notrequest' &&
        String(producto.id) === String(resolvedProductoId);

    if (productoReady) {
        frozenProductoRef.current = producto;
    }

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (providerHistoryModal) {
                e.preventDefault();
                setProviderHistoryModal(null);
                return;
            }
            if (itemHistoryModalOpen) {
                e.preventDefault();
                setItemHistoryModalOpen(false);
                return;
            }
            if (params.get('u')) {
                e.preventDefault();
                const next = new URLSearchParams(params);
                next.delete('u');
                setParams(next, { replace: true });
                return;
            }
            if (includeProvider) {
                e.preventDefault();
                setIncludeProvider(false);
                return;
            }
            e.preventDefault();
            closeDetail();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [
        providerHistoryModal,
        itemHistoryModalOpen,
        params,
        setParams,
        includeProvider,
        closeDetail,
    ]);

    const viewProducto = isClosing ? frozenProductoRef.current : productoReady ? producto : null;

    if (!resolvedProductoId && !isClosing) {
        return null;
    }

    if (!viewProducto) {
        if (isClosing) {
            return null;
        }
        if (!loadingProducto && (producto == 404 || producto == 'notrequest')) {
            return (
                <div className="showProveedor">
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
            <div className="showProveedor">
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

    const prices = viewProducto.productPrices || [];
    const unidadLabel =
        viewProducto.unidad === 'mt2'
            ? (() => {
                  const raw =
                      viewProducto.medida != null
                          ? String(viewProducto.medida).trim()
                          : '';
                  return raw || 'mt2';
              })()
            : null;

    const lineaName = resolveProductoLineaName(viewProducto, lineasById);
    const categoriaName = resolveProductoCategoriaName(viewProducto, categoriasById);
    const displayLine = lineaName
        ? formatSentenceCase(lineaName)
        : formatSentenceCase('Sin línea');
    const displayCat = categoriaName
        ? formatSentenceCase(categoriaName)
        : formatSentenceCase('Sin categoría');

    const { primaryName, alternateName } = getProductoTerminadoDisplayNames(viewProducto);
    const displayName = (primaryName ?? '').toLocaleUpperCase('es');
    const priceAverages = averageWithAndWithoutIva(prices);
    const volumenMeta = optionalMetaValue(viewProducto.volumen);
    const pesoMeta = optionalMetaValue(viewProducto.peso);

    const handleEdit = () => {
        const next = new URLSearchParams(params);
        next.set('u', 'now');
        setParams(next);
    };

    const handleDuplicate = async () => {
        try {
            setMenuLoading(true);
            await axios.get(
                `/api/materia/producto/clonar/${viewProducto.id}/${user?.user?.id}`
            );
            dispatch(actions.HandleAlerta('Clonado con éxito', 'positive'));
            dispatch(actions.axiosToGetProductos(false));
            closeDetail();
        } catch {
            dispatch(actions.HandleAlerta('No hemos logrado clonar este producto', 'mistake'));
        } finally {
            setMenuLoading(false);
        }
    };

    const handleDelete = async () => {
        try {
            setMenuLoading(true);
            const body = {
                productoId: viewProducto.id,
                userId: user?.user?.id,
            };
            await axios.delete('/api/materia/producto/remove', { data: body });
            dispatch(actions.HandleAlerta('Eliminado con éxito', 'positive'));
            dispatch(actions.axiosToGetProductos(false));
            closeDetail();
        } catch {
            dispatch(actions.HandleAlerta('No hemos logrado eliminar este producto', 'mistake'));
        } finally {
            setMenuLoading(false);
        }
    };

    return (
        <div className="showProveedor showProveedor--mpNotion">
            <div className="containerShow">
                <div className="topProvider topProvider--backOnly">
                    <div className="divideTop divideTop--toolbar">
                        <button type="button" onClick={closeDetail} aria-label="Regresar">
                            <MdArrowBack className="icon" />
                        </button>
                        <PtDetailHeaderMenu
                            itemName={displayName}
                            loading={menuLoading}
                            onDuplicate={handleDuplicate}
                            onDelete={handleDelete}
                        />
                    </div>
                </div>
                <div className="bodyProvider">
                    <div className="containerBodyProvider mp-detail-content">
                        <div className="compras-catalog-row compras-catalog-row--static compras-catalog-row--detail-head">
                            <div className="compras-catalog-row__main">
                                <div className="compras-catalog-row__lead">
                                    <span className="compras-catalog-row__id-badge" aria-hidden="true">
                                        {viewProducto.id}
                                    </span>
                                    <div className="compras-catalog-row__body">
                                        <p className="compras-catalog-row__name">{displayName}</p>
                                        {alternateName ? (
                                            <p className="compras-catalog-row__name compras-catalog-row__name--secondary">
                                                {alternateName.toLocaleUpperCase('es')}
                                            </p>
                                        ) : null}
                                        <div className="compras-catalog-row__details compras-catalog-row__details--stack">
                                            <span
                                                className={`compras-catalog-row__detail${
                                                    categoriaName ? '' : ' compras-catalog-row__detail--muted'
                                                }`}
                                            >
                                                <HiFolder
                                                    className="compras-catalog-row__detail-icon"
                                                    aria-hidden
                                                />
                                                {displayCat}
                                            </span>
                                            <span
                                                className={`compras-catalog-row__detail${
                                                    lineaName ? '' : ' compras-catalog-row__detail--muted'
                                                }`}
                                            >
                                                <HiOutlineCube
                                                    className="compras-catalog-row__detail-icon"
                                                    aria-hidden
                                                />
                                                {displayLine}
                                            </span>
                                            {unidadLabel ? (
                                                <span className="compras-catalog-row__detail">
                                                    <TbRulerMeasure
                                                        className="compras-catalog-row__detail-icon"
                                                        aria-hidden
                                                    />
                                                    {unidadLabel}
                                                </span>
                                            ) : null}
                                        </div>
                                        <div className="compras-catalog-row__details compras-catalog-row__details--meta">
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--unit compras-catalog-row__meta-field">
                                                <span className="compras-catalog-row__meta-label">Volumen</span>
                                                {volumenMeta.empty ? (
                                                    <button
                                                        type="button"
                                                        className="compras-catalog-row__meta-add"
                                                        onClick={handleEdit}
                                                        aria-label="Agregar volumen"
                                                    >
                                                        <AiOutlinePlus aria-hidden />
                                                    </button>
                                                ) : (
                                                    <span className="compras-catalog-row__meta-value">
                                                        {volumenMeta.text}
                                                    </span>
                                                )}
                                            </span>
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--line compras-catalog-row__meta-field">
                                                <span className="compras-catalog-row__meta-label">Peso</span>
                                                {pesoMeta.empty ? (
                                                    <button
                                                        type="button"
                                                        className="compras-catalog-row__meta-add"
                                                        onClick={handleEdit}
                                                        aria-label="Agregar peso"
                                                    >
                                                        <AiOutlinePlus aria-hidden />
                                                    </button>
                                                ) : (
                                                    <span className="compras-catalog-row__meta-value">
                                                        {pesoMeta.text}
                                                    </span>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div
                            className="compras-catalog-row compras-catalog-row--static compras-catalog-row--detail-summary"
                            aria-label="Resumen de precio promedio"
                        >
                            <div className="compras-catalog-row__main">
                                <span className="compras-catalog__results-hint">Precio promedio</span>
                            </div>
                            <div className="compras-catalog-row__price-col">
                                {priceAverages.conIva != null ? (
                                    <button
                                        type="button"
                                        className="compras-catalog-row__price-history-trigger"
                                        title="Ver historial de precios"
                                        onClick={() => setItemHistoryModalOpen(true)}
                                    >
                                        <span className="compras-catalog-row__price compras-catalog-row__price--hero">
                                            {formatCop(Math.round(priceAverages.conIva))}
                                        </span>
                                        <span className="compras-catalog__results-hint">
                                            Sin IVA {formatCop(Math.round(priceAverages.sinIva))}
                                        </span>
                                    </button>
                                ) : (
                                    <span className="compras-catalog-row__price compras-catalog-row__price--muted">
                                        Sin precio
                                    </span>
                                )}
                            </div>
                        </div>

                        <section aria-labelledby="pt-detail-proveedores-title">
                            <p
                                id="pt-detail-proveedores-title"
                                className="compras-catalog__results-hint compras-catalog__results-hint--section"
                            >
                                Proveedores
                            </p>
                            <AddPrice
                                prima={viewProducto}
                                detailLayout
                                catalogItemType="pt"
                                includeProvider={includeProvider}
                                onIncludeProviderChange={setIncludeProvider}
                                onOpenProviderHistory={setProviderHistoryModal}
                                historyUrl={ptHistoryUrl}
                                newProviderSlot={
                                    <NewProviderPrice
                                        prima={viewProducto}
                                        catalogItemType="pt"
                                        onClose={() => setIncludeProvider(false)}
                                    />
                                }
                            />
                        </section>

                        {!isClosing && params.get('u') ? (
                            <ModaUpdateProducto producto={viewProducto} />
                        ) : null}

                        {!isClosing && providerHistoryModal ? (
                            <MpProviderPriceHistoryModal
                                materiaId={viewProducto.id}
                                proveedor={providerHistoryModal.proveedor}
                                currentPriceRecord={providerHistoryModal.currentPriceRecord}
                                initialHistory={providerHistoryModal.history}
                                onClose={() => setProviderHistoryModal(null)}
                                historyUrl={ptHistoryUrl}
                            />
                        ) : null}

                        {!isClosing && itemHistoryModalOpen ? (
                            <MpItemPriceHistoryModal
                                itemName={displayName}
                                materiaId={viewProducto.id}
                                prices={prices}
                                onClose={() => setItemHistoryModalOpen(false)}
                                historyUrl={ptHistoryUrl}
                            />
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}
