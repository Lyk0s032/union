import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { labelFromComprasLocation, pushComprasRecent } from './utils/comprasRecents';

export default function ComprasRecentsTracker() {
    const location = useLocation();

    useEffect(() => {
        if (!location.pathname.startsWith('/compras')) return;
        const path = `${location.pathname}${location.search || ''}`;
        pushComprasRecent({
            path,
            label: labelFromComprasLocation(location.pathname, location.search),
            kind: 'visit',
        });
    }, [location.pathname, location.search]);

    return null;
}
