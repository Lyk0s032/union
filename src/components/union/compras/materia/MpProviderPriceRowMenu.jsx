import React, { useEffect, useState } from 'react';
import { MdOutlineDeleteOutline, MdOutlineMoreVert } from 'react-icons/md';

export default function MpProviderPriceRowMenu({
    providerName,
    loading,
    onRegisterPrice,
    onRemove,
}) {
    const [open, setOpen] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);

    useEffect(() => {
        if (!open) setConfirmRemove(false);
    }, [open]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (open && !event.target.closest('.menu-containerCatalog')) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    const closeMenu = () => setOpen(false);
    const displayName = providerName?.trim() || 'este proveedor';

    return (
        <div
            className="compras-catalog-row__actions"
            onClick={(e) => e.stopPropagation()}
        >
            <div className="menu-containerCatalog">
                <button
                    type="button"
                    className="btnOptions"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOpen((prev) => !prev);
                    }}
                    aria-haspopup="true"
                    aria-expanded={open}
                    aria-label="Opciones del proveedor"
                >
                    <MdOutlineMoreVert className="icon" />
                </button>

                {open ? (
                    <div
                        className="menu-dropdown"
                        role="menu"
                        aria-orientation="vertical"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="panel">
                            {confirmRemove ? (
                                <div className="menu-dropdown__confirm">
                                    <p className="menu-dropdown__confirm-text">
                                        ¿Quitar a «{displayName}» de este ítem? Se eliminará su
                                        precio asociado.
                                    </p>
                                    <div className="menu-dropdown__confirm-actions">
                                        <button
                                            type="button"
                                            className="menu-dropdown__confirm-cancel"
                                            onClick={() => setConfirmRemove(false)}
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            type="button"
                                            className="menu-dropdown__confirm-delete"
                                            disabled={loading}
                                            onClick={async () => {
                                                await onRemove();
                                                closeMenu();
                                            }}
                                        >
                                            Quitar
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <nav>
                                    <ul>
                                        <li
                                            onClick={() => {
                                                closeMenu();
                                                onRegisterPrice();
                                            }}
                                        >
                                            <div>
                                                <span>Registrar precio nuevo</span>
                                            </div>
                                        </li>
                                        <li className="menu-dropdown__divider" aria-hidden="true" />
                                        <li
                                            className="menu-dropdown__danger"
                                            onClick={() => setConfirmRemove(true)}
                                        >
                                            <div>
                                                <MdOutlineDeleteOutline className="icon" aria-hidden />
                                                <span>Quitar proveedor</span>
                                            </div>
                                        </li>
                                    </ul>
                                </nav>
                            )}
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    );
}
