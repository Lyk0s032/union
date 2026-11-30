import React, { useEffect, useState } from 'react';
import {
    MdOutlineContentCopy,
    MdOutlineDeleteOutline,
    MdOutlineEdit,
    MdOutlineMoreVert,
    MdOutlineVisibility,
} from 'react-icons/md';

export default function ItemCatalogRowMenu({
    itemName,
    loading,
    onView,
    onEdit,
    onDuplicate,
    onDelete,
    layout = 'table',
    variant = 'full',
}) {
    const [open, setOpen] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    useEffect(() => {
        if (!open) setConfirmDelete(false);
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

    const runAction = (action) => {
        closeMenu();
        action();
    };

    const handleConfirmDelete = async () => {
        await onDelete();
        closeMenu();
    };

    const displayName = itemName?.trim() || 'este ítem';
    const showDuplicate = typeof onDuplicate === 'function';
    const showDelete = typeof onDelete === 'function';
    const compact = variant === 'viewEdit';

    const menuBody = loading ? (
        <div className="basic">
            <span>Cargando...</span>
        </div>
    ) : (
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
                        aria-label="Opciones del ítem"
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
                                {confirmDelete ? (
                                    <div className="menu-dropdown__confirm">
                                        <p className="menu-dropdown__confirm-text">
                                            ¿Eliminar «{displayName}»? Esta acción no se puede deshacer.
                                        </p>
                                        <div className="menu-dropdown__confirm-actions">
                                            <button
                                                type="button"
                                                className="menu-dropdown__confirm-cancel"
                                                onClick={() => setConfirmDelete(false)}
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="button"
                                                className="menu-dropdown__confirm-delete"
                                                onClick={handleConfirmDelete}
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <nav>
                                        <ul>
                                            <li onClick={() => runAction(onView)}>
                                                <div>
                                                    <MdOutlineVisibility className="icon" aria-hidden />
                                                    <span>Ver</span>
                                                </div>
                                            </li>
                                            <li onClick={() => runAction(onEdit)}>
                                                <div>
                                                    <MdOutlineEdit className="icon" aria-hidden />
                                                    <span>Editar</span>
                                                </div>
                                            </li>
                                            {!compact && showDuplicate ? (
                                                <li onClick={() => runAction(onDuplicate)}>
                                                    <div>
                                                        <MdOutlineContentCopy className="icon" aria-hidden />
                                                        <span>Duplicar</span>
                                                    </div>
                                                </li>
                                            ) : null}
                                            {!compact && showDelete ? (
                                                <>
                                                    <li className="menu-dropdown__divider" aria-hidden="true" />
                                                    <li
                                                        className="menu-dropdown__danger"
                                                        onClick={() => setConfirmDelete(true)}
                                                    >
                                                        <div>
                                                            <MdOutlineDeleteOutline className="icon" aria-hidden />
                                                            <span>Eliminar</span>
                                                        </div>
                                                    </li>
                                                </>
                                            ) : null}
                                        </ul>
                                    </nav>
                                )}
                            </div>
                        </div>
                    ) : null}
                </div>
    );

    if (layout === 'row') {
        return (
            <div
                className="compras-catalog-row__actions"
                onClick={(e) => e.stopPropagation()}
            >
                {menuBody}
            </div>
        );
    }

    return (
        <td className="btnKits" onClick={(e) => e.stopPropagation()}>
            {menuBody}
        </td>
    );
}
