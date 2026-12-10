"use client";

import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PitstopCategory, PitstopFacility } from "../lib/adaptiveTypes";
import { PITSTOP_CATEGORY_META } from "../lib/pitstopMeta";

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 14);
  }, [center, map]);
  return null;
}

const createCategoryPinIcon = (category: PitstopCategory, accessible?: boolean | null) => {
  const meta = PITSTOP_CATEGORY_META[category] || PITSTOP_CATEGORY_META.rest_area;
  const bg = accessible === true && category === "toilet" ? "#2563eb" : meta.colorHex;
  const badgeSymbol = accessible === true && category === "toilet" ? "♿" : meta.symbol;

  return L.divIcon({
    className: "bg-transparent border-none",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div style="height:34px;width:34px;border-radius:9999px;background:${bg};color:white;display:flex;align-items:center;justify-content:center;font-size:16px;border:2.5px solid white;box-shadow:0 4px 12px rgba(0,0,0,0.4);">${badgeSymbol}</div>
      <span style="margin-top:2px;background:rgba(9,9,11,0.86);color:white;font-size:9px;font-weight:800;padding:1px 6px;border-radius:9999px;white-space:nowrap;border:1px solid rgba(255,255,255,0.18);">${meta.shortLabel}</span>
    </div>`,
    iconSize: [34, 46],
    iconAnchor: [17, 20],
    popupAnchor: [0, -22],
  });
};

export default function PitstopLeafletMap({
  center,
  facilities,
}: {
  center: [number, number];
  facilities: PitstopFacility[];
}) {
  useEffect(() => {
    delete (L.Icon.Default.prototype as { _getIconUrl?: unknown })._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl:
        "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
      shadowUrl:
        "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    });
  }, []);

  return (
    <div className="space-y-2">
      <MapContainer
        center={center}
        zoom={14}
        style={{ height: "380px", width: "100%", borderRadius: "1.5rem", zIndex: 0 }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterMap center={center} />
        {facilities.map((f) => {
          const meta =
            PITSTOP_CATEGORY_META[f.category] || PITSTOP_CATEGORY_META.rest_area;
          return (
            <Marker
              key={f.id}
              position={[f.lat, f.lng]}
              icon={createCategoryPinIcon(f.category, f.accessible)}
            >
              <Popup>
                <div className="text-xs font-sans space-y-1 min-w-[175px]">
                  <p className="font-black text-zinc-900 flex items-center gap-1.5">
                    <span>{meta.symbol}</span>
                    <span>{f.name}</span>
                  </p>
                  <p className="text-zinc-600">
                    {meta.label} • {(f.distanceMeters / 1000).toFixed(2)} km (~
                    {f.estimatedDetourMinutes}m)
                  </p>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block font-bold text-emerald-600 underline"
                  >
                    Navigate →
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
      <p className="text-[11px] text-zinc-500 px-1">
        Map pins display facility symbols directly (🚻 Toilets, ♿ Accessible, 💧 Water, 💊 Pharmacy, 🏥 Medical, 🏧 ATM, ⛽ Fuel, ⚡ EV, 🧳 Luggage, 🅿️ Parking).
      </p>
    </div>
  );
}
