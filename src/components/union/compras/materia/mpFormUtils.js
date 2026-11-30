/** Opciones fijas de categoría + conservar la actual si no es MP/Insumos */
export function buildCategoryOptions(categorias, currentId) {
    if (!Array.isArray(categorias)) return [];

    const norm = (s) => String(s || '').trim().toLowerCase();
    const byNormName = new Map(categorias.map((c) => [norm(c.name), c]));

    const materia = byNormName.get('materia prima');
    const insumos = byNormName.get('insumos');

    const options = [];
    const seen = new Set();

    const push = (cat) => {
        if (!cat || seen.has(cat.id)) return;
        seen.add(cat.id);
        options.push({ id: cat.id, label: cat.name });
    };

    push(materia);
    push(insumos);

    if (currentId != null && currentId !== '') {
        const current = categorias.find((c) => Number(c.id) === Number(currentId));
        push(current);
    }

    return options;
}

export function emptyCreateForm() {
    return {
        item: '',
        description: '',
        medida: '',
        unidad: 'mt2',
        peso: null,
        calibre: null,
        criticidad: null,
        procedencia: 'nacional',
        volumen: '',
        lineaId: null,
        categoriumId: null,
    };
}

export function formFromPrima(prima) {
    return {
        itemId: prima.id,
        item: prima.item ?? '',
        description: prima.description ?? '',
        medida: prima.medida ?? '',
        unidad: prima.unidad ?? 'mt2',
        peso: prima.peso ?? null,
        criticidad: prima.criticidad ?? null,
        procedencia: prima.procedencia ?? '',
        volumen: prima.volumen ?? '',
        lineaId: prima.lineaId ?? null,
        categoriumId: prima.categoriumId ?? null,
        calibre: prima.calibre ?? null,
    };
}

const REQUIRED_KEYS = ['item', 'description', 'medida', 'unidad', 'lineaId', 'categoriumId'];

const FIELD_LABELS = {
    item: 'Nombre',
    description: 'Descripción',
    medida: 'Medida',
    unidad: 'Unidad',
    lineaId: 'Línea',
    categoriumId: 'Categoría',
};

export function validateMateriaForm(form) {
    /** @type {Record<string, string>} */
    const errors = {};

    REQUIRED_KEYS.forEach((key) => {
        const val = form[key];
        if (val === null || val === undefined || val === '') {
            errors[key] = `Completa ${FIELD_LABELS[key] || key}.`;
        }
    });

    return errors;
}

export function serializeFormForDirtyCheck(form) {
    return JSON.stringify(form);
}

export function filterLineas(lineas, query) {
    const list = Array.isArray(lineas) ? lineas : [];
    const q = String(query || '')
        .trim()
        .toLowerCase();
    if (!q) return list;
    return list.filter((l) => String(l.name || '').toLowerCase().includes(q));
}
