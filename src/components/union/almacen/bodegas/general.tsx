import React, { useMemo, useState, useEffect } from 'react';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import * as actions from '../../../store/action/action';
import { MdOutlineArrowBackIos, MdOutlineArrowForwardIos } from 'react-icons/md';
import ItemModal from './item/itemModal';
import NuevoConsumibleModal from './NuevoConsumibleModal';

type BodegaTab = 'MP' | 'PT' | 'CO' | 'MP_PROC' | 'PT_PROC';

function isPtTab(tab: BodegaTab): boolean {
  return tab === 'PT' || tab === 'PT_PROC';
}

function isProcesoTab(tab: BodegaTab): boolean {
  return tab === 'MP_PROC' || tab === 'PT_PROC';
}

function ubicacionIdFromTab(tab: BodegaTab): number {
  const map: Record<BodegaTab, number> = {
    MP: 1,
    PT: 2,
    CO: 3,
    MP_PROC: 4,
    PT_PROC: 5,
  };
  return map[tab];
}

function stockModalKind(tab: BodegaTab): 'MP' | 'PT' {
  return isPtTab(tab) ? 'PT' : 'MP';
}

function rowTipoLabel(tipo: string | undefined, tab: BodegaTab): string {
  if (tipo === 'MP' && tab === 'CO') return 'Consumible';
  if (tipo === 'MP' && tab === 'MP_PROC') return 'Materia Prima en proceso';
  if (tipo === 'MP') return 'Materia Prima';
  if (tab === 'PT_PROC') return 'Producto Terminado en proceso';
  return 'Producto Terminado';
}

type ProductItem = {
  id: number;
  sku: string;
  ean: string;
  name: string;
  maker: string;
  trademark: string | null;
  estado: 'Activo' | 'Inactivo';
  unidad?: string;
  medida?: string;
  bodega: 'MP' | 'PT' | 'CO';
};

// NOTE: removed hard-coded/mock product generation to rely exclusively on backend data.

/** Suma cantidades de item.stocks / item.stock (búsqueda MP o PT); null si no hay datos. */
function cantidadDesdeStocks(item: any): number | null {
  const raw = item?.stocks ?? item?.stock;
  if (raw == null) return null;
  const arr = Array.isArray(raw) ? raw : [raw];
  if (arr.length === 0) return null;
  const sum = arr.reduce((acc, s) => acc + (Number(s?.cantidad) || 0), 0);
  return sum;
}

/** Shape que espera ItemModal para /api/stock/item (materiumId / productoId). */
function itemPayloadForStockModal(row: any, bodega: 'MP' | 'PT'): any {
  const baseId =
    row?.itemId ??
    row?.id ??
    row?.materiaId ??
    row?.materiumId ??
    row?.materiaPrimaId ??
    row?.productoId;
  if (bodega === 'MP') {
    return {
      ...row,
      itemId: baseId,
      materiumId:
        row?.materiumId ??
        row?.materiaPrimaId ??
        row?.materiaId ??
        baseId,
    };
  }
  return {
    ...row,
    itemId: baseId,
    productoId: row?.productoId ?? baseId,
  };
}

