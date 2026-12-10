"use client";

import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PitstopFacility } from "../lib/adaptiveTypes";

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 14);
  }, [center, map]);
  return null;
}

const createPinIcon = (accessible?: boolean | null) =>
  L.divIcon({
    className: "bg-transparent border-none",
    html: `<div style="height:26px;width:26px;border-radius:9999px;background:${
      accessible === true ? "#0ea5e9" : "#10b981"
    };border:3px solid white;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });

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
    <MapContainer
      center={center}
      zoom={14}
      style={{ height: "340px", width: "100%", borderRadius: "1.5rem", zIndex: 0 }}
    >
      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <RecenterMap center={center} />
      {facilities.map((f) => (
        <Marker
          key={f.id}
          position={[f.lat, f.lng]}
          icon={createPinIcon(f.accessible)}
        >
          <Popup>
            <div className="text-xs font-sans space-y-1 min-w-[160px]">
              <p className="font-bold text-zinc-900">{f.name}</p>
              <p className="text-zinc-600 capitalize">
                {f.category.replace(/_/g, " ")} • {(f.distanceMeters / 1000).toFixed(2)} km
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
      ))}
    </MapContainer>
  );
}

