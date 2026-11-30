import React from 'react';

import {
    stripActiveMentionQuery as stripActiveLineMentionQueryImpl,
    stripAbandonedMentions as stripAbandonedLineMentionsImpl,
} from './comprasCatalogMentionUtils';

export function formatSentenceCase(value) {
    if (value == null) return value;
    const s = String(value).trim();
    if (!s) return s;
    return s.charAt(0).toLocaleUpperCase('es') + s.slice(1).toLocaleLowerCase('es');
}

export function normalizeSearchText(value) {
    return (value ?? '')
        .toString()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .trim();
}

/** Normaliza texto para comparar medidas: acentos, coma/punto, espacios alrededor de x. */
export function normalizeComparable(value) {
    return normalizeSearchText(value)
        .replace(/,/g, '.')
        .replace(/\s*[x×]\s*/g, 'x');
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

export function stripActiveLineMentionQuery(raw) {
    return stripActiveLineMentionQueryImpl(raw);
}

export function stripAbandonedLineMentions(raw) {
    return stripAbandonedLineMentionsImpl(raw);
}

export function tokenizeSearchQuery(raw) {
    const cleaned = stripActiveLineMentionQuery(raw)
        .replace(/#/g, ' ')
        .trim();
    if (!cleaned) return [];
    const normalized = normalizeComparable(cleaned);
    return normalized
        .split(/\s+/)
        .filter(Boolean)
        .filter((t) => t !== '@' && t !== 'x');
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

function isMeasureLikeToken(token) {
    const t = normalizeComparable(token);
    if (!t) return false;
    if (/^\d+$/.test(t)) return false;
    return /\d/.test(t) || t.includes('/');
}

/** Palabras solo letras (sin trocear números/medidas). */
function fieldTextWords(field) {
    const comp = normalizeComparable(field);
    const withoutMeasures = comp.replace(
        /[a-z]*\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)*|[a-z]+\/\d+(?:\.\d+)?[a-z]*|\d+\/[a-z0-9.]+/gi,
        ' '
    );
    return withoutMeasures.split(/[^a-z]+/).filter(Boolean);
}

/** Coincidencia por palabra: igualdad o prefijo (evita "cal" dentro de "acrilico"). */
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

export function tokenMatchesFieldExact(field, token) {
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

function tokenMatchesExactToken(m, token) {
    const idStr = String(m.id ?? '');
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) {
        return idStr.includes(t);
    }
    return (
        tokenMatchesFieldExact(m.item, token) ||
        tokenMatchesFieldExact(m.description, token) ||
        tokenMatchesFieldExact(m.medida, token) ||
        tokenMatchesFieldExact(m.unidad, token) ||
        tokenMatchesFieldExact(idStr, token)
    );
}

export function tokenMatchesFieldFuzzy(field, token) {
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

function tokenMatchesFuzzyToken(m, token) {
    if (tokenMatchesExactToken(m, token)) return true;
    const idStr = String(m.id ?? '');
    if (/^\d+$/.test(normalizeComparable(token))) {
        return idStr.includes(token);
    }
    return (
        tokenMatchesFieldFuzzy(m.item, token) ||
        tokenMatchesFieldFuzzy(m.description, token) ||
        tokenMatchesFieldFuzzy(m.medida, token) ||
        tokenMatchesFieldFuzzy(m.unidad, token) ||
        tokenMatchesFieldFuzzy(idStr, token)
    );
}

export function materiaMatchesSearchExact(m, tokens) {
    if (!tokens.length) return true;
    return tokens.every((token) => tokenMatchesExactToken(m, token));
}

export function materiaMatchesSearchFuzzy(m, tokens) {
    if (!tokens.length) return true;
    return tokens.every((token) => tokenMatchesFuzzyToken(m, token));
}

/** @deprecated alias: coincidencia estricta por palabra */
export function materiaMatchesSearch(m, tokens) {
    return materiaMatchesSearchExact(m, tokens);
}

function tokenMatchRelevanceTier(m, token) {
    const t = normalizeComparable(token);
    if (/^\d+$/.test(t)) {
        return String(m.id ?? '').includes(t) ? 1 : 3;
    }
    if (tokenMatchesFieldExact(m.item, token)) return 0;
    if (tokenMatchesFieldExact(m.description, token)) return 2;
    if (
        tokenMatchesFieldExact(m.medida, token) ||
        tokenMatchesFieldExact(m.unidad, token)
    ) {
        return 2;
    }
    if (tokenMatchesFieldExact(String(m.id ?? ''), token)) return 1;
    if (tokenMatchesFieldFuzzy(m.item, token)) return 0;
    if (tokenMatchesFieldFuzzy(m.description, token)) return 2;
    if (tokenMatchesFieldFuzzy(m.medida, token) || tokenMatchesFieldFuzzy(m.unidad, token)) {
        return 2;
    }
    if (tokenMatchesFieldFuzzy(String(m.id ?? ''), token)) return 1;
    return 3;
}

function compareMateriaSearchRelevance(a, b, tokens) {
    const score = (m) => {
        let worstTier = 0;
        let nameHits = 0;
        for (const token of tokens) {
            const tier = tokenMatchRelevanceTier(m, token);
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

export const SIN_LINEA_LINE_TAG_ID = 'sin-linea';

export function materiaMatchesLineTags(m, lineTags, lineasById) {
    if (!lineTags?.length) return true;

    const lineName = resolveMateriaLineaName(m, lineasById);
    const sinLinea = !lineName;

    return lineTags.some((tag) => {
        if (tag.id === SIN_LINEA_LINE_TAG_ID) return sinLinea;
        return String(m.lineaId) === String(tag.id);
    });
}

export function filterMateriaPrimaList(
    primas,
    { word = '', lineTags = [], lineasById = null } = {}
) {
    if (!primas || primas === 404 || !Array.isArray(primas)) return [];

    const tokens = tokenizeSearchQuery(word);

    const lineFiltered = primas.filter((m) => materiaMatchesLineTags(m, lineTags, lineasById));

    if (!tokens.length) return lineFiltered;

    const exact = lineFiltered.filter((m) => materiaMatchesSearchExact(m, tokens));
    exact.sort((a, b) => compareMateriaSearchRelevance(a, b, tokens));
    if (exact.length) return exact;

    const fuzzy = lineFiltered.filter((m) => materiaMatchesSearchFuzzy(m, tokens));
    fuzzy.sort((a, b) => compareMateriaSearchRelevance(a, b, tokens));
    return fuzzy;
}

export function resolveMateriaLineaName(m, lineasById) {
    const fromInclude = m.linea?.name?.trim();
    if (fromInclude) return fromInclude;
    if (m.lineaId != null && lineasById?.has(String(m.lineaId))) {
        return lineasById.get(String(m.lineaId)).name?.trim() || null;
    }
    return null;
}

/** Nombre de categoría (misma convención que el resto de compras: `categorium` en JSON). */
export function resolveMateriaCategoriaName(m, categoriasById) {
    const fromInclude =
        m.categorium?.name?.trim() || m.categoria?.name?.trim();
    if (fromInclude) return fromInclude;
    if (m.categoriumId != null && categoriasById?.has(String(m.categoriumId))) {
        return categoriasById.get(String(m.categoriumId)).name?.trim() || null;
    }
    return null;
}

export function getMateriaDisplayNames(m) {
    const item = (m.item ?? '').trim();
    const description = (m.description ?? '').trim();
    const primaryName = description || item || 'Sin nombre';
    let alternateName = null;
    if (item && description && normalizeSearchText(item) !== normalizeSearchText(description)) {
        alternateName = primaryName === description ? item : description;
    }
    return { primaryName, alternateName };
}

function splitHighlight(text, tokens) {
    if (!text || !tokens?.length) return [{ text, match: false }];

    let segments = [{ text: String(text), match: false }];

    tokens.forEach((token) => {
        if (!token || /^\d+$/.test(token)) return;
        const pattern = highlightPatternFromToken(token);
        if (!pattern) return;

        const next = [];
        segments.forEach((seg) => {
            if (seg.match || !seg.text) {
                next.push(seg);
                return;
            }
            const re = new RegExp(`(${pattern})`, 'gi');
            let lastIndex = 0;
            let match;
            const str = seg.text;
            re.lastIndex = 0;
            while ((match = re.exec(str)) !== null) {
                if (match.index > lastIndex) {
                    next.push({ text: str.slice(lastIndex, match.index), match: false });
                }
                next.push({ text: match[1], match: true });
                lastIndex = match.index + match[1].length;
                if (match[1].length === 0) break;
            }
            if (lastIndex < str.length) {
                next.push({ text: str.slice(lastIndex), match: false });
            } else if (lastIndex === 0) {
                next.push({ text: str, match: false });
            }
        });
        segments = next.length ? next : segments;
    });

    return segments;
}

export function HighlightSearchText({ text, tokens, className }) {
    const parts = splitHighlight(text, tokens);
    return (
        <span className={className}>
            {parts.map((part, i) =>
                part.match ? (
                    <mark key={i} className="compras-catalog-mark">
                        {part.text}
                    </mark>
                ) : (
                    <React.Fragment key={i}>{part.text}</React.Fragment>
                )
            )}
        </span>
    );
}
