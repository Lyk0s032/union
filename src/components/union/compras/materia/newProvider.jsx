import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as actions from '../../../store/action/action';
import { useDispatch } from 'react-redux';
import axios from 'axios';
import {
    formatPriceInputThousands,
    parsePriceInputDigits,
} from './mpPriceDisplayUtils';

const CLOSE_MS = 220;

export default function NewProviderPrice(props) {
    const prima = props.prima;
    const onClose = props.onClose;
    const catalogItemType = props.catalogItemType === 'pt' ? 'pt' : 'mp';

    const [choose, setChoose] = useState(null);
    const [valor, setValor] = useState(null);
    const [provider, setProvier] = useState(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [closing, setClosing] = useState(false);
    const [query, setQuery] = useState('');

    const panelRef = useRef(null);
    const searchInputRef = useRef(null);
    const closingRef = useRef(false);

    const dispatch = useDispatch();

    const requestClose = useCallback(() => {
        if (closingRef.current) return;
        closingRef.current = true;
        setClosing(true);
        window.setTimeout(() => {
            onClose?.();
        }, CLOSE_MS);
    }, [onClose]);

    useEffect(() => {
        searchInputRef.current?.focus();
    }, []);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            requestClose();
        };
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keydown', onKeyDown, false);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keydown', onKeyDown, false);
        };
    }, [requestClose]);

    useEffect(() => {
        setActiveIndex(0);
    }, [provider]);

    const addPrice = async () => {
        const digits = parsePriceInputDigits(valor);
        if (!digits) return dispatch(actions.HandleAlerta('Debes ingresar un valor', 'mistake'));
        if (!choose) return dispatch(actions.HandleAlerta('Debes seleccionar un cliente', 'mistake'));

        const base = Number(digits);
        const iva = base * 0.19;
        const total = Number(Number(base) + Number(iva)).toFixed(0);
        const body =
            catalogItemType === 'pt'
                ? {
                      productoId: prima.id,
                      pvId: choose.id,
                      price: total,
                      iva,
                      descuentos: base,
                  }
                : {
                      mtId: prima.id,
                      pvId: choose.id,
                      price: total,
                      iva,
                      descuentos: base,
                  };
        const giveUrl = catalogItemType === 'pt' ? '/api/mt/price/pt/give' : '/api/mt/price/give';
        const sendPetion = await axios
            .post(giveUrl, body)
            .then(() => {
                if (catalogItemType === 'pt') {
                    dispatch(actions.axiosToGetProducto(false, prima.id));
                    dispatch(actions.axiosToGetProductos(false));
                } else {
                    dispatch(actions.axiosToGetPrima(false, prima.id));
                    dispatch(actions.axiosToGetPrimas(false));
                }
                dispatch(actions.HandleAlerta('Valor ingresado con exito', 'positive'));
                setValor(null);
                setChoose(null);
                requestClose();
            })
            .catch((err) => {
                console.log(err);
                dispatch(actions.HandleAlerta('No hemos logrado ingresar esto', 'mistake'));
            });
        return sendPetion;
    };

    const searchQuery = async (queryText) => {
        if (!queryText || queryText === '') return setProvier(null);

        const search = await axios
            .get('/api/proveedores/get/query', {
                params: { query: queryText },
            })
            .then((res) => {
                setProvier(res.data);
            })
            .catch((err) => {
                console.log(err);
                setProvier(null);
                return null;
            });
        return search;
    };

    const handleSearchChange = (e) => {
        const next = e.target.value;
        setQuery(next);
        searchQuery(next);
    };

    const handlePriceChange = (e) => {
        const digits = parsePriceInputDigits(e.target.value);
        setValor(digits === '' ? null : digits);
    };

    const handlePriceKeyDown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        addPrice();
    };

    const selectProvider = (cl) => {
        setChoose(cl);
    };

    const handleResultsKeyDown = (e) => {
        if (!provider?.length || choose) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex((i) => Math.min(i + 1, provider.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const item = provider[activeIndex];
            if (item) selectProvider(item);
        }
    };

    const modalRootClass = [
        'mp-add-provider-modal',
        closing ? 'mp-add-provider-modal--closing' : 'mp-add-provider-modal--open',
    ].join(' ');

    const content = (
        <div className={modalRootClass} role="presentation">
            <button
                type="button"
                className="mp-add-provider-modal__backdrop"
                aria-label="Cerrar"
                onClick={requestClose}
            />
            <div
                ref={panelRef}
                className="mp-add-provider-modal__panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="mp-add-provider-title"
                onMouseDown={(e) => e.stopPropagation()}
            >
                {choose ? (
                    <>
                        <header className="mp-add-provider-modal__header">
                            <h2 id="mp-add-provider-title" className="compras-catalog__heading">
                                Precio del proveedor
                            </h2>
                            <p className="compras-catalog__subtitle">
                                {choose.nombre}
                                {choose.nit ? (
                                    <>
                                        {' · '}
                                        <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                            NIT {choose.nit}
                                        </span>
                                    </>
                                ) : null}
                            </p>
                        </header>

                        <div className="mp-add-provider-modal__body">
                            <label className="compras-catalog__results-hint" htmlFor="mp-add-provider-price">
                                {catalogItemType === 'pt'
                                    ? 'Precio producto terminado (sin IVA)'
                                    : 'Precio materia prima (sin IVA)'}
                            </label>
                            <div className="compras-catalog-search mp-add-provider-modal__price-field">
                                <div className="compras-catalog-search__field">
                                    <input
                                        id="mp-add-provider-price"
                                        type="text"
                                        inputMode="numeric"
                                        className="compras-catalog-search__input"
                                        placeholder="Ej. 1.250.000"
                                        onChange={handlePriceChange}
                                        onKeyDown={handlePriceKeyDown}
                                        value={formatPriceInputThousands(valor)}
                                        autoComplete="off"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mp-add-provider-modal__footer compras-catalog__actions">
                            <button
                                type="button"
                                className="compras-catalog__btn"
                                onClick={() => setChoose(null)}
                            >
                                Cambiar proveedor
                            </button>
                            <span className="mp-add-provider-modal__footer-spacer" aria-hidden />
                            <button
                                type="button"
                                className="compras-catalog__btn"
                                onClick={requestClose}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                className="compras-catalog__btn compras-catalog__btn--primary"
                                onClick={() => addPrice()}
                            >
                                Confirmar
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <header className="mp-add-provider-modal__header">
                            <h2 id="mp-add-provider-title" className="compras-catalog__heading">
                                Agregar proveedor
                            </h2>
                            <p className="compras-catalog__subtitle">
                                Busca por nombre o NIT y elige un proveedor.
                            </p>
                        </header>

                        <div className="mp-add-provider-modal__body">
                            <div className="compras-catalog-search">
                                <div className="compras-catalog-search__field">
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        className="compras-catalog-search__input"
                                        placeholder="Buscar proveedor…"
                                        value={query}
                                        onChange={handleSearchChange}
                                        onKeyDown={handleResultsKeyDown}
                                        autoComplete="off"
                                        spellCheck={false}
                                    />
                                </div>
                            </div>

                            <div className="mp-add-provider-modal__results" role="listbox">
                                {provider && provider.length ? (
                                    <ul>
                                        {provider.map((cl, i) => (
                                            <li key={cl.id ?? i}>
                                                <button
                                                    type="button"
                                                    role="option"
                                                    aria-selected={i === activeIndex}
                                                    className={
                                                        i === activeIndex
                                                            ? 'compras-catalog-search__mention-item is-active mp-add-provider-modal__result'
                                                            : 'compras-catalog-search__mention-item mp-add-provider-modal__result'
                                                    }
                                                    onMouseEnter={() => setActiveIndex(i)}
                                                    onClick={() => selectProvider(cl)}
                                                >
                                                    <span className="compras-catalog-row__name">
                                                        {cl.nombre}
                                                    </span>
                                                    <span className="compras-catalog-row__detail compras-catalog-row__detail--muted">
                                                        NIT {cl.nit || '—'}
                                                    </span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : query.trim() ? (
                                    <p className="compras-catalog__empty mp-add-provider-modal__empty">
                                        No hay proveedores que coincidan.
                                    </p>
                                ) : (
                                    <p className="compras-catalog__results-hint mp-add-provider-modal__hint">
                                        Escribe para ver resultados.
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="mp-add-provider-modal__footer compras-catalog__actions">
                            <span className="mp-add-provider-modal__footer-spacer" aria-hidden />
                            <button
                                type="button"
                                className="compras-catalog__btn"
                                onClick={requestClose}
                            >
                                Cancelar
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );

    return createPortal(content, document.body);
}
