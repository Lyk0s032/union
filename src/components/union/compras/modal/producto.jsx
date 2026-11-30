import React from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductoTerminadoFormModal from '../productoTerminado/ProductoTerminadoFormModal';

export default function ModalNewProducto() {
    const [params, setParams] = useSearchParams();
    if (params.get('w') !== 'newProduct') return null;

    const handleClose = () => {
        const next = new URLSearchParams(params);
        next.delete('w');
        setParams(next);
    };

    return <ProductoTerminadoFormModal mode="create" onClose={handleClose} />;
}
