import React from 'react';
import { useSearchParams } from 'react-router-dom';
import MateriaPrimaFormModal from '../materia/MateriaPrimaFormModal';

export default function ModaUpdateMp(props) {
    const [params, setParams] = useSearchParams();
    const prima = props.prima;

    const handleClose = () => {
        const next = new URLSearchParams(params);
        next.delete('u');
        setParams(next);
    };

    if (!prima) return null;

    return <MateriaPrimaFormModal mode="edit" prima={prima} onClose={handleClose} />;
}
