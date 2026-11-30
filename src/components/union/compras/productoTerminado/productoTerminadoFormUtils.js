export function filterCategoriasPT(categorias) {
    if (!Array.isArray(categorias)) return [];
    return categorias.filter((c) => c.type === 'comercial');
}

export function filterLineasPT(lineas) {
    if (!Array.isArray(lineas)) return [];
    return lineas.filter((l) => l.type === 'comercial');
}

export function emptyCreateProductoForm() {
    return {
        item: '',
        description: '',
        medida: 1,
        unidad: 'estatico',
        peso: '',
        criticidad: '',
        procedencia: 'nacional',
        volumen: '',
        lineaId: null,
        categoriumId: null,
    };
}

export function formFromProducto(producto) {
    return {
        itemId: producto.id,
        item: producto.item ?? '',
        description: producto.description ?? '',
        medida: producto.medida ?? (producto.unidad === 'mt2' ? '1X1' : 1),
        unidad: producto.unidad ?? 'estatico',
        peso: producto.peso ?? '',
        criticidad: producto.criticidad ?? '',
        procedencia: producto.procedencia ?? 'nacional',
        volumen: producto.volumen ?? '',
        lineaId: producto.lineaId ?? null,
        categoriumId: producto.categoriumId ?? null,
    };
}

const REQUIRED = ['item', 'description', 'lineaId', 'categoriumId'];

const LABELS = {
    item: 'Nombre',
    description: 'Descripción',
    lineaId: 'Línea',
    categoriumId: 'Categoría',
    medida: 'Medida',
};

export function validateProductoTerminadoForm(form) {
    /** @type {Record<string, string>} */
    const errors = {};

    REQUIRED.forEach((key) => {
        const val = form[key];
        if (val === null || val === undefined || val === '') {
            errors[key] = `Completa ${LABELS[key] || key}.`;
        }
    });

    if (form.unidad === 'mt2') {
        const m = form.medida;
        if (m === null || m === undefined || String(m).trim() === '') {
            errors.medida = `Completa ${LABELS.medida}.`;
        }
    }

    return errors;
}

export function serializeProductoFormForDirtyCheck(form) {
    return JSON.stringify(form);
}

export function filterLineasByQuery(lineas, query) {
    const list = Array.isArray(lineas) ? lineas : [];
    const q = String(query || '')
        .trim()
        .toLowerCase();
    if (!q) return list;
    return list.filter((l) => String(l.name || '').toLowerCase().includes(q));
}
