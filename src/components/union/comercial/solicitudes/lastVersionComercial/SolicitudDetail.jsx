import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import * as actions from "../../../../store/action/action";
import dayjs from "dayjs";
import "dayjs/locale/es";
import { 
    MdClose, 
    MdCheckCircle, 
    MdAccessTime, 
    MdVisibility,
    MdCalendarToday,
    MdDescription,
    MdChat,
    MdArrowBack,
    MdAdd,
    MdList,
    MdDeleteOutline,
} from "react-icons/md";
import ChatDrawer from "./ChatDrawer";
import ConfirmDeleteRequerimientoModal from "./ConfirmDeleteRequerimientoModal";
import NewChildReq from "../new/newChildReq";
import axios from "axios";
import {
    getContenedorProgreso,
    getContenedorEstadoLabel,
    getHijoProgreso,
    getHijoEstadoLabel,
    getGrupoLabel,
    getItemLabel,
    isHijoLeido,
    isProductoTipo,
} from "../utils/requerimientoProgress";

dayjs.locale("es");

const estadoIcon = (estadoClass) => {
    if (estadoClass === 'completed') return <MdCheckCircle />;
    if (estadoClass === 'progress' || estadoClass === 'creating') return <MdVisibility />;
    return <MdAccessTime />;
};

