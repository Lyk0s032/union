import React from 'react';
import { HiOutlineCube, HiOutlineInboxStack } from 'react-icons/hi2';
import { HighlightSearchText } from '../../utils/searchMateriaPrima.jsx';
import type { NecesidadesProyectoCol, NecesidadesRow } from './buildNecesidadesData';

const STICKY_WIDTHS = [300, 132, 132, 120, 140];

function formatMoney(n: number, allowZero = false) {
    if (!Number.isFinite(n) || (!allowZero && n <= 0)) {
        return <span className="compras-catalog-row__faint-dash">—</span>;
    }
    return n.toLocaleString('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
    });
}

function formatQty(n: number | undefined | null) {
    if (n == null || !Number.isFinite(n) || n <= 0) {
        return <span className="compras-catalog-row__faint-dash">—</span>;
    }
    return n.toLocaleString('es-CO', { maximumFractionDigits: 2 });
}

type Props = {
    rows: NecesidadesRow[];
    proyectos: NecesidadesProyectoCol[];
    searchTokens: string[];
};

export default function NecesidadesTable({ rows, proyectos, searchTokens }: Props) {
    if (!rows.length) {
        return (
            <div className="compras-catalog__empty compras-necesidades__empty">
                No hay ítems de necesidad que coincidan con la búsqueda.
            </div>
        );
    }

    const stickyLeft = (index: number) =>
        STICKY_WIDTHS.slice(0, index).reduce((a, b) => a + b, 0);

    return (
        <div className="compras-necesidades-table-wrap">
            <table className="compras-necesidades-table">
                <thead>
                    <tr>
                        <th
                            className="compras-necesidades-table__sticky"
                            style={{ left: stickyLeft(0), minWidth: STICKY_WIDTHS[0] }}
                        >
                            Ítem
                        </th>
                        <th
                            className="compras-necesidades-table__sticky compras-necesidades-table__num"
                            style={{ left: stickyLeft(1), minWidth: STICKY_WIDTHS[1] }}
                        >
                            Valor unitario promedio
                        </th>
                        <th
                            className="compras-necesidades-table__sticky compras-necesidades-table__num"
                            style={{ left: stickyLeft(2), minWidth: STICKY_WIDTHS[2] }}
                        >
                            Valor total (promedio)
                        </th>
                        <th
                            className="compras-necesidades-table__sticky compras-necesidades-table__num"
                            style={{ left: stickyLeft(3), minWidth: STICKY_WIDTHS[3] }}
                        >
                            Cantidad total necesaria
                        </th>
                        <th
                            className="compras-necesidades-table__sticky compras-necesidades-table__num"
                            style={{ left: stickyLeft(4), minWidth: STICKY_WIDTHS[4] }}
                        >
                            Inversión faltante
                        </th>
                        {proyectos.map((p) => (
                            <th key={p.id} className="compras-necesidades-table__proj" title={p.cliente || undefined}>
                                {p.nombre}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.key}>
                            <td
                                className="compras-necesidades-table__sticky compras-necesidades-table__item"
                                style={{ left: stickyLeft(0), minWidth: STICKY_WIDTHS[0] }}
                            >
                                <div className="compras-necesidades-table__item-lead">
                                    <span className="compras-catalog-row__id-badge">{row.itemId}</span>
                                    <div className="compras-necesidades-table__item-body">
                                        <div className="compras-catalog-row__name-highlight compras-necesidades-table__name">
                                            <HighlightSearchText text={row.nombre} tokens={searchTokens} />
                                        </div>
                                        <div className="compras-necesidades-table__meta">
                                            <span className="compras-necesidades-table__meta-chip">
                                                {row.medidaLabel}
                                            </span>
                                            <span className="compras-necesidades-table__meta-chip">
                                                {row.tipo === 'materia-prima' ? (
                                                    <HiOutlineCube aria-hidden className="compras-necesidades-table__meta-icon" />
                                                ) : (
                                                    <HiOutlineInboxStack
                                                        aria-hidden
                                                        className="compras-necesidades-table__meta-icon"
                                                    />
                                                )}
                                                {row.tipo === 'materia-prima' ? 'Materia prima' : 'Producto terminado'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td
                                className="compras-necesidades-table__sticky compras-necesidades-table__num"
                                style={{ left: stickyLeft(1), minWidth: STICKY_WIDTHS[1] }}
                            >
                                {formatMoney(row.valorUnitarioPromedio)}
                            </td>
                            <td
                                className="compras-necesidades-table__sticky compras-necesidades-table__num"
                                style={{ left: stickyLeft(2), minWidth: STICKY_WIDTHS[2] }}
                            >
                                {formatMoney(row.valorTotalPromedio)}
                            </td>
                            <td
                                className="compras-necesidades-table__sticky compras-necesidades-table__num"
                                style={{ left: stickyLeft(3), minWidth: STICKY_WIDTHS[3] }}
                            >
                                {formatQty(row.cantidadNecesaria)}
                            </td>
                            <td
                                className="compras-necesidades-table__sticky compras-necesidades-table__num"
                                style={{ left: stickyLeft(4), minWidth: STICKY_WIDTHS[4] }}
                            >
                                {row.inversionFaltante == null ? (
                                    <span className="compras-catalog-row__faint-dash">—</span>
                                ) : (
                                    formatMoney(row.inversionFaltante, true)
                                )}
                            </td>
                            {proyectos.map((p) => (
                                <td key={p.id} className="compras-necesidades-table__num compras-necesidades-table__proj">
                                    {formatQty(row.porProyecto.get(p.id))}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export function NecesidadesTableSkeleton() {
    return (
        <div className="compras-necesidades-table-wrap compras-necesidades-table-wrap--loading" aria-hidden>
            <table className="compras-necesidades-table">
                <thead>
                    <tr>
                        {['Ítem', 'Valor unit.', 'Valor total', 'Cantidad', 'Inversión'].map((h) => (
                            <th key={h}>{h}</th>
                        ))}
                        <th>Proyectos…</th>
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: 8 }).map((_, i) => (
                        <tr key={i} className="compras-necesidades-table__sk-row">
                            <td colSpan={6}>
                                <span className="compras-catalog-skeleton compras-catalog-skeleton--title" />
                                <span className="compras-catalog-skeleton compras-catalog-skeleton--detail" />
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
