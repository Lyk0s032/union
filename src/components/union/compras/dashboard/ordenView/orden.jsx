import React, { useEffect, useRef, useMemo } from 'react';
import { AiOutlineDownload, AiOutlineExclamation } from 'react-icons/ai';
import { MdOutlineCheck, MdOutlineDelete } from 'react-icons/md';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as actions from '../../../../store/action/action';
import { useDispatch, useSelector } from 'react-redux';


import dayjs from "dayjs";
import localizedFormat from "dayjs/plugin/localizedFormat";
import "dayjs/locale/es"; // para español
import axios from 'axios';
import PdfDocument from './documentPdf';
import { PDFDownloadLink } from '@react-pdf/renderer';
import { getComprasItemDisplayName } from '../../utils/comprasCotizacionItemUtils';
import { getOrdenCompraDisplayName } from '../../utils/ordenCompraDisplayUtils';
import PedidosOrdenCompraList from '../../utils/PedidosOrdenCompraList';

dayjs.extend(localizedFormat);
dayjs.locale("es");


export default function Orden(){
    const [params, setParams] = useSearchParams();

    const btn = useRef(null);
    const factura = useRef(null);
    const dispatch = useDispatch();
    const admin = useSelector(store => store.admin);
    const { ordenCompras, loadingOrdenCompras, ordenesCompras } = admin;

    const requisicion = useSelector(store => store.requisicion)
    const { ids } = requisicion;

    const closeComprar = () => {
        params.delete('orden')
        setParams(params);
    } 


    // Calcular resumen de la orden (mismo formato que rightDataOrden.tsx)
    const resumenOrden = useMemo(() => {
        if (!ordenCompras || ordenCompras === 404 || ordenCompras === 'notrequest') {
            return { valorBruto: 0, descuentoTotal: 0, iva: 0, totalNeto: 0 };
        }
        const items = ordenCompras.comprasCotizacionItems || ordenCompras.items || [];
        if (!Array.isArray(items)) {
            return { valorBruto: 0, descuentoTotal: 0, iva: 0, totalNeto: 0 };
        }

        const valorBruto = items.reduce((sum, item) => {
            const precio = Number(item.precio || 0);
            return sum + (isNaN(precio) ? 0 : precio);
        }, 0);
        const descuentoTotal = items.reduce((sum, item) => {
            const descuento = Number(item.descuento || 0);
            return sum + (isNaN(descuento) ? 0 : descuento);
        }, 0);
        const subtotal = Math.max(0, valorBruto - descuentoTotal);
        const iva = Math.max(0, subtotal * 0.19); // IVA del 19%
        const totalNeto = Math.max(0, subtotal + iva);

        return { 
            valorBruto: isNaN(valorBruto) ? 0 : valorBruto, 
            descuentoTotal: isNaN(descuentoTotal) ? 0 : descuentoTotal, 
            iva: isNaN(iva) ? 0 : iva, 
            totalNeto: isNaN(totalNeto) ? 0 : totalNeto 
        };
    }, [ordenCompras]);

    // Mantener compatibilidad con código existente
    const OrdenesTotal = resumenOrden.totalNeto;
    const ivaValor = resumenOrden.iva;
    const tieneIva = true; // Por defecto siempre incluir IVA en este componente

    let creadoFecha = dayjs(ordenCompras?.createdAt).format("dddd, D [de] MMMM YYYY, h:mm A");
    let ordenDeCompraTime = ordenCompras?.dayCompras ? dayjs(ordenCompras.dayCompras).format("dddd, D [de] MMMM YYYY, h:mm A") : null;
    let aprobadaCompra  = ordenCompras?.daysFinish ? dayjs(ordenCompras.daysFinish).format("dddd, D [de] MMMM YYYY, h:mm A") : null;
    
{console.log('ordeen', ordenCompras)}
    useEffect(() => {
        dispatch(actions.axiosToGetOrdenComprasAdmin(true, params.get('orden')))
    }, [params.get('orden')])

    const eliminarCompraCotizacion = async (ordenId) => {
        if (!ordenId) return dispatch(actions.HandleAlerta('No hemos encontrado orden', 'mistake'))

        try {
            const { data } = await axios.get('/api/requisicion/remove/ordenCompras/',
            {
                params: { ordenId },
            });
            dispatch(actions.HandleAlerta('Eliminado correctamente', 'positive'))
            params.delete('orden');
            setParams(params);
            // refrescar estado / volver a consultar datos
        } catch (error) {
            console.error(error);
            dispatch(actions.HandleAlerta('No hemos logrado eliminar esto', 'mistate'))
        }
    };
    return (
        <div className="ordenView">
            {
                !ordenCompras || loadingOrdenCompras ?
                    <div className="containerView">
                        <div className="dataHereMessage">
                            <div className="messageHere">
                                <span>Presiona Esc. Para salir</span>
                                <h3>Cargando...</h3>
                            </div>
                        </div>
                    </div>
                : ordenCompras == 404 || ordenCompras == 'notrequest' ?
                    <div className="containerView">
                        <div className="dataHereMessage">
                            <div className="messageHere">
                                <span>Presiona Esc. Para salir</span>
                                <h3>Ups. No hemos encontrado esto.</h3>
                            </div>
                        </div>
                    </div>
                :
                    <div className="containerView">
                        <div className="headerView">
                            
                            <div className="divideZone">
                                <button onClick={() => {
                                    params.delete('orden');
                                    setParams(params);
                                }}>
                                    <span>x</span>
                                </button> 
                                {
                                    ordenCompras.estadoPago == 'remove' ? 
                                        null 
                                    :
                                        <div className="dataCoti">
                                            <button style={{ 
                                                marginLeft: '10px', 
                                                padding: '5px 10px',
                                                fontSize: '14px',
                                            }} onClick={() => eliminarCompraCotizacion(ordenCompras.id)}>
                                                <MdOutlineDelete className="icon" />
                                                <span>Eliminar</span>
                                            </button> 
                                            <PDFDownloadLink 
                                                document={
                                                    <PdfDocument 
                                                        ordenCompras={ordenCompras} 
                                                        resumenOrden={resumenOrden}
                                                        tieneIva={tieneIva}
                                                    />
                                                } 
                                                fileName={`orden-compra-${ordenCompras.proveedor.nombre}.pdf`}
                                            > 
                                                {({ loading }) => (
                                                    <button style={{ 
                                                        marginLeft: '10px', 
                                                        padding: '5px 10px',
                                                        fontSize: '14px',
                                                    }}>
                                                        <AiOutlineDownload className='icon' style={{fontSize:18, verticalAlign:'bottom'}} />
                                                        <span style={{marginLeft:5}}>{loading ? 'Generando...' : 'Descargar PDF'}</span>
                                                    </button>
                                                )}
                                            </PDFDownloadLink>
                                        </div>
                                }
                                        
                            </div>
                        </div>
                        <div className="containerScrollBody">
                            <div className="containerScroll">
                                <div className="titletThat">
                                    <span className='code'>Código: {ordenCompras.id}</span><br />
                                    <span>{getOrdenCompraDisplayName(ordenCompras)}</span><br />
                                </div><br />
                                <div className="containerBarraContenido">
                                    <span>Estado</span>
                                    <div className="divideStates">
                                        <div className={"boxLadeCircle Active"}>
                                            <div className="circle">
                                                <MdOutlineCheck className='icon' />
                                            </div>
                                            <div className="dataText">
                                                <h3>Preorden</h3>
                                                <span>{creadoFecha}</span>
                                            </div>
                                        </div>
                                        <div className={ordenCompras.dayCompras ? "boxLadeCircle Active" : "boxLadeCircle"}>
                                            <div className="circle">
                                                <AiOutlineExclamation className="icon" />
                                            </div> 
                                            <div className="dataText">
                                                <h3>Orden de compra</h3>
                                                <span>
                                                    {
                                                        !ordenCompras.estadoPago ?
                                                            'Pendiente'
                                                        :
                                                        ordenDeCompraTime
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                        <div className={aprobadaCompra ? "boxLadeCircle Active" : "boxLadeCircle"}>
                                            <div className="circle">
                                                <AiOutlineExclamation className="icon" />
                                            </div>
                                            <div className="dataText">
                                                <h3>Aprobada</h3>
                                                <span>
                                                    {
                                                        aprobadaCompra ?
                                                        aprobadaCompra
                                                        : 'pendiente'
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div className="titleDiv">
                                    <span>Proveedor</span>
                                    <h3>{ordenCompras.proveedor.nombre}</h3>
                                    <strong>NIT: </strong> <span>{ordenCompras.proveedor.nit}</span><br /><br />
                                    <span>{ordenCompras.fecha.split('T')[0]}</span>
                                </div>
                                <div style={{ marginBottom: 20 }}>
                                    <PedidosOrdenCompraList orden={ordenCompras} />
                                </div>
                                {
                                    ordenCompras.comprasCotizacionItems && ordenCompras.comprasCotizacionItems.length ?
                                        <div className="itemsOrden">
                                            <table>
                                                <thead>
                                                    <tr>
                                                        <th></th>
                                                        <th>Cantidad</th>
                                                        <th>Precio</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {
                                                        ordenCompras.comprasCotizacionItems?.map((item, i) => {
                                                            return (
                                                                <tr>
                                                                    <td className="largeThis">
                                                                        <div className="divideThis">
                                                                            <div className="letter">
                                                                                <h3> {console.log('iteem chitio', item)}
                                                                                    {item.materiaId ? item.materiaId : null}
                                                                                    {item.productoId ? item.productoId : null}
                                                                                </h3>
                                                                            </div>
                                                                            <div className="data">
                                                                                <h3>
                                                                                    {getComprasItemDisplayName(item)}
                                                                                </h3>
                                                                                <span>
                                                                                    {item.materium?.item}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                    <td>
                                                                        <span>{item.cantidad}</span>
                                                                    </td>
                                                                    <td>
                                                                        <span>$ {new Intl.NumberFormat('es-CO', {currency:'COP'}).format(item.precioTotal)}</span>
                                                                    </td>
                                                                </tr>
                                                            )
                                                        })
                                                    }
                                                    
                                                </tbody>
                                            </table>

                                            <div className="note" style={{marginTop:30}}>
                                                <span style={{color: 'black', fontSize:12}}>Nota</span><br />
                                                <span style={{fontSize:14, color: '#666'}}>{ordenCompras.description}</span>
                                            </div>
                                        </div>
                                    : null
                                }

                                <div className="titleDiv Lade" style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                                    <div className="price">
                                        <span>IVA</span>
                                        <h1>$ {new Intl.NumberFormat('es-CO', {currency:'COP'}).format(Number(ivaValor).toFixed(0))}</h1>
                                        <br /><br />
                                    </div>
                                    <div className="price">
                                        <span>Precio</span>
                                        <h1>$ {new Intl.NumberFormat('es-CO', {currency:'COP'}).format(Number(OrdenesTotal).toFixed(0))}</h1>
                                        <br />
                                        {
                                            ordenCompras.estadoPago == 'remove' ? 
                                                null
                                            :
                                                <OpenOrden orden={ordenCompras} />
                                        }
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
            }
        </div> 
    )
}


function OpenOrden({ orden }){
    const navigate = useNavigate();
    const dispatch = useDispatch();

    const ids = (orden.requisiciones || []).map(r => r.id);
    console.log(ids)
    console.log('idss', ids)
    const sendOpen = () => { 

        dispatch(actions.getIDs(ids))
        const params = new URLSearchParams({
            open: 'projects',
            view: 'ordenes',
            openOrden: orden.id
        });
        navigate(`/compras/req/?${params.toString()}`);
    } 
 

    return (
        <div className="div">
            <button onClick={() => sendOpen()}>
                <span>Abrir en el editor</span>
            </button>
        </div>
    )
}