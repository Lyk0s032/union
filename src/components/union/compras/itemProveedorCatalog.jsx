import React, { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
    HiOutlineClipboardDocument,
    HiOutlineEnvelope,
    HiOutlineIdentification,
    HiOutlineMapPin,
    HiOutlinePhone,
    HiOutlineTag,
} from 'react-icons/hi2';
import ItemCatalogRowMenu from './utils/ItemCatalogRowMenu';
import { HighlightSearchText, formatSentenceCase } from './utils/searchMateriaPrima.jsx';
import {
    departmentCodeFromMunicipalityCode,
    resolveDepartmentName,
    resolveMunicipalityName,
} from './utils/colombiaDaneLabels';
import { providerTypeLabel } from './utils/filterProviders';
import * as actions from '../../store/action/action';

const MAX_PROVIDER_NAME_CHARS = 38;

function faint(text) {
    if (text != null && String(text).trim() !== '') {
        return String(text).trim();
    }
    return <span className="compras-catalog-row__faint-dash">—</span>;
}

function highlightOrFaint(text, tokens) {
    if (text != null && String(text).trim() !== '') {
        return <HighlightSearchText text={String(text).trim()} tokens={tokens} />;
    }
    return <span className="compras-catalog-row__faint-dash">—</span>;
}

/** Convierte código ISO-3166-1 alpha-2 (p. ej. CO) al nombre del país en español. */
function countryLabel(pais) {
    if (pais == null || String(pais).trim() === '') return null;
    const raw = String(pais).trim();
    if (/^[A-Za-z]{2}$/.test(raw)) {
        try {
            const dn = new Intl.DisplayNames(['es'], { type: 'region' });
            return dn.of(raw.toUpperCase()) || raw;
        } catch {
            return raw;
        }
    }
    return formatSentenceCase(raw);
}

function municipalityDisplay(ciudad) {
    if (ciudad == null || String(ciudad).trim() === '') return null;
    const s = String(ciudad).trim();
    if (/^\d{5}$/.test(s)) {
        return resolveMunicipalityName(s) ?? s;
    }
    return s;
}

/** Copia texto: Clipboard API y, si falla (p. ej. HTTP sin permiso), fallback con textarea. */
async function copyTextToClipboard(text) {
    const t = String(text ?? '').trim();
    if (!t) return false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(t);
            return true;
        }
    } catch {
        /* continúa a fallback */
    }
    try {
        const ta = document.createElement('textarea');
        ta.value = t;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
    } catch {
        return false;
    }
}

function departmentDisplay(departamento, ciudad) {
    const ciudadStr = ciudad != null ? String(ciudad).trim() : '';
    const inferredDept = /^\d{5}$/.test(ciudadStr)
        ? departmentCodeFromMunicipalityCode(ciudadStr)
        : null;
    const inferredName = inferredDept ? resolveDepartmentName(inferredDept) : null;

    if (departamento != null && String(departamento).trim() !== '') {
        const d = String(departamento).trim();
        if (/^\d{1,2}$/.test(d)) {
            // "00" u otros placeholders no deben pisar el departamento inferido del municipio DANE
            if (inferredName && (d === '00' || d === '0')) {
                return inferredName;
            }
            return resolveDepartmentName(d) ?? d;
        }
        return d;
    }
    return inferredName;
}

function copySuccessMessage(label) {
    const l = String(label ?? '').toLowerCase();
    if (l.includes('correo') || l === 'correo') return 'Correo copiado al portapapeles';
    if (l === 'nit') return 'NIT copiado al portapapeles';
    if (l.includes('teléfono') || l === 'telefono') return 'Teléfono copiado al portapapeles';
    return 'Copiado al portapapeles';
}

function CopyableField({ copyText, label, children, onCopyFeedback }) {
    const [copied, setCopied] = useState(false);
    const canCopy = copyText != null && String(copyText).trim() !== '';

    const handleCopy = useCallback(
        async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!canCopy) return;
            const text = String(copyText).trim();
            const ok = await copyTextToClipboard(text);
            if (ok) {
                onCopyFeedback?.(copySuccessMessage(label));
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1200);
            }
        },
        [canCopy, copyText, label, onCopyFeedback]
    );

    return (
        <span className="compras-catalog-row__provider-col-inner">
            <span className="compras-catalog-row__provider-col-text">{children}</span>
            {canCopy ? (
                <button
                    type="button"
                    className="compras-catalog-row__copy-trigger"
                    aria-label={copied ? 'Copiado' : `Copiar ${label}`}
                    title={copied ? 'Copiado' : `Copiar ${label}`}
                    onClick={handleCopy}
                >
                    <HiOutlineClipboardDocument className="compras-catalog-row__copy-icon" aria-hidden />
                </button>
            ) : null}
        </span>
    );
}

export default function ItemProveedorCatalog({
    pv,
    searchTokens = [],
    isActive,
    rowRef,
    onCopyFeedback,
}) {
    const [params, setParams] = useSearchParams();
    const dispatch = useDispatch();
    const displayName = (pv.nombre ?? '').trim() || 'Sin nombre';
    const nameForList = useMemo(() => {
        if (displayName.length <= MAX_PROVIDER_NAME_CHARS) return displayName;
        return `${displayName.slice(0, MAX_PROVIDER_NAME_CHARS)}…`;
    }, [displayName]);
    const initial = useMemo(() => {
        const ch = displayName.charAt(0);
        return ch ? ch.toLocaleUpperCase('es') : '?';
    }, [displayName]);

    const phoneDisplay = [pv.phone, pv.fijo].find((x) => x != null && String(x).trim() !== '');
    const phoneCopyText =
        phoneDisplay != null && String(phoneDisplay).trim() !== ''
            ? String(phoneDisplay).trim()
            : null;
    const typeLabel = providerTypeLabel(pv.type);
    const nitDisplay = pv.nit != null && String(pv.nit).trim() !== '' ? String(pv.nit).trim() : null;

    const locationDisplay = useMemo(() => {
        const mun = municipalityDisplay(pv.ciudad);
        const dept = departmentDisplay(pv.departamento, pv.ciudad);
        const country = countryLabel(pv.pais);
        const parts = [mun, dept, country].filter(Boolean);
        return parts.length ? parts.join(', ') : null;
    }, [pv.ciudad, pv.departamento, pv.pais]);

    const openView = () => {
        params.set('provider', String(pv.id));
        setParams(params);
    };

    const openEdit = () => {
        dispatch(actions.axiosToGetProvider(true, pv.id));
        params.set('w', 'updateProvider');
        setParams(params);
    };

    const menu = (
        <ItemCatalogRowMenu
            layout="row"
            variant="viewEdit"
            itemName={displayName}
            loading={false}
            onView={openView}
            onEdit={openEdit}
        />
    );

    return (
        <div
            ref={rowRef}
            className={`compras-catalog-row compras-catalog-row--provider-catalog${
                isActive ? ' compras-catalog-row--active' : ''
            }`}
            role="button"
            tabIndex={-1}
            onClick={openView}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openView();
                }
            }}
        >
            <div className="compras-catalog-row__main">
                <div className="compras-catalog-row__lead compras-catalog-row__lead--provider-sketch">
                    <span className="compras-catalog-row__id-badge" aria-hidden="true">
                        {initial}
                    </span>
                    <div className="compras-catalog-row__body compras-catalog-row__body--provider-sketch">
                        <p
                            className="compras-catalog-row__name compras-catalog-row__name--provider"
                            title={displayName.length > MAX_PROVIDER_NAME_CHARS ? displayName : undefined}
                        >
                            <HighlightSearchText
                                text={nameForList}
                                tokens={searchTokens}
                                className="compras-catalog-row__name-highlight"
                            />
                        </p>
                        <span className="compras-catalog-row__detail compras-catalog-row__detail--provider-sketch compras-catalog-row__detail--phone-copy">
                            <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                                <HiOutlinePhone className="compras-catalog-row__detail-icon" aria-hidden />
                            </span>
                            <CopyableField copyText={phoneCopyText} label="teléfono" onCopyFeedback={onCopyFeedback}>
                                <span className="compras-catalog-row__detail-ellipsis">
                                    {highlightOrFaint(phoneDisplay, searchTokens)}
                                </span>
                            </CopyableField>
                        </span>
                        <span className="compras-catalog-row__detail compras-catalog-row__detail--provider-sketch">
                            <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                                <HiOutlineTag className="compras-catalog-row__detail-icon" aria-hidden />
                            </span>
                            <span className="compras-catalog-row__detail-ellipsis">{faint(typeLabel)}</span>
                        </span>
                    </div>
                    <span className="compras-catalog-row__provider-col compras-catalog-row__provider-col--email">
                        <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                            <HiOutlineEnvelope className="compras-catalog-row__detail-icon" aria-hidden />
                        </span>
                        <CopyableField copyText={pv.email} label="correo" onCopyFeedback={onCopyFeedback}>
                            <span className="compras-catalog-row__detail-ellipsis">
                                {highlightOrFaint(pv.email, searchTokens)}
                            </span>
                        </CopyableField>
                    </span>
                    <span className="compras-catalog-row__provider-col compras-catalog-row__provider-col--nit">
                        <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                            <HiOutlineIdentification className="compras-catalog-row__detail-icon" aria-hidden />
                        </span>
                        <CopyableField copyText={nitDisplay} label="NIT" onCopyFeedback={onCopyFeedback}>
                            <span className="compras-catalog-row__detail-ellipsis">
                                {highlightOrFaint(nitDisplay, searchTokens)}
                            </span>
                        </CopyableField>
                    </span>
                    <span className="compras-catalog-row__provider-col compras-catalog-row__provider-col--ciudad">
                        <span className="compras-catalog-row__provider-col-icon" aria-hidden>
                            <HiOutlineMapPin className="compras-catalog-row__detail-icon" aria-hidden />
                        </span>
                        <span className="compras-catalog-row__detail-ellipsis">
                            {highlightOrFaint(locationDisplay, searchTokens)}
                        </span>
                    </span>
                </div>
            </div>
            <div className="compras-catalog-row__price-col compras-catalog-row__price-col--provider-placeholder" aria-hidden="true" />
            {menu}
        </div>
    );
}
