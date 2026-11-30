import React from 'react';
import { useSearchParams } from 'react-router-dom';
import MateriaPrimaFormModal from '../materia/MateriaPrimaFormModal';

export default function ModalNewMp() {
    const [params, setParams] = useSearchParams();

    const handleClose = () => {
        const next = new URLSearchParams(params);
        next.delete('w');
        setParams(next);
    };

    return <MateriaPrimaFormModal mode="create" onClose={handleClose} />;
}
