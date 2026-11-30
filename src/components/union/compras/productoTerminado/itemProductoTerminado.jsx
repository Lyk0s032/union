import axios from 'axios';
import React, { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import * as actions from '../../../store/action/action';
import ItemCatalogRowMenu from '../utils/ItemCatalogRowMenu';
import {
    formatSentenceCase,
    getProductoTerminadoDisplayNames,
    HighlightProductoSearchText,
    resolveProductoCategoriaName,
    resolveProductoLineaName,
} from '../utils/searchProductoTerminadoCatalog.jsx';
import { HiOutlineCube } from 'react-icons/hi2';
import { HiFolder } from 'react-icons/hi2';
import { TbRulerMeasure } from 'react-icons/tb';

function formatPromedio(producto) {
    const prices = producto.productPrices;
    if (!prices?.length) return null;
    const sum = prices.reduce((acc, p) => Number(acc) + Number(p.valor), 0);
    return sum / prices.length;
}

export default function ItemProductoTerminado(props) {
    const pv = props.pv;
    const layout = props.layout || 'table';
    const searchTokens = props.searchTokens || [];
    const isActive = props.isActive;
    const rowRef = props.rowRef;
    const lineasById = props.lineasById;
    const categoriasById = props.categoriasById;

    const [params, setParams] = useSearchParams();
    const usuario = useSelector((store) => store.usuario);
    const { user } = usuario;
    const [loading, setLoading] = useState(false);
    const dispatch = useDispatch();

    const promedio = useMemo(() => formatPromedio(pv), [pv]);

    const { primaryName } = getProductoTerminadoDisplayNames(pv);
    const primaryUpper = (primaryName ?? '').toLocaleUpperCase('es');

    /** Solo mt2: medida tal cual o "mt2" (sin repetir unidad; no fila para valor estático). */
    const measureLabel = useMemo(() => {
        if (pv.unidad !== 'mt2') return null;
        const raw = pv.medida != null ? String(pv.medida).trim() : '';
        return raw || 'mt2';
    }, [pv.medida, pv.unidad]);

    const categoriaName = resolveProductoCategoriaName(pv, categoriasById);
    const lineaName = resolveProductoLineaName(pv, lineasById);
    const displayCat = categoriaName ? formatSentenceCase(categoriaName) : null;
    const displayLine = lineaName ? formatSentenceCase(lineaName) : null;

    const openItem = () => {
        props.onOpenDetail?.();
        params.set('producto', pv.id);
        setParams(params);
    };

    const openEdit = () => {
        props.onOpenDetail?.();
        params.set('producto', String(pv.id));
        params.set('u', 'now');
        setParams(params);
    };

    const handleCloneProducto = async () => {
        try {
            setLoading(true);
            await axios.get(`/api/materia/producto/clonar/${pv.id}/${user.user.id}`);
            dispatch(actions.HandleAlerta('Clonado con éxito', 'positive'));
            dispatch(actions.axiosToGetProductos(false));
        } catch (error) {
            dispatch(actions.HandleAlerta('No hemos logrado clonar este producto', 'mistake'));
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteProducto = async () => {
        try {
            setLoading(true);
            const body = {
                productoId: pv.id,
                userId: user.user.id,
            };
            await axios.delete('/api/materia/producto/remove', { data: body });
            dispatch(actions.HandleAlerta('Eliminado con éxito', 'positive'));
            dispatch(actions.axiosToGetProductos(false));
        } catch {
            dispatch(actions.HandleAlerta('No hemos logrado eliminar este producto', 'mistake'));
        } finally {
            setLoading(false);
        }
    };

    const priceNode =
        promedio != null ? (
            <span className="compras-catalog-row__price">
                {new Intl.NumberFormat('es-CO').format(Math.round(promedio))}
            </span>
        ) : (
            <span className="compras-catalog-row__price compras-catalog-row__price--muted">
                Sin precio
            </span>
        );

    const menu = (
        <ItemCatalogRowMenu
            layout={layout === 'row' ? 'row' : 'table'}
            itemName={primaryUpper}
            loading={loading}
            onView={openItem}
            onEdit={openEdit}
            onDuplicate={handleCloneProducto}
            onDelete={handleDeleteProducto}
        />
    );

    if (layout === 'row') {
        return (
            <div
                ref={rowRef}
                className={`compras-catalog-row${isActive ? ' compras-catalog-row--active' : ''}`}
                role="button"
                tabIndex={-1}
                onClick={openItem}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openItem();
                    }
                }}
            >
                <div className="compras-catalog-row__main">
                    <div className="compras-catalog-row__lead">
                        <span className="compras-catalog-row__id-badge" aria-hidden="true">
                            {pv.id}
                        </span>
                        <div className="compras-catalog-row__body">
                            <p className="compras-catalog-row__name compras-catalog-row__name--multiline">
                                <HighlightProductoSearchText
                                    text={primaryUpper}
                                    tokens={searchTokens}
                                />
                            </p>
                            <div className="compras-catalog-row__details compras-catalog-row__details--stack">
                                <span
                                    className={`compras-catalog-row__detail${
                                        displayCat ? '' : ' compras-catalog-row__detail--muted'
                                    }`}
                                >
                                    <HiFolder className="compras-catalog-row__detail-icon" aria-hidden />
                                    {displayCat || formatSentenceCase('Sin categoría')}
                                </span>
                                <span
                                    className={`compras-catalog-row__detail${
                                        displayLine ? '' : ' compras-catalog-row__detail--muted'
                                    }`}
                                >
                                    <HiOutlineCube className="compras-catalog-row__detail-icon" aria-hidden />
                                    {displayLine || formatSentenceCase('Sin línea')}
                                </span>
                                {measureLabel ? (
                                    <span className="compras-catalog-row__detail">
                                        <TbRulerMeasure className="compras-catalog-row__detail-icon" aria-hidden />
                                        {measureLabel}
                                    </span>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </div>
                <div className="compras-catalog-row__price-col">{priceNode}</div>
                {menu}
            </div>
        );
    }

    return (
        <tr>
            <td onClick={openItem} className="coding">
                <div className="code">
                    <h3>{pv.id}</h3>
                </div>
            </td>
            <td className="longer" onClick={openItem}>
                <div className="titleNameKitAndData">
                    <div className="extensionColor">
                        <span>{pv.categorium?.name?.toUpperCase() ?? '—'}</span>
                    </div>
                    <div className="nameData">
                        <h3>{pv.item}</h3>
                        <span>{pv.description}</span>
                    </div>
                </div>
            </td>
            <td />
            <td />
            <td className="tdPrice" onClick={openItem}>
                <div className="similarPrice">
                    <h3>
                        {promedio != null
                            ? new Intl.NumberFormat('es-CO', { currency: 'COP' }).format(
                                  Math.round(promedio)
                              )
                            : 'No hay precios aun'}
                    </h3>
                </div>
            </td>
            {menu}
        </tr>
    );
}
