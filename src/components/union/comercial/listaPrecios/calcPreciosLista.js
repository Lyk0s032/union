/** Cálculos alineados con itemProducto.jsx (GetPrice) e itemKit.jsx (PrecioCalculado). */

export function preciosProductoTerminado(terminado) {
  if (!terminado) return { precioDistribuidor: 0, precioFinal: 0 };
  const distribuidor = terminado?.linea?.percentages?.length
    ? Number(terminado.linea.percentages[0].distribuidor)
    : 0;
  const final = terminado?.linea?.percentages?.length
    ? Number(terminado.linea.percentages[0].final)
    : 0;
  const precios = terminado.productPrices || [];
  const valor = precios.reduce((a, b) => Number(a) + Number(b?.valor ?? 0), 0);
  const promedio = precios.length ? Number(valor) / precios.length : 0;
  const precioDistribuidor =
    distribuidor > 0 ? promedio / distribuidor : promedio;
  const precioFinal = final > 0 ? promedio / final : promedio;
  return { precioDistribuidor, precioFinal };
}

export function preciosKit(kit) {
  if (!kit) return { precioDistribuidor: 0, precioFinal: 0 };
  const distribuidor = kit?.linea?.percentages?.length
    ? Number(kit.linea.percentages[0].distribuidor)
    : 0;
  const final = kit?.linea?.percentages?.length
    ? Number(kit.linea.percentages[0].final)
    : 0;
  const valorProduccion = Number(kit?.priceKits?.[0]?.bruto) || 0;
  const valorDistribuidor =
    distribuidor > 0
      ? valorProduccion / distribuidor
      : valorProduccion;
  const precioFinal =
    final > 0 ? valorDistribuidor / final : valorDistribuidor;
  return { precioDistribuidor: valorDistribuidor, precioFinal };
}

/** Misma normalización que modal/itemProducto.jsx al capturar medida. */
export function normalizarMedida(str) {
  if (str == null) return "";
  return String(str).replace(/\s+/g, "").replace(/,/g, ".").toUpperCase();
}

/** Área A×B (m²) o null si el formato no es válido. */
export function areaDesdeMedida(str) {
  const s = normalizarMedida(str);
  const parts = s.split("X");
  if (parts.length !== 2) return null;
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  return Number((a * b).toFixed(4));
}

/**
 * Escala el precio de catálogo (referencia en medidaReferencia) a medidaCliente.
 * Misma lógica que generatePrice en modal/itemProducto.jsx.
 */
export function precioLineaMt2(precioReferencia, medidaReferencia, medidaCliente) {
  const areaRef = areaDesdeMedida(medidaReferencia);
  const areaCli = areaDesdeMedida(medidaCliente);
  const base = Number(precioReferencia);
  if (!areaRef || !areaCli || !Number.isFinite(base) || base <= 0) return null;
  const valorMt2 = base / areaRef;
  return Number((areaCli * valorMt2).toFixed(0));
}
