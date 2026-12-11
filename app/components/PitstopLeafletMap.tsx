"use client";

import { useEffect } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PitstopCategory, PitstopFacility } from "../lib/adaptiveTypes";
import { PITSTOP_CATEGORY_META } from "../lib/pitstopMeta";

function RecenterMap({
  center,
  zoom,
  focusedFacility,
}: {
  center: [number, number];
  zoom: number;
  focusedFacility?: { id: string; lat: number; lng: number } | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (focusedFacility) {
      map.flyTo([focusedFacility.lat, focusedFacility.lng], 16, { duration: 0.75 });
    } else {
      map.flyTo(center, zoom, { duration: 0.9 });
    }
  }, [center, zoom, focusedFacility, map]);
  return null;
}

const createCategoryPinIcon = (category: PitstopCategory, accessible?: boolean | null) => {
  const effectiveCat =
    accessible === true && category === "toilet" ? "accessible_toilet" : category;
  const meta = PITSTOP_CATEGORY_META[effectiveCat] || PITSTOP_CATEGORY_META.rest_area;

  return L.divIcon({
    className: "bg-transparent border-none",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div style="height:34px;width:34px;border-radius:9999px;background:${meta.colorHex};display:flex;align-items:center;justify-content:center;border:2.5px solid white;box-shadow:0 4px 12px rgba(0,0,0,0.38);">
        <svg viewBox="0 0 24 24" width="18" height="18">${meta.svgPath}</svg>
      </div>
      <span style="margin-top:3px;background:rgba(15,23,42,0.9);color:white;font-size:10px;font-weight:700;padding:1px 7px;border-radius:9999px;white-space:nowrap;border:1px solid rgba(255,255,255,0.16);">${meta.shortLabel}</span>
    </div>`,
    iconSize: [34, 48],
    iconAnchor: [17, 20],
    popupAnchor: [0, -22],
  });
};

const USER_CENTER_ICON = L.divIcon({
  className: "bg-transparent border-none",
  html: `<div style="position:relative;height:20px;width:20px;transform:translate(-50%,-50%);">
    <span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(16,185,129,0.32);"></span>
    <span style="position:absolute;inset:0;border-radius:9999px;background:#10b981;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></span>
  </div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

export default function PitstopLeafletMap({
  center,
  hasActiveLocation,
  radiusKm,
  facilities,
  focusedFacility,
}: {
  center: [number, number];
  hasActiveLocation: boolean;
  radiusKm: number;
  facilities: PitstopFacility[];
  focusedFacility?: { id: string; lat: number; lng: number } | null;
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

  const zoom = !hasActiveLocation
    ? 5
    : radiusKm <= 2
    ? 14
    : radiusKm <= 5
    ? 13
    : 12;

  return (
    <MapContainer
      center={center}
      zoom={zoom}
      style={{ height: "420px", width: "100%", borderRadius: "1.5rem", zIndex: 0 }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterMap center={center} zoom={zoom} focusedFacility={focusedFacility} />

      {hasActiveLocation && (
        <>
          <Circle
            center={center}
            radius={radiusKm * 1000}
            pathOptions={{
              color: "#10b981",
              fillColor: "#10b981",
              fillOpacity: 0.08,
              weight: 1.5,
            }}
          />
          <Marker position={center} icon={USER_CENTER_ICON}>
            <Popup>
              <div className="text-xs font-sans font-bold text-zinc-900">
                Selected Search Center ({radiusKm} km radius)
              </div>
            </Popup>
          </Marker>
        </>
      )}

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
                <p className="font-bold text-zinc-900">{f.name}</p>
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
  );
}
