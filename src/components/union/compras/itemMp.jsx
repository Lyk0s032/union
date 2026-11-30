import React, { useState } from 'react';

import { useDispatch, useSelector } from 'react-redux';

import { useSearchParams } from 'react-router-dom';

import * as actions from './../../store/action/action';

import axios from 'axios';

import ItemCatalogRowMenu from './utils/ItemCatalogRowMenu';

import {

    HighlightSearchText,

    getMateriaDisplayNames,

    resolveMateriaLineaName,

    formatSentenceCase,

} from './utils/searchMateriaPrima.jsx';

import { HiOutlineCube } from 'react-icons/hi2';

import { TbRulerMeasure } from 'react-icons/tb';



function formatPromedio(mp) {

    const prices = mp.prices;

    if (!prices?.length) return null;

    const sum = prices.reduce((acc, p) => Number(acc) + Number(p.valor), 0);

    return Number(sum / prices.length);

}



export default function ItemMP(props) {

    const MP = props.pv;

    const layout = props.layout || 'table';

    const searchTokens = props.searchTokens || [];

    const isActive = props.isActive;

    const rowRef = props.rowRef;

    const lineasById = props.lineasById;



    const [params, setParams] = useSearchParams();

    const usuario = useSelector((store) => store.usuario);

    const { user } = usuario;

    const [loading, setLoading] = useState(false);

    const dispatch = useDispatch();



    const promedio = formatPromedio(MP);

    const { primaryName } = getMateriaDisplayNames(MP);

    const measureLabel = formatSentenceCase(
        [MP.medida, MP.unidad].filter(Boolean).join(' ') || 'Sin medida'
    );

    const lineaName = resolveMateriaLineaName(MP, lineasById);
    const displayName = (primaryName ?? '').toLocaleUpperCase('es');
    const displayLine = lineaName ? formatSentenceCase(lineaName) : null;



    const openItem = () => {
        props.onOpenDetail?.();
        params.set('prima', MP.id);
        setParams(params);
    };



    const openEdit = () => {
        props.onOpenDetail?.();
        params.set('prima', String(MP.id));
        params.set('u', 'now');
        setParams(params);
    };



    const handleCloneProducto = async () => {

        try {

            setLoading(true);

            const body = {

                MPID: MP.id,

                userId: user.user.id,

            };

            await axios.post(`/api/materia/materia/clone`, body).then((res) => {

                dispatch(actions.HandleAlerta('Clonado con éxito', 'positive'));

                dispatch(actions.axiosToGetPrimas(false));

                return res;

            });

        } catch (error) {

            dispatch(actions.HandleAlerta('No hemos logrado clonar este item', 'mistake'));

            console.error('Error al duplicar el item:', error);

        } finally {

            setLoading(false);

        }

    };



    const handleDeleteProducto = async () => {

        try {

            const body = {

                materiaId: MP.id,

                userId: user.user.id,

            };

            setLoading(true);

            await axios.delete(`/api/materia/materia/remove`, { data: body }).then((res) => {

                dispatch(actions.HandleAlerta('Eliminado con éxito', 'positive'));

                dispatch(actions.axiosToGetPrimas(false));

                return res;

            });

        } catch (error) {

            dispatch(actions.HandleAlerta('No hemos logrado eliminar este producto', 'mistake'));

        } finally {

            setLoading(false);

        }

    };



    const priceNode = promedio != null ? (

        <span className="compras-catalog-row__price">

            {new Intl.NumberFormat('es-CO').format(Math.round(promedio))}

        </span>

    ) : (

        <span className="compras-catalog-row__price compras-catalog-row__price--muted">

            Sin precio

        </span>

    );



    const menu = (

        <ItemCatalogRowMenu

            layout={layout === 'row' ? 'row' : 'table'}

            itemName={displayName}

            loading={loading}

            onView={openItem}

            onEdit={openEdit}

            onDuplicate={() => handleCloneProducto()}

            onDelete={() => handleDeleteProducto()}

        />

    );



    if (layout === 'row') {

        return (

            <div

                ref={rowRef}

                className={`compras-catalog-row${isActive ? ' compras-catalog-row--active' : ''}`}

                role="button"

                tabIndex={-1}

                onClick={openItem}

                onKeyDown={(e) => {

                    if (e.key === 'Enter' || e.key === ' ') {

                        e.preventDefault();

                        openItem();

                    }

                }}

            >

                <div className="compras-catalog-row__main">

                    <div className="compras-catalog-row__lead">
                        <span className="compras-catalog-row__id-badge" aria-hidden="true">
                            {MP.id}
                        </span>
                        <div className="compras-catalog-row__body">
                            <p className="compras-catalog-row__name">
                                <HighlightSearchText text={displayName} tokens={searchTokens} />
                            </p>
                            <div className="compras-catalog-row__details">
                                <span className="compras-catalog-row__detail compras-catalog-row__detail--unit">
                                    <TbRulerMeasure className="compras-catalog-row__detail-icon" aria-hidden />
                                    {measureLabel}
                                </span>
                                <span
                                    className={`compras-catalog-row__detail compras-catalog-row__detail--line${
                                        displayLine ? '' : ' compras-catalog-row__detail--muted'
                                    }`}
                                >
                                    <HiOutlineCube className="compras-catalog-row__detail-icon" aria-hidden />
                                    {displayLine || formatSentenceCase('Sin línea')}
                                </span>
                            </div>
                        </div>
                    </div>

                </div>

                <div className="compras-catalog-row__price-col">{priceNode}</div>

                {menu}

            </div>

        );

    }



    const unitLabel = measureLabel;



    return (

        <tr>

            <td onClick={openItem} className="coding">

                <div className="code">

                    <h3>{MP.id}</h3>

                </div>

            </td>

            <td className="longer" onClick={openItem}>

                <div className="titleNameKitAndData">

                    <div className="extensionColor" style={{ fontSize: 14 }}>

                        <span>{MP.item}</span>

                    </div>

                    <div className="nameData">

                        <h3>{MP.description}</h3>

                        <span>{unitLabel}</span>

                    </div>

                </div>

            </td>

            <td />

            <td style={{ fontSize: 11 }} />

            <td className="tdPrice" onClick={openItem}>

                <div className="similarPrice">

                    <h3>

                        {promedio != null

                            ? new Intl.NumberFormat('es-CO', { currency: 'COP' }).format(

                                  Math.round(promedio)

                              )

                            : 'No hay precios aun'}

                    </h3>

                </div>

            </td>

            {menu}

        </tr>

    );

}

