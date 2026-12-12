"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Crosshair, Hand, MapPin, Minus, Plus } from "lucide-react";
import { formatCoordinate } from "@/lib/location-utils";

const TILE_SIZE = 256;
const DEFAULT_CENTER = { lat: 24.7136, lng: 46.6753 }; // Riyadh, Saudi Arabia
const MIN_ZOOM = 3;
const MAX_ZOOM = 19;

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number) {
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const rawLng = (x / scale) * 360 - 180;
  const lng = ((((rawLng + 180) % 360) + 360) % 360) - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    lat: formatCoordinate(Math.max(-85.051128, Math.min(85.051128, lat))),
    lng: formatCoordinate(lng),
  };
}

interface InteractiveLocationMapProps {
  latitude: number | null;
  longitude: number | null;
  onSelectLocation?: (lat: number, lng: number) => void;
  readOnly?: boolean;
  heightClass?: string;
}

export function InteractiveLocationMap({
  latitude,
  longitude,
  onSelectLocation,
  readOnly = false,
  heightClass = "h-52",
}: InteractiveLocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 520, height: 208 });
  const hasPin =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  const [zoom, setZoom] = useState<number>(hasPin ? 16 : 12);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() =>
    hasPin
      ? { lat: latitude as number, lng: longitude as number }
      : DEFAULT_CENTER,
  );
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});

  // Re-center map when coordinates are changed externally
  const lastExternalCoordsRef = useRef<string>(
    hasPin ? `${latitude},${longitude}` : "",
  );
  useEffect(() => {
    const key = hasPin ? `${latitude},${longitude}` : "";
    if (key && key !== lastExternalCoordsRef.current) {
      lastExternalCoordsRef.current = key;
      setCenter({ lat: latitude as number, lng: longitude as number });
      setZoom((prev) => (prev < 15 ? 16 : prev));
    } else if (!key && lastExternalCoordsRef.current) {
      lastExternalCoordsRef.current = "";
      setCenter(DEFAULT_CENTER);
      setZoom(12);
    }
  }, [hasPin, latitude, longitude]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const dragStateRef = useRef<{
    active: boolean;
    mode: "pan" | "pin";
    startX: number;
    startY: number;
    moved: boolean;
    startWorldX: number;
    startWorldY: number;
  } | null>(null);

  const centerWorld = useMemo(
    () => latLngToWorld(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom],
  );

  const pinScreenPos = useMemo(() => {
    if (!hasPin) return null;
    const pinWorld = latLngToWorld(latitude as number, longitude as number, zoom);
    return {
      left: pinWorld.x - centerWorld.x + size.width / 2,
      top: pinWorld.y - centerWorld.y + size.height / 2,
    };
  }, [hasPin, latitude, longitude, zoom, centerWorld, size]);

  const tiles = useMemo(() => {
    const maxTileIndex = Math.pow(2, zoom);
    const minWorldX = centerWorld.x - size.width / 2;
    const maxWorldX = centerWorld.x + size.width / 2;
    const minWorldY = centerWorld.y - size.height / 2;
    const maxWorldY = centerWorld.y + size.height / 2;

    const startTileX = Math.floor(minWorldX / TILE_SIZE);
    const endTileX = Math.floor(maxWorldX / TILE_SIZE);
    const startTileY = Math.max(0, Math.floor(minWorldY / TILE_SIZE));
    const endTileY = Math.min(maxTileIndex - 1, Math.floor(maxWorldY / TILE_SIZE));

    const result: Array<{
      key: string;
      url: string;
      left: number;
      top: number;
    }> = [];

    for (let tx = startTileX; tx <= endTileX; tx++) {
      const wrappedX = ((tx % maxTileIndex) + maxTileIndex) % maxTileIndex;
      for (let ty = startTileY; ty <= endTileY; ty++) {
        const key = `${zoom}/${wrappedX}/${ty}`;
        result.push({
          key: `${key}-${tx}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
          left: tx * TILE_SIZE - centerWorld.x + size.width / 2,
          top: ty * TILE_SIZE - centerWorld.y + size.height / 2,
        });
      }
    }
    return result;
  }, [centerWorld, size, zoom]);

  const placePinAtClientPoint = (clientX: number, clientY: number) => {
    if (readOnly || !onSelectLocation || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const offsetX = clientX - rect.left;
    const offsetY = clientY - rect.top;
    const targetWorldX = centerWorld.x + (offsetX - size.width / 2);
    const targetWorldY = centerWorld.y + (offsetY - size.height / 2);
    const coords = worldToLatLng(targetWorldX, targetWorldY, zoom);
    lastExternalCoordsRef.current = `${coords.lat},${coords.lng}`;
    onSelectLocation(coords.lat, coords.lng);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("[data-map-control='true']")) {
      return;
    }
    const isPinHandle = Boolean(
      (e.target as HTMLElement).closest("[data-pin-handle='true']"),
    );
    const mode: "pan" | "pin" = !readOnly && isPinHandle ? "pin" : "pan";

    dragStateRef.current = {
      active: true,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      startWorldX: centerWorld.x,
      startWorldY: centerWorld.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !drag.active) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    if (drag.mode === "pin") {
      placePinAtClientPoint(e.clientX, e.clientY);
    } else {
      const nextCenter = worldToLatLng(
        drag.startWorldX - dx,
        drag.startWorldY - dy,
        zoom,
      );
      setCenter(nextCenter);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!drag) return;
    if (!drag.moved && !readOnly) {
      placePinAtClientPoint(e.clientX, e.clientY);
    }
  };

  const handleCenterOnPin = () => {
    if (hasPin) {
      setCenter({ lat: latitude as number, lng: longitude as number });
      if (zoom < 15) setZoom(16);
    } else {
      setCenter(DEFAULT_CENTER);
      setZoom(12);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`relative w-full ${heightClass} overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 select-none touch-none ${
        readOnly ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair"
      }`}
      role="region"
      aria-label={
        readOnly
          ? "Location preview map"
          : "Interactive map for selecting device location"
      }
    >
      {/* Subtle fallback grid when offline or tiles fail */}
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(148,163,184,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.25) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      {/* OpenStreetMap Slippy Tiles */}
      {tiles.map((tile) =>
        failedTiles[tile.url] ? null : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={tile.key}
            src={tile.url}
            alt=""
            draggable={false}
            onError={() =>
              setFailedTiles((prev) => ({ ...prev, [tile.url]: true }))
            }
            className="absolute w-[256px] h-[256px] max-w-none pointer-events-none select-none"
            style={{
              left: `${Math.round(tile.left)}px`,
              top: `${Math.round(tile.top)}px`,
            }}
          />
        ),
      )}

      {/* Selected Location Pin */}
      {pinScreenPos && (
        <div
          data-pin-handle="true"
          className={`absolute -translate-x-1/2 -translate-y-full z-10 ${
            readOnly ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"
          }`}
          style={{
            left: `${pinScreenPos.left}px`,
            top: `${pinScreenPos.top}px`,
          }}
          title={
            readOnly
              ? `Pinned at ${latitude}, ${longitude}`
              : "Drag pin or click map to reposition"
          }
        >
          <div className="relative flex flex-col items-center">
            <div className="p-1.5 rounded-full bg-rose-600 text-white shadow-lg ring-2 ring-white dark:ring-slate-900">
              <MapPin className="w-4 h-4 fill-white/20" />
            </div>
            <div className="w-2 h-2 rotate-45 bg-rose-600 -mt-1 ring-1 ring-white/80" />
            <div className="w-3 h-1 rounded-full bg-black/25 blur-[1px] mt-0.5" />
          </div>
        </div>
      )}

      {/* Right-side Zoom & Center Controls matching reference UI */}
      <div
        data-map-control="true"
        className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-2"
      >
        <div className="flex flex-col bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 1))}
            className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border-b border-slate-100 dark:border-slate-800"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 1))}
            className="w-8 h-8 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleCenterOnPin}
          className="w-8 h-8 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-cyan-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          title={hasPin ? "Center on pin" : "Reset map view"}
          aria-label={hasPin ? "Center on pin" : "Reset map view"}
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Centered Pill Overlay */}
      <div
        data-map-control="true"
        className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[90%]"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/80 dark:bg-slate-950/85 backdrop-blur-xs text-[11px] font-medium text-white shadow-sm whitespace-nowrap">
          {hasPin ? (
            <>
              <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
              <span className="font-mono">
                {formatCoordinate(latitude as number)},{" "}
                {formatCoordinate(longitude as number)}
              </span>
            </>
          ) : readOnly ? (
            <span>No coordinates selected</span>
          ) : (
            <>
              <Hand className="w-3.5 h-3.5 text-slate-200 shrink-0" />
              <span>Tap map to place pin</span>
            </>
          )}
        </span>
      </div>
    </div>
  );
}
