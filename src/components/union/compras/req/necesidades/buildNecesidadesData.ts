import { getPromedioPrecioConIva } from '../../utils/proveedorPriceUtils';
import { calcularMt2MateriaPrima } from '../visualizacion/necesidad/calcularMt2MateriaPrima';

export type NecesidadesProyectoCol = {
    id: number;
    nombre: string;
    cliente: string;
};

export type NecesidadesRow = {
    key: string;
    itemId: number;
    nombre: string;
    tipo: 'materia-prima' | 'producto-terminado';
    unidad: string;
    medida: number | string;
    medidaLabel: string;
    valorUnitarioPromedio: number;
    valorTotalPromedio: number;
    cantidadNecesaria: number;
    inversionFaltante: number | null;
    porProyecto: Map<number, number>;
    searchFields: {
        item: string;
        proveedores: string;
        clientes: string;
        proyectos: string;
    };
};

function rowKeyFromLine(item: any): string | null {
    const mp = item.materium || item.materia;
    if (mp?.id) return `mat-${mp.id}`;
    if (item.producto) return `prod-${item.producto.id}-${item.medida}`;
    return null;
}

function consolidadoKey(raw: any): string {
    if (raw.tipo === 'materia') return `mat-${raw.id}`;
    return `prod-${raw.id}-${raw.medida}`;
}

function mapItemTipo(raw: any): 'materia-prima' | 'producto-terminado' {
    return raw.tipo === 'materia' ? 'materia-prima' : 'producto-terminado';
}

function medidaLabelFor(raw: any, tipo: 'materia-prima' | 'producto-terminado'): string {
    const unidad = raw.unidad || 'unidad';
    const medida = raw.medida;
    if (unidad === 'mt2' && tipo === 'materia-prima') {
        return medida != null ? `${medida} mt²` : 'mt²';
    }
    if (medida != null && medida !== '') {
        return `${medida} ${unidad}`;
    }
    return unidad;
}

function calcularNecesidadCantidad(
    raw: any,
    tipo: 'materia-prima' | 'producto-terminado',
    proyectos: any[]
): number {
    const item = {
        id: raw.id,
        tipo,
        unidad: raw.unidad || 'unidad',
        medida: Number(raw.medida) || 1,
        totalCantidad: Number(raw.totalCantidad) || 0,
        entregado: Number(raw.entregado) || 0,
    };

    if (item.unidad === 'mt2' && tipo === 'materia-prima') {
        return calcularMt2MateriaPrima(item as any, proyectos).necesidad;
    }
    if (item.unidad === 'mt2' && tipo === 'producto-terminado') {
        return Math.ceil(item.totalCantidad);
    }
    if (item.unidad === 'mt' || item.unidad === 'ml') {
        return Math.ceil(item.totalCantidad / (item.medida || 1));
    }
    if (item.unidad === 'kg') {
        return Math.ceil(item.totalCantidad);
    }
    return item.totalCantidad;
}

function precioUnitarioEfectivo(
    raw: any,
    tipo: 'materia-prima' | 'producto-terminado',
    promedio: number
): number {
    if (raw.unidad === 'kg' && raw.medida) {
        return promedio / Number(raw.medida);
    }
    if (raw.unidad === 'mt2' && tipo === 'producto-terminado') {
        return Number(promedio * Number(raw.medida));
    }
    return promedio;
}

function calcularInversionFaltante(
    raw: any,
    tipo: 'materia-prima' | 'producto-terminado',
    proyectos: any[],
    precioUnit: number,
    cantidadNecesaria: number
): number {
    const entregado = Number(raw.entregado) || 0;
    let faltaQty: number;

    if (raw.unidad === 'mt2' && tipo === 'materia-prima') {
        faltaQty = calcularMt2MateriaPrima(
            {
                id: raw.id,
                tipo,
                unidad: raw.unidad,
                medida: Number(raw.medida) || 1,
                totalCantidad: Number(raw.totalCantidad) || 0,
                entregado,
            } as any,
            proyectos
        ).falta;
    } else {
        faltaQty = Math.max(0, cantidadNecesaria - entregado);
    }

    if (faltaQty <= 0.09) return 0;
    return precioUnit * faltaQty;
}

