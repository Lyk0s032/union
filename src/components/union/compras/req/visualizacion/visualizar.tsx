import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import LeftNavVisualizacion from './leftNavVisualizacion';
import RightVisualizar from './rightVisualizar';
import { axiosToGetRealProyectosRequisicion } from '../../../../store/action/action';

export default function VisualizarRequisicion() {
    const [params, setParams] = useSearchParams();
    const dispatch = useDispatch();
    const requisicionesSeleccionadas = useSelector((state: any) => state.requisicion.requisicionesSeleccionadas);
    const loadingRealProyectos = useSelector((state: any) => state.requisicion.loadingRealProyectosRequisicion);

    // Llamar a la API cuando se abre la modal
    useEffect(() => {
        if (params.get('open') === 'projects' && requisicionesSeleccionadas.length > 0) {
            (dispatch as any)(axiosToGetRealProyectosRequisicion(requisicionesSeleccionadas));
        }
    }, [params.get('open'), requisicionesSeleccionadas, dispatch]);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const isControl = event.ctrlKey || event.metaKey;
            const key = event.key.toLowerCase();
            const code = event.code;

            // Escape: Cerrar modal
            if (key === 'escape' || code === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                
                // Remover el parámetro 'open' para cerrar la modal
                params.delete('open');
                setParams(params);
                return false;
            }

            // Alt + K -> Kits (Ctrl+K queda para búsqueda del menú Compras)
            if (event.altKey && !event.ctrlKey && !event.metaKey && code === 'KeyK') {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();
                params.set('view', 'kits');
                setParams(params);
                return false;
            }

            // Atajos con Ctrl en la modal de requisición
            if (isControl && (code === 'KeyP' || code === 'KeyI' || code === 'KeyJ')) {
                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();

                if (code === 'KeyP') {
                    params.set('view', 'proyectos');
                    setParams(params);
                    return false;
                }

                if (code === 'KeyI') {
                    params.set('view', 'necesidad');
                    setParams(params);
                    return false;
                }

                if (code === 'KeyJ') {
                    params.set('view', 'ordenes');
                    setParams(params);
                    return false;
                }
            }
        };

        // Agregar el event listener en la fase de captura con prioridad alta
        document.addEventListener('keydown', handleKeyDown, { capture: true, passive: false });
        window.addEventListener('keydown', handleKeyDown, { capture: true, passive: false });

        // Limpiar los event listeners al desmontar
        return () => {
            document.removeEventListener('keydown', handleKeyDown, { capture: true });
            window.removeEventListener('keydown', handleKeyDown, { capture: true });
        };
    }, [params, setParams]);

    console.log('Requisiciones seleccionadas',requisicionesSeleccionadas);	
    return (
        <div className="visualizarRequisicion">
            <div className="containerVisualizar">
                <div className="leftZone">
                    <LeftNavVisualizacion />
                </div>
                <div className="rightZone">
                    <RightVisualizar />
                </div>
            </div>
        </div>
    )
}