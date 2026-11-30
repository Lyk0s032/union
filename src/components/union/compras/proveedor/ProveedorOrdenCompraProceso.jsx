import React, { useMemo } from 'react';
import {
    HiOutlineBanknotes,
    HiOutlineClipboardDocumentList,
    HiOutlineDocumentText,
    HiOutlineTruck,
} from 'react-icons/hi2';

const STAGE_ICONS = {
    preorden: HiOutlineClipboardDocumentList,
    oc: HiOutlineDocumentText,
    financiero: HiOutlineBanknotes,
    llego: HiOutlineTruck,
};

const STAGE_DEFS = [
    { key: 'preorden', label: 'Preorden', at: (o) => o?.fecha || o?.createdAt },
    { key: 'oc', label: 'Orden de compra', at: (o) => o?.dayCompras },
    { key: 'financiero', label: 'Aprobación de financiero', at: (o) => o?.daysFinish },
    {
        key: 'llego',
        label: 'Llegó',
        at: () => null,
        done: (o) => o?.estadoPago === 'entregado',
    },
];

function parseMs(raw) {
    if (!raw) return null;
    const d = new Date(raw);
    const t = d.getTime();
    return Number.isNaN(t) ? null : t;
}

export function formatProcesoFechaCorta(raw) {
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

export function formatProcesoFechaHora(raw) {
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('es-CO', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function buildOrdenCompraProcesoEtapas(orden) {
    const stages = STAGE_DEFS.map((def) => {
        const done = def.done ? def.done(orden) : !!parseMs(def.at(orden));
        const at = def.done ? null : def.at(orden) || null;
        let tooltip = null;
        if (def.key === 'llego') {
            tooltip = orden?.estadoPago === 'entregado' ? 'Entregado' : null;
        } else if (at) {
            tooltip = formatProcesoFechaHora(at);
        }
        return {
            key: def.key,
            label: def.label,
            done,
            at,
            tooltip,
        };
    });

    let currentIndex = stages.findIndex((s) => !s.done);
    if (currentIndex === -1) currentIndex = null;

    let lastDoneIndex = -1;
    for (let i = stages.length - 1; i >= 0; i -= 1) {
        if (stages[i].done) {
            lastDoneIndex = i;
            break;
        }
    }
    const progressScale =
        stages.length <= 1 || lastDoneIndex <= 0
            ? 0
            : Math.min(1, lastDoneIndex / (stages.length - 1));

    const financieroDone = !!stages[2]?.done;
    const llegoDone = !!stages[3]?.done;
    const inTransit = financieroDone && !llegoDone;

    return { stages, currentIndex, progressScale, inTransit };
}

export function ProveedorOrdenCompraProceso({ orden, animate = true }) {
    const { stages, currentIndex, progressScale, inTransit } = useMemo(
        () => buildOrdenCompraProcesoEtapas(orden),
        [orden]
    );

    return (
        <div className="pv-orden-proceso" aria-label="Progreso de la orden de compra">
            <div
                className={`pv-orden-proceso__inner${
                    animate ? ' pv-orden-proceso__inner--animate' : ''
                }${inTransit ? ' pv-orden-proceso__inner--in-transit' : ''}`}
                style={{ '--pv-proceso-scale': progressScale }}
            >
                <div className="pv-orden-proceso__rail" aria-hidden>
                    <span className="pv-orden-proceso__rail-bg" />
                    <span className="pv-orden-proceso__rail-fill" />
                </div>
                {inTransit ? (
                    <div className="pv-orden-proceso__rail-transit" aria-hidden>
                        <span className="pv-orden-proceso__rail-transit-track" />
                        <span className="pv-orden-proceso__rail-transit-dash" />
                    </div>
                ) : null}
                <ol className="pv-orden-proceso__steps">
                    {stages.map((stage, index) => {
                        const isCurrent = currentIndex === index;
                        const isDone = stage.done;
                        const isPending = !isDone && !isCurrent;
                        const StageIcon = STAGE_ICONS[stage.key];

                        return (
                            <li
                                key={stage.key}
                                className={`pv-orden-proceso__step${
                                    isDone ? ' is-done' : ''
                                }${isCurrent ? ' is-current' : ''}${
                                    isPending ? ' is-pending' : ''
                                }${animate ? ' pv-orden-proceso__step--in' : ''}`}
                                style={{ '--pv-step-i': index }}
                            >
                                <span
                                    className="pv-orden-proceso__dot"
                                    title={stage.tooltip || undefined}
                                >
                                    {StageIcon ? (
                                        <StageIcon
                                            className="pv-orden-proceso__stage-icon"
                                            aria-hidden
                                        />
                                    ) : null}
                                </span>
                                <span className="pv-orden-proceso__label">{stage.label}</span>
                                {isDone && stage.at ? (
                                    <span className="pv-orden-proceso__date">
                                        {formatProcesoFechaCorta(stage.at)}
                                    </span>
                                ) : null}
                            </li>
                        );
                    })}
                </ol>
            </div>
        </div>
    );
}

export function ProveedorOrdenCompraRowSkeleton() {
    return (
        <div
            className="compras-catalog-row compras-catalog-row--skeleton pv-detail__orden-row pv-detail__orden-row--proceso"
            aria-hidden="true"
        >
            <div className="pv-detail__orden-head">
                <span className="compras-catalog-skeleton compras-catalog-skeleton--badge pv-detail__orden-doc-icon--sk" />
                <div className="pv-detail__orden-head-text">
                    <div className="pv-detail__orden-title-row">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--title pv-detail__orden-nombre--sk" />
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--detail pv-detail__orden-estado--sk" />
                    </div>
                    <div className="pv-detail__orden-meta pv-detail__orden-meta--sk">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--detail" />
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--detail" />
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--detail" />
                    </div>
                    <div className="pv-orden-proceso pv-orden-proceso--skeleton">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--detail-line pv-orden-proceso__sk-line" />
                    </div>
                </div>
            </div>
        </div>
    );
}
