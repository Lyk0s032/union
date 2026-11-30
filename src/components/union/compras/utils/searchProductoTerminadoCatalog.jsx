import React from 'react';
import {
    formatSentenceCase,
    normalizeSearchText,
    normalizeComparable,
    tokenizeSearchQuery,
    HighlightSearchText,
} from './searchMateriaPrima.jsx';

export const SIN_CATEGORIA_TAG_ID = 'sin-categoria';
export const SIN_LINEA_PT_TAG_ID = 'sin-linea-pt';

/** Etiqueta de búsqueda: categoría o línea */
export const TAG_GROUP_CATEGORY = 'category';
export const TAG_GROUP_LINE = 'line';

export function resolveProductoCategoriaName(m, categoriasById) {
    const fromInclude = m.categorium?.name?.trim();
    if (fromInclude) return fromInclude;
    if (m.categoriumId != null && categoriasById?.has(String(m.categoriumId))) {
        return categoriasById.get(String(m.categoriumId)).name?.trim() || null;
    }
    return null;
}

export function resolveProductoLineaName(m, lineasById) {
    const fromInclude = m.linea?.name?.trim();
    if (fromInclude) return fromInclude;
    if (m.lineaId != null && lineasById?.has(String(m.lineaId))) {
        return lineasById.get(String(m.lineaId)).name?.trim() || null;
    }
    return null;
}

export function getProductoTerminadoDisplayNames(m) {
    const item = (m.item ?? '').trim();
    const description = (m.description ?? '').trim();
    const primaryName = description || item || 'Sin nombre';
    let alternateName = null;
    if (item && description && normalizeSearchText(item) !== normalizeSearchText(description)) {
        alternateName = primaryName === description ? item : description;
    }
    return { primaryName, alternateName };
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ACCENT_GROUPS = {
    a: '[aáàäâã]',
    e: '[eéèêë]',
    i: '[iíìïî]',
    o: '[oóòôöõ]',
    u: '[uúùüû]',
    n: '[nñ]',
    c: '[cç]',
};

function accentInsensitivePattern(token) {
    return token
        .split('')
        .map((ch) => {
            const base = normalizeSearchText(ch);
            if (base.length !== 1) return escapeRegex(ch);
            return ACCENT_GROUPS[base] || escapeRegex(base);
        })
        .join('');
}

function isMeasureLikeToken(token) {
    const t = normalizeComparable(token);
    if (!t) return false;
    if (/^\d+$/.test(t)) return false;
    return /\d/.test(t) || t.includes('/');
}

function highlightPatternFromToken(token) {
    const t = normalizeComparable(token);
    if (!t) return null;
    if (isMeasureLikeToken(token)) {
        return t
            .split('')
            .map((ch) => {
                if (ch === '.') return '[.,]';
                if (ch === 'x') return '\\s*[x×X]\\s*';
                if (/[a-z]/.test(ch)) {
                    return ACCENT_GROUPS[ch] || escapeRegex(ch);
                }
                return escapeRegex(ch);
            })
            .join('');
    }
    return accentInsensitivePattern(normalizeSearchText(token));
}

function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = i - 1;
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const temp = row[j];
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
            prev = temp;
        }
    }
    return row[b.length];
}

function fieldTextWords(field) {
    const comp = normalizeComparable(field);
    const withoutMeasures = comp.replace(
        /[a-z]*\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)*|[a-z]+\/\d+(?:\.\d+)?[a-z]*|\d+\/[a-z0-9.]+/gi,
        ' '
    );
    return withoutMeasures.split(/[^a-z]+/).filter(Boolean);
}

function searchWordMatchesToken(word, token) {
    const t = normalizeSearchText(token);
    if (!t) return false;
    if (word === t) return true;
    return word.startsWith(t);
}

