import React from 'react';

export default function ComprasCatalogRowSkeleton({ rows = 10 }) {
    return (
        <>
            {Array.from({ length: rows }, (_, i) => (
                <div
                    key={`sk-${i}`}
                    className="compras-catalog-row compras-catalog-row--skeleton"
                    aria-hidden="true"
                >
                    <div className="compras-catalog-row__main">
                        <div className="compras-catalog-row__lead">
                            <span className="compras-catalog-skeleton compras-catalog-skeleton--badge" />
                            <div className="compras-catalog-row__body">
                                <span className="compras-catalog-skeleton compras-catalog-skeleton--title" />
                                <div className="compras-catalog-row__details compras-catalog-row__details--skeleton">
                                    <span className="compras-catalog-skeleton compras-catalog-skeleton--detail compras-catalog-skeleton--detail-unit" />
                                    <span className="compras-catalog-skeleton compras-catalog-skeleton--detail compras-catalog-skeleton--detail-line" />
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="compras-catalog-row__price-col">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--price" />
                    </div>
                    <div className="compras-catalog-row__actions">
                        <span className="compras-catalog-skeleton compras-catalog-skeleton--menu" />
                    </div>
                </div>
            ))}
        </>
    );
}
