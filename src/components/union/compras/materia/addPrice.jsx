import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import ItemAddPrice from './itemAddPrice';
import NewProviderPrice from './newProvider';
import { sortMateriaPricesNewestFirst } from './mpPriceDisplayUtils';

export default function AddPrice(props) {
    const prima = props.prima;
    const {
        includeProvider: includeProviderProp,
        onIncludeProviderChange,
        detailLayout = false,
        onOpenProviderHistory,
        catalogItemType = 'mp',
        newProviderSlot,
        historyUrl: historyUrlProp,
    } = props;

    const pricesField = catalogItemType === 'pt' ? 'productPrices' : 'prices';
    const prices = prima?.[pricesField];
    const historyUrl =
        historyUrlProp ||
        ((itemId, proveedorId) =>
            catalogItemType === 'pt'
                ? `/api/materia/get/productoPrice/all/${itemId}/${proveedorId}`
                : `/api/materia/get/prices/all/${itemId}/${proveedorId}`);

    const [providerInternal, setProviderInternal] = useState(false);
    const [historyByProveedor, setHistoryByProveedor] = useState({});

    const provider =
        includeProviderProp !== undefined ? includeProviderProp : providerInternal;

    const setProvider = (next) => {
        const value = typeof next === 'function' ? next(provider) : next;
        if (onIncludeProviderChange) onIncludeProviderChange(value);
        else setProviderInternal(value);
    };

    const promedio =
        prices && prices.length ? prices.reduce((acc, p) => Number(acc) + Number(p.valor), 0) : null;

    const sinIva =
        prices && prices.length
            ? prices.reduce((acc, p) => Number(acc) + Number(p.descuentos), 0)
            : null;

    const hasPrices = prices && prices.length > 0;

    const pricesOrdered = useMemo(() => sortMateriaPricesNewestFirst(prices), [prices]);

    const priceKey = useMemo(
        () =>
            (prices || [])
                .map((p) => `${p.id}-${p.updatedAt || p.createdAt}`)
                .join('|'),
        [prices]
    );

    useEffect(() => {
        if (!detailLayout || !prima?.id || !prices?.length) {
            setHistoryByProveedor({});
            return undefined;
        }

        let cancelled = false;

        Promise.all(
            prices.map((p) =>
                axios
                    .get(historyUrl(prima.id, p.proveedor.id))
                    .then((res) => ({
                        proveedorId: p.proveedor.id,
                        history: Array.isArray(res.data) ? res.data : [],
                    }))
                    .catch(() => ({
                        proveedorId: p.proveedor.id,
                        history: [],
                    }))
            )
        ).then((rows) => {
            if (cancelled) return;
            const map = {};
            rows.forEach(({ proveedorId, history }) => {
                map[proveedorId] = history;
            });
            setHistoryByProveedor(map);
        });

        return () => {
            cancelled = true;
        };
    }, [detailLayout, prima?.id, priceKey, prices, historyUrl]);

    const detailProvidersList = (
        <div className="compras-catalog__list compras-catalog__list--providers">
            <div className="compras-catalog__list-head compras-catalog__list-head--providers">
                <span>Proveedor</span>
                <span className="compras-catalog__head-price">Valor base</span>
                <span className="compras-catalog__head-price">Valor con IVA</span>
                <span className="compras-catalog__head-price">Variación</span>
                <span className="compras-catalog__head-price">Actualización</span>
                <span aria-hidden="true" />
            </div>
            {hasPrices ? (
                pricesOrdered.map((pm, i) => (
                    <ItemAddPrice
                        precio={pm}
                        key={pm.id ?? i + 1}
                        detailLayout
                        catalogItemType={catalogItemType}
                        priceHistory={historyByProveedor[pm.proveedor.id]}
                        onOpenProviderHistory={onOpenProviderHistory}
                    />
                ))
            ) : (
                <p className="compras-catalog__empty">
                    Este ítem aún no tiene proveedores asociados.
                </p>
            )}
        </div>
    );

    const tableBlock = detailLayout ? (
        detailProvidersList
    ) : (
        <div className="table">
            <table>
                <thead>
                    <tr>
                        <th>Proveedor</th>
                        <th>Valor base</th>
                        <th>Valor con IVA</th>
                        <th>Variación</th>
                        <th>Nuevo</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {hasPrices ? (
                        pricesOrdered.map((pm, i) => (
                            <ItemAddPrice
                                precio={pm}
                                key={pm.id ?? i + 1}
                                catalogItemType={catalogItemType}
                            />
                        ))
                    ) : (
                        <tr>
                            <td colSpan={6}>Este ítem aún no tiene proveedores asociados.</td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className={`pestana${detailLayout ? ' pestana--mpDetail' : ''}`}>
            <div className="containerPestana">
                {!detailLayout ? (
                    <div className="messageForLastUpdate">
                        {provider ? (
                            <div />
                        ) : (
                            <div>
                                <div className="dataMateria">
                                    <span>
                                        Precio promedio: <br />
                                        <h3>
                                            ${' '}
                                            {new Intl.NumberFormat('es-CO', {
                                                currency: 'COP',
                                            }).format(
                                                Number(Number(promedio) / prices.length).toFixed(0)
                                            )}
                                        </h3>
                                    </span>
                                    <br />
                                    <span>
                                        Promedio sin IVA: <br />
                                        <strong>
                                            {new Intl.NumberFormat('es-CO', {
                                                currency: 'COP',
                                            }).format(
                                                Number(Number(sinIva) / prices.length).toFixed(0)
                                            )}{' '}
                                            COP{' '}
                                        </strong>
                                    </span>
                                    <br />
                                </div>
                            </div>
                        )}
                        <button type="button" onClick={() => setProvider(!provider)}>
                            <span>{provider ? 'Cancelar' : 'Incluir proveedor'}</span>
                        </button>
                    </div>
                ) : null}

                {detailLayout && !provider ? (
                    <div className="compras-catalog__actions compras-catalog__actions--detail">
                        <button
                            type="button"
                            className="compras-catalog__btn"
                            onClick={() => setProvider(true)}
                        >
                            Agregar proveedor
                        </button>
                    </div>
                ) : null}

                {provider ? (
                    newProviderSlot || (
                        <NewProviderPrice prima={prima} onClose={() => setProvider(false)} />
                    )
                ) : (
                    tableBlock
                )}
            </div>
        </div>
    );
}