function measureTokenMatchesInComparable(haystack, token) {
    const h = normalizeComparable(haystack);
    const t = normalizeComparable(token);
    if (!t || !h) return false;
    if (h.includes(t)) return true;

    if (/^\d+\.\d+$/.test(t)) {
        const [intPart, decPart] = t.split('.');
        const re = new RegExp(
            `(?:^|[^0-9])${escapeRegex(intPart)}\\.${escapeRegex(decPart)}0*(?=[^0-9.]|$|[a-z])`,
            'i'
        );
        return re.test(h);
    }

    return false;
}

function tokenMatchesFieldExact(field, token) {
    const t = normalizeComparable(token);
    const raw = String(field ?? '');

    if (/^\d+$/.test(t)) {
        return raw.includes(t);
    }

    if (isMeasureLikeToken(token)) {
        return measureTokenMatchesInComparable(field, token);
    }

    return fieldTextWords(field).some((w) => searchWordMatchesToken(w, token));
}

function tokenMatchesExactToken(m, token, categoriasById, lineasById) {
    const idStr = String(m.id ?? '');
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) {
        return idStr.includes(t);
    }
    const catName = resolveProductoCategoriaName(m, categoriasById);
    const lineName = resolveProductoLineaName(m, lineasById);
    return (
        tokenMatchesFieldExact(m.item, token) ||
        tokenMatchesFieldExact(m.description, token) ||
        tokenMatchesFieldExact(m.medida, token) ||
        tokenMatchesFieldExact(m.unidad, token) ||
        tokenMatchesFieldExact(idStr, token) ||
        tokenMatchesFieldExact(catName, token) ||
        tokenMatchesFieldExact(lineName, token)
    );
}

function tokenMatchesFieldFuzzy(field, token) {
    if (isMeasureLikeToken(token)) return false;
    const t = normalizeSearchText(token);
    if (!t || /^\d+$/.test(t) || t.length < 3) return false;
    const maxDist = t.length <= 4 ? 1 : 2;
    return fieldTextWords(field).some((w) => {
        if (searchWordMatchesToken(w, token)) return true;
        if (w.length < 3) return false;
        return levenshtein(t, w) <= maxDist;
    });
}

function tokenMatchesFuzzyToken(m, token, categoriasById, lineasById) {
    if (tokenMatchesExactToken(m, token, categoriasById, lineasById)) return true;
    const idStr = String(m.id ?? '');
    if (/^\d+$/.test(normalizeComparable(token))) {
        return idStr.includes(token);
    }
    const catName = resolveProductoCategoriaName(m, categoriasById);
    const lineName = resolveProductoLineaName(m, lineasById);
    return (
        tokenMatchesFieldFuzzy(m.item, token) ||
        tokenMatchesFieldFuzzy(m.description, token) ||
        tokenMatchesFieldFuzzy(m.medida, token) ||
        tokenMatchesFieldFuzzy(m.unidad, token) ||
        tokenMatchesFieldFuzzy(idStr, token) ||
        tokenMatchesFieldFuzzy(catName, token) ||
        tokenMatchesFieldFuzzy(lineName, token)
    );
}

export function productoMatchesSearchExact(m, tokens, categoriasById, lineasById) {
    if (!tokens.length) return true;
    return tokens.every((token) => tokenMatchesExactToken(m, token, categoriasById, lineasById));
}

export function productoMatchesSearchFuzzy(m, tokens, categoriasById, lineasById) {
    if (!tokens.length) return true;
    return tokens.every((token) => tokenMatchesFuzzyToken(m, token, categoriasById, lineasById));
}

