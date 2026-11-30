import React, { useMemo } from 'react';
import ComprasCatalogSearch from './ComprasCatalogSearch';

export default function MateriaPrimaCatalogSearch({
    lineTags,
    onLineTagsChange,
    searchText,
    onSearchTextChange,
    lineOptions,
    inputRef,
    onMentionActiveChange,
    onNavigateResults,
    catalogKeyboardShortcutsRef,
    listId = 'materia-prima-list',
}) {
    const mentionGroups = useMemo(
        () => [
            {
                groupId: 'line',
                sectionTitle: 'Líneas',
                options: lineOptions,
            },
        ],
        [lineOptions]
    );

    const catalogTags = useMemo(
        () => lineTags.map((t) => ({ ...t, group: 'line' })),
        [lineTags]
    );

    const handleTags = (next) => {
        onLineTagsChange(next.map(({ id, label }) => ({ id, label })));
    };

    return (
        <ComprasCatalogSearch
            catalogTags={catalogTags}
            onCatalogTagsChange={handleTags}
            searchText={searchText}
            onSearchTextChange={onSearchTextChange}
            mentionGroups={mentionGroups}
            inputRef={inputRef}
            onMentionActiveChange={onMentionActiveChange}
            onNavigateResults={onNavigateResults}
            catalogKeyboardShortcutsRef={catalogKeyboardShortcutsRef}
            listId={listId}
            placeholderNoTags="Busca por nombre o #id. Para filtrar escribe @"
        />
    );
}