function providerNamesFromPrecios(precios: any[] | undefined, providers: any[] | undefined): string[] {
    const names = new Set<string>();
    (precios || []).forEach((p) => {
        const fromRow = p?.proveedor?.nombre || p?.proveedor?.name || p?.nombreProveedor;
        if (fromRow) names.add(String(fromRow));
        const pid = p?.proveedorId ?? p?.proveedor?.id;
        if (pid != null && Array.isArray(providers)) {
            const pv = providers.find((x) => Number(x.id) === Number(pid));
            if (pv?.nombre) names.add(String(pv.nombre));
        }
    });
    return Array.from(names);
}

export function buildNecesidadesData(
    realData: any,
    providers: any[] | undefined
): { proyectos: NecesidadesProyectoCol[]; rows: NecesidadesRow[] } {
    if (!realData?.consolidado || !Array.isArray(realData.consolidado)) {
        return { proyectos: [], rows: [] };
    }

    const proyectosRaw = Array.isArray(realData.proyectos) ? realData.proyectos : [];
    const proyectos: NecesidadesProyectoCol[] = proyectosRaw
        .map((r: any) => {
            const cot = r.cotizacion || {};
            const client = cot.client || {};
            return {
                id: Number(r.id),
                nombre: cot.name || cot.nombre || r.nombre || r.name || `Proyecto ${r.id}`,
                cliente: client.name || client.nombre || '',
            };
        })
        .filter((p) => p.id)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const projectQty = new Map<string, number>();
    const projectMetaByKey = new Map<string, { clientes: Set<string>; proyectos: Set<string> }>();

    proyectosRaw.forEach((req: any) => {
        const cot = req.cotizacion || {};
        const client = cot.client || {};
        const clienteNombre = client.name || client.nombre || '';
        const proyectoNombre = cot.name || cot.nombre || req.nombre || '';
        const reqId = Number(req.id);

        const lineas = req.itemRequisicions || req.itemRequisicion || [];
        lineas.forEach((line: any) => {
            const key = rowKeyFromLine(line);
            if (!key) return;
            const mapKey = `${key}|${reqId}`;
            const qty = Number(line.cantidad || 0);
            projectQty.set(mapKey, (projectQty.get(mapKey) || 0) + qty);

            if (!projectMetaByKey.has(key)) {
                projectMetaByKey.set(key, { clientes: new Set(), proyectos: new Set() });
            }
            const meta = projectMetaByKey.get(key)!;
            if (clienteNombre) meta.clientes.add(clienteNombre);
            if (proyectoNombre) meta.proyectos.add(proyectoNombre);
        });
    });

    const rows: NecesidadesRow[] = realData.consolidado
        .filter((item: any) => item.tipo === 'materia' || item.tipo === 'producto')
        .map((raw: any) => {
            const key = consolidadoKey(raw);
            const tipo = mapItemTipo(raw);
            const promedio = getPromedioPrecioConIva(raw.precios);
            const tienePrecio = promedio > 0;
            const precioUnit = tienePrecio ? precioUnitarioEfectivo(raw, tipo, promedio) : 0;
            const cantidadNecesaria = calcularNecesidadCantidad(raw, tipo, proyectosRaw);
            const valorTotalPromedio = tienePrecio ? precioUnit * cantidadNecesaria : 0;
            const inversionFaltante = tienePrecio
                ? calcularInversionFaltante(raw, tipo, proyectosRaw, precioUnit, cantidadNecesaria)
                : null;

            const porProyecto = new Map<number, number>();
            proyectos.forEach((p) => {
                const q = projectQty.get(`${key}|${p.id}`);
                if (q != null && q > 0) porProyecto.set(p.id, q);
            });

            const meta = projectMetaByKey.get(key);
            const proveedorNombres = providerNamesFromPrecios(raw.precios, providers);

            return {
                key,
                itemId: Number(raw.id),
                nombre: raw.nombre || `Ítem ${raw.id}`,
                tipo,
                unidad: raw.unidad || 'unidad',
                medida: raw.medida,
                medidaLabel: medidaLabelFor(raw, tipo),
                valorUnitarioPromedio: precioUnit,
                valorTotalPromedio,
                cantidadNecesaria,
                inversionFaltante,
                porProyecto,
                searchFields: {
                    item: `${raw.id} ${raw.nombre || ''} ${tipo === 'materia-prima' ? 'materia prima' : 'producto terminado'}`,
                    proveedores: proveedorNombres.join(' '),
                    clientes: meta ? Array.from(meta.clientes).join(' ') : '',
                    proyectos: meta ? Array.from(meta.proyectos).join(' ') : '',
                },
            };
        });

    rows.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    return { proyectos, rows };
}