function tokenMatchRelevanceTier(m, token, categoriasById, lineasById) {
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) {
        return String(m.id ?? '').includes(t) ? 1 : 3;
    }
    if (tokenMatchesFieldExact(m.item, token)) return 0;
    if (tokenMatchesFieldExact(m.description, token)) return 2;
    const catName = resolveProductoCategoriaName(m, categoriasById);
    const lineName = resolveProductoLineaName(m, lineasById);
    if (tokenMatchesFieldExact(catName, token) || tokenMatchesFieldExact(lineName, token)) {
        return 2;
    }
    if (tokenMatchesFieldExact(m.medida, token) || tokenMatchesFieldExact(m.unidad, token)) {
        return 2;
    }
    if (tokenMatchesFieldExact(String(m.id ?? ''), token)) return 1;
    if (tokenMatchesFieldFuzzy(m.item, token)) return 0;
    if (tokenMatchesFieldFuzzy(m.description, token)) return 2;
    if (tokenMatchesFieldFuzzy(catName, token) || tokenMatchesFieldFuzzy(lineName, token)) {
        return 2;
    }
    if (tokenMatchesFieldFuzzy(m.medida, token) || tokenMatchesFieldFuzzy(m.unidad, token)) {
        return 2;
    }
    if (tokenMatchesFieldFuzzy(String(m.id ?? ''), token)) return 1;
    return 3;
}

function compareProductoSearchRelevance(a, b, tokens, categoriasById, lineasById) {
    const score = (m) => {
        let worstTier = 0;
        let nameHits = 0;
        for (const token of tokens) {
            const tier = tokenMatchRelevanceTier(m, token, categoriasById, lineasById);
            worstTier = Math.max(worstTier, tier);
            if (tier === 0) nameHits++;
        }
        return [worstTier, -nameHits, Number(m.id) || 0];
    };
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
        if (sa[i] !== sb[i]) return sa[i] - sb[i];
    }
    return 0;
}

export function productoMatchesCatalogTags(m, tags, categoriasById, lineasById) {
    if (!tags?.length) return true;

    const catTags = tags.filter((t) => t.group === TAG_GROUP_CATEGORY);
    const lineTags = tags.filter((t) => t.group === TAG_GROUP_LINE);

    const catName = resolveProductoCategoriaName(m, categoriasById);
    const lineName = resolveProductoLineaName(m, lineasById);
    const sinCategoria = !catName;
    const sinLinea = !lineName;

    const matchCat =
        !catTags.length ||
        catTags.some((tag) => {
            if (tag.id === SIN_CATEGORIA_TAG_ID) return sinCategoria;
            return String(m.categoriumId) === String(tag.id);
        });

    const matchLine =
        !lineTags.length ||
        lineTags.some((tag) => {
            if (tag.id === SIN_LINEA_PT_TAG_ID) return sinLinea;
            return String(m.lineaId) === String(tag.id);
        });

    return matchCat && matchLine;
}

/**
 * Lista filtrada y ordenada (mismos tokens que MP; incluye nombre de categoría/línea).
 */
export function filterProductoTerminadoList(
    productos,
    { word = '', catalogTags = [], categoriasById = null, lineasById = null } = {}
) {
    if (!productos || productos === 404 || !Array.isArray(productos)) return [];

    const tokens = tokenizeSearchQuery(word);

    const tagFiltered = productos.filter((m) =>
        productoMatchesCatalogTags(m, catalogTags, categoriasById, lineasById)
    );

    if (!tokens.length) return tagFiltered;

    const exact = tagFiltered.filter((m) =>
        productoMatchesSearchExact(m, tokens, categoriasById, lineasById)
    );
    exact.sort((a, b) =>
        compareProductoSearchRelevance(a, b, tokens, categoriasById, lineasById)
    );
    if (exact.length) return exact;

    const fuzzy = tagFiltered.filter((m) =>
        productoMatchesSearchFuzzy(m, tokens, categoriasById, lineasById)
    );
    fuzzy.sort((a, b) =>
        compareProductoSearchRelevance(a, b, tokens, categoriasById, lineasById)
    );
    return fuzzy;
}

export function HighlightProductoSearchText({ text, tokens, className }) {
    return <HighlightSearchText text={text} tokens={tokens} className={className} />;
}

export { formatSentenceCase, tokenizeSearchQuery };
