import axios from 'axios';

const CHUNK_SIZE = 12;

function consolidadoMergeKey(item: any): string {
    if (item.tipo === 'materia') return `mat-${item.id}`;
    if (item.tipo === 'producto') return `prod-${item.id}-${item.medida}`;
    return `kit-${item.id}`;
}

function mergeConsolidado(existing: any[], incoming: any[]): any[] {
    const map = new Map<string, any>();
    [...existing, ...incoming].forEach((item) => {
        const key = consolidadoMergeKey(item);
        const prev = map.get(key);
        if (!prev) {
            map.set(key, { ...item });
            return;
        }
        prev.totalCantidad = Number(prev.totalCantidad || 0) + Number(item.totalCantidad || 0);
        prev.entregado = Number(prev.entregado || 0) + Number(item.entregado || 0);
    });
    return Array.from(map.values());
}

function mergeProyectos(existing: any[], incoming: any[]): any[] {
    const byId = new Map<number, any>();
    [...existing, ...incoming].forEach((p) => {
        const id = Number(p?.id);
        if (id > 0 && !byId.has(id)) byId.set(id, p);
    });
    return Array.from(byId.values());
}

export async function fetchNecesidadesConsolidada(ids: number[]) {
    const uniqueIds = Array.from(new Set(ids.map((id) => Number(id)).filter((id) => id > 0)));
    if (!uniqueIds.length) return null;

    let consolidado: any[] = [];
    let proyectos: any[] = [];
    let lastError: string | null = null;

    for (let offset = 0; offset < uniqueIds.length; offset += CHUNK_SIZE) {
        const chunkIds = uniqueIds.slice(offset, offset + CHUNK_SIZE);
        try {
            const res = await axios.post('/api/requisicion/get/req/multipleReal/', { ids: chunkIds });
            const data = res.data;
            if (!data) continue;
            consolidado = mergeConsolidado(consolidado, Array.isArray(data.consolidado) ? data.consolidado : []);
            proyectos = mergeProyectos(proyectos, Array.isArray(data.proyectos) ? data.proyectos : []);
        } catch (err: any) {
            lastError =
                err?.response?.data?.msg ||
                err?.response?.data?.error ||
                err?.message ||
                'Error de red';
            console.warn('[Necesidades] Lote de requisiciones falló:', chunkIds, lastError);
        }
    }

    if (!consolidado.length && lastError) {
        throw new Error(lastError);
    }

    return { consolidado, proyectos, partialError: consolidado.length > 0 && lastError ? lastError : null };
}
