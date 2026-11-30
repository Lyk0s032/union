import {
    tokenizeSearchQuery,
    tokenMatchesFieldExact,
    tokenMatchesFieldFuzzy,
    normalizeComparable,
} from '../../utils/searchMateriaPrima.jsx';

export { tokenizeSearchQuery };

function filterByEstado(req: { estado: string }, activeFilter: string) {
    switch (activeFilter) {
        case 'sin-comprar':
            return req.estado === 'Pendiente' || req.estado === 'pendiente';
        case 'parcialmente':
            return req.estado === 'En proceso' || req.estado === 'comprando';
        case 'finalizadas':
            return (
                req.estado === 'comprado' ||
                req.estado === 'Aprobada' ||
                req.estado === 'completada' ||
                req.estado === 'aprobada'
            );
        case 'todas':
        default:
            return true;
    }
}

function cotizacionVisible(req: { codigo: string }) {
    const codigoNum = Number(req.codigo);
    return !Number.isNaN(codigoNum) ? String(codigoNum + 21719) : '';
}

function reqTokenMatchesExact(
    req: { id: number; numero?: number | string; codigo: string; proyecto: string; cliente: string },
    token: string
) {
    const cotVisible = cotizacionVisible(req);
    const codigoNum = Number(req.codigo);
    return (
        tokenMatchesFieldExact(req.proyecto, token) ||
        tokenMatchesFieldExact(req.cliente, token) ||
        tokenMatchesFieldExact(String(req.id ?? ''), token) ||
        tokenMatchesFieldExact(String(req.numero ?? ''), token) ||
        (cotVisible ? tokenMatchesFieldExact(cotVisible, token) : false) ||
        (!Number.isNaN(codigoNum) && tokenMatchesFieldExact(String(codigoNum), token))
    );
}

function reqTokenMatchesFuzzy(
    req: { id: number; numero?: number | string; codigo: string; proyecto: string; cliente: string },
    token: string
) {
    if (reqTokenMatchesExact(req, token)) return true;
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) return false;
    return (
        tokenMatchesFieldFuzzy(req.proyecto, token) || tokenMatchesFieldFuzzy(req.cliente, token)
    );
}

function reqMatchesTokens(
    req: { id: number; numero?: number | string; codigo: string; proyecto: string; cliente: string },
    tokens: string[]
) {
    if (!tokens.length) return true;
    const allExact = tokens.every((token) => reqTokenMatchesExact(req, token));
    if (allExact) return true;
    return tokens.every((token) => reqTokenMatchesExact(req, token) || reqTokenMatchesFuzzy(req, token));
}

export function filterRequisicionesList(
    list: Array<{
        id: number;
        numero?: number | string;
        codigo: string;
        proyecto: string;
        cliente: string;
        estado: string;
    }>,
    searchText: string,
    activeFilter: string
) {
    const byEstado = list.filter((r) => filterByEstado(r, activeFilter));
    const tokens = tokenizeSearchQuery(searchText);
    if (!tokens.length) return byEstado;
    return byEstado.filter((r) => reqMatchesTokens(r, tokens));
}
