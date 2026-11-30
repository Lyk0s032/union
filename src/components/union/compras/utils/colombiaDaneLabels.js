/**
 * Etiquetas para códigos DANE usados en formularios de proveedor/cliente.
 * Los municipios listados coinciden con los <option> del modal de proveedor (Valle del Cauca).
 * Amplía CO_MUNICIPALITY_BY_CODE si añades más opciones en el formulario.
 */

/**
 * Código de departamento DANE (2 dígitos) → nombre.
 * Alineado con los <option> del modal de proveedor (sin claves duplicadas del HTML original).
 */
export const CO_DEPARTMENT_BY_CODE = {
    '00': 'Bogotá (Distrito Capital)',
    '05': 'Amazonas',
    '08': 'Antioquia',
    '11': 'Arauca',
    '13': 'Atlántico',
    '15': 'Bolívar',
    '17': 'Boyacá',
    '18': 'Caldas',
    '19': 'Caquetá',
    '20': 'Casanare',
    '23': 'Cauca',
    '25': 'Cesar',
    '27': 'Chocó',
    '30': 'Córdoba',
    '32': 'Cundinamarca',
    '41': 'Huila',
    '44': 'La Guajira',
    '47': 'Magdalena',
    '50': 'Meta',
    '52': 'Nariño',
    '54': 'Norte de Santander',
    '63': 'Quindío',
    '66': 'Risaralda',
    '68': 'Santander',
    '70': 'Sucre',
    '73': 'Tolima',
    '76': 'Valle del Cauca',
    '81': 'Arauca',
    '85': 'Casanare',
    '86': 'Putumayo',
    '88': 'San Andrés y Providencia',
    '91': 'Amazonas',
    '94': 'Guainía',
    '95': 'Guaviare',
    '97': 'Vichada',
    '99': 'Vichada',
};

/** Código de municipio (5 dígitos) → nombre (según selects actuales; principalmente Valle) */
export const CO_MUNICIPALITY_BY_CODE = {
    '76001': 'Cali',
    '76002': 'Buenaventura',
    '76003': 'Palmira',
    '76004': 'Tuluá',
    '76005': 'Buga',
    '76006': 'Cartago',
    '76007': 'Zarzal',
    '76008': 'Roldanillo',
    '76009': 'Guacarí',
    '76010': 'El Cerrito',
    '76011': 'Dagua',
    '76012': 'Yumbo',
    '76013': 'La Unión',
    '76014': 'Versalles',
    '76015': 'La Cumbre',
    '76016': 'San Pedro',
    '76017': 'Restrepo',
    '76018': 'Riofrío',
    '76019': 'Trujillo',
    '76020': 'Tuluá',
    '76021': 'El Águila',
    '76022': 'Obando',
    '76023': 'Andalucía',
    '76024': 'Candelaria',
    '76025': 'Ginebra',
    '76026': 'Florida',
    '76027': 'Restrepo',
    '76028': 'Villarica',
    '76029': 'La Victoria',
    '76030': 'Yotoco',
    '76031': 'Candelaria',
    '76032': 'El Cairo',
    '76033': 'Ansermanuevo',
    '76034': 'Caicedonia',
    '76035': 'La Cumbre',
    '76036': 'Riofrío',
    '76037': 'Roldanillo',
    '76038': 'San Pedro',
    '76039': 'Bugalagrande',
    '76040': 'Ginebra',
    '76041': 'Toro',
    '76042': 'Argelia',
    '76043': 'San Juan de los Morros',
    '76044': 'Villarica',
    '76045': 'La Victoria',
    '76046': 'Guacari',
};

/**
 * Código DANE de municipio de 5 dígitos: los 2 primeros dígitos son el departamento.
 * Ej. 76001 → 76 (Valle del Cauca).
 * @param {string} municipalityCode
 * @returns {string|null}
 */
export function departmentCodeFromMunicipalityCode(municipalityCode) {
    const s = String(municipalityCode ?? '').trim();
    if (!/^\d{5}$/.test(s)) return null;
    return s.slice(0, 2);
}

/**
 * @param {string|null|undefined} deptCode — "76", "08", etc.
 * @returns {string|null}
 */
export function resolveDepartmentName(deptCode) {
    if (deptCode == null || String(deptCode).trim() === '') return null;
    const raw = String(deptCode).trim();
    if (!/^\d+$/.test(raw)) return null;
    const key = raw.length <= 2 ? raw.padStart(2, '0') : raw.slice(0, 2);
    return CO_DEPARTMENT_BY_CODE[key] ?? null;
}

/**
 * @param {string|null|undefined} municipalityCode — "76001", etc.
 * @returns {string|null}
 */
export function resolveMunicipalityName(municipalityCode) {
    if (municipalityCode == null || String(municipalityCode).trim() === '') return null;
    const raw = String(municipalityCode).trim();
    if (!/^\d{5}$/.test(raw)) return null;
    return CO_MUNICIPALITY_BY_CODE[raw] ?? null;
}
