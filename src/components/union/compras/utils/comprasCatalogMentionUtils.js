/** Quita @ y el texto de mención en curso (mientras el picker está activo). */
export function stripActiveMentionQuery(raw) {
    const value = raw ?? '';
    const lastAt = value.lastIndexOf('@');
    if (lastAt < 0) return value;
    const after = value.slice(lastAt + 1);
    if (/\s/.test(after)) return value;
    return value.slice(0, lastAt);
}

/** Elimina menciones @ abandonadas (picker cerrado sin elegir). */
export function stripAbandonedMentions(raw) {
    return (raw ?? '')
        .replace(/@[^\s@]*/g, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/^\s+/, '');
}
