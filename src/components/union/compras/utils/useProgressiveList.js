import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_BATCH = 48;

/**
 * Revela ítems en lotes al acercarse al final del scroll (listas grandes).
 */
export function useProgressiveList(items, { batchSize = DEFAULT_BATCH, enabled = true } = {}) {
    const [visibleCount, setVisibleCount] = useState(batchSize);
    const listRef = useRef(null);
    const sentinelRef = useRef(null);

    useEffect(() => {
        setVisibleCount(batchSize);
    }, [items, batchSize]);

    const loadMore = useCallback(() => {
        setVisibleCount((current) => {
            if (!items?.length) return current;
            return Math.min(current + batchSize, items.length);
        });
    }, [items, batchSize]);

    useEffect(() => {
        if (!enabled || !items?.length) return undefined;
        const sentinel = sentinelRef.current;
        if (!sentinel) return undefined;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) loadMore();
            },
            { root: null, rootMargin: '320px 0px', threshold: 0 }
        );

        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [enabled, items?.length, visibleCount, loadMore]);

    const visibleItems = enabled && items?.length
        ? items.slice(0, Math.min(visibleCount, items.length))
        : items || [];

    const hasMore = enabled && items?.length > visibleCount;

    const ensureIndexVisible = useCallback(
        (index) => {
            if (index == null || index < 0 || !items?.length) return;
            setVisibleCount((current) => Math.min(Math.max(current, index + 1), items.length));
        },
        [items]
    );

    return {
        listRef,
        sentinelRef,
        visibleItems,
        hasMore,
        visibleCount,
        ensureIndexVisible,
    };
}
