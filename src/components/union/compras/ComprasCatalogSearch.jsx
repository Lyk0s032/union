import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HiFolder, HiOutlineCube, HiOutlineTag } from 'react-icons/hi2';
import { normalizeSearchText } from './utils/searchMateriaPrima.jsx';
import { stripAbandonedMentions } from './utils/comprasCatalogMentionUtils';
const ICON_BY_GROUP = {
    category: HiFolder,
    line: HiOutlineCube,
    item: HiOutlineTag,
};

/**
 * Buscador con etiquetas @ para uno o más grupos de filtro.
 * @param {Array<{ id: string, label: string, group: string }>} catalogTags
 * @param {Array<{ groupId: string, sectionTitle: string, options: Array<{ id, label }>, emptyIconId?: string }>} mentionGroups
 */
export default function ComprasCatalogSearch({
    catalogTags = [],
    onCatalogTagsChange,
    searchText,
    onSearchTextChange,
    mentionGroups,
    inputRef: externalInputRef,
    onMentionActiveChange,
    onNavigateResults,
    catalogKeyboardShortcutsRef,
    listId = 'compras-catalog-list',
    placeholderNoTags,
    placeholderWithTags = 'Seguir buscando…',
    /** p. ej. "providers-inline" para estilos de una sola línea junto al CSV */
    variant = '',
}) {
    const internalInputRef = useRef(null);
    const inputRef = externalInputRef || internalInputRef;
    const rootRef = useRef(null);
    const mentionOptionRefs = useRef([]);
    const scrollMentionActiveRef = useRef(false);

    const [mentionOpen, setMentionOpen] = useState(false);
    const [mentionQuery, setMentionQuery] = useState('');
    const [mentionIndex, setMentionIndex] = useState(0);
    const [inputFocused, setInputFocused] = useState(false);

    const flatMentionOptions = useMemo(() => {
        if (!mentionOpen || !mentionGroups?.length) return [];
        const q = normalizeSearchText(mentionQuery);
        const rows = [];

        mentionGroups.forEach((grp) => {
            const selectedInGroup = new Set(
                catalogTags.filter((t) => t.group === grp.groupId).map((t) => t.id)
            );
            const filtered = (grp.options || []).filter((opt) => {
                if (selectedInGroup.has(opt.id)) return false;
                if (!q) return true;
                return normalizeSearchText(opt.label).includes(q);
            });
            if (!filtered.length) return;
            rows.push({
                type: 'header',
                key: `h-${grp.groupId}`,
                groupId: grp.groupId,
                title: grp.sectionTitle,
            });
            filtered.forEach((opt) => {
                rows.push({
                    type: 'option',
                    key: `${grp.groupId}-${opt.id}`,
                    groupId: grp.groupId,
                    option: opt,
                    emptyIconId: grp.emptyIconId,
                });
            });
        });

        return rows;
    }, [mentionOpen, mentionQuery, mentionGroups, catalogTags]);

    const optionRows = useMemo(
        () => flatMentionOptions.filter((r) => r.type === 'option'),
        [flatMentionOptions]
    );

    useEffect(() => {
        onMentionActiveChange?.(mentionOpen);
    }, [mentionOpen, onMentionActiveChange]);

    useEffect(() => {
        if (!catalogKeyboardShortcutsRef?.current) return undefined;

        const handleDocumentKeyDown = (e) => {
            const ctx = catalogKeyboardShortcutsRef.current;
            if (!ctx) return;
            if (ctx.hasModalOpen) return;
            const isFind =
                e.key === 'f' || e.key === 'F' || e.code === 'KeyF' || e.keyCode === 70;
            if ((e.ctrlKey || e.metaKey) && isFind) {
                if (mentionOpen) return;
                e.preventDefault();
                e.stopPropagation();
                const el = inputRef.current;
                if (!el) return;
                el.focus();
                el.select();
            }
        };

        document.addEventListener('keydown', handleDocumentKeyDown, true);
        return () => document.removeEventListener('keydown', handleDocumentKeyDown, true);
    }, [catalogKeyboardShortcutsRef, inputRef, mentionOpen]);

    useEffect(() => {
        if (!mentionOpen || !optionRows.length) return;
        if (!scrollMentionActiveRef.current) return;
        scrollMentionActiveRef.current = false;
        const el = mentionOptionRefs.current[mentionIndex];
        el?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    }, [mentionIndex, mentionOpen, mentionQuery, optionRows.length]);

    const closeMention = useCallback(() => {
        const cleaned = stripAbandonedMentions(searchText);
        if (cleaned !== searchText) {
            onSearchTextChange(cleaned);
        }
        setMentionOpen(false);
        setMentionQuery('');
    }, [searchText, onSearchTextChange]);

    useEffect(() => {
        const onDocClick = (e) => {
            if (rootRef.current && !rootRef.current.contains(e.target)) {
                closeMention();
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [closeMention]);

    const syncMentionFromInput = (value, caretPos) => {
        const caret = caretPos ?? value.length;
        const beforeCaret = value.slice(0, caret);
        const lastAt = beforeCaret.lastIndexOf('@');
        if (lastAt >= 0) {
            const query = beforeCaret.slice(lastAt + 1);
            if (!/\s/.test(query)) {
                const opening = !mentionOpen;
                setMentionOpen(true);
                if (opening || query !== mentionQuery) {
                    scrollMentionActiveRef.current = true;
                    setMentionIndex(0);
                }
                setMentionQuery(query);
                return;
            }
        }
        setMentionOpen(false);
        setMentionQuery('');
    };

    const commitMention = (row) => {
        if (!row || row.type !== 'option') return;
        const { option, groupId } = row;
        if (catalogTags.some((t) => t.id === option.id && t.group === groupId)) {
            setMentionOpen(false);
            return;
        }

        const value = searchText;
        const el = inputRef.current;
        const caret = el?.selectionStart ?? value.length;
        const beforeCaret = value.slice(0, caret);
        const lastAt = beforeCaret.lastIndexOf('@');
        const prefix = lastAt >= 0 ? value.slice(0, lastAt) : value;
        const suffix = lastAt >= 0 ? value.slice(caret) : '';
        const nextText = `${prefix}${suffix}`.replace(/\s{2,}/g, ' ');

        onCatalogTagsChange([
            ...catalogTags,
            { id: option.id, label: option.label, group: groupId },
        ]);
        onSearchTextChange(stripAbandonedMentions(nextText.trimStart()));
        setMentionOpen(false);
        setMentionQuery('');
        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const handleChange = (e) => {
        const value = e.target.value;
        onSearchTextChange(value);
        syncMentionFromInput(value, e.target.selectionStart);
    };

    const handleKeyDown = (e) => {
        if (mentionOpen && optionRows.length) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                scrollMentionActiveRef.current = true;
                const n = optionRows.length;
                setMentionIndex((i) => Math.min(i + 1, n - 1));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                scrollMentionActiveRef.current = true;
                setMentionIndex((i) => Math.max(i - 1, 0));
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                const row = optionRows[mentionIndex];
                if (row) commitMention(row);
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                closeMention();
                return;
            }
        }

        if (e.key === 'Backspace' && searchText === '' && catalogTags.length) {
            e.preventDefault();
            onCatalogTagsChange(catalogTags.slice(0, -1));
            return;
        }

        if (!mentionOpen) {
            if (e.key === 'Escape') {
                e.preventDefault();
                inputRef.current?.blur();
                return;
            }
            onNavigateResults?.(e);
        }
    };

    const removeTag = (id, group) => {
        onCatalogTagsChange(
            catalogTags.filter((t) => !(t.id === id && t.group === group))
        );
        inputRef.current?.focus();
    };

    let optionIdx = -1;

    const showShortcutHint = !inputFocused && !mentionOpen;

    const rootClass =
        variant
            ? `compras-catalog-search compras-catalog-search--${variant}`
            : 'compras-catalog-search';

    return (
        <div className={rootClass} ref={rootRef}>
            <div className="compras-catalog-search__field">
                {catalogTags.map((tag) => {
                    const Icon = ICON_BY_GROUP[tag.group] || HiOutlineCube;
                    return (
                        <span key={`${tag.group}-${tag.id}`} className="compras-catalog-search__tag">
                            <Icon
                                className="compras-catalog-search__tag-icon"
                                aria-hidden
                            />
                            <span className="compras-catalog-search__tag-label">{tag.label}</span>
                            <button
                                type="button"
                                className="compras-catalog-search__tag-remove"
                                aria-label={`Quitar filtro ${tag.label}`}
                                onClick={() => removeTag(tag.id, tag.group)}
                            >
                                ×
                            </button>
                        </span>
                    );
                })}
                <input
                    ref={inputRef}
                    type="text"
                    className="compras-catalog-search__input"
                    placeholder={
                        catalogTags.length ? placeholderWithTags : placeholderNoTags
                    }
                    value={searchText}
                    onChange={handleChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setInputFocused(true)}
                    onBlur={() => setInputFocused(false)}
                    onClick={(e) => syncMentionFromInput(searchText, e.target.selectionStart)}
                    autoComplete="off"
                    spellCheck={false}
                    aria-autocomplete="list"
                    aria-controls={listId}
                />
                {showShortcutHint ? (
                    <kbd className="compras-catalog-search__kbd" aria-hidden>
                        Ctrl F
                    </kbd>
                ) : null}
            </div>

            {mentionOpen ? (
                <div className="compras-catalog-search__mention" role="listbox">
                    {flatMentionOptions.length === 0 ? (
                        <p className="compras-catalog-search__mention-empty">
                            No hay opciones que coincidan
                        </p>
                    ) : (
                        <ul className="compras-catalog-search__mention-groups">
                            {flatMentionOptions.map((row) => {
                                if (row.type === 'header') {
                                    const TitleIcon = ICON_BY_GROUP[row.groupId] || HiOutlineCube;
                                    return (
                                        <li key={row.key} className="compras-catalog-search__mention-group-title" role="presentation">
                                            <span className="compras-catalog-search__mention-group-title-inner">
                                                <TitleIcon
                                                    className="compras-catalog-search__mention-group-icon"
                                                    aria-hidden
                                                />
                                                <span className="compras-catalog-search__mention-group-label">
                                                    {row.title}
                                                </span>
                                            </span>
                                        </li>
                                    );
                                }
                                optionIdx += 1;
                                const i = optionIdx;
                                const active = i === mentionIndex;
                                const isEmptyOption = row.option.id === row.emptyIconId;
                                return (
                                    <li key={row.key}>
                                        <button
                                            ref={(node) => {
                                                mentionOptionRefs.current[i] = node;
                                            }}
                                            type="button"
                                            role="option"
                                            aria-selected={active}
                                            className={
                                                active
                                                    ? 'compras-catalog-search__mention-item is-active'
                                                    : 'compras-catalog-search__mention-item'
                                            }
                                            onMouseEnter={() => setMentionIndex(i)}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => commitMention(row)}
                                        >
                                            {isEmptyOption ? (
                                                <span className="compras-catalog-search__mention-muted">
                                                    {row.option.label}
                                                </span>
                                            ) : (
                                                row.option.label
                                            )}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            ) : null}
        </div>
    );
}
