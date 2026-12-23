import React from "react";
import { MdClose, MdDeleteOutline, MdWarning } from "react-icons/md";

export default function ConfirmDeleteRequerimientoModal({
    isOpen,
    onClose,
    onConfirm,
    nombre,
    loading,
    isContenedor,
    hijosCount = 0,
}) {
    if (!isOpen) return null;

    return (
        <div
            className="req-delete-modal-overlay"
            onClick={loading ? undefined : onClose}
            role="presentation"
        >
            <div
                className="req-delete-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-labelledby="req-delete-title"
                aria-modal="true"
            >
                <div className="req-delete-modal-header">
                    <div className="req-delete-modal-icon-wrap">
                        <MdDeleteOutline />
                    </div>
                    <button
                        type="button"
                        className="req-delete-modal-close"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Cerrar"
                    >
                        <MdClose />
                    </button>
                </div>

                <div className="req-delete-modal-body">
                    <h2 id="req-delete-title">¿Eliminar este requerimiento?</h2>
                    <p className="req-delete-modal-name">{nombre}</p>

                    <div className="req-delete-modal-warning">
                        <MdWarning />
                        <div>
                            <p>
                                Esta acción es <strong>permanente</strong> y no se puede deshacer.
                                {isContenedor && hijosCount > 0 ? (
                                    <>
                                        {" "}
                                        También se eliminarán los{" "}
                                        <strong>{hijosCount} requerimiento{hijosCount !== 1 ? "s" : ""}</strong>{" "}
                                        incluidos en este grupo.
                                    </>
                                ) : null}
                            </p>
                            <p className="req-delete-modal-sub">
                                Producción o compras dejarán de ver esta solicitud.
                            </p>
                        </div>
                    </div>
                </div>

                <div className="req-delete-modal-footer">
                    <button
                        type="button"
                        className="req-delete-btn ghost"
                        onClick={onClose}
                        disabled={loading}
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        className="req-delete-btn danger"
                        onClick={onConfirm}
                        disabled={loading}
                    >
                        {loading ? "Eliminando..." : "Sí, eliminar"}
                    </button>
                </div>
            </div>
        </div>
    );
}