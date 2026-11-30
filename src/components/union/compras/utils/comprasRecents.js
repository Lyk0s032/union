const RECENTS_KEY = 'union.compras.recents';
const MAX_RECENTS = 10;

const SECTION_PATHS = [
    { prefix: '/compras/req', label: 'Nuevas requisiciones' },
    { prefix: '/compras/solicitudes', label: 'Solicitudes PT' },
    { prefix: '/compras/pv', label: 'Proveedores' },
    { prefix: '/compras/mp', label: 'Materia prima' },
    { prefix: '/compras/pt', label: 'Producto terminado' },
    { prefix: '/compras/requisiciones', label: 'Requisiciones' },
];

export function labelFromComprasLocation(pathname, search = '') {
    const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    const providerId = params.get('provider');
    const primaId = params.get('prima');

    if (pathname === '/compras' || pathname === '/compras/') return 'Inicio';
    if (providerId && pathname.startsWith('/compras/pv')) return `Proveedor #${providerId}`;
    if (primaId && pathname.startsWith('/compras/mp')) return `Materia prima #${primaId}`;

    const match = SECTION_PATHS.find(
        (s) => pathname === s.prefix || pathname.startsWith(`${s.prefix}/`)
    );
    return match?.label || 'Compras';
}

export function getComprasRecents() {
    try {
        const raw = localStorage.getItem(RECENTS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function pushComprasRecent(entry) {
    if (!entry?.path?.startsWith('/compras')) return;
    const [pathname, queryPart] = entry.path.split('?');
    const search = queryPart ? `?${queryPart}` : '';
    const label = entry.label || labelFromComprasLocation(pathname, search);
    const item = {
        id: entry.id || entry.path,
        path: entry.path,
        label,
        kind: entry.kind || 'visit',
        ts: Date.now(),
    };

    try {
        const prev = getComprasRecents().filter((r) => r.path !== item.path);
        const next = [item, ...prev].slice(0, MAX_RECENTS);
        localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent('compras-recents-updated'));
    } catch {
        /* ignore */
    }
}

export function clearComprasRecents() {
    try {
        localStorage.removeItem(RECENTS_KEY);
        window.dispatchEvent(new CustomEvent('compras-recents-updated'));
    } catch {
        /* ignore */
    }
}
