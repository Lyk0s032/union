import {
    tokenizeSearchQuery,
    tokenMatchesFieldExact,
    tokenMatchesFieldFuzzy,
    normalizeComparable,
    normalizeSearchText,
} from './searchMateriaPrima.jsx';

function digitsOnly(value) {
    return String(value ?? '').replace(/\D/g, '');
}

function providerNitDigits(p) {
    return digitsOnly(p?.nit);
}

function providerPhoneDigits(p) {
    return digitsOnly([p?.phone, p?.fijo].filter(Boolean).join(''));
}

function tokenMatchesNitDigits(p, token) {
    const t = normalizeComparable(token);
    if (!/^\d+$/.test(t)) return false;
    const hay = providerNitDigits(p);
    return hay.includes(t);
}

function tokenMatchesPhoneDigits(p, token) {
    const t = normalizeComparable(token);
    if (!/^\d+$/.test(t)) return false;
    const hay = providerPhoneDigits(p);
    return hay.includes(t);
}

function tokenMatchesEmailContains(p, token) {
    const t = normalizeSearchText(token);
    if (!t || /^\d+$/.test(normalizeComparable(token))) return false;
    const hay = normalizeSearchText(p.email ?? '');
    if (!hay) return false;
    if (hay.includes(t)) return true;
    return tokenMatchesFieldExact(p.email, token);
}

function providerTokenMatchesExact(p, token) {
    return (
        tokenMatchesFieldExact(p.nombre, token) ||
        tokenMatchesEmailContains(p, token) ||
        tokenMatchesNitDigits(p, token) ||
        tokenMatchesPhoneDigits(p, token)
    );
}

function providerMatchesSearchExact(p, tokens) {
    if (!tokens.length) return true;
    return tokens.every((token) => providerTokenMatchesExact(p, token));
}

function providerTokenMatchesFuzzy(p, token) {
    if (providerTokenMatchesExact(p, token)) return true;
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) return false;
    return (
        tokenMatchesFieldFuzzy(p.nombre, token) || tokenMatchesFieldFuzzy(p.email, token)
    );
}

function providerMatchesSearchFuzzy(p, tokens) {
    if (!tokens.length) return true;
    return tokens.every((token) => providerTokenMatchesFuzzy(p, token));
}

function compareProviderSearchRelevance(a, b, tokens) {
    const score = (p) => {
        let worstTier = 0;
        let nameHits = 0;
        for (const token of tokens) {
            const t = normalizeComparable(token);
            let tier = 3;
            if (/^\d+$/.test(t)) {
                if (tokenMatchesNitDigits(p, token)) tier = 1;
                else if (tokenMatchesPhoneDigits(p, token)) tier = 1;
            } else if (tokenMatchesFieldExact(p.nombre, token)) {
                tier = 0;
                nameHits++;
            } else if (tokenMatchesEmailContains(p, token)) {
                tier = 2;
            } else if (tokenMatchesFieldFuzzy(p.nombre, token)) {
                tier = 0;
            } else if (tokenMatchesFieldFuzzy(p.email, token)) {
                tier = 2;
            }
            worstTier = Math.max(worstTier, tier);
        }
        return [worstTier, -nameHits, String(p.nombre ?? '').toLocaleLowerCase('es')];
    };
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
        if (sa[i] !== sb[i]) return sa[i] < sb[i] ? -1 : 1;
    }
    return 0;
}

/**
 * Filtra proveedores por la misma semántica que materia prima (tokens, orden de palabras,
 * acentos; NIT/tel por dígitos consecutivos sin formato).
 */
export function filterProvidersList(providers, { word = '' } = {}) {
    if (!providers || providers === 404 || !Array.isArray(providers)) return [];

    const tokens = tokenizeSearchQuery(word);
    if (!tokens.length) return providers.slice();

    const exact = providers.filter((p) => providerMatchesSearchExact(p, tokens));
    exact.sort((a, b) => compareProviderSearchRelevance(a, b, tokens));
    if (exact.length) return exact;

    const fuzzy = providers.filter((p) => providerMatchesSearchFuzzy(p, tokens));
    fuzzy.sort((a, b) => compareProviderSearchRelevance(a, b, tokens));
    return fuzzy;
}

export function providerTypeLabel(type) {
    if (type === 'MP' || type === 'materia' || type === 'Materia prima') {
        return 'Materia prima';
    }
    if (
        type === 'Comercial' ||
        type === 'PT' ||
        type === 'producto' ||
        type === 'Producto terminado'
    ) {
        return 'Producto terminado';
    }
    return type ? String(type) : '';
}
