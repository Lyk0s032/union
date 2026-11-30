import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import AddPrice from './addPrice';
import * as actions from '../../../store/action/action';
import { useDispatch, useSelector } from 'react-redux';
import { MdArrowBack } from 'react-icons/md';
import MpProviderPriceHistoryModal from './MpProviderPriceHistoryModal';
import MpItemPriceHistoryModal from './MpItemPriceHistoryModal';
import ModaUpdateMp from '../modal/updateMp';
import { HiOutlineCube } from 'react-icons/hi2';
import MpDetailHeaderMenu from './MpDetailHeaderMenu';
import {
    formatSentenceCase,
    getMateriaDisplayNames,
    resolveMateriaLineaName,
} from '../utils/searchMateriaPrima.jsx';
import { TbRulerMeasure } from 'react-icons/tb';
import { AiOutlinePlus } from 'react-icons/ai';
import { averageWithAndWithoutIva, formatCop } from './mpPriceDisplayUtils';

function mpOptionalMetaValue(raw) {
    const text =
        raw != null && String(raw).trim() !== '' ? String(raw).trim() : null;
    return { text, empty: !text };
}

export default function ShowMateriaPrima({
    onRequestClose,
    primaId: primaIdProp,
    isClosing = false,
}) {
    const [params, setParams] = useSearchParams();
    const resolvedPrimaId = primaIdProp ?? params.get('prima');
    const frozenPrimaRef = useRef(null);

    const closeDetail = useCallback(() => {
        if (onRequestClose) {
            onRequestClose();
            return;
        }
        const next = new URLSearchParams(params);
        if (!next.get('prima')) return;
        next.delete('prima');
        next.delete('graph');
        next.delete('materia');
        if (next.get('u') === 'now') next.delete('u');
        setParams(next, { replace: true });
    }, [onRequestClose, params, setParams]);
    const [includeProvider, setIncludeProvider] = useState(false);
    const [menuLoading, setMenuLoading] = useState(false);
    const [providerHistoryModal, setProviderHistoryModal] = useState(null);
    const [itemHistoryModalOpen, setItemHistoryModalOpen] = useState(false);

    const dispatch = useDispatch();

    const mt = useSelector(store => store.prima);
    const { prima, loadingPrima } = mt;
    const usuario = useSelector((store) => store.usuario);
    const { user } = usuario;
    const system = useSelector((store) => store.system);
    const { lineas } = system;

    const lineasById = useMemo(() => {
        const map = new Map();
        (lineas || [])
            .filter((l) => l.type === 'MP')
            .forEach((l) => map.set(String(l.id), l));
        return map;
    }, [lineas]);

    useEffect(() => {
        if (isClosing || !resolvedPrimaId) return;
        dispatch(actions.axiosToGetPrima(true, resolvedPrimaId));
    }, [resolvedPrimaId, dispatch, isClosing]);

    const primaReady =
        prima &&
        prima !== 404 &&
        prima !== 'notrequest' &&
        String(prima.id) === String(resolvedPrimaId);

    if (primaReady) {
        frozenPrimaRef.current = prima;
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

    const viewPrima = isClosing ? frozenPrimaRef.current : primaReady ? prima : null;

    if (!resolvedPrimaId && !isClosing) {
        return null;
    }

    if (!viewPrima) {
        if (isClosing) {
            return null;
        }
        if (!loadingPrima && (prima == 404 || prima == 'notrequest')) {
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

    const measureLabel = formatSentenceCase(
        [viewPrima.medida, viewPrima.unidad].filter(Boolean).join(' ') || 'Sin medida'
    );
    const lineaName = resolveMateriaLineaName(viewPrima, lineasById);
    const displayLine = lineaName
        ? formatSentenceCase(lineaName)
        : formatSentenceCase('Sin línea');
    const { primaryName } = getMateriaDisplayNames(viewPrima);
    const displayName = (primaryName ?? '').toLocaleUpperCase('es');
    const priceAverages = averageWithAndWithoutIva(viewPrima.prices);
    const volumenMeta = mpOptionalMetaValue(viewPrima.volumen);
    const pesoMeta = mpOptionalMetaValue(viewPrima.peso);

    const handleEdit = () => {
        params.set('u', 'now');
        setParams(params);
    };

    const handleIncludeProvider = () => {
        setIncludeProvider(true);
    };

    const handleDelete = async () => {
        try {
            setMenuLoading(true);
            const body = {
                materiaId: viewPrima.id,
                userId: user?.user?.id,
            };
            await axios.delete('/api/materia/materia/remove', { data: body });
            dispatch(actions.HandleAlerta('Eliminado con éxito', 'positive'));
            dispatch(actions.axiosToGetPrimas(false));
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
                        <MpDetailHeaderMenu
                            itemName={displayName}
                            loading={menuLoading}
                            onEdit={handleEdit}
                            onIncludeProvider={handleIncludeProvider}
                            onDelete={handleDelete}
                        />
                    </div>
                </div>
                <div className="bodyProvider">
                    <div className="containerBodyProvider mp-detail-content">
                        <div className="compras-catalog-row compras-catalog-row--static compras-catalog-row--detail-head">
                            <div className="compras-catalog-row__main">
                                <div className="compras-catalog-row__lead">
                                    <span
                                        className="compras-catalog-row__id-badge"
                                        aria-hidden="true"
                                    >
                                        {viewPrima.id}
                                    </span>
                                    <div className="compras-catalog-row__body">
                                        <p className="compras-catalog-row__name">{displayName}</p>
                                        <div className="compras-catalog-row__details">
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--unit">
                                                <TbRulerMeasure
                                                    className="compras-catalog-row__detail-icon"
                                                    aria-hidden
                                                />
                                                {measureLabel}
                                            </span>
                                            <span
                                                className={`compras-catalog-row__detail compras-catalog-row__detail--line${
                                                    lineaName ? '' : ' compras-catalog-row__detail--muted'
                                                }`}
                                            >
                                                <HiOutlineCube
                                                    className="compras-catalog-row__detail-icon"
                                                    aria-hidden
                                                />
                                                {displayLine}
                                            </span>
                                        </div>
                                        <div className="compras-catalog-row__details compras-catalog-row__details--meta">
                                            <span className="compras-catalog-row__detail compras-catalog-row__detail--unit compras-catalog-row__meta-field">
                                                <span className="compras-catalog-row__meta-label">
                                                    Volumen
                                                </span>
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
                                                <span className="compras-catalog-row__meta-label">
                                                    Peso
                                                </span>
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
                                <span className="compras-catalog__results-hint">
                                    Precio promedio
                                </span>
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
                                            Sin IVA{' '}
                                            {formatCop(Math.round(priceAverages.sinIva))}
                                        </span>
                                    </button>
                                ) : (
                                    <span className="compras-catalog-row__price compras-catalog-row__price--muted">
                                        Sin precio
                                    </span>
                                )}
                            </div>
                        </div>

                        <section aria-labelledby="mp-detail-proveedores-title">
                            <p
                                id="mp-detail-proveedores-title"
                                className="compras-catalog__results-hint compras-catalog__results-hint--section"
                            >
                                Proveedores
                            </p>
                            <AddPrice
                                prima={viewPrima}
                                detailLayout
                                includeProvider={includeProvider}
                                onIncludeProviderChange={setIncludeProvider}
                                onOpenProviderHistory={setProviderHistoryModal}
                            />
                        </section>

                        {!isClosing && params.get('u') ? (
                            <ModaUpdateMp prima={viewPrima} />
                        ) : null}

                        {!isClosing && providerHistoryModal ? (
                            <MpProviderPriceHistoryModal
                                materiaId={viewPrima.id}
                                proveedor={providerHistoryModal.proveedor}
                                currentPriceRecord={providerHistoryModal.currentPriceRecord}
                                initialHistory={providerHistoryModal.history}
                                onClose={() => setProviderHistoryModal(null)}
                            />
                        ) : null}

                        {!isClosing && itemHistoryModalOpen ? (
                            <MpItemPriceHistoryModal
                                itemName={displayName}
                                materiaId={viewPrima.id}
                                prices={viewPrima.prices}
                                onClose={() => setItemHistoryModalOpen(false)}
                            />
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
}