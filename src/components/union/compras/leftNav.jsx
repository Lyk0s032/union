import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { BsPlusCircle } from 'react-icons/bs';
import {
    HiOutlineBriefcase,
    HiOutlineBuildingOffice2,
    HiOutlineClipboardDocumentList,
    HiOutlineCube,
    HiOutlineHome,
    HiOutlineInboxStack,
    HiOutlineMagnifyingGlass,
    HiOutlineShoppingBag,
    HiOutlineSignal,
    HiOutlineStar,
    HiOutlineSquares2X2,
    HiOutlineUserGroup,
    HiOutlineWrenchScrewdriver,
} from 'react-icons/hi2';
import {
    MdNetworkPing,
    MdOutlineExtension,
    MdOutlineFolder,
    MdSettings,
} from 'react-icons/md';
import { LuPanelLeftClose, LuPanelLeftOpen } from 'react-icons/lu';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { hasPermission } from '../acciones';
import NotificationBell from '../notifications/NotificationBell';
import * as actions from '../../store/action/action';
import { getComprasRecents, pushComprasRecent } from './utils/comprasRecents';

const SIDEBAR_HIDDEN_KEY = 'union.compras.sidebarHidden';

const NAV_SECTIONS = [
    { id: 'inicio', label: 'Inicio', path: '/compras', icon: HiOutlineHome, match: 'exact', searchTerms: 'inicio dashboard' },
    { id: 'req', label: 'Nuevas requisiciones', path: '/compras/req', icon: HiOutlineClipboardDocumentList, match: 'prefix', searchTerms: 'requisiciones req pedidos' },
    { id: 'solicitudes', label: 'Solicitudes PT', path: '/compras/solicitudes', icon: HiOutlineWrenchScrewdriver, match: 'prefix', searchTerms: 'solicitudes producto terminado pt' },
    { id: 'pv', label: 'Proveedores', path: '/compras/pv', icon: HiOutlineUserGroup, match: 'prefix', searchTerms: 'proveedores pv' },
    { id: 'mp', label: 'Lista de materia prima', path: '/compras/mp', icon: HiOutlineCube, match: 'prefix', searchTerms: 'materia prima mp insumos' },
    { id: 'pt', label: 'Lista de producto terminado', path: '/compras/pt', icon: HiOutlineInboxStack, match: 'prefix', searchTerms: 'producto terminado pt' },
];

const CONFIG_ITEMS = [
    { id: 'categoria', label: 'Categorías', icon: MdOutlineFolder, param: 'categoria' },
    { id: 'linea', label: 'Líneas', icon: MdNetworkPing, param: 'linea' },
    { id: 'extension', label: 'Extensiones', icon: MdOutlineExtension, param: 'extension' },
];

const MODULE_META = {
    compras: { icon: HiOutlineShoppingBag, label: 'Compras' },
    produccion: { icon: HiOutlineSquares2X2, label: 'Producción' },
    almacen: { icon: HiOutlineCube, label: 'Almacén' },
    comercial: { icon: HiOutlineBriefcase, label: 'Comercial' },
    admin: { icon: HiOutlineBuildingOffice2, label: 'Administración' },
    crm: { icon: HiOutlineSignal, label: 'CRM' },
};

function isSectionActive(pathname, section) {
    if (section.match === 'exact') {
        return pathname === section.path || pathname === `${section.path}/`;
    }
    return pathname === section.path || pathname.startsWith(`${section.path}/`);
}

function readSidebarHidden() {
    try {
        return localStorage.getItem(SIDEBAR_HIDDEN_KEY) === 'true';
    } catch {
        return false;
    }
}

function isTextInputFocused() {
    const el = document.activeElement;
    if (!el || !(el instanceof HTMLElement)) return false;
    const tag = el.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || el.isContentEditable;
}

export default function LeftNav() {
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const location = useLocation();
    const dispatch = useDispatch();
    const usuario = useSelector((store) => store.usuario);
    const { user } = usuario;

    const [sidebarHidden, setSidebarHidden] = useState(readSidebarHidden);
    const [edgeReveal, setEdgeReveal] = useState(false);
    const [configMenuOpen, setConfigMenuOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchFocused, setSearchFocused] = useState(false);
    const [recents, setRecents] = useState(() => getComprasRecents());
    const [remoteHits, setRemoteHits] = useState({ proveedores: [], materias: [] });

    const configMenuRef = useRef(null);
    const userMenuRef = useRef(null);
    const searchRef = useRef(null);
    const searchWrapRef = useRef(null);
    const debounceRef = useRef(null);

    const persistHidden = useCallback((hidden) => {
        setSidebarHidden(hidden);
        setEdgeReveal(false);
        try {
            localStorage.setItem(SIDEBAR_HIDDEN_KEY, String(hidden));
        } catch {
            /* ignore */
        }
    }, []);

    const add = (val) => {
        params.set('add', val);
        setParams(params);
        setConfigMenuOpen(false);
    };

    const logged = () => {
        localStorage.removeItem('loggedPeople');
        dispatch(actions.GET_USER(null));
        setUserMenuOpen(false);
    };

    const openCrm = () => {
        params.set('connect', 'CRM');
        setParams(params);
    };

    const modules = useMemo(() => {
        if (user?.user?.rango === 'asesor') {
            return [{ id: 'comercial', label: 'Comercial', path: '/comercial' }];
        }
        const list = [
            { id: 'compras', label: 'Compras', path: '/compras' },
            { id: 'produccion', label: 'Producción', path: '/produccion' },
            { id: 'almacen', label: 'Almacén', path: '/almacen' },
            { id: 'comercial', label: 'Comercial', path: '/comercial' },
        ];
        if (hasPermission(user?.user, 'administracion')) {
            list.push({ id: 'admin', label: 'Administración', path: '/admin' });
        }
        return list;
    }, [user]);

    const userInitials = useMemo(() => {
        const name = user?.user?.name || '';
        const parts = name.trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return '?';
    }, [user]);

    const goTo = useCallback(
        (path, label) => {
            pushComprasRecent({ path, label, kind: 'nav' });
            navigate(path);
            setQuery('');
            setSearchOpen(false);
        },
        [navigate]
    );

    const normalizedQuery = query.trim().toLowerCase();

    const sectionHits = useMemo(() => {
        if (!normalizedQuery) return [];
        return NAV_SECTIONS.filter((s) => {
            const hay = `${s.label} ${s.searchTerms || ''}`.toLowerCase();
            return hay.includes(normalizedQuery);
        });
    }, [normalizedQuery]);

    const recentHits = useMemo(() => {
        if (!normalizedQuery) return recents.slice(0, 6);
        return recents.filter((r) => r.label?.toLowerCase().includes(normalizedQuery)).slice(0, 6);
    }, [normalizedQuery, recents]);

    const refreshRecents = useCallback(() => {
        setRecents(getComprasRecents());
    }, []);

    useEffect(() => {
        window.addEventListener('compras-recents-updated', refreshRecents);
        return () => window.removeEventListener('compras-recents-updated', refreshRecents);
    }, [refreshRecents]);

    useEffect(() => {
        refreshRecents();
    }, [location.pathname, location.search, refreshRecents]);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (normalizedQuery.length < 2) {
            setRemoteHits({ proveedores: [], materias: [] });
            return undefined;
        }
        debounceRef.current = setTimeout(async () => {
            try {
                const [pvRes, mpRes] = await Promise.all([
                    axios.get('/api/requisicion/get/filters/proveedor', { params: { q: normalizedQuery } }),
                    axios.get('/api/requisicion/get/filters/materiaPrima', { params: { q: normalizedQuery } }),
                ]);
                setRemoteHits({
                    proveedores: Array.isArray(pvRes.data) ? pvRes.data.slice(0, 5) : [],
                    materias: Array.isArray(mpRes.data) ? mpRes.data.slice(0, 5) : [],
                });
            } catch {
                setRemoteHits({ proveedores: [], materias: [] });
            }
        }, 280);
        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
        };
    }, [normalizedQuery]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (configMenuRef.current && !configMenuRef.current.contains(event.target)) {
                setConfigMenuOpen(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
                setUserMenuOpen(false);
            }
            if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
                setSearchOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const handleKeyDown = (event) => {
            const isMod = event.ctrlKey || event.metaKey;
            if (!isMod || event.code !== 'KeyK') return;
            if (isTextInputFocused() && document.activeElement !== searchRef.current) return;
            event.preventDefault();
            event.stopPropagation();
            if (sidebarHidden) {
                setEdgeReveal(true);
            }
            setSearchOpen(true);
            setTimeout(() => searchRef.current?.focus(), 0);
        };
        window.addEventListener('keydown', handleKeyDown, { capture: true });
        return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
    }, [sidebarHidden]);

    const showSearchPanel = searchOpen && (normalizedQuery.length > 0 || searchFocused);

    const asideClass = [
        'compras-notion-nav',
        sidebarHidden ? 'compras-notion-nav--hidden-mode' : '',
        sidebarHidden && edgeReveal ? 'compras-notion-nav--revealed' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <>
            {sidebarHidden && (
                <div
                    className="compras-notion-nav__edge"
                    aria-hidden
                    onMouseEnter={() => setEdgeReveal(true)}
                />
            )}

            {sidebarHidden && !edgeReveal && (
                <div className="compras-notion-nav__collapsed-chrome">
                    <button
                        type="button"
                        className="compras-notion-nav__sidebar-toggle"
                        aria-label="Mostrar menú"
                        title="Mostrar menú"
                        onClick={() => persistHidden(false)}
                    >
                        <LuPanelLeftOpen aria-hidden />
                    </button>
                </div>
            )}

            <aside
                className={asideClass}
                aria-label="Navegación de Compras"
                onMouseLeave={() => {
                    if (sidebarHidden) setEdgeReveal(false);
                }}
            >
                <header className="compras-notion-nav__top">
                    <div className="compras-notion-nav__top-left">
                        <button
                            type="button"
                            className="compras-notion-nav__workspace"
                            onClick={() => goTo('/compras', 'Inicio')}
                            aria-label="Inicio Compras"
                            title="Compras"
                        >
                            <HiOutlineStar aria-hidden />
                        </button>
                        <button
                            type="button"
                            className="compras-notion-nav__sidebar-toggle"
                            onClick={() => persistHidden(true)}
                            aria-label="Ocultar menú"
                            title="Ocultar menú"
                        >
                            <LuPanelLeftClose aria-hidden />
                        </button>
                    </div>
                    <div className="compras-notion-nav__top-right">
                        <NotificationBell className="compras-notion-nav__bell" />
                    </div>
                </header>

                <div className="compras-notion-nav__search-wrap" ref={searchWrapRef}>
                    <div className="compras-notion-nav__search-field">
                        <HiOutlineMagnifyingGlass className="compras-notion-nav__search-icon" aria-hidden />
                        <input
                            ref={searchRef}
                            type="search"
                            className="compras-notion-nav__search"
                            placeholder="Buscar..."
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onFocus={() => {
                                setSearchOpen(true);
                                setSearchFocused(true);
                            }}
                            onBlur={() => setSearchFocused(false)}
                            aria-label="Buscar en Compras"
                            autoComplete="off"
                        />
                        <kbd className="compras-notion-nav__kbd">Ctrl K</kbd>
                    </div>

                    {showSearchPanel ? (
                        <div className="compras-notion-nav__search-panel" role="listbox">
                            {sectionHits.length > 0 ? (
                                <div className="compras-notion-nav__search-group">
                                    <span className="compras-notion-nav__search-heading">Secciones</span>
                                    {sectionHits.map((s) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            className="compras-notion-nav__search-item"
                                            onClick={() => goTo(s.path, s.label)}
                                        >
                                            {s.label}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {recentHits.length > 0 ? (
                                <div className="compras-notion-nav__search-group">
                                    <span className="compras-notion-nav__search-heading">Recientes</span>
                                    {recentHits.map((r) => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            className="compras-notion-nav__search-item"
                                            onClick={() => goTo(r.path, r.label)}
                                        >
                                            {r.label}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {remoteHits.proveedores.length > 0 ? (
                                <div className="compras-notion-nav__search-group">
                                    <span className="compras-notion-nav__search-heading">Proveedores</span>
                                    {remoteHits.proveedores.map((p) => (
                                        <button
                                            key={`pv-${p.id}`}
                                            type="button"
                                            className="compras-notion-nav__search-item"
                                            onClick={() =>
                                                goTo(`/compras/pv?provider=${p.id}`, p.nombre || `Proveedor #${p.id}`)
                                            }
                                        >
                                            {p.nombre || `Proveedor #${p.id}`}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {remoteHits.materias.length > 0 ? (
                                <div className="compras-notion-nav__search-group">
                                    <span className="compras-notion-nav__search-heading">Materia prima</span>
                                    {remoteHits.materias.map((m) => (
                                        <button
                                            key={`mp-${m.id}`}
                                            type="button"
                                            className="compras-notion-nav__search-item"
                                            onClick={() =>
                                                goTo(
                                                    `/compras/mp?prima=${m.id}`,
                                                    m.item || m.nombre || `MP #${m.id}`
                                                )
                                            }
                                        >
                                            {m.item || m.nombre || `MP #${m.id}`}
                                        </button>
                                    ))}
                                </div>
                            ) : null}

                            {normalizedQuery &&
                            sectionHits.length === 0 &&
                            recentHits.length === 0 &&
                            remoteHits.proveedores.length === 0 &&
                            remoteHits.materias.length === 0 ? (
                                <p className="compras-notion-nav__search-empty">Sin resultados</p>
                            ) : null}
                        </div>
                    ) : null}
                </div>

                <div className="compras-notion-nav__modules" role="toolbar" aria-label="Cambiar módulo">
                    {modules.map((mod) => {
                        const meta = MODULE_META[mod.id];
                        const Icon = meta?.icon || HiOutlineSquares2X2;
                        const isCurrent = mod.id === 'compras';
                        return (
                            <button
                                key={mod.id}
                                type="button"
                                className={
                                    isCurrent
                                        ? 'compras-notion-nav__module compras-notion-nav__module--current'
                                        : 'compras-notion-nav__module'
                                }
                                title={mod.label}
                                aria-label={mod.label}
                                onClick={() => {
                                    if (!isCurrent) navigate(mod.path);
                                }}
                            >
                                <Icon aria-hidden />
                                {isCurrent ? (
                                    <span className="compras-notion-nav__module-label">{mod.label}</span>
                                ) : null}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        className="compras-notion-nav__module compras-notion-nav__module--crm"
                        title="CRM"
                        aria-label="CRM"
                        onClick={openCrm}
                    >
                        <HiOutlineSignal aria-hidden />
                    </button>
                </div>

                <div className="compras-notion-nav__body">
                    <nav className="compras-notion-nav__sections" aria-label="Secciones">
                        <ul className="compras-notion-nav__section-list">
                            {NAV_SECTIONS.map((section) => {
                                const Icon = section.icon;
                                const active = isSectionActive(location.pathname, section);
                                return (
                                    <li key={section.id}>
                                        <button
                                            type="button"
                                            className={
                                                active
                                                    ? 'compras-notion-nav__section compras-notion-nav__section--active'
                                                    : 'compras-notion-nav__section'
                                            }
                                            onClick={() => goTo(section.path, section.label)}
                                        >
                                            <Icon className="compras-notion-nav__section-icon" aria-hidden />
                                            <span>{section.label}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    {recents.length > 0 ? (
                        <section className="compras-notion-nav__recents" aria-label="Recientes">
                            <h3 className="compras-notion-nav__recents-title">Recientes</h3>
                            <ul className="compras-notion-nav__recents-list">
                                {recents.slice(0, 6).map((r) => (
                                    <li key={r.id}>
                                        <button
                                            type="button"
                                            className="compras-notion-nav__recent"
                                            onClick={() => goTo(r.path, r.label)}
                                            title={r.path}
                                        >
                                            {r.label}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}
                </div>

                <footer className="compras-notion-nav__footer">
                    <div className="compras-notion-nav__footer-actions">
                        <div className="compras-notion-nav__footer-slot" ref={configMenuRef}>
                            <button
                                type="button"
                                className={
                                    configMenuOpen
                                        ? 'compras-notion-nav__footer-btn compras-notion-nav__footer-btn--active'
                                        : 'compras-notion-nav__footer-btn'
                                }
                                onClick={() => setConfigMenuOpen((o) => !o)}
                                aria-label="Configuración"
                                title="Configuración"
                            >
                                <MdSettings aria-hidden />
                            </button>
                            {configMenuOpen ? (
                                <div className="compras-notion-nav__config-menu">
                                    {CONFIG_ITEMS.map((item) => {
                                        const Icon = item.icon;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className="compras-notion-nav__config-item"
                                                onClick={() => add(item.param)}
                                            >
                                                <span>
                                                    <Icon aria-hidden />
                                                    {item.label}
                                                </span>
                                                <BsPlusCircle aria-hidden />
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : null}
                        </div>

                        <div className="compras-notion-nav__footer-slot" ref={userMenuRef}>
                            <button
                                type="button"
                                className="compras-notion-nav__user-btn"
                                onClick={() => setUserMenuOpen((o) => !o)}
                                aria-label="Menú de usuario"
                                aria-expanded={userMenuOpen}
                            >
                                <span className="compras-notion-nav__user-circle">{userInitials}</span>
                            </button>
                            {userMenuOpen ? (
                                <div className="compras-notion-nav__user-menu">
                                    <p className="compras-notion-nav__user-menu-name">{user?.user?.name}</p>
                                    <button
                                        type="button"
                                        className="compras-notion-nav__user-menu-logout"
                                        onClick={logged}
                                    >
                                        Cerrar sesión
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    </div>
                </footer>
            </aside>
        </>
    );
}