export default function GeneralAlmacen() {
  const navigate = useNavigate();

  function formatearFechaEspañol(fecha) {
    try {
      if (!fecha) return '';
      const d = new Date(fecha);
      return d.toLocaleString('es-ES', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch (e) {
      return String(fecha);
    }
  }
  const [selectedBodega, setSelectedBodega] = useState<BodegaTab>('MP');
  const isProcesoView = isProcesoTab(selectedBodega);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 50; // when API is connected it will return 50 per page
  // redux
  const dispatch = useDispatch();
  const almacen = useSelector((s: any) => s.almacen || {});
  const productosBodega = almacen.productosBodega || null;
  const loadingProductosBodega = almacen.loadingProductosBodega || false;
  
  // Estados para búsqueda por endpoint
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchTimeout, setSearchTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);

  // track initial load per bodega to show skeleton only first time
  const [firstLoadDone, setFirstLoadDone] = useState<Partial<Record<BodegaTab, boolean>>>({});
  const [initialLoading, setInitialLoading] = useState(true);

  // local deleted ids (optimistic client-side removal)
  const [deletedIds, setDeletedIds] = useState<number[]>([]);

  // track first load per bodega to show skeleton first time
  useEffect(() => {
    if (productosBodega && productosBodega.data && productosBodega.data.length > 0) {
      setFirstLoadDone(prev => ({ ...prev, [selectedBodega]: true }));
    }
  }, [productosBodega, selectedBodega]);

  // derive source data solely from backend reducer (no client-side mock)
  const sourceData = (productosBodega && productosBodega.data)
    ? productosBodega.data.filter((r: any) => !deletedIds.includes(r.itemId))
    : [];

  // Función para normalizar resultados de búsqueda a la estructura esperada
  const normalizeSearchResults = (searchResults: any[], currentSourceData: any[]): any[] => {
    return searchResults.map((item: any) => {
      const cantidadDesdeApi = cantidadDesdeStocks(item);

      // Buscar si el item existe en sourceData (por itemId y medida si es PT)
      const existingItem = currentSourceData.find((existing: any) => {
        const itemId = item.id || item.materiaId || item.productoId;
        const existingId = existing.itemId || existing.id;
        const sameId = existingId === itemId;
        
        if (isPtTab(selectedBodega) && item.medida) {
          // Para productos terminados, también comparar medida
          return sameId && existing.medida === item.medida;
        }
        return sameId;
      });

      // Si existe en sourceData, mantener fila; sustituir cantidad si el API de búsqueda trae stocks
      if (existingItem) {
        if (cantidadDesdeApi !== null) {
          return { ...existingItem, cantidad: cantidadDesdeApi };
        }
        return existingItem;
      }

      // Si no existe, normalizar los datos de búsqueda con estructura esperada
      const materiaIdResolved = item.id || item.materiaId || item.materiumId || item.materiaPrimaId;
      const ptId = item.productoId || (isPtTab(selectedBodega) ? item.id : null);
      const normalized: any = {
        id: ptId || materiaIdResolved,
        itemId: ptId || materiaIdResolved,
        materiumId: isPtTab(selectedBodega) ? null : materiaIdResolved || null,
        productoId: isPtTab(selectedBodega) ? ptId : null,
        nombre: item.nombre || item.name || item.description || item.item || '',
        cantidad: cantidadDesdeApi !== null ? cantidadDesdeApi : 0,
        medida: item.medida || null,
        unidad: item.unidad || null,
        estado: item.estado || 'Activo',
        tipo: isPtTab(selectedBodega) ? 'PR' : 'MP',
        updatedAt: item.updatedAt || null,
        isMt2: item.unidad === 'mt2' || item.unidad === 'mt²',
        maker: item.maker || '',
        trademark: item.trademark || null,
        sku: item.sku || '',
        ean: item.ean || '',
      };

      return normalized;
    });
  };

  // Función para buscar en el backend
  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const endpoint = isPtTab(selectedBodega)
        ? '/api/materia/producto/searching'
        : '/api/materia/searchByQuery';

      const searchParams: Record<string, string | number> = { q: searchQuery.trim() };
      if (selectedBodega === 'MP') {
        searchParams.ubicacionId = 1;
      } else if (selectedBodega === 'MP_PROC') {
        searchParams.ubicacionId = 4;
      } else if (selectedBodega === 'CO') {
        searchParams.ubicacionId = 3;
      }
      
      const response = await axios.get(endpoint, {
        params: searchParams
      });

      // Obtener resultados crudos
      const rawResults = response.data?.data || response.data || [];
      console.log('Raw search results', rawResults);
      
      // Normalizar los resultados para que coincidan con la estructura inicial
      const normalizedResults = normalizeSearchResults(rawResults, sourceData);
      console.log('Normalized search results', normalizedResults);
      
      setSearchResults(normalizedResults);
    } catch (error) {
      console.error('Error en búsqueda:', error);
      setSearchResults([]);
      (dispatch as any)(actions.HandleAlerta('Error al realizar la búsqueda', 'mistake'));
    } finally {
      setIsSearching(false);
    }
  };

  // Debounce para la búsqueda
  useEffect(() => {
    // Limpiar timeout anterior
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Si no hay query, limpiar resultados y usar datos normales
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    // Crear nuevo timeout para buscar después de 500ms sin escribir
    const timeout = setTimeout(() => {
      performSearch(query);
    }, 500);

    setSearchTimeout(timeout);

    return () => {
      if (timeout) clearTimeout(timeout);
    };
  }, [query, selectedBodega]);

  // Limpiar resultados cuando cambia la bodega
  useEffect(() => {
    setQuery('');
    setSearchResults([]);
    setPage(1);
  }, [selectedBodega]);

  // Determinar qué datos mostrar: resultados de búsqueda o datos normales
  const filtered = useMemo(() => {
    if (query.trim() && searchResults.length > 0) {
      return searchResults;
    }
    if (query.trim() && !isSearching) {
      return []; // No hay resultados pero ya terminó la búsqueda
    }
    return sourceData;
  }, [sourceData, query, searchResults, isSearching]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  // menu & modal state
  // openMenuKey is a string key that uniquely identifies a row menu.
  // For Producto Terminado we include medida when present to differentiate items with same id.
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  
  // Item Modal state
  const [showItemModal, setShowItemModal] = useState(false);
  const [selectedItemForModal, setSelectedItemForModal] = useState<any>(null);

  // Nuevo consumible modal
  const [showNuevoConsumible, setShowNuevoConsumible] = useState(false);

  function openMenuFor(item: any) {
    const base = String(item?.itemId ?? item?.id ?? '');
    const medidaPart = (isPtTab(selectedBodega) && item?.medida) ? `::${String(item.medida)}` : '';
    const key = `${base}${medidaPart}`;
    setOpenMenuId(prev => (prev === key ? null : key));
  }

  // Close menu when clicking outside or pressing Escape
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;
      // if click is inside a menu or on a menu-button, ignore
      if (target.closest('.row-menu') || target.closest('.menu-button')) return;
      setOpenMenuId(null);
    };

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };

    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  function handleOpenItem(item: ProductItem) {
    try {
      console.log('[GENERAL] handleOpenItem:', { item });
    } catch (e) {}
    // Mismo criterio que ItemModal.loadItemData: materiumId / productoId para /api/stock/item
    setSelectedItemForModal(itemPayloadForStockModal(item, stockModalKind(selectedBodega)));
    setShowItemModal(true);
    setOpenMenuId(null);
  }

  function handleCloseItemModal() {
    setShowItemModal(false);
    setSelectedItemForModal(null);
  }

  // Función para recargar silenciosamente la tabla después de operaciones
  const recargarTablaSilencioso = () => {
    const ubicacionId = ubicacionIdFromTab(selectedBodega);
    const tipo = isPtTab(selectedBodega) ? 'PR' : 'MP';
    const fn: any = actions.axiosToGetStockBodega;
    (dispatch as any)(fn(false, ubicacionId, page, pageSize, tipo));
    console.log('[GENERAL] Recargando tabla silenciosamente después de operación');
  };

  function handleDescargarPlantilla() {
    if (filtered.length === 0) {
      (dispatch as any)(actions.HandleAlerta('No hay items para exportar', 'mistake'));
      return;
    }

    const rows = filtered.map((item: any) => ({
      Código: item?.itemId ?? item?.id ?? '',
      Item: item?.nombre ?? item?.name ?? '',
      Tipo: rowTipoLabel(item?.tipo, selectedBodega),
      Medida: item?.isMt2 && item?.medida ? `${item.medida} mt2` : (item?.medida ?? ''),
      Cantidad: item?.cantidad ?? 0,
      'Última actualización': item?.updatedAt
        ? new Date(item.updatedAt).toLocaleString('es-ES')
        : '',
      Estado: !item?.cantidad || item?.cantidad <= 0 ? 'Agotado' : 'Disponible',
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    const sheetName =
      selectedBodega === 'MP'
        ? 'Materia Prima'
        : selectedBodega === 'MP_PROC'
          ? 'MP en proceso'
          : selectedBodega === 'CO'
            ? 'Consumibles'
            : selectedBodega === 'PT_PROC'
              ? 'PT en proceso'
              : 'Producto Terminado';
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    const bodegaLabel =
      selectedBodega === 'MP_PROC'
        ? 'MP_PROC'
        : selectedBodega === 'PT_PROC'
          ? 'PT_PROC'
          : selectedBodega === 'MP'
            ? 'MP'
            : selectedBodega === 'CO'
              ? 'CO'
              : 'PT';
    const fecha = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `plantilla_bodega_${bodegaLabel}_${fecha}.xlsx`);
  }

  function handleDownload(item: ProductItem) {
    const content = `ID: ${item.id}\nSKU: ${item.sku}\nNombre: ${item.name}\nMaker: ${item.maker}\nEstado: ${item.estado}`;
    const blob = new Blob([content], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `item-${item.id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setOpenMenuId(null);
  }

  function confirmDelete(item: ProductItem) {
    setDeleteTarget(item);
    setDeleteConfirmText('');
    setShowDeleteModal(true);
    setOpenMenuId(null);
  }

  function performDelete() {
    if (!deleteTarget) return;
    // require exact match of the table-visible string (use name)
    if (deleteConfirmText !== deleteTarget.name) {
      alert('Texto no coincide exactamente. Escribe el nombre tal como aparece en la tabla para confirmar.');
      return;
    }
    setDeletedIds(prev => [...prev, deleteTarget.id]);
    // adjust counts display if present (MP -> 1, PT -> 4)
    setCountsByBodega(prev => {
      const bId = deleteTarget.bodega === 'MP' ? 1 : 4;
      const current = prev[bId] || 0;
      return { ...prev, [bId]: Math.max(0, current - 1) };
    });
    setShowDeleteModal(false);
    setDeleteTarget(null);
  }

  function handleSelectBodega(b: BodegaTab) {
    setSelectedBodega(b);
    setPage(1);
    setQuery('');
  }

  function goToBodegasEnProceso() {
    setSelectedBodega((prev) => (isPtTab(prev) ? 'PT_PROC' : 'MP_PROC'));
    setPage(1);
    setQuery('');
  }

  function goToBodegasPrincipales() {
    setSelectedBodega((prev) => (prev === 'PT_PROC' ? 'PT' : 'MP'));
    setPage(1);
    setQuery('');
  }

  // fetch from backend via action -> reducer
  useEffect(() => {
    const ubicacionId = ubicacionIdFromTab(selectedBodega);
    const tipo = isPtTab(selectedBodega) ? 'PR' : 'MP';
    const fn: any = actions.axiosToGetStockBodega;
    // Limpiar datos de la bodega anterior antes de cargar la nueva
    (dispatch as any)(actions.getProductosBodega(null));
    (dispatch as any)(fn(true, ubicacionId, page, pageSize, tipo));
  }, [selectedBodega, page, dispatch]);

  // fetch counts for both bodegas to show in header (page=1, limit=1 returns total)
  const [countsByBodega, setCountsByBodega] = useState<{ [k:number]: number }>({});
  useEffect(() => {
    let cancelled = false;
    async function fetchCounts() {
      try {
        const res1 = await axios.get('/api/stock/bodega/1', { params: { page: 1, limit: 1, tipo: 'MP' }});
        const res2 = await axios.get('/api/stock/bodega/2', { params: { page: 1, limit: 1, tipo: 'PR' }});
        const res3 = await axios.get('/api/stock/bodega/3', { params: { page: 1, limit: 1, tipo: 'MP' }});
        const res4 = await axios.get('/api/stock/bodega/4', { params: { page: 1, limit: 1, tipo: 'MP' }});
        const res5 = await axios.get('/api/stock/bodega/5', { params: { page: 1, limit: 1, tipo: 'PR' }});
        if (cancelled) return;
        const c1 = res1.data?.total ?? 0;
        const c2 = res2.data?.total ?? 0;
        const c3 = res3.data?.total ?? 0;
        const c4 = res4.data?.total ?? 0;
        const c5 = res5.data?.total ?? 0;
        setCountsByBodega({ 1: c1, 2: c2, 3: c3, 4: c4, 5: c5 });
      } catch (err) {
        console.error('Error fetching bodega counts:', err);
        if (!cancelled) setCountsByBodega({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
      }
    }
    fetchCounts();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="general-almacen" style={{ padding: 28 }}>
      <style>{`
        .general-almacen .section-gap { margin-bottom: 24px; }
        .general-almacen table { font-family: inherit; font-size: 14px; }
        .general-almacen thead th { padding: 14px 12px !important; text-transform: uppercase; font-size: 12px; color: #666; }
        .product-row td { padding: 14px 12px; vertical-align: middle; }
        .product-row:hover { background: #fbfcfe; }
        .general-almacen .controls { gap: 12px; display: flex; align-items: center; }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }} className="section-gap">
        <h2 style={{ margin: 0 }}>Productos</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {isProcesoView ? (
            <>
              <button
                type="button"
                onClick={goToBodegasPrincipales}
                aria-label="Volver a bodegas principales"
                title="Bodegas principales"
                style={{
                  padding: '8px 10px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#5c6b7a',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: 6,
                }}
              >
                <MdOutlineArrowBackIos size={16} />
              </button>
              <button
                onClick={() => handleSelectBodega('MP_PROC')}
                aria-pressed={selectedBodega === 'MP_PROC'}
                style={{
                  padding: '8px 12px',
                  background: selectedBodega === 'MP_PROC' ? '#2f8bfd' : 'transparent',
                  color: selectedBodega === 'MP_PROC' ? '#fff' : '#2f8bfd',
                  border: '1px solid #2f8bfd',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Bodega Materia Prima en proceso ({countsByBodega[4] ?? 0})
              </button>
              <button
                onClick={() => handleSelectBodega('PT_PROC')}
                aria-pressed={selectedBodega === 'PT_PROC'}
                style={{
                  padding: '8px 12px',
                  background: selectedBodega === 'PT_PROC' ? '#2f8bfd' : 'transparent',
                  color: selectedBodega === 'PT_PROC' ? '#fff' : '#2f8bfd',
                  border: '1px solid #2f8bfd',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Bodega Producto Terminado en proceso ({countsByBodega[5] ?? 0})
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => handleSelectBodega('MP')}
                aria-pressed={selectedBodega === 'MP'}
                style={{
                  padding: '8px 12px',
                  background: selectedBodega === 'MP' ? '#2f8bfd' : 'transparent',
                  color: selectedBodega === 'MP' ? '#fff' : '#2f8bfd',
                  border: '1px solid #2f8bfd',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Bodega Materia Prima ({countsByBodega[1] ?? 0})
              </button>
              <button
                onClick={() => handleSelectBodega('PT')}
                aria-pressed={selectedBodega === 'PT'}
                style={{
                  padding: '8px 12px',
                  background: selectedBodega === 'PT' ? '#2f8bfd' : 'transparent',
                  color: selectedBodega === 'PT' ? '#fff' : '#2f8bfd',
                  border: '1px solid #2f8bfd',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Bodega Producto Terminado ({countsByBodega[2] ?? 0})
              </button>
              <button
                onClick={() => handleSelectBodega('CO')}
                aria-pressed={selectedBodega === 'CO'}
                style={{
                  padding: '8px 12px',
                  background: selectedBodega === 'CO' ? '#7c3aed' : 'transparent',
                  color: selectedBodega === 'CO' ? '#fff' : '#7c3aed',
                  border: '1px solid #7c3aed',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
              >
                Bodega Consumibles ({countsByBodega[3] ?? 0})
              </button>
              <button
                type="button"
                onClick={goToBodegasEnProceso}
                aria-label="Ver bodegas en proceso"
                title="Bodegas en proceso"
                style={{
                  padding: '8px 10px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#5c6b7a',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: 6,
                }}
              >
                <MdOutlineArrowForwardIos size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 20, display: 'flex', gap: 12, alignItems: 'center' }} className="section-gap">
        <div style={{ position: 'relative', width: 300 }}>
          <input
            placeholder={isSearching ? 'Buscando...' : `Buscar ${query.trim() ? 'en servidor' : total + ' registros'}...`}
            value={query}
            onChange={e => { setQuery(e.target.value); setPage(1); }}
            style={{ 
              padding: '8px 12px', 
              borderRadius: 6, 
              border: '1px solid #e0e0e0', 
              width: '100%',
              paddingRight: isSearching ? '32px' : '12px'
            }}
          />
          {isSearching && (
            <span style={{
              position: 'absolute',
              right: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              fontSize: 12,
              color: '#2f8bfd'
            }}>
              🔍
            </span>
          )}
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }} className="controls">
          {selectedBodega === 'CO' && (
            <button
              onClick={() => setShowNuevoConsumible(true)}
              style={{
                padding: '8px 14px',
                borderRadius: 6,
                background: '#7c3aed',
                color: '#fff',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              + Nuevo consumible
            </button>
          )}
          <button
            onClick={handleDescargarPlantilla}
            disabled={filtered.length === 0}
            style={{
              padding: '8px 12px',
              borderRadius: 6,
              background: filtered.length === 0 ? '#b0c4de' : '#2f8bfd',
              color: '#fff',
              border: 'none',
              cursor: filtered.length === 0 ? 'not-allowed' : 'pointer',
            }}
          >
            Descargar Plantilla
          </button>
          <button style={{ padding: '8px 12px', borderRadius: 6, background: '#2f8bfd', color: '#fff', border: 'none' }}>
            Exportar
          </button>
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #eef1f6', borderRadius: 6, overflow: 'visible', padding: 6 }} className="section-gap">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#fafafa' }}>
            <tr>
              <th style={{ padding: 12, textAlign: 'left' }}>Código</th>
              <th style={{ padding: 12, textAlign: 'left' }}>Item</th>
              <th style={{ padding: 12, textAlign: 'left' }}>Cantidad</th>
                 <th style={{ padding: 12, textAlign: 'left' }}>Últ.
                     actualización</th>
                 <th style={{ padding: 12, textAlign: 'left' }}>ESTADO</th>
              <th style={{ padding: 12, textAlign: 'left' }}>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {paged.map(p => {
              const rowMenuKey = `${String(p?.itemId ?? p?.id ?? '')}${(isPtTab(selectedBodega) && p?.medida) ? `::${String(p.medida)}` : ''}`;
              return (
              <tr key={p.id} className="product-row" style={{ borderTop: '1px solid #f1f3f6' }}>
                <td style={{ padding: 12, fontSize: 12 }} onClick={() => handleOpenItem(p)}>{p?.itemId}</td>
                <td style={{ padding: 12, fontSize: 11, color: '#666'}} onClick={() => handleOpenItem(p)}>
                    {p.nombre} <span style={{ fontSize: 12, color: '#666' }} onClick={() => handleOpenItem(p)}>{p.isMt2 ? `| ${p.medida} mt2` : ''}</span> <br />
                    <span style={{ fontSize: 12, color: '#666' }} onClick={() => handleOpenItem(p)}>{rowTipoLabel(p?.tipo, selectedBodega)}</span>
                </td>
                <td style={{ padding: 12, fontSize: 12 }} onClick={() => handleOpenItem(p)}>{p.cantidad}</td>
                 <td style={{ padding: 12, fontSize: 12, color: '#666' }} onClick={() => handleOpenItem(p)}>{formatearFechaEspañol(p?.updatedAt)}</td>
                <td style={{ padding: 12, fontSize: 12 }} onClick={() => handleOpenItem(p)}>
                  <span style={{
                    display: 'inline-block',
                    padding: '4px 8px',
                    background: p.estado === 'Activo' ? '#e6fff0' : '#fff3f3',
                    color: p?.cantidad || p?.cantidad > 0 ? '#2b8a4b' : '#c23b3b',
                    borderRadius: 12,
                    fontSize: 12
                  }}>{!p?.cantidad || p?.cantidad < 0 ? 'Agotado' : 'Disponible'}</span>
                </td>
                <td style={{ padding: 12, position: 'relative' }}>
                  <button
                    onClick={() => openMenuFor(p)}
                    aria-haspopup="true"
                    aria-expanded={openMenuId === rowMenuKey}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      padding: '6px 8px',
                      borderRadius: 6
                    }}
                    className="menu-button"
                  >
                    ⋯
                  </button>
                  {openMenuId === rowMenuKey && (
                    <div className="row-menu" style={{
                      position: 'absolute',
                      right: 12,
                      top: 36,
                      background: '#fff',
                      border: '1px solid #e6e9ef',
                      boxShadow: '0 6px 18px rgba(28,45,102,0.06)',
                      borderRadius: 6,
                      zIndex: 3000,
                      minWidth: 160
                    }}>
                      <button onClick={() => handleOpenItem(p)} style={{ display: 'block', width: '100%', padding: 10, background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer' }}>Abrir item</button>
                      <button onClick={() => handleDownload(p)} style={{ display: 'block', width: '100%', padding: 10, background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer' }}>Descargar</button>
                      {selectedBodega === 'CO' && (
                        <button
                          onClick={() => {
                            const id = p?.itemId ?? p?.id;
                            navigate(`/compras/mp?prima=${id}`);
                            setOpenMenuId(null);
                          }}
                          style={{ display: 'block', width: '100%', padding: 10, background: 'transparent', border: 'none', textAlign: 'left', cursor: 'pointer', color: '#7c3aed' }}
                        >
                          Gestionar proveedores
                        </button>
                      )}
                      <button onClick={() => confirmDelete(p)} style={{ display: 'block', width: '100%', padding: 10, background: 'transparent', border: 'none', textAlign: 'left', color: '#e25555', cursor: 'pointer' }}>Eliminar item</button>
                    </div>
                  )}
                </td>
              </tr>
            );
            })}
            {paged.length === 0 && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: '#666' }}>
                  {isSearching 
                    ? 'Buscando...' 
                    : query.trim() 
                      ? 'No se encontraron resultados para tu búsqueda' 
                      : 'No hay movimientos registrados para esta bodega'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
        <div style={{ fontSize: 13, color: '#666' }}>
          Mostrando {Math.min((page - 1) * pageSize + 1, total)} - {Math.min(page * pageSize, total)} de {total} movimientos
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} style={{ padding: '6px 10px', borderRadius: 6 }}>
            Anterior
          </button>
          <div style={{ padding: '6px 10px', alignSelf: 'center' }}>
            Página {page} / {totalPages}
          </div>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} style={{ padding: '6px 10px', borderRadius: 6 }}>
            Siguiente
          </button>
        </div>
      </div>
      {/* Delete confirmation modal */}
      {showDeleteModal && deleteTarget && (
        <div style={{
          position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(10,20,40,0.4)', zIndex: 2000
        }}>
          <div style={{ width: 520, background: '#fff', borderRadius: 8, padding: 20, boxShadow: '0 10px 30px rgba(11,22,60,0.12)' }}>
            <h3>Confirmar eliminación</h3>
            <p>Para confirmar la eliminación escribe exactamente el nombre del item en la tabla:</p>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>{deleteTarget.name}</div>
            <input value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)} style={{ width: '100%', padding: '8px 10px', marginBottom: 12, borderRadius: 6, border: '1px solid #e6e9ef' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => { setShowDeleteModal(false); setDeleteTarget(null); }} style={{ padding: '8px 12px', borderRadius: 6 }}>Cancelar</button>
              <button onClick={performDelete} disabled={deleteConfirmText !== deleteTarget.name} style={{ padding: '8px 12px', borderRadius: 6, background: deleteConfirmText === deleteTarget.name ? '#e25555' : '#f5bcbc', color: '#fff', border: 'none' }}>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal */}
      {showItemModal && selectedItemForModal && (
        <ItemModal
          item={selectedItemForModal}
          bodegaId={ubicacionIdFromTab(selectedBodega)}
          onClose={handleCloseItemModal}
          onOperacionExitosa={recargarTablaSilencioso}
        />
      )}

      {/* Modal nuevo consumible */}
      {showNuevoConsumible && (
        <NuevoConsumibleModal
          onClose={() => setShowNuevoConsumible(false)}
          onCreado={recargarTablaSilencioso}
        />
      )}
    </div>
  );
}