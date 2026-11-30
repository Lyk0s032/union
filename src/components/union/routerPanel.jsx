import React, { useEffect } from "react";
import Nav from "./nav";
import { Navigate, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import CotizacionSimulaciones from "./universales/cotizacion/cotizacionSimulaciones";
import RoutesCompras from "./compras/routesCompras";
import RoutesProduccion from "./produccion/routeProduccion";
import RoutesComercial from "./comercial/routeComercial";
import Message from "./message";
import { useDispatch, useSelector } from "react-redux";
import * as actions from '../store/action/action';
import RoutesFinanciero from "./admin/adminRoutes";
import RoutesInventario from "./inventario/routesInventario";
import Connect from "./connect/connect";
import RouterAlmacen from "./almacen/routerAlmacen";
  
export default function RouterPanel(){
    const system = useSelector(store => store.system);
    const { alerta, typeAlerta } = system;
    const usuario = useSelector(store => store.usuario);
    const { user } = usuario;
    const [params, setParams] = useSearchParams();
    const location = useLocation();
    const isComprasModule = location.pathname === '/compras' || location.pathname.startsWith('/compras/');

    const dispatch = useDispatch();

    useEffect(() => {
        dispatch(actions.axiosToGetFiltros(true))
    
    }, [])


    return (
        <div className="routerPanel">
            <div className={isComprasModule ? 'containerRouter containerRouter--compras' : 'containerRouter'}>
                {!isComprasModule ? <Nav /> : <CotizacionSimulaciones />}
                <div className={isComprasModule ? 'optionsByPanel optionsByPanel--comprasFull' : 'optionsByPanel'}>
                    <Routes>
                        <Route path="/" element={user.user.rango == 'asesor' ? <Navigate to="/comercial" replace /> : <Navigate to="/compras" replace />} />
                        <Route path="/compras/*" element={<RoutesCompras />} />
                        <Route path="/produccion/*" element={<RoutesProduccion />} />
                        <Route path="/comercial/*" element={<RoutesComercial />} />
                        <Route path="/inventario/*" element={<RoutesInventario />} />
                        <Route path="/admin/*" element={<RoutesFinanciero />} />
                        <Route path="/almacen/*" element={<RouterAlmacen />} />
                    </Routes>
                </div>
                {
                    alerta ? 
                        <Message />
                    : null
                }
                {
                    params.get('connect') == 'CRM' ?
                        <Connect />
                    : null
                }
            </div>
        </div>
    )
}