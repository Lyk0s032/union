import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDispatch } from "react-redux";
import * as actions from "../../../store/action/action";
import { useCotizacionRapida } from "./cotizacionRapidaContext";
import CantidadEditable from "./CantidadEditable";
import {
  normalizarMedida,
  precioLineaMt2,
} from "./calcPreciosLista";

const fmt = (n) =>
  new Intl.NumberFormat("es-CO", { currency: "COP" }).format(
    Number(n || 0).toFixed(0)
  );

export default function AddItemCotizacionModal() {
  const dispatch = useDispatch();
  const { addModalPayload, closeAddItemModal, addOrMergeLine } =
    useCotizacionRapida();

  const [priceType, setPriceType] = useState("final");
  const [cantidad, setCantidad] = useState(1);
  const [medida, setMedida] = useState("");
  const cantidadRef = useRef(null);

  const isMt2 =
    addModalPayload?.unidad === "mt2" && addModalPayload?.tipo === "producto";

  useEffect(() => {
    if (addModalPayload) {
      setPriceType("final");
      setCantidad(1);
      const ref =
        addModalPayload.unidad === "mt2" && addModalPayload.medidaReferencia
          ? normalizarMedida(addModalPayload.medidaReferencia)
          : "";
      setMedida(ref);
    }
  }, [addModalPayload]);

  const precioCatalogo =
    addModalPayload == null
      ? 0
      : priceType === "final"
        ? Number(addModalPayload.precioFinal)
        : Number(addModalPayload.precioDistribuidor);

  const medidaReferencia = addModalPayload?.medidaReferencia;

  const unitPrice = useMemo(() => {
    if (!isMt2 || !addModalPayload) return precioCatalogo;
    const scaled = precioLineaMt2(
      precioCatalogo,
      medidaReferencia,
      medida
    );
    return scaled != null ? scaled : precioCatalogo;
  }, [isMt2, addModalPayload, precioCatalogo, medidaReferencia, medida]);

  const medidaValida =
    !isMt2 ||
    precioLineaMt2(precioCatalogo, medidaReferencia, medida) != null;

  if (!addModalPayload) return null;

  const {
    tipo,
    refId,
    codigo,
    nombre,
    detalle,
    extensionNombre,
    precioFinal,
    precioDistribuidor,
    isSimulacion,
  } = addModalPayload;

  const handleAgregar = () => {
    if (isMt2 && !medidaValida) {
      dispatch(
        actions.HandleAlerta(
          "Ingresa una medida válida. Ejemplo: 1.70X2.30",
          "mistake"
        )
      );
      return;
    }

    const raw = cantidadRef.current?.value;
    const parsed =
      raw !== undefined && raw !== null && String(raw).trim() !== ""
        ? parseInt(String(raw), 10)
        : NaN;
    const fromInput = Number.isFinite(parsed) ? parsed : cantidad;
    const n = Math.max(1, fromInput || 1);
    setCantidad(n);
    addOrMergeLine({
      tipo,
      refId,
      codigo,
      nombre,
      detalle,
      extensionNombre,
      priceType,
      unitPrice,
      cantidad: n,
      isSimulacion: isSimulacion ?? false,
      unidad: isMt2 ? "mt2" : undefined,
      medida: isMt2 ? normalizarMedida(medida) : undefined,
    });
    closeAddItemModal();
  };

  return createPortal(
    <div className="modal cotizacionRapidaOverlay">
      <div
        className="hiddenModal"
        onClick={closeAddItemModal}
        role="presentation"
      />
      <div className="containerModal cotizacionRapidaSheet cotizacionRapidaSheet--sm">
        <div className="cotizacionRapidaSheetHeader">
          <div>
            <h2>Agregar a cotización rápida</h2>
          </div>
          <button
            type="button"
            className="cotizacionRapidaBtnIcon"
            onClick={closeAddItemModal}
          >
            ✕
          </button>
        </div>

        <div className="cotizacionRapidaBody">
          <p className="cotizacionRapidaIntro">
            <strong>{nombre}</strong>
            {isMt2 ? (
              <span className="cotizacionRapidaMuted"> · MT2</span>
            ) : null}
            {codigo ? (
              <span className="cotizacionRapidaMuted"> · Ref. {codigo}</span>
            ) : null}
          </p>
          {detalle ? (
            <p className="cotizacionRapidaDetalle">{detalle}</p>
          ) : null}

          <div className="cotizacionRapidaField">
            <span>Tipo de precio</span>
            <div className="cotizacionRapidaRadios">
              <label>
                <input
                  type="radio"
                  name="priceType"
                  checked={priceType === "final"}
                  onChange={() => setPriceType("final")}
                />
                Final · {fmt(precioFinal)} COP
                {isMt2 && medidaReferencia
                  ? ` (ref. ${normalizarMedida(medidaReferencia)})`
                  : null}
              </label>
              <label>
                <input
                  type="radio"
                  name="priceType"
                  checked={priceType === "distribuidor"}
                  onChange={() => setPriceType("distribuidor")}
                />
                Distribuidor · {fmt(precioDistribuidor)} COP
                {isMt2 && medidaReferencia
                  ? ` (ref. ${normalizarMedida(medidaReferencia)})`
                  : null}
              </label>
            </div>
          </div>

          {isMt2 ? (
            <div className="cotizacionRapidaField">
              <label htmlFor="cqty-medida">Medida (m²)</label>
              <input
                id="cqty-medida"
                type="text"
                className="cotizacionRapidaQty"
                placeholder="Ejemplo: 1.70X2.30"
                value={medida}
                onChange={(e) =>
                  setMedida(normalizarMedida(e.target.value))
                }
              />
              {!medidaValida && medida ? (
                <p className="cotizacionRapidaHint" style={{ color: "#b42318" }}>
                  Formato inválido. Usa ancho y alto separados por X.
                </p>
              ) : null}
              <p className="cotizacionRapidaHint">
                Precio por pieza a esta medida:{" "}
                <strong>{fmt(unitPrice)} COP</strong>
              </p>
            </div>
          ) : null}

          <div className="cotizacionRapidaField">
            <label htmlFor="cqty-add">Cantidad</label>
            <CantidadEditable
              ref={cantidadRef}
              id="cqty-add"
              className="cotizacionRapidaQty"
              value={cantidad}
              onCommit={setCantidad}
            />
          </div>
        </div>

        <div className="cotizacionRapidaActions">
          <button
            type="button"
            className="cotizacionRapidaBtn"
            onClick={closeAddItemModal}
          >
            <span>Cancelar</span>
          </button>
          <button
            type="button"
            className="cotizacionRapidaBtn cotizacionRapidaBtnPrimary"
            onClick={handleAgregar}
            disabled={isMt2 && !medidaValida}
          >
            <span>Agregar</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}