/**
 * Nombre visible de una orden de compra: id antes del nombre, sin duplicar el id si ya viene en `name`.
 * @param {{ id?: number | string; name?: string; nombre?: string }} orden
 * @param {{ uppercase?: boolean }} [opts]
 */
export function getOrdenCompraDisplayName(orden, opts = {}) {
    const id = orden?.id;
    let name = String(orden?.name ?? orden?.nombre ?? '').trim();
    if (opts.uppercase) {
        name = name.toUpperCase();
    }

    if (id == null || id === '') {
        return name || 'Sin nombre';
    }

    const idStr = String(id);
    if (!name) {
        return idStr;
    }

    const escapedId = idStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicatePrefix = new RegExp(`^(?:OC\\s*)?${escapedId}\\s*`, 'i');
    const cleanName = name.replace(duplicatePrefix, '').trim();

    if (!cleanName) {
        return idStr;
    }

    return `${idStr} ${cleanName}`;
}