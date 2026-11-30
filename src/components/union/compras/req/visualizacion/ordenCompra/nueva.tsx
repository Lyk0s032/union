import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import * as actions from '../../../../../store/action/action';

interface NuevaOrdenCompraProps {
    open: boolean;
    onClose: () => void;
}

export default function NuevaOrdenCompra({ open, onClose }: NuevaOrdenCompraProps) {
    const dispatch = useDispatch();
    const [params, setParams] = useSearchParams();
    const ids = useSelector((state: any) => state.requisicion.requisicionesSeleccionadas || state.requisicion.ids || []);
    const [sinPedido, setSinPedido] = useState(false);

    const [nombreOrden, setNombreOrden] = useState('');
    const [proveedorQuery, setProveedorQuery] = useState('');
    const [proveedores, setProveedores] = useState<any[] | null>(null);
    const [proveedorSeleccionado, setProveedorSeleccionado] = useState<any | null>(null);
    const [loadingProveedores, setLoadingProveedores] = useState(false);
    const [loadingGuardar, setLoadingGuardar] = useState(false);

    // Buscar proveedores en tiempo real usando la misma ruta que new.jsx
    const buscarProveedores = async (query: string) => {
        if (!query || query.trim() === '') {
            setProveedores(null);
            setProveedorSeleccionado(null);
            return;
        }

        try {
            setLoadingProveedores(true);
            const res = await axios.get('/api/proveedores/get/query', {
                params: { query },
            });
            setProveedores(res.data);
        } catch (err) {
            console.log(err);
            setProveedores(null);
        } finally {
            setLoadingProveedores(false);
        }
    };

    // Debounce de la búsqueda al escribir
    useEffect(() => {
        const id = setTimeout(() => {
            buscarProveedores(proveedorQuery);
        }, 300);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [proveedorQuery]);

    const handleGuardar = async () => {
        if (!nombreOrden || !proveedorSeleccionado) {
            (dispatch as any)(actions.HandleAlerta?.('Completa el nombre y el proveedor', 'mistake'));
            return;
        }
        if (!sinPedido && (!ids || ids.length === 0)) {
            (dispatch as any)(actions.HandleAlerta?.(
                'Selecciona al menos un pedido o marca la opción «Sin pedido asociado»',
                'mistake'
            ));
            return;
        }

        try {
            setLoadingGuardar(true);
            const body: Record<string, unknown> = {
                name: nombreOrden,
                proveedor: proveedorSeleccionado.id,
            };
            if (!sinPedido && ids?.length) {
                body.proyectos = ids;
            }

            const res = await axios.post('/api/requisicion/post/generar/cotizacion/one', body);

            if (res.status === 200) {
                (dispatch as any)(actions.HandleAlerta?.('Ya existe una orden de compra con este nombre', 'mistake'));
            } else {
                const ocId = res.data?.id;
                if (ids && ids.length > 0) {
                    if (typeof actions.axiosToGetRealProyectosRequisicion === 'function') {
                        (dispatch as any)(actions.axiosToGetRealProyectosRequisicion(ids));
                    }
                }
                if (typeof actions.axiosToGetCotizacionesCompras === 'function') {
                    (dispatch as any)(actions.axiosToGetCotizacionesCompras(sinPedido ? [] : ids));
                }
                onClose();
                if (ocId) {
                    const next = new URLSearchParams(params);
                    next.set('view', 'ordenes');
                    next.set('openOrden', String(ocId));
                    next.set('itemSearch', '1');
                    setParams(next);
                    (dispatch as any)(actions.axiosToGetOrdenComprasAdmin(true, ocId));
                }
            }
        } catch (err) {
            console.log(err);
        } finally {
            setLoadingGuardar(false);
        }
    };

    return (
        <div className={`nuevaOrdenPanel ${open ? 'abierta' : ''}`}>
            <div className="nuevaOrdenContent">
                <div className="nuevaOrdenHeader">
                    <h2>Nueva orden de compra</h2>
                    <button
                        className="btnCerrar"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        ×
                    </button>
                </div>

                <div className="nuevaOrdenBody">
                    <div className="campoFormulario">
                        <label>Nombre de la orden de compra</label>
                        <input
                            type="text"
                            value={nombreOrden}
                            onChange={(e) => setNombreOrden(e.target.value)}
                            placeholder="Ej: Orden OC-001 Proveedor X"
                        />
                    </div>

                    <div className="campoFormulario">
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={sinPedido}
                                onChange={(e) => setSinPedido(e.target.checked)}
                            />
                            Sin pedido asociado (compra independiente)
                        </label>
                        <span className="ayudaCampo" style={{ display: 'block', marginBottom: 12 }}>
                            Para producto terminado u otros ítems fuera de requisiciones, activa esta opción y usa la
                            búsqueda por proveedor al abrir la orden.
                        </span>
                    </div>

                    <div className="campoFormulario">
                        <label>Proveedor</label>
                        <input
                            type="text"
                            value={proveedorQuery}
                            onChange={(e) => {
                                setProveedorQuery(e.target.value);
                                // Al escribir manualmente, se "des-selecciona" el proveedor previo
                                setProveedorSeleccionado(null);
                            }}
                            placeholder="Escribe para buscar y seleccionar un proveedor"
                        />
                        <span className="ayudaCampo">
                            Escribe al menos 1 carácter para buscar proveedores y haz clic para seleccionarlo.
                        </span>

                        {/* Lista de resultados de proveedores */}
                        {loadingProveedores && (
                            <div className="listaProveedores">
                                <div className="itemProveedor disabled">Buscando proveedores...</div>
                            </div>
                        )}
                        {!loadingProveedores && proveedores && proveedores.length > 0 && (
                            <div className="listaProveedores">
                                {proveedores.map((prov) => (
                                    <div
                                        key={prov.id}
                                        className={`itemProveedor ${proveedorSeleccionado?.id === prov.id ? 'seleccionado' : ''}`}
                                        onClick={() => {
                                            setProveedorSeleccionado(prov);
                                            setProveedorQuery(prov.nombre || prov.name || '');
                                        }}
                                    >
                                        <div className="inicialProveedor">
                                            {(prov.nombre || prov.name || '?').charAt(0).toUpperCase()}
                                        </div>
                                        <div className="infoProveedor">
                                            <div className="nombreProveedor">
                                                {prov.nombre || prov.name}
                                            </div>
                                            {prov.nit && (
                                                <div className="nitProveedor">
                                                    NIT: {prov.nit}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="nuevaOrdenFooter">
                    <button className="btnSecundario" onClick={onClose}>
                        Cancelar
                    </button>
                    <button
                        className="btnPrimario"
                        type="button"
                        disabled={loadingGuardar || !nombreOrden || !proveedorSeleccionado}
                        onClick={handleGuardar}
                    >
                        {loadingGuardar ? 'Creando orden...' : 'Guardar borrador'}
                    </button>
                </div>
            </div>
        </div>
    );
}