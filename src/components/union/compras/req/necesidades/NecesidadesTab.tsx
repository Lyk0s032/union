import React, { useEffect, useMemo, useRef, useState } from 'react';
import ComprasCatalogSearch from '../../ComprasCatalogSearch';
import { fetchNecesidadesConsolidada } from './fetchNecesidadesConsolidada';
import { buildNecesidadesData } from './buildNecesidadesData';
import { filterNecesidadesRows, tokenizeSearchQuery } from './filterNecesidades';
import NecesidadesTable, { NecesidadesTableSkeleton } from './NecesidadesTable';
import { useSelector } from 'react-redux';

const EMPTY_MENTION_GROUPS: never[] = [];

function ExcelIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <rect x="3" y="3" width="18" height="18" rx="2" fill="#217346" />
            <path
                d="M7 7h4.2l1.8 2.6L15 7H19v10H7V7z"
                fill="#fff"
                fillOpacity="0.95"
            />
            <path
                d="M9.2 9.5L11 12.2 9.2 14.8H10.6L11.7 12.9 12.8 14.8H14.2L12.4 12.2 14.2 9.5H12.8L11.7 11.4 10.6 9.5H9.2z"
                fill="#217346"
            />
        </svg>
    );
}

type Props = {
    requisicionIds: number[];
    requisicionesLoading: boolean;
};

export default function NecesidadesTab({ requisicionIds, requisicionesLoading }: Props) {
    const [searchText, setSearchText] = useState('');
    const [realData, setRealData] = useState<any>(null);
    const [fetching, setFetching] = useState(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [partialLoadWarning, setPartialLoadWarning] = useState<string | null>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const catalogKeyboardRef = useRef({
        hasModalOpen: false,
        onNavigateResults: null as null | ((e: KeyboardEvent) => void),
    });

    const providers = useSelector((state: any) => {
        const p = state.provider?.providers;
        return Array.isArray(p) && p !== 404 ? p : [];
    });

    useEffect(() => {
        if (!requisicionIds.length) {
            setRealData(null);
            setFetching(false);
            return;
        }

        let cancelled = false;
        setFetching(true);
        setFetchError(null);
        setPartialLoadWarning(null);

        fetchNecesidadesConsolidada(requisicionIds)
            .then((data) => {
                if (!cancelled) {
                    setRealData(data);
                    if (data?.partialError) {
                        setPartialLoadWarning(
                            'Algunas requisiciones no se pudieron consolidar; la tabla puede estar incompleta.'
                        );
                    }
                }
            })
            .catch((err: Error & { failedAfterPartial?: boolean }) => {
                if (!cancelled) {
                    const detail = err?.message ? ` ${err.message}` : '';
                    setFetchError(`No se pudo cargar la necesidad consolidada.${detail}`);
                    setRealData(null);
                }
            })
            .finally(() => {
                if (!cancelled) setFetching(false);
            });

        return () => {
            cancelled = true;
        };
    }, [requisicionIds.join(',')]);

    const { proyectos, rows } = useMemo(
        () => buildNecesidadesData(realData, providers),
        [realData, providers]
    );

    const filtered = useMemo(() => filterNecesidadesRows(rows, searchText), [rows, searchText]);
    const searchTokens = useMemo(() => tokenizeSearchQuery(searchText), [searchText]);

    const initialLoading = requisicionesLoading || fetching || (requisicionIds.length > 0 && realData == null && !fetchError);

    const totalCount = rows.length;
    const showingCount = filtered.length;

    const handleExportCsv = () => {
        if (!filtered.length) return;
        const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const baseHeaders = [
            'ID',
            'Nombre',
            'Tipo',
            'Medida',
            'Valor unitario promedio',
            'Valor total promedio',
            'Cantidad necesaria',
            'Inversión faltante',
        ];
        const projHeaders = proyectos.map((p) => p.nombre);
        const lines = filtered.map((row) => {
            const tipoLabel = row.tipo === 'materia-prima' ? 'Materia prima' : 'Producto terminado';
            const projCells = proyectos.map((p) => {
                const q = row.porProyecto.get(p.id);
                return q != null && q > 0 ? String(q) : '';
            });
            return [
                escape(String(row.itemId)),
                escape(row.nombre),
                escape(tipoLabel),
                escape(row.medidaLabel),
                escape(String(row.valorUnitarioPromedio || '')),
                escape(String(row.valorTotalPromedio || '')),
                escape(String(row.cantidadNecesaria || '')),
                escape(row.inversionFaltante != null ? String(row.inversionFaltante) : ''),
                ...projCells.map(escape),
            ].join(',');
        });
        const csv = `\uFEFFsep=,\n${[...baseHeaders, ...projHeaders].join(',')}\n${lines.join('\n')}`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'necesidades.csv';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
    };

    return (
        <>
            <header className="compras-catalog__header compras-catalog__header--welcome compras-catalog__header--providers-hero">
                <div className="compras-catalog__header-copy">
                    <h1 className="compras-catalog__heading">Necesidades</h1>
                    <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-tagline">
                        Que no se te escape nada por comprar.
                    </p>
                    <p className="compras-catalog__subtitle compras-catalog__subtitle--providers-count">
                        {initialLoading ? (
                            '…'
                        ) : (
                            <>
                                Mostrando {showingCount.toLocaleString('es-CO')} de{' '}
                                {totalCount.toLocaleString('es-CO')}
                            </>
                        )}
                    </p>
                </div>
                <div className="compras-catalog__actions">
                    <button
                        type="button"
                        className="compras-catalog__btn compras-catalog__btn--providers-csv-export"
                        onClick={handleExportCsv}
                        disabled={initialLoading || !filtered.length}
                    >
                        <ExcelIcon />
                        <span>Exportar CSV</span>
                    </button>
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
                    listId="necesidades-req-list"
                    placeholderNoTags="Buscar por proveedor, cliente, proyecto o materia prima"
                />
            </div>

            {partialLoadWarning ? (
                <p className="compras-catalog__subtitle compras-necesidades__partial-warn" role="status">
                    {partialLoadWarning}
                </p>
            ) : null}

            <div id="necesidades-req-list" className="compras-catalog__req-list compras-necesidades">
                {initialLoading ? (
                    <NecesidadesTableSkeleton />
                ) : fetchError ? (
                    <div className="compras-catalog__empty">{fetchError}</div>
                ) : !requisicionIds.length ? (
                    <div className="compras-catalog__empty">
                        No hay requisiciones para consolidar necesidades.
                    </div>
                ) : !rows.length ? (
                    <div className="compras-catalog__empty">No hay ítems de materia prima o producto terminado.</div>
                ) : (
                    <NecesidadesTable rows={filtered} proyectos={proyectos} searchTokens={searchTokens} />
                )}
            </div>
        </>
    );
}
