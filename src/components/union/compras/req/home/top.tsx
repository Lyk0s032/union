import React from 'react'
import { MdOutlineLightMode } from 'react-icons/md'

interface TopReqProps {
    activeFilter: string;
    setActiveFilter: (filter: string) => void;
    filterCounts: {
        todas: number;
        'sin-comprar': number;
        'parcialmente': number;
        'finalizadas': number;
    };
}

export default function TopReq({ activeFilter, setActiveFilter, filterCounts }: TopReqProps) {
    return (
        <div className="compras-catalog__req-filters">
            <div className="progressFilter">
                <div className="lineFilter">
                    <div className="buttonsFilter">
                        <button
                            type="button"
                            onClick={() => setActiveFilter('todas')}
                            className={activeFilter === 'todas' ? 'active' : ''}
                        >
                            <MdOutlineLightMode className="icon" aria-hidden />
                            <span>Todas ({filterCounts.todas})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveFilter('sin-comprar')}
                            className={activeFilter === 'sin-comprar' ? 'active' : ''}
                        >
                            <MdOutlineLightMode className="icon" aria-hidden />
                            <span>Sin comprar ({filterCounts['sin-comprar']})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveFilter('parcialmente')}
                            className={activeFilter === 'parcialmente' ? 'active' : ''}
                        >
                            <MdOutlineLightMode className="icon" aria-hidden />
                            <span>Parcialmente ({filterCounts.parcialmente})</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveFilter('finalizadas')}
                            className={activeFilter === 'finalizadas' ? 'active' : ''}
                        >
                            <MdOutlineLightMode className="icon" aria-hidden />
                            <span>Finalizadas ({filterCounts.finalizadas})</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    )
}
