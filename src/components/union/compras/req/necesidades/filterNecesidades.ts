import { tokenizeSearchQuery, tokenMatchesFieldFuzzy } from '../../utils/searchMateriaPrima.jsx';
import type { NecesidadesRow } from './buildNecesidadesData';

export { tokenizeSearchQuery };

export function filterNecesidadesRows(rows: NecesidadesRow[], searchText: string): NecesidadesRow[] {
    const tokens = tokenizeSearchQuery(searchText);
    if (!tokens.length) return rows;

    return rows.filter((row) =>
        tokens.every((token) => {
            const { item, proveedores, clientes, proyectos } = row.searchFields;
            return (
                tokenMatchesFieldFuzzy(item, token) ||
                tokenMatchesFieldFuzzy(proveedores, token) ||
                tokenMatchesFieldFuzzy(clientes, token) ||
                tokenMatchesFieldFuzzy(proyectos, token)
            );
        })
    );
}
