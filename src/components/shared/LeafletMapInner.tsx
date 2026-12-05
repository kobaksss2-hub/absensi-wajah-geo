"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";

export interface LeafletMapProps {
  officeLat: number;
  officeLng: number;
  officeName?: string;
  radiusMeters: number;
  employeeLat?: number | null;
  employeeLng?: number | null;
  employeeLabel?: string;
  interactive?: boolean;
  onSelectLocation?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

const officePinIcon = L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0369a1;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;">K</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const employeePinIcon = L.divIcon({
  className: "",
  html: `<div style="width:24px;height:24px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;">U</div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function MapEventsAndCenter({
  centerLat,
  centerLng,
  interactive,
  onSelectLocation,
}: {
  centerLat: number;
  centerLng: number;
  interactive?: boolean;
  onSelectLocation?: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView([centerLat, centerLng], map.getZoom(), { animate: true });
  }, [centerLat, centerLng, map]);

  useMapEvents({
    click(e) {
      if (interactive && onSelectLocation) {
        onSelectLocation(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    },
  });

  return null;
}

export default function LeafletMapInner({
  officeLat,
  officeLng,
  officeName = "Lokasi Kantor",
  radiusMeters,
  employeeLat,
  employeeLng,
  employeeLabel = "Posisi Karyawan",
  interactive = false,
  onSelectLocation,
  heightClassName = "h-72",
}: LeafletMapProps) {
  const centerLat = employeeLat ?? officeLat;
  const centerLng = employeeLng ?? officeLng;

  return (
    <div className={`w-full overflow-hidden rounded-xl border border-slate-200 ${heightClassName}`}>
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={17}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapEventsAndCenter
          centerLat={officeLat}
          centerLng={officeLng}
          interactive={interactive}
          onSelectLocation={onSelectLocation}
        />

        <Marker position={[officeLat, officeLng]} icon={officePinIcon}>
          <Popup>
            <div className="text-xs font-medium">
              <p className="font-semibold text-sky-800">{officeName}</p>
              <p>Radius Geofence: {radiusMeters} meter</p>
            </div>
          </Popup>
        </Marker>

        <Circle
          center={[officeLat, officeLng]}
          radius={radiusMeters}
          pathOptions={{
            color: "#0284c7",
            fillColor: "#0ea5e9",
            fillOpacity: 0.18,
            weight: 2,
          }}
        />

        {employeeLat != null && employeeLng != null && (
          <Marker position={[employeeLat, employeeLng]} icon={employeePinIcon}>
            <Popup>
              <div className="text-xs font-medium">
                <p className="font-semibold text-emerald-700">{employeeLabel}</p>
                <p>
                  {employeeLat.toFixed(6)}, {employeeLng.toFixed(6)}
                </p>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
