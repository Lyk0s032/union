import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { useSearchParams } from 'react-router-dom'
import { HiOutlineChevronRight } from 'react-icons/hi2'
import TopReq from './home/top'
import TableReq from './home/table'
import VisualizarRequisicion from './visualizacion/visualizar'
import NecesidadesTab from './necesidades/NecesidadesTab'
import ComprasCatalogSearch from '../ComprasCatalogSearch'
import ComprasCatalogRowSkeleton from '../utils/ComprasCatalogRowSkeleton'
import { filterRequisicionesList, tokenizeSearchQuery } from './home/filterRequisiciones'
import * as actions from './../../../store/action/action';
import dayjs from 'dayjs'
import 'dayjs/locale/es'

dayjs.locale('es')

const EMPTY_MENTION_GROUPS: never[] = []

const formatearFechaCalendario = (value: unknown, format: string) => {
    if (value == null || value === '') return 'Sin fecha';
    const raw = String(value);
    const datePart = raw.includes('T') ? raw.split('T')[0] : raw;
    const d = dayjs(datePart);
    return d.isValid() ? d.format(format) : 'Sin fecha';
};

export default function RequisicionDashboard() {
    const dispatch = useDispatch();
    const [searchText, setSearchText] = useState('');
    const [activeFilter, setActiveFilter] = useState('todas');
    const [params, setParams] = useSearchParams();
    const [modoSeleccionMultiple, setModoSeleccionMultiple] = useState(false);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const catalogKeyboardRef = useRef({
        hasModalOpen: false,
        onNavigateResults: null as null | ((e: KeyboardEvent) => void),
    });

    const requisicionesSeleccionadas = useSelector((state: any) => state.requisicion.requisicionesSeleccionadas);
    const requisicionesFromStore = useSelector((state: any) => state.requisicion.requisicions);
    const loadingRequisiciones = useSelector((state: any) => state.requisicion.loadingRequisicions);

    useEffect(() => {
        (dispatch as any)(actions.axiosToGetRequisicions(true));
    }, [dispatch]);

    const prevOpenParam = useRef<string | null>(null);
    const modoSeleccionMultipleRef = useRef(modoSeleccionMultiple);
    const abiertoDesdeSeleccionMultipleRef = useRef(false);
    const openParam = params.get('open');

    modoSeleccionMultipleRef.current = modoSeleccionMultiple;

    useEffect(() => {
        const estabaAbierto = prevOpenParam.current === 'projects';
        const estaAbierto = openParam === 'projects';

        if (!estabaAbierto && estaAbierto) {
            abiertoDesdeSeleccionMultipleRef.current = modoSeleccionMultipleRef.current;
        }

        if (estabaAbierto && !estaAbierto && !abiertoDesdeSeleccionMultipleRef.current) {
            dispatch({ type: 'CLEAR_REQUISICIONES_SELECTION' });
            setModoSeleccionMultiple(false);
        }

        prevOpenParam.current = openParam;
    }, [openParam, dispatch]);

    const tab = params.get('reqTab') === 'necesidades' ? 'necesidades' : 'requisiciones';

    const setTab = (next: 'requisiciones' | 'necesidades') => {
        const nextParams = new URLSearchParams(params);
        if (next === 'necesidades') {
            nextParams.set('reqTab', 'necesidades');
        } else {
            nextParams.delete('reqTab');
        }
        setParams(nextParams, { replace: true });
    };

    const allRequisiciones = useMemo(() => {
        if (!requisicionesFromStore || requisicionesFromStore === 'notrequest' || requisicionesFromStore === 404) {
            return [];
        }

        if (!Array.isArray(requisicionesFromStore)) {
            return [];
        }

        return requisicionesFromStore.map((req: any) => {
            const cotizacion = req.cotizacion || {};
            const cliente = cotizacion.client || {};

            const fechaCreacion = formatearFechaCalendario(
                req.fecha || req.createdAt,
                'D [de] MMMM [de] YYYY'
            );
            const fechaNecesaria = formatearFechaCalendario(
                req.fechaNecesaria || req.fecha_necesaria,
                'D [de] MMMM [del] YYYY'
            );

            let estado = 'Pendiente';
            if (req.estado) {
                const estadoLower = req.estado.toLowerCase();
                if (estadoLower === 'pendiente') estado = 'Pendiente';
                else if (estadoLower === 'comprando' || estadoLower === 'en proceso') estado = 'En proceso';
                else if (estadoLower === 'completada' || estadoLower === 'aprobada') estado = estadoLower === 'completada' ? 'Completada' : 'Aprobada';
                else estado = req.estado;
            }

            return {
                id: req.id,
                numero: req.numero || req.id,
                codigo: cotizacion.id?.toString() || req.id?.toString() || '',
                cliente: cliente.name || cliente.nombre || 'Sin cliente',
                proyecto: cotizacion.name || cotizacion.nombre || `Requisición ${req.id}`,
                estado: estado,
                fechaCreacion: fechaCreacion,
                fechaNecesaria: fechaNecesaria
            };
        });
    }, [requisicionesFromStore]);

    const filterCounts = useMemo(() => {
        return {
            todas: allRequisiciones.length,
            'sin-comprar': allRequisiciones.filter(r => r.estado === 'Pendiente').length,
            'parcialmente': allRequisiciones.filter(r => r.estado === 'En proceso').length,
            'finalizadas': allRequisiciones.filter(r => r.estado === 'comprado' || r.estado === 'Aprobada').length,
        };
    }, [allRequisiciones]);

    const searchTokens = useMemo(() => tokenizeSearchQuery(searchText), [searchText]);

    const filteredRequisiciones = useMemo(
        () => filterRequisicionesList(allRequisiciones, searchText, activeFilter),
        [allRequisiciones, searchText, activeFilter]
    );

    const estadoScopeCount = useMemo(
        () => filterRequisicionesList(allRequisiciones, '', activeFilter).length,
        [allRequisiciones, activeFilter]
    );

    const initialLoading =
        loadingRequisiciones ||
        requisicionesFromStore == null ||
        (requisicionesFromStore !== 'notrequest' && requisicionesFromStore !== 404 && !Array.isArray(requisicionesFromStore));

    const totalCount = allRequisiciones.length;
    const showingCount = filteredRequisiciones.length;
    const matchDenominator = estadoScopeCount;

    const allRequisicionIds = useMemo(() => {
        if (!requisicionesFromStore || !Array.isArray(requisicionesFromStore)) return [] as number[];
        return requisicionesFromStore.map((r: any) => Number(r.id)).filter((id) => id > 0);
    }, [requisicionesFromStore]);

    const handleAnalizar = () => {
        if (requisicionesSeleccionadas.length > 0) {
            params.set('open', 'projects');
            setParams(params);
        }
    };

    catalogKeyboardRef.current.hasModalOpen = openParam === 'projects';

    return (
        <div className="compras-catalog compras-catalog--flat compras-catalog--providers compras-catalog--req noteCompras">
            <div className="compras-catalog__providers-nav">
                <div className="compras-catalog__providers-nav-center">
                    <div className="compras-catalog__tabs" role="tablist" aria-label="Sección de requisiciones">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'requisiciones'}
                            className={`compras-catalog__tab${tab === 'requisiciones' ? ' is-active' : ''}`}
                            onClick={() => setTab('requisiciones')}
                        >
                            Requisiciones
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'necesidades'}
                            className={`compras-catalog__tab${tab === 'necesidades' ? ' is-active' : ''}`}
                            onClick={() => setTab('necesidades')}
                        >
                            Necesidades
                        </button>
                    </div>
                </div>
            </div>

            {tab === 'requisiciones' ? (
                <>
                    <header className="compras-catalog__header compras-catalog__header--welcome compras-catalog__header--providers-hero">
                        <div className="compras-catalog__header-copy">
                            <h1 className="compras-catalog__heading">Proyectos en proceso</h1>
                            <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-tagline">
                                Analiza, agrupa y gestiona las compras de tus proyectos.
                            </p>
                            <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-count">
                                {initialLoading ? (
                                    '…'
                                ) : (
                                    <span className="compras-catalog__subtitle-row">
                                        <span>
                                            {totalCount.toLocaleString('es-CO')} requisiciones en total
                                        </span>
                                        <HiOutlineChevronRight
                                            className="compras-catalog__subtitle-sep"
                                            aria-hidden
                                        />
                                        <span>
                                            Mostrando {showingCount.toLocaleString('es-CO')} de{' '}
                                            {matchDenominator.toLocaleString('es-CO')}
                                        </span>
                                    </span>
                                )}
                            </p>
                        </div>
                    </header>

                    <div className="compras-catalog__toolbar compras-catalog__toolbar--search-only compras-catalog__toolbar--providers-toolbar">
                        <ComprasCatalogSearch
                            catalogTags={[]}
                            onCatalogTagsChange={() => {}}
                            searchText={searchText}
                            onSearchTextChange={setSearchText}
                            mentionGroups={EMPTY_MENTION_GROUPS}
                            inputRef={searchInputRef}
                            onMentionActiveChange={() => {}}
                            catalogKeyboardShortcutsRef={catalogKeyboardRef}
                            listId="requisiciones-req-list"
                            placeholderNoTags="Buscar por proyecto, cotización, requisición o cliente"
                        />
                    </div>

                    <TopReq
                        activeFilter={activeFilter}
                        setActiveFilter={setActiveFilter}
                        filterCounts={filterCounts}
                    />

                    <div id="requisiciones-req-list" className="compras-catalog__req-list">
                        {initialLoading ? (
                            <ComprasCatalogRowSkeleton rows={8} />
                        ) : (
                            <TableReq
                                requisiciones={filteredRequisiciones}
                                searchTokens={searchTokens}
                                modoSeleccionMultiple={modoSeleccionMultiple}
                                setModoSeleccionMultiple={setModoSeleccionMultiple}
                            />
                        )}
                    </div>
                </>
            ) : (
                <NecesidadesTab
                    requisicionIds={allRequisicionIds}
                    requisicionesLoading={
                        loadingRequisiciones ||
                        requisicionesFromStore == null ||
                        (requisicionesFromStore !== 'notrequest' &&
                            requisicionesFromStore !== 404 &&
                            !Array.isArray(requisicionesFromStore))
                    }
                />
            )}

            {modoSeleccionMultiple && requisicionesSeleccionadas.length > 0 && (
                <div className="barraAnalizar" style={{
                    position: 'fixed',
                    bottom: '20px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 1000,
                    background: '#2980b9',
                    color: 'white',
                    padding: '15px 30px',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '15px'
                }}>
                    <span>{requisicionesSeleccionadas.length} requisición(es) seleccionada(s)</span>
                    <button
                        type="button"
                        onClick={handleAnalizar}
                        style={{
                            background: 'white',
                            color: '#2980b9',
                            border: 'none',
                            padding: '8px 20px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontWeight: '600',
                            transition: 'all 0.2s'
                        }}
                    >
                        Analizar
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            dispatch({ type: 'CLEAR_REQUISICIONES_SELECTION' });
                            setModoSeleccionMultiple(false);
                        }}
                        style={{
                            background: 'transparent',
                            color: 'white',
                            border: '1px solid white',
                            padding: '8px 15px',
                            borderRadius: '6px',
                            cursor: 'pointer'
                        }}
                    >
                        Cancelar
                    </button>
                </div>
            )}

            {params.get('open') == 'projects' ? <VisualizarRequisicion /> : null}
        </div>
    )
}
