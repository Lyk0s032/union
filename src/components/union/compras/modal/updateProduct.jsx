import React from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductoTerminadoFormModal from '../productoTerminado/ProductoTerminadoFormModal';

export default function ModaUpdateProducto(props) {
    const [params, setParams] = useSearchParams();
    const producto = props.producto ?? props.prima;

    const handleClose = () => {
        const next = new URLSearchParams(params);
        next.delete('u');
        setParams(next);
    };

    if (!producto) return null;

    return <ProductoTerminadoFormModal mode="edit" producto={producto} onClose={handleClose} />;
}
