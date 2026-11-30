import React, { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { MdSearch } from 'react-icons/md';
import ItemMPOrden from './itemMPOrden';
import ResultsSearch from './search/resultsSearch';

export default function LeftDataChoose() {
    const [params, setParams] = useSearchParams();
    const admin = useSelector((state: any) => state.admin || state.administration || {});
    const requisicion = useSelector((state: any) => state.requisicion);

    const ordenIdUrl = params.get('openOrden');
    const orden = admin.ordenCompras;
    const loadingOrdenCompras = !!admin.loadingOrdenCompras;
    const ordenValida =
        orden &&
        orden !== 404 &&
        orden !== 'notrequest' &&
        typeof orden === 'object' &&
        orden.id != null &&
        (!ordenIdUrl || String(orden.id) === String(ordenIdUrl));
    const esperandoOrden =
        !!ordenIdUrl &&
        (loadingOrdenCompras || !ordenValida);
    const proveedorId = ordenValida
        ? orden.proveedorId || orden.proveedor?.id || null
        : null;
    const itemSearchActivo = params.get('itemSearch') === '1';

    const consolidado = requisicion?.realProyectosRequisicion?.consolidado;

    const itemsFiltrados = useMemo(() => {
        if (!Array.isArray(consolidado)) return [];
        if (!proveedorId) return [];
        const pv = Number(proveedorId);
        return consolidado
            .filter((m: any) => (m?.tipo === 'materia' || m?.tipo === 'producto'))
            .filter((m: any) => Array.isArray(m?.precios) && m.precios.some((p: any) => Number(p?.proveedorId) === pv));
    }, [consolidado, proveedorId]);

    /** IDs ya listados en la columna principal (no repetir en búsqueda). */
    const excludeSearchIds = useMemo(() => {
        const materia = new Set<number>();
        const producto = new Set<number>();
        for (const m of itemsFiltrados) {
            const id = Number(m?.id);
            if (!Number.isFinite(id)) continue;
            if (m?.tipo === 'producto') producto.add(id);
            else materia.add(id);
        }
        return { materia, producto };
    }, [itemsFiltrados]);


    const toggleBuscar = () => {
        const next = new URLSearchParams(params);
        if (itemSearchActivo) {
            next.delete('itemSearch');
        } else {
            next.set('itemSearch', '1');
        }
        setParams(next);
    };

    const cerrarBusqueda = () => {
        const next = new URLSearchParams(params);
        next.delete('itemSearch');
        setParams(next);
    };

    return (
        <div className="leftDataChoose">
            <div className="headerLeftData" style={{ paddingLeft: '10px', paddingRight: '10px', boxSizing: 'border-box' }}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                    }}
                >
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                        <h1 style={{ marginTop: 0 }}>
                            {itemSearchActivo
                                ? 'Buscar ítems del proveedor'
                                : 'Materia prima necesidad que el proveedor puede suministrar'}
                        </h1>
                        <span>
                            {itemSearchActivo
                                ? 'Catálogo con precio activo para este proveedor (fuera del consolidado).'
                                : 'Esta lista se filtra por el proveedor asociado a la orden de compra.'}
                        </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                        <button
                            type="button"
                            onClick={() => {
                                const next = new URLSearchParams(params);
                                next.set('openServicio', '1');
                                next.delete('openItem');
                                next.delete('openItemTipo');
                                next.delete('openSearchItem');
                                next.delete('openSearchTipo');
                                next.delete('itemSearch');
                                setParams(next);
                            }}
                            title="Agregar servicio manual"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '0 12px',
                                height: 42,
                                borderRadius: 8,
                                border: '1px solid #1890ff',
                                background: '#fff',
                                color: '#1890ff',
                                cursor: 'pointer',
                                fontSize: 13,
                                fontWeight: 600,
                            }}
                        >
                            Agregar servicio
                        </button>
                        <button
                            type="button"
                            onClick={toggleBuscar}
                            title={itemSearchActivo ? 'Ver lista de necesidad' : 'Buscar otros ítems'}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 42,
                                height: 42,
                                borderRadius: 8,
                                border: '1px solid #ccc',
                                background: itemSearchActivo ? '#e8f4ff' : '#fff',
                                cursor: 'pointer',
                            }}
                        >
                            <MdSearch size={22} color="#1890ff" />
                        </button>
                    </div>
                </div>
            </div>

            {itemSearchActivo ? (
                <ResultsSearch
                    proveedorId={proveedorId}
                    esperandoOrden={esperandoOrden}
                    onCloseSearch={cerrarBusqueda}
                    excludeMateriaIds={excludeSearchIds.materia}
                    excludeProductoIds={excludeSearchIds.producto}
                />
            ) : (
                <div className="bodyLeftData">
                    {esperandoOrden && (
                        <p style={{ padding: '12px 0', color: '#666' }}>Cargando proveedor de la orden...</p>
                    )}

                    {!esperandoOrden && !proveedorId && (
                        <p style={{ padding: '12px 0', color: '#666' }}>
                            No pudimos leer el proveedor de esta orden. Cierra y vuelve a abrir la OC, o crea la orden
                            indicando proveedor.
                        </p>
                    )}

                    {!esperandoOrden && proveedorId && (!Array.isArray(consolidado) || consolidado.length === 0) && (
                        <p style={{ padding: '12px 0', color: '#666' }}>
                            Esta OC no está ligada a un pedido (o no hay consolidado). Usa la lupa para buscar producto
                            terminado, materia prima o consumibles del proveedor.
                        </p>
                    )}

                    {!esperandoOrden && proveedorId && Array.isArray(consolidado) && consolidado.length > 0 && itemsFiltrados.length === 0 && (
                        <p style={{ padding: '12px 0', color: '#666' }}>
                            No hay materias/productos de necesidad para este proveedor. Usa la lupa para agregar otros
                            ítems del catálogo.
                        </p>
                    )}

                    {!esperandoOrden &&
                        proveedorId &&
                        itemsFiltrados.map((m: any) => {
                            const faltante = Math.max(0, Number(Number(m.totalCantidad || 0) - Number(m.entregado || 0)));
                            const tipoLabel = m.tipo === 'producto' ? 'Producto terminado' : 'Materia prima';
                            return (
                                <ItemMPOrden
                                    key={`${m.tipo}-${m.id}`}
                                    codigo={m.id}
                                    nombre={m.nombre}
                                    medida={m.medida}
                                    cantidadTotal={faltante}
                                    unidad={m.unidad}
                                    tipo={tipoLabel}
                                />
                            );
                        })}
                </div>
            )}
        </div>
    );
}   