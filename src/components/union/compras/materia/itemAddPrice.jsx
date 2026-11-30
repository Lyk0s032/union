import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import * as actions from '../../../store/action/action';
import axios from 'axios';
import { MdClose } from 'react-icons/md';
import { HiArrowDown, HiArrowUp } from 'react-icons/hi2';
import { useSearchParams } from 'react-router-dom';
import { formatRelativePriceAge, formatCop, variationFromPriceHistory } from './mpPriceDisplayUtils';
import MpProviderPriceRowMenu from './MpProviderPriceRowMenu';

export default function ItemAddPrice(props) {
    const precio = props.precio;
    const detailLayout = props.detailLayout === true;
    const priceHistory = props.priceHistory;
    const catalogItemType = props.catalogItemType === 'pt' ? 'pt' : 'mp';

    const [valor, setValor] = useState(precio.descuentos);
    const materiaPrima = useSelector((store) => store.prima);
    const { prima, producto } = materiaPrima;
    const catalogItem = catalogItemType === 'pt' ? producto : prima;
    const [update, setUpdate] = useState(false);
    const [removeLoading, setRemoveLoading] = useState(false);
    const dispatch = useDispatch();
    const [params, setParams] = useSearchParams();

    useEffect(() => {
        setValor(precio.descuentos);
    }, [precio.descuentos, precio.id]);

    const updatePrice = async () => {
        if (!valor) return dispatch(actions.HandleAlerta('Debes ingresar un valor', 'mistake'));
        if (valor == precio.descuentos)
            return dispatch(actions.HandleAlerta('Debes ingresar un valor diferente'));
        const iva = valor * 0.19;
        const total = Number(Number(valor) + Number(iva)).toFixed(0);
        const body =
            catalogItemType === 'pt'
                ? {
                      productoId: catalogItem.id,
                      pvId: precio.proveedor.id,
                      price: total,
                      iva,
                      descuentos: valor,
                  }
                : {
                      mtId: catalogItem.id,
                      pvId: precio.proveedor.id,
                      price: total,
                      iva,
                      descuentos: valor,
                  };
        const giveUrl = catalogItemType === 'pt' ? '/api/mt/price/pt/give' : '/api/mt/price/give';
        await axios
            .post(giveUrl, body)
            .then(() => {
                if (catalogItemType === 'pt') {
                    dispatch(actions.axiosToGetProducto(false, catalogItem.id));
                    dispatch(actions.axiosToGetProductos(false));
                } else {
                    dispatch(actions.axiosToGetPrima(false, catalogItem.id));
                    dispatch(actions.axiosToGetPrimas(false));
                }
                dispatch(actions.HandleAlerta('Valor actualizado con éxito', 'positive'));
                setUpdate(false);
            })
            .catch((err) => {
                console.log(err);
                dispatch(actions.HandleAlerta('Debes ingresar un valor', 'mistake'));
            });
    };

    const removePrice = async () => {
        setRemoveLoading(true);
        try {
            const body = { priceId: precio.id };
            const removeUrl = catalogItemType === 'pt' ? '/api/mt/price/pt/remove' : '/api/mt/price/remove';
            await axios.put(removeUrl, body);
            if (catalogItemType === 'pt') {
                dispatch(actions.axiosToGetProducto(false, catalogItem.id));
                dispatch(actions.axiosToGetProductos(false));
            } else {
                dispatch(actions.axiosToGetPrima(false, catalogItem.id));
                dispatch(actions.axiosToGetPrimas(false));
            }
            dispatch(actions.HandleAlerta('Valor removido con éxito', 'positive'));
            setUpdate(false);
        } catch (err) {
            console.log(err);
            dispatch(actions.HandleAlerta('No hemos logrado remover esto.', 'mistake'));
        } finally {
            setRemoveLoading(false);
        }
    };

    const openProviderHistory = () => {
        if (detailLayout && props.onOpenProviderHistory) {
            props.onOpenProviderHistory({
                proveedor: precio.proveedor,
                currentPriceRecord: precio,
                history: priceHistory,
            });
            return;
        }
        params.set('graph', precio.proveedor.id);
        setParams(params);
    };

    const relativeAge = formatRelativePriceAge(precio);
    const variation =
        detailLayout && priceHistory
            ? variationFromPriceHistory(priceHistory)
            : null;

    if (detailLayout) {
        return (
            <div className="compras-catalog-row compras-catalog-row--provider">
                <div className="compras-catalog-row__main">
                    <button
                        type="button"
                        className="compras-catalog-row__provider-link"
                        title="Ver historial de precios"
                        onClick={openProviderHistory}
                    >
                        <p className="compras-catalog-row__name">{precio.proveedor.nombre}</p>
                        <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                            NIT {precio.proveedor.nit || '—'}
                        </span>
                    </button>
                    {update ? (
                        <div className="compras-catalog-row__inline-actions">
                            <button
                                type="button"
                                className="compras-catalog__btn"
                                onClick={updatePrice}
                            >
                                Guardar
                            </button>
                            <button
                                type="button"
                                className="compras-catalog__btn"
                                onClick={() => {
                                    setUpdate(false);
                                    setValor(precio.descuentos);
                                }}
                            >
                                Cancelar
                            </button>
                        </div>
                    ) : null}
                </div>
                <div className="compras-catalog-row__price-col compras-catalog-row__price-col--base">
                    {update ? (
                        <input
                            type="text"
                            className="compras-catalog-row__price-input"
                            value={valor}
                            onChange={(e) => setValor(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.code === 'Enter') updatePrice();
                                if (e.code === 'Escape') {
                                    setUpdate(false);
                                    setValor(precio.descuentos);
                                }
                            }}
                        />
                    ) : (
                        <span className="compras-catalog-row__price">
                            {formatCop(precio.descuentos)}
                        </span>
                    )}
                </div>
                <div className="compras-catalog-row__price-col compras-catalog-row__price-col--iva">
                    <span className="compras-catalog-row__price">{formatCop(precio.valor)}</span>
                </div>
                <div className="compras-catalog-row__price-col compras-catalog-row__price-col--variation">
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
                <div
                    className={`compras-catalog-row__price-col compras-catalog-row__price-col--age${
                        relativeAge.stale ? ' compras-catalog-row__price-col--stale' : ''
                    }`}
                >
                    <span className="compras-catalog-row__detail">{relativeAge.label}</span>
                    {relativeAge.stale ? (
                        <span className="compras-catalog-row__detail compras-catalog-row__detail--stale">
                            Precio antiguo
                        </span>
                    ) : null}
                </div>
                <MpProviderPriceRowMenu
                    providerName={precio.proveedor.nombre}
                    loading={removeLoading}
                    onRegisterPrice={() => setUpdate(true)}
                    onRemove={removePrice}
                />
            </div>
        );
    }

    return (
        <tr>
            <td className="medium" onClick={openProviderHistory}>
                <div className="proveedorData">
                    <div className="letter">
                        <h1>{precio.proveedor.nombre[0]}</h1>
                    </div>
                    <div className="dataProvider">
                        <h3>
                            {precio.proveedor.nombre} - {precio.proveedor.id}
                        </h3>
                        <span style={{ color: '#666', fontWeight: 400, fontSize: 11 }}>
                            Ult. {precio.createdAt.split('T')[0]}
                        </span>
                    </div>
                </div>
            </td>
            <td className="price">
                <h3>
                    {valor &&
                        new Intl.NumberFormat('es-CO', { currency: 'COP' }).format(
                            precio.descuentos
                        )}{' '}
                    COP
                </h3>
            </td>
            <td className="price">
                <h3>
                    {new Intl.NumberFormat('es-CO', { currency: 'COP' }).format(precio.valor)} COP
                </h3>
            </td>
            <td className="porcentage">
                <span> </span>
            </td>
            {!update ? (
                <td className="price" onDoubleClick={() => setUpdate(true)}>
                    <h3>{new Intl.NumberFormat('es-CO', { currency: 'COP' }).format(valor)}</h3>
                </td>
            ) : (
                <td>
                    <div className="inputDiv">
                        <input
                            type="text"
                            id={precio.id}
                            onChange={(e) => setValor(e.target.value)}
                            value={valor}
                            onKeyDown={(e) => {
                                if (e.code === 'Enter') {
                                    if (!valor || valor == 0)
                                        dispatch(actions.HandleAlerta('Debes ingresar un valor'));
                                    updatePrice();
                                }
                                if (e.code === 'Escape') {
                                    setUpdate(false);
                                }
                            }}
                        />
                    </div>
                </td>
            )}
            <td className="remove">
                <button type="button" onClick={removePrice}>
                    <MdClose className="icon" />
                </button>
            </td>
        </tr>
    );
}
