import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    MdOutlineDeleteOutline,
    MdOutlineEdit,
    MdOutlineMoreVert,
    MdOutlinePersonAdd,
} from 'react-icons/md';

export default function MpDetailHeaderMenu({
    itemName,
    loading,
    onEdit,
    onIncludeProvider,
    onDelete,
}) {
    const [open, setOpen] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [menuPos, setMenuPos] = useState(null);
    const triggerRef = useRef(null);

    useEffect(() => {
        if (!open) setConfirmDelete(false);
    }, [open]);

    const updateMenuPosition = () => {
        const el = triggerRef.current;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        return {
            top: rect.bottom + 4,
            left: Math.max(8, rect.right - 220),
        };
    };

    useLayoutEffect(() => {
        if (!open) return undefined;
        const reposition = () => {
            const next = updateMenuPosition();
            if (next) setMenuPos(next);
        };
        reposition();
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        return () => {
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
        };
    }, [open, confirmDelete]);

    useEffect(() => {
        if (!open) return undefined;
        const handleClickOutside = (event) => {
            if (
                !event.target.closest('.mp-detail-header-menu') &&
                !event.target.closest('.mp-detail-header-menu__dropdown')
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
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

    const dropdownPanel = (
        <div
            className="menu-dropdown mp-detail-header-menu__dropdown"
            role="menu"
            aria-orientation="vertical"
            style={
                menuPos
                    ? {
                          top: menuPos.top,
                          left: menuPos.left,
                      }
                    : { visibility: 'hidden' }
            }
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
                            <li onClick={() => runAction(onEdit)}>
                                <div>
                                    <MdOutlineEdit className="icon" aria-hidden />
                                    <span>Editar</span>
                                </div>
                            </li>
                            <li onClick={() => runAction(onIncludeProvider)}>
                                <div>
                                    <MdOutlinePersonAdd className="icon" aria-hidden />
                                    <span>Incluir proveedor</span>
                                </div>
                            </li>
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
                        </ul>
                    </nav>
                )}
            </div>
        </div>
    );

    return (
        <div className="mp-detail-header-menu menu-containerCatalog">
            <button
                ref={triggerRef}
                type="button"
                className="btnOptions"
                disabled={loading}
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (open) {
                        setOpen(false);
                        return;
                    }
                    const nextPos = updateMenuPosition();
                    if (nextPos) setMenuPos(nextPos);
                    setOpen(true);
                }}
                aria-haspopup="true"
                aria-expanded={open}
                aria-label="Opciones del ítem"
            >
                <MdOutlineMoreVert className="icon" />
            </button>

            {open ? createPortal(dropdownPanel, document.body) : null}
        </div>
    );
}