export default function SolicitudDetail({ solicitudId, onClose, onOpenChild, onBack, isChild = false, onDeleted }) {
    const dispatch = useDispatch();
    const noti = useSelector(store => store.noti);
    const usuario = useSelector(store => store.usuario);
    const { requerimiento, loadingRequerimiento } = noti;
    const { user } = usuario;
    
    const [chatOpen, setChatOpen] = useState(false);
    const [showAddChild, setShowAddChild] = useState(false);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        if (solicitudId) {
            dispatch(actions.axiosToGetRequerimiento(true, solicitudId));
        }
    }, [solicitudId, dispatch]);

    const isContenedor = requerimiento?.esContenedor;
    const hijos = requerimiento?.hijos || [];
    const tipoGrupo = requerimiento?.tipo || 'kit';
    const esProducto = isProductoTipo(tipoGrupo);

    const getEstado = () => {
        if (!requerimiento) return { label: '', class: '', icon: null };
        if (isContenedor) {
            const e = getContenedorEstadoLabel(hijos, tipoGrupo);
            return { ...e, icon: estadoIcon(e.class) };
        }

        const leido = esProducto ? isHijoLeido(requerimiento, tipoGrupo) : requerimiento.leidoProduccion;
        if (requerimiento.state === 'finish') {
            return { label: 'Completada', class: 'completed', icon: <MdCheckCircle /> };
        }
        if (leido && requerimiento.state === 'creando') {
            return { label: 'En creación', class: 'creating', icon: <MdVisibility /> };
        }
        if (leido) {
            return { label: 'En progreso', class: 'progress', icon: <MdVisibility /> };
        }
        return { label: 'Pendiente', class: 'pending', icon: <MdAccessTime /> };
    };

    const getPorcentaje = () => {
        if (!requerimiento) return 0;
        if (isContenedor) return getContenedorProgreso(hijos, tipoGrupo);
        return getHijoProgreso(requerimiento, tipoGrupo);
    };

    const formatDate = (dateString) => {
        return dayjs(dateString).format('DD [de] MMMM [de] YYYY, HH:mm');
    };

    const currentUserId = user?.user?.id;
    const ownerId = requerimiento?.userId ?? requerimiento?.user?.id;
    const isOwner =
        currentUserId != null &&
        ownerId != null &&
        Number(currentUserId) === Number(ownerId);

    const handleConfirmDelete = async () => {
        if (!requerimiento?.id || !currentUserId) return;
        setDeleting(true);
        try {
            await axios.delete(
                `/api/kit/requerimiento/delete/${requerimiento.id}/${currentUserId}`
            );
            dispatch(actions.HandleAlerta('Requerimiento eliminado', 'positive'));
            setDeleteModalOpen(false);
            dispatch(actions.axiosToGetRequerimientos(false, 'comercial'));
            onDeleted?.({ deletedId: requerimiento.id, isChild });
        } catch (err) {
            const msg =
                err.response?.data?.msg || 'No hemos logrado eliminar este requerimiento';
            dispatch(actions.HandleAlerta(msg, 'mistake'));
        } finally {
            setDeleting(false);
        }
    };

    const handleSendMessage = async (data) => {
        try {
            const formData = new FormData();
            formData.append('message', data.message);
            formData.append('reqId', requerimiento.id);
            formData.append('userId', user.user.id);
            formData.append('para', requerimiento.tipo === 'producto' ? 'compras' : 'produccion');

            if (data.userToNotify && Array.isArray(data.userToNotify)) {
                formData.append('userToNotify', JSON.stringify(data.userToNotify));
            }
            
            if (data.attachments && data.attachments.length > 0) {
                data.attachments.forEach((file) => {
                    formData.append('images', file);
                });
            }

            await axios.post('/api/kit/requerimientos/post/add/message', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            dispatch(actions.axiosToGetRequerimiento(false, requerimiento.id));
        } catch (err) {
            console.error(err);
            dispatch(actions.HandleAlerta('No hemos logrado enviar este mensaje', 'mistake'));
        }
    };

    if (loadingRequerimiento) {
        return (
            <div className="solicitud-detail-panel">
                <div className="detail-loading">
                    <div className="spinner"></div>
                    <p>Cargando detalles...</p>
                </div>
            </div>
        );
    }

    if (!requerimiento || requerimiento === 404 || requerimiento === 'notrequest') {
        return (
            <div className="solicitud-detail-panel">
                <div className="detail-error">
                    <h3>Error al cargar</h3>
                    <p>No se pudo cargar la información de esta solicitud</p>
                </div>
            </div>
        );
    }

    const estado = getEstado();
    const porcentaje = getPorcentaje();

    return (
        <div className="solicitud-detail-panel">
            <div className="detail-header">
                {isChild && onBack ? (
                    <button className="close-button back-button" onClick={onBack}>
                        <MdArrowBack />
                    </button>
                ) : (
                    <button className="close-button" onClick={onClose}>
                        <MdClose />
                    </button>
                )}
                
                <div className="header-content">
                    <div className={`status-badge-large ${estado.class}`}>
                        {estado.icon}
                        <span>{estado.label}</span>
                    </div>
                    
                    <h2>{requerimiento.nombre}</h2>

                    {isChild && requerimiento.padre && (
                        <p className="parent-ref">Parte de: {requerimiento.padre.nombre}</p>
                    )}
                    
                    <div className="header-meta">
                        <div className="meta-chip">
                            <MdCalendarToday />
                            <span>{formatDate(requerimiento.createdAt)}</span>
                        </div>
                        <div className="meta-chip type">
                            {isContenedor ? getGrupoLabel(tipoGrupo, hijos.length) : getItemLabel(requerimiento.tipo)}
                        </div>
                        {isContenedor && (
                            <div className="meta-chip">
                                <MdList />
                                <span>{hijos.length} requerimiento{hijos.length !== 1 ? 's' : ''}</span>
                            </div>
                        )}
                    </div>

                    <div className="progress-section-detail">
                        <div className="progress-info">
                            <span className="progress-label">Progreso general</span>
                            <span className="progress-percentage">{porcentaje}%</span>
                        </div>
                        <div className="progress-bar-large">
                            <div 
                                className={`progress-fill ${estado.class}`}
                                style={{ width: `${porcentaje}%` }}
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="detail-body">
                <div className="detail-section">
                    <div className="section-title">
                        <MdDescription />
                        <h3>Descripción</h3>
                    </div>
                    <div className="section-content">
                        <p>{requerimiento.description || 'Sin descripción'}</p>
                    </div>
                </div>

                {isContenedor && (
                    <div className="detail-section children-section">
                        <div className="section-title">
                            <MdList />
                            <h3>Requerimientos incluidos</h3>
                            <button
                                className="action-button secondary small"
                                onClick={() => setShowAddChild(!showAddChild)}
                            >
                                <MdAdd />
                                <span>{showAddChild ? 'Cancelar' : (esProducto ? 'Agregar producto' : 'Agregar kit')}</span>
                            </button>
                        </div>

                        {showAddChild && (
                            <div className="section-content">
                                <NewChildReq
                                    parentId={requerimiento.id}
                                    parentTipo={tipoGrupo}
                                    onCreated={() => setShowAddChild(false)}
                                    onCancel={() => setShowAddChild(false)}
                                />
                            </div>
                        )}

                        <div className="section-content children-list">
                            {hijos.length === 0 ? (
                                <p className="empty-children">
                                    {esProducto
                                        ? 'Aún no hay productos. Agrega el primer producto solicitado.'
                                        : 'Aún no hay requerimientos. Agrega el primer kit solicitado.'}
                                </p>
                            ) : (
                                hijos.map((hijo) => {
                                    const hijoEstado = getHijoEstadoLabel(hijo, tipoGrupo);
                                    const hijoProgreso = getHijoProgreso(hijo, tipoGrupo);
                                    return (
                                        <div
                                            key={hijo.id}
                                            className={`child-req-card ${hijoEstado.class}`}
                                            onClick={() => onOpenChild && onOpenChild(hijo)}
                                        >
                                            <div className="child-req-header">
                                                <h4>{hijo.nombre}</h4>
                                                <span className={`status-badge ${hijoEstado.class}`}>{hijoEstado.label}</span>
                                            </div>
                                            <div className="child-req-progress">
                                                <div className="progress-bar">
                                                    <div
                                                        className={`progress-fill ${hijoEstado.class}`}
                                                        style={{ width: `${hijoProgreso}%` }}
                                                    />
                                                </div>
                                                <span>{hijoProgreso}%</span>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                {(requerimiento.state !== 'cancel' || isOwner) && (
                    <div className="detail-section actions-section">
                        <div className="section-title">
                            <h3>Acciones</h3>
                        </div>
                        <div className="section-content actions-grid actions-grid-stacked">
                            {requerimiento.state !== 'cancel' && (
                                <button
                                    type="button"
                                    className="action-button primary"
                                    onClick={() => setChatOpen(true)}
                                >
                                    <MdChat />
                                    <span>Abrir Chat</span>
                                    {requerimiento.adjuntRequireds?.length > 0 && (
                                        <span className="badge">{requerimiento.adjuntRequireds.length}</span>
                                    )}
                                </button>
                            )}
                            {isOwner && (
                                <button
                                    type="button"
                                    className="action-button danger"
                                    onClick={() => setDeleteModalOpen(true)}
                                >
                                    <MdDeleteOutline />
                                    <span>Eliminar requerimiento</span>
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {!isContenedor && requerimiento.producto && requerimiento.state === 'finish' && (
                    <div className="detail-section kit-created">
                        <div className="kit-created-content">
                            <MdCheckCircle className="success-icon" />
                            <h3>¡Producto registrado exitosamente!</h3>
                            <div className="kit-info">
                                <div className="kit-info-item">
                                    <span className="label">Código</span>
                                    <span className="value">{requerimiento.producto.id}</span>
                                </div>
                                <div className="kit-info-item">
                                    <span className="label">Nombre</span>
                                    <span className="value">{requerimiento.producto.item}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {!isContenedor && requerimiento.kit && requerimiento.state === 'finish' && (
                    <div className="detail-section kit-created">
                        <div className="kit-created-content">
                            <MdCheckCircle className="success-icon" />
                            <h3>¡Kit creado exitosamente!</h3>
                            <div className="kit-info">
                                <div className="kit-info-item">
                                    <span className="label">Código</span>
                                    <span className="value">{requerimiento.kit.id}</span>
                                </div>
                                <div className="kit-info-item">
                                    <span className="label">Nombre</span>
                                    <span className="value">{requerimiento.kit.name}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {!isContenedor && requerimiento.state === 'finish' && (
                    <div className="detail-section status-message finish">
                        <p>Esta solicitud ha sido completada</p>
                    </div>
                )}

                {requerimiento.state === 'cancel' && (
                    <div className="detail-section status-message cancel">
                        <p>Esta solicitud fue cancelada</p>
                    </div>
                )}
            </div>

            <ChatDrawer 
                isOpen={chatOpen}
                onClose={() => setChatOpen(false)}
                requerimiento={requerimiento}
                onSendMessage={handleSendMessage}
            />

            <ConfirmDeleteRequerimientoModal
                isOpen={deleteModalOpen}
                onClose={() => !deleting && setDeleteModalOpen(false)}
                onConfirm={handleConfirmDelete}
                nombre={requerimiento.nombre}
                loading={deleting}
                isContenedor={!!isContenedor}
                hijosCount={hijos.length}
            />
        </div>
    );
}
