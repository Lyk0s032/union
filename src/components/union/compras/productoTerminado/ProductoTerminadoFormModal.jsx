import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import * as actions from '../../../store/action/action';
import {
    emptyCreateProductoForm,
    filterCategoriasPT,
    filterLineasByQuery,
    filterLineasPT,
    formFromProducto,
    serializeProductoFormForDirtyCheck,
    validateProductoTerminadoForm,
} from './productoTerminadoFormUtils';

const CLOSE_MS = 220;

const PROCEDENCIA_OPTIONS = [
    { value: 'nacional', label: 'Nacional' },
    { value: 'importado', label: 'Importado' },
    { value: 'kit', label: 'Kit' },
];

const UNIDAD_OPTIONS = [
    { value: 'estatico', label: 'Producto valor estático' },
    { value: 'mt2', label: 'Producto valor mt²' },
];

export default function ProductoTerminadoFormModal({ mode, producto, onClose }) {
    const isEdit = mode === 'edit';
    const savedNameRef = useRef(isEdit ? producto?.item ?? '' : '');

    const dispatch = useDispatch();
    const sistema = useSelector((store) => store.system);
    const { categorias, lineas, loadingFiltros } = sistema;

    const lineasPt = useMemo(() => filterLineasPT(lineas), [lineas]);
    const categoriasPt = useMemo(() => filterCategoriasPT(categorias), [categorias]);

    const [form, setForm] = useState(() =>
        isEdit ? formFromProducto(producto) : emptyCreateProductoForm()
    );
    const [errors, setErrors] = useState({});
    const [closing, setClosing] = useState(false);
    const [lineQuery, setLineQuery] = useState('');
    const [lineOpen, setLineOpen] = useState(false);
    const [lineActiveIndex, setLineActiveIndex] = useState(0);
    const [submitting, setSubmitting] = useState(false);

    const nameInputRef = useRef(null);
    const lineInputRef = useRef(null);
    const initialSnapshotRef = useRef(
        serializeProductoFormForDirtyCheck(isEdit ? formFromProducto(producto) : emptyCreateProductoForm())
    );
    const closingRef = useRef(false);

    const selectedLineLabel = useMemo(() => {
        if (!form.lineaId) return '';
        const found = lineasPt.find((l) => Number(l.id) === Number(form.lineaId));
        return found?.name ?? '';
    }, [form.lineaId, lineasPt]);

    const filteredLineas = useMemo(() => filterLineasByQuery(lineasPt, lineQuery), [lineasPt, lineQuery]);

    useEffect(() => {
        nameInputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (!lineOpen) return;
        setLineActiveIndex(0);
    }, [lineQuery, lineOpen]);

    const isDirty = serializeProductoFormForDirtyCheck(form) !== initialSnapshotRef.current;

    const requestClose = useCallback(() => {
        if (closingRef.current) return;
        if (isDirty) {
            const ok = window.confirm('Hay cambios sin guardar. ¿Cerrar igualmente?');
            if (!ok) return;
        }
        closingRef.current = true;
        setClosing(true);
        window.setTimeout(() => {
            onClose?.();
        }, CLOSE_MS);
    }, [isDirty, onClose]);

    const patchForm = (patch) => {
        setForm((prev) => ({ ...prev, ...patch }));
        const keys = Object.keys(patch);
        setErrors((prev) => {
            if (!keys.some((k) => prev[k])) return prev;
            const next = { ...prev };
            keys.forEach((k) => delete next[k]);
            return next;
        });
    };

    const handleSubmit = useCallback(async () => {
        if (submitting) return;
        const nextErrors = validateProductoTerminadoForm(form);
        if (Object.keys(nextErrors).length) {
            setErrors(nextErrors);
            return;
        }

        setSubmitting(true);
        const body = { ...form };
        if (!isEdit) {
            delete body.itemId;
        }

        try {
            if (isEdit) {
                await axios.put('/api/materia/producto/new', body);
                dispatch(actions.axiosToGetProducto(false, producto.id));
                dispatch(actions.HandleAlerta('Producto actualizado con exito', 'positive'));
            } else {
                await axios.post('/api/materia/producto/new', body);
                dispatch(actions.axiosToGetProductos(false));
                dispatch(actions.HandleAlerta('Producto agregado con éxito', 'positive'));
            }
            initialSnapshotRef.current = serializeProductoFormForDirtyCheck(form);
            closingRef.current = true;
            setClosing(true);
            window.setTimeout(() => onClose?.(), CLOSE_MS);
        } catch (err) {
            console.log(err);
            dispatch(
                actions.HandleAlerta(
                    'No hemos logrado guardar este producto, inténtalo más tarde',
                    'mistake'
                )
            );
        } finally {
            setSubmitting(false);
        }
    }, [dispatch, form, isEdit, onClose, producto?.id, submitting]);

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                requestClose();
                return;
            }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSubmit();
                return;
            }
            if (e.key === 'Enter' && !e.shiftKey && lineOpen) return;
            if (e.key === 'Enter' && !e.shiftKey) {
                const tag = e.target?.tagName?.toLowerCase();
                if (tag === 'textarea') return;
                e.preventDefault();
                handleSubmit();
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        return () => window.removeEventListener('keydown', onKeyDown, true);
    }, [handleSubmit, lineOpen, requestClose]);

    const selectLine = (linea) => {
        patchForm({ lineaId: linea.id });
        setLineQuery(linea.name ?? '');
        setLineOpen(false);
    };

    const handleLineKeyDown = (e) => {
        if (!lineOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            setLineOpen(true);
            return;
        }
        if (!lineOpen || !filteredLineas.length) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setLineActiveIndex((i) => Math.min(i + 1, filteredLineas.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setLineActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            const item = filteredLineas[lineActiveIndex];
            if (item) selectLine(item);
        }
    };

    const validationErrors = validateProductoTerminadoForm(form);
    const canSubmit = Object.keys(validationErrors).length === 0 && !submitting;

    const titleId = 'pt-form-modal-title';
    const modalRootClass = [
        'mp-add-provider-modal',
        'mp-materia-form-modal',
        closing ? 'mp-add-provider-modal--closing' : 'mp-add-provider-modal--open',
    ].join(' ');

    const procedenciaValue = form.procedencia ?? '';
    const procedenciaInList = PROCEDENCIA_OPTIONS.some((o) => o.value === procedenciaValue);

    const content = (
        <div className={modalRootClass} role="presentation">
            <button
                type="button"
                className="mp-add-provider-modal__backdrop"
                aria-label="Cerrar"
                onClick={requestClose}
            />
            <div
                className="mp-add-provider-modal__panel mp-materia-form-modal__panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onMouseDown={(e) => e.stopPropagation()}
            >
                <header className="mp-add-provider-modal__header">
                    <h2 id={titleId} className="compras-catalog__heading">
                        {isEdit ? 'Editar producto terminado' : 'Nuevo producto terminado'}
                    </h2>
                    {isEdit ? (
                        <p className="compras-catalog__subtitle">{savedNameRef.current || '—'}</p>
                    ) : (
                        <p className="compras-catalog__subtitle">Completa los datos del ítem.</p>
                    )}
                </header>

                <div className="mp-materia-form-modal__scroll">
                    <div className="mp-materia-form-modal__fields">
                        <div className="mp-materia-form-modal__field">
                            <label className="compras-catalog__results-hint" htmlFor="pt-form-item">
                                Nombre <span className="mp-materia-form-modal__required">*</span>
                            </label>
                            <div className="compras-catalog-search">
                                <div className="compras-catalog-search__field">
                                    <input
                                        id="pt-form-item"
                                        ref={nameInputRef}
                                        type="text"
                                        className="compras-catalog-search__input"
                                        placeholder="Nombre del ítem"
                                        value={form.item ?? ''}
                                        onChange={(e) => patchForm({ item: e.target.value })}
                                        autoComplete="off"
                                        aria-invalid={Boolean(errors.item)}
                                    />
                                </div>
                            </div>
                            {errors.item ? (
                                <p className="mp-materia-form-modal__error" role="alert">
                                    {errors.item}
                                </p>
                            ) : null}
                        </div>

                        <div className="mp-materia-form-modal__field">
                            <label className="compras-catalog__results-hint" htmlFor="pt-form-description">
                                Descripción <span className="mp-materia-form-modal__required">*</span>
                            </label>
                            <div className="compras-catalog-search">
                                <div className="compras-catalog-search__field">
                                    <input
                                        id="pt-form-description"
                                        type="text"
                                        className="compras-catalog-search__input"
                                        placeholder="Descripción"
                                        value={form.description ?? ''}
                                        onChange={(e) => patchForm({ description: e.target.value })}
                                        aria-invalid={Boolean(errors.description)}
                                    />
                                </div>
                            </div>
                            {errors.description ? (
                                <p className="mp-materia-form-modal__error" role="alert">
                                    {errors.description}
                                </p>
                            ) : null}
                        </div>

                        <div className="mp-materia-form-modal__row">
                            <div className="mp-materia-form-modal__field">
                                <label className="compras-catalog__results-hint" htmlFor="pt-form-unidad">
                                    Tipo de valor
                                </label>
                                <div className="compras-catalog-search">
                                    <div className="compras-catalog-search__field">
                                        <select
                                            id="pt-form-unidad"
                                            className="compras-catalog-search__input mp-materia-form-modal__select"
                                            value={form.unidad ?? 'estatico'}
                                            onChange={(e) => {
                                                const u = e.target.value;
                                                patchForm({
                                                    unidad: u,
                                                    medida: u === 'mt2' ? '1X1' : 1,
                                                });
                                            }}
                                        >
                                            {UNIDAD_OPTIONS.map((o) => (
                                                <option key={o.value} value={o.value}>
                                                    {o.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {form.unidad === 'mt2' ? (
                                <div className="mp-materia-form-modal__field">
                                    <label className="compras-catalog__results-hint" htmlFor="pt-form-medida">
                                        Medida <span className="mp-materia-form-modal__required">*</span>
                                    </label>
                                    <div className="compras-catalog-search">
                                        <div className="compras-catalog-search__field">
                                            <input
                                                id="pt-form-medida"
                                                type="text"
                                                className="compras-catalog-search__input"
                                                placeholder="Ej. 1X2.2"
                                                value={form.medida ?? ''}
                                                onChange={(e) => {
                                                    const v = e.target.value
                                                        .replace(/\s+/g, '')
                                                        .replace(/,/g, '.')
                                                        .toUpperCase();
                                                    patchForm({ medida: v });
                                                }}
                                                aria-invalid={Boolean(errors.medida)}
                                            />
                                        </div>
                                    </div>
                                    {errors.medida ? (
                                        <p className="mp-materia-form-modal__error" role="alert">
                                            {errors.medida}
                                        </p>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>

                        <div className="mp-materia-form-modal__row">
                            <div className="mp-materia-form-modal__field mp-materia-form-modal__field--line">
                                <label className="compras-catalog__results-hint" htmlFor="pt-form-linea">
                                    Línea <span className="mp-materia-form-modal__required">*</span>
                                </label>
                                <div className="compras-catalog-search mp-materia-form-modal__line-search">
                                    <div className="compras-catalog-search__field">
                                        <input
                                            id="pt-form-linea"
                                            ref={lineInputRef}
                                            type="text"
                                            className="compras-catalog-search__input"
                                            placeholder="Buscar línea…"
                                            value={lineOpen ? lineQuery : lineQuery || selectedLineLabel}
                                            onChange={(e) => {
                                                setLineQuery(e.target.value);
                                                setLineOpen(true);
                                                if (!e.target.value.trim()) patchForm({ lineaId: null });
                                            }}
                                            onFocus={() => {
                                                setLineOpen(true);
                                                setLineQuery(selectedLineLabel);
                                            }}
                                            onBlur={() => {
                                                window.setTimeout(() => setLineOpen(false), 150);
                                            }}
                                            onKeyDown={handleLineKeyDown}
                                            autoComplete="off"
                                            spellCheck={false}
                                            aria-invalid={Boolean(errors.lineaId)}
                                            aria-expanded={lineOpen}
                                            aria-controls="pt-form-linea-list"
                                        />
                                    </div>
                                </div>
                                {lineOpen ? (
                                    <div
                                        id="pt-form-linea-list"
                                        className="mp-materia-form-modal__line-results"
                                        role="listbox"
                                    >
                                        {loadingFiltros ? (
                                            <p className="compras-catalog__results-hint">Cargando líneas…</p>
                                        ) : filteredLineas.length ? (
                                            <ul>
                                                {filteredLineas.map((linea, i) => (
                                                    <li key={linea.id}>
                                                        <button
                                                            type="button"
                                                            role="option"
                                                            aria-selected={i === lineActiveIndex}
                                                            className={
                                                                i === lineActiveIndex
                                                                    ? 'compras-catalog-search__mention-item is-active mp-add-provider-modal__result'
                                                                    : 'compras-catalog-search__mention-item mp-add-provider-modal__result'
                                                            }
                                                            onMouseDown={(e) => e.preventDefault()}
                                                            onMouseEnter={() => setLineActiveIndex(i)}
                                                            onClick={() => selectLine(linea)}
                                                        >
                                                            <span className="compras-catalog-row__name">
                                                                {linea.name}
                                                            </span>
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="compras-catalog__empty mp-materia-form-modal__line-empty">
                                                No hay líneas que coincidan.
                                            </p>
                                        )}
                                    </div>
                                ) : null}
                                {errors.lineaId ? (
                                    <p className="mp-materia-form-modal__error" role="alert">
                                        {errors.lineaId}
                                    </p>
                                ) : null}
                            </div>

                            <div className="mp-materia-form-modal__field">
                                <label className="compras-catalog__results-hint" htmlFor="pt-form-categoria">
                                    Categoría <span className="mp-materia-form-modal__required">*</span>
                                </label>
                                <div className="compras-catalog-search">
                                    <div className="compras-catalog-search__field">
                                        <select
                                            id="pt-form-categoria"
                                            className="compras-catalog-search__input mp-materia-form-modal__select"
                                            value={form.categoriumId ?? ''}
                                            disabled={loadingFiltros}
                                            onChange={(e) => {
                                                const v = e.target.value;
                                                patchForm({
                                                    categoriumId: v === '' ? null : parseInt(v, 10),
                                                });
                                            }}
                                            aria-invalid={Boolean(errors.categoriumId)}
                                        >
                                            <option value="">Seleccionar</option>
                                            {categoriasPt.map((cat) => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                {errors.categoriumId ? (
                                    <p className="mp-materia-form-modal__error" role="alert">
                                        {errors.categoriumId}
                                    </p>
                                ) : null}
                            </div>
                        </div>

                        <div className="mp-materia-form-modal__optional">
                            <div className="mp-materia-form-modal__row">
                                <div className="mp-materia-form-modal__field">
                                    <label className="compras-catalog__results-hint" htmlFor="pt-form-volumen">
                                        Volumen
                                    </label>
                                    <div className="compras-catalog-search">
                                        <div className="compras-catalog-search__field">
                                            <input
                                                id="pt-form-volumen"
                                                type="text"
                                                className="compras-catalog-search__input"
                                                placeholder="Opcional"
                                                value={form.volumen ?? ''}
                                                onChange={(e) => patchForm({ volumen: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="mp-materia-form-modal__field">
                                    <label className="compras-catalog__results-hint" htmlFor="pt-form-peso">
                                        Peso
                                    </label>
                                    <div className="compras-catalog-search">
                                        <div className="compras-catalog-search__field">
                                            <input
                                                id="pt-form-peso"
                                                type="text"
                                                className="compras-catalog-search__input"
                                                placeholder="Opcional"
                                                value={form.peso ?? ''}
                                                onChange={(e) => patchForm({ peso: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="mp-materia-form-modal__row">
                                <div className="mp-materia-form-modal__field">
                                    <label className="compras-catalog__results-hint" htmlFor="pt-form-procedencia">
                                        Procedencia
                                    </label>
                                    <div className="compras-catalog-search">
                                        <div className="compras-catalog-search__field">
                                            <select
                                                id="pt-form-procedencia"
                                                className="compras-catalog-search__input mp-materia-form-modal__select"
                                                value={procedenciaInList ? procedenciaValue : procedenciaValue || 'nacional'}
                                                onChange={(e) => patchForm({ procedencia: e.target.value })}
                                            >
                                                {!procedenciaInList && procedenciaValue ? (
                                                    <option value={procedenciaValue}>{procedenciaValue}</option>
                                                ) : null}
                                                {PROCEDENCIA_OPTIONS.map((o) => (
                                                    <option key={o.value} value={o.value}>
                                                        {o.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                                <div className="mp-materia-form-modal__field">
                                    <label className="compras-catalog__results-hint" htmlFor="pt-form-criticidad">
                                        Criticidad
                                    </label>
                                    <div className="compras-catalog-search">
                                        <div className="compras-catalog-search__field">
                                            <input
                                                id="pt-form-criticidad"
                                                type="text"
                                                className="compras-catalog-search__input"
                                                placeholder="Opcional"
                                                value={form.criticidad ?? ''}
                                                onChange={(e) => patchForm({ criticidad: e.target.value })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mp-add-provider-modal__footer compras-catalog__actions mp-materia-form-modal__footer">
                    <span className="mp-add-provider-modal__footer-spacer" aria-hidden />
                    <button type="button" className="compras-catalog__btn" onClick={requestClose}>
                        Cancelar
                    </button>
                    <button
                        type="button"
                        className="compras-catalog__btn compras-catalog__btn--primary"
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                    >
                        {isEdit ? 'Guardar cambios' : 'Crear producto'}
                    </button>
                </div>
            </div>
        </div>
    );

    return createPortal(content, document.body);
}
