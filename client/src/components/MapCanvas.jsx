'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';

function createDivIcon(html, size = [32, 32]) {
  return L.divIcon({
    html,
    className: 'reliefswarm-marker',
    iconSize: size,
    iconAnchor: [size[0] / 2, size[1] / 2],
  });
}

function getVehicleBadge(type) {
  if (type === 'BIKE') return { emoji: '🏍️', color: '#22d3ee', label: 'BIKE' };
  if (type === 'CAR') return { emoji: '🚙', color: '#a78bfa', label: 'CAR' };
  return { emoji: '🚛', color: '#38bdf8', label: 'LORRY' };
}

function MapClickHandler({ onSelectCoord }) {
  useMapEvents({
    click(e) {
      if (onSelectCoord) {
        onSelectCoord({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      }
    },
  });
  return null;
}

function MapFocusController({ focusCoord }) {
  const map = useMap();

  useEffect(() => {
    if (focusCoord) {
      map.flyTo([focusCoord.lat, focusCoord.lng], Math.max(map.getZoom(), 15), {
        duration: 0.8,
      });
    }
  }, [focusCoord, map]);

  return null;
}

/**
 * Smoothly interpolates vehicle markers between server polls.
 */
function AnimatedVehicleMarker({ vehicle }) {
  const [pos, setPos] = useState([vehicle.lat, vehicle.lng]);
  const currentRef = useRef([vehicle.lat, vehicle.lng]);

  useEffect(() => {
    const start = currentRef.current;
    const end = [vehicle.lat, vehicle.lng];
    if (start[0] === end[0] && start[1] === end[1]) return;

    const durationMs = 900;
    const startTime = performance.now();
    let frameId;

    const animate = (now) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const lat = start[0] + (end[0] - start[0]) * t;
      const lng = start[1] + (end[1] - start[1]) * t;
      currentRef.current = [lat, lng];
      setPos([lat, lng]);
      if (t < 1) {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [vehicle.lat, vehicle.lng]);

  const badge = getVehicleBadge(vehicle.type);
  const isTransit = vehicle.status === 'IN_TRANSIT';

  const icon = useMemo(
    () =>
      createDivIcon(
        `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#0f172a;border:2px solid ${
          isTransit ? '#22d3ee' : '#64748b'
        };box-shadow:0 0 12px ${isTransit ? 'rgba(34,211,238,0.6)' : 'rgba(0,0,0,0.4)'};font-size:15px;">${
          badge.emoji
        }</div>`,
        [32, 32]
      ),
    [badge.emoji, isTransit]
  );

  return (
    <Marker position={pos} icon={icon} bubblingMouseEvents>
      <Popup>
        <div className="text-xs space-y-1 min-w-[160px]">
          <div className="font-bold text-cyan-300">{vehicle.callsign}</div>
          <div>Type: {vehicle.type} · Cap: {vehicle.capacity}</div>
          <div>
            Status:{' '}
            <span className={isTransit ? 'text-cyan-400 font-semibold' : 'text-emerald-400'}>
              {vehicle.status}
            </span>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export default function MapCanvas({
  state,
  selectedCoord,
  currentLocation,
  focusCoord,
  roadStartCoord,
  roadEndCoord,
  onSelectCoord,
  onRemoveFloodWarning,
  removingFloodWarningId,
  onToggleRoad,
  updatingRoadId,
  onUpdateSOSStatus,
  updatingSOSId,
  onMarkDeliveryDelivered,
  updatingDeliveryId,
}) {
  const geoapifyKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  const hasGeoapify = Boolean(
    geoapifyKey && geoapifyKey.trim() && !geoapifyKey.includes('your_geoapify_api_key')
  );
  const [tileError, setTileError] = useState(false);

  const tileUrl =
    hasGeoapify && !tileError
      ? `https://maps.geoapify.com/v1/tile/dark-matter-dark-grey/{z}/{x}/{y}.png?apiKey=${geoapifyKey}`
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

  const tileAttribution =
    hasGeoapify && !tileError
      ? 'Powered by Geoapify | © OpenStreetMap'
      : '© OpenStreetMap contributors';

  const center = state?.region
    ? [state.region.centerLat, state.region.centerLng]
    : [17.385, 78.4867];

  const supplierIcon = useMemo(
    () =>
      createDivIcon(
        `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#083344;border:2px solid #06b6d4;color:#67e8f9;font-size:13px;font-weight:700;">S</div>`,
        [28, 28]
      ),
    []
  );

  const sosIcon = useMemo(
    () =>
      createDivIcon(
        `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#7f1d1d;border:2px solid #f43f5e;box-shadow:0 0 14px rgba(244,63,94,0.85);color:#fff;font-size:12px;font-weight:800;">SOS</div>`,
        [30, 30]
      ),
    []
  );

  const pinIcon = useMemo(
    () =>
      createDivIcon(
        `<div style="width:16px;height:16px;border-radius:9999px;background:#facc15;border:2px solid #0f172a;box-shadow:0 0 10px rgba(250,204,21,0.9);"></div>`,
        [16, 16]
      ),
    []
  );

  const alertIcon = useMemo(
    () =>
      createDivIcon(
        '<div style="display:flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:8px;background:#581c87;border:2px solid #e9d5ff;color:#fff;font-size:12px;font-weight:900;">!</div>',
        [25, 25]
      ),
    []
  );

  const currentLocationIcon = useMemo(
    () =>
      createDivIcon(
        '<div style="width:18px;height:18px;border-radius:9999px;background:#22d3ee;border:3px solid #ecfeff;box-shadow:0 0 0 7px rgba(34,211,238,.2),0 0 18px rgba(34,211,238,.9);"></div>',
        [24, 24]
      ),
    []
  );

  const roadStartIcon = useMemo(
    () =>
      createDivIcon(
        '<div style="display:flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:8px;background:#f59e0b;border:2px solid #fff7ed;color:#111827;font-size:12px;font-weight:900;">A</div>',
        [25, 25]
      ),
    []
  );

  const roadEndIcon = useMemo(
    () =>
      createDivIcon(
        '<div style="display:flex;align-items:center;justify-content:center;width:25px;height:25px;border-radius:8px;background:#f43f5e;border:2px solid #fff1f2;color:#fff;font-size:12px;font-weight:900;">B</div>',
        [25, 25]
      ),
    []
  );

  return (
    <div className="relative w-full h-full">
      <MapContainer
        center={center}
        zoom={13}
        className="w-full h-full z-0"
        zoomControl={true}
      >
        <MapFocusController focusCoord={focusCoord} />
        <TileLayer
          url={tileUrl}
          attribution={tileAttribution}
          eventHandlers={{
            tileerror: () => {
              if (hasGeoapify && !tileError) setTileError(true);
            },
          }}
        />

        <MapClickHandler onSelectCoord={onSelectCoord} />

        {/* Selected Map Pin */}
        {selectedCoord &&
          (!currentLocation ||
            selectedCoord.lat !== currentLocation.lat ||
            selectedCoord.lng !== currentLocation.lng) && (
          <Marker position={[selectedCoord.lat, selectedCoord.lng]} icon={pinIcon} bubblingMouseEvents>
            <Popup>
              <div className="text-xs">
                Selected map location: {selectedCoord.lat}, {selectedCoord.lng}
              </div>
            </Popup>
          </Marker>
        )}

        {currentLocation && (
          <Marker position={[currentLocation.lat, currentLocation.lng]} icon={currentLocationIcon} bubblingMouseEvents>
            <Popup>
              <div className="text-xs font-semibold text-cyan-300">Your current location</div>
            </Popup>
          </Marker>
        )}

        {roadStartCoord && (
          <Marker position={[roadStartCoord.lat, roadStartCoord.lng]} icon={roadStartIcon} bubblingMouseEvents>
            <Popup><div className="text-xs font-semibold">Road segment start</div></Popup>
          </Marker>
        )}

        {roadEndCoord && (
          <Marker position={[roadEndCoord.lat, roadEndCoord.lng]} icon={roadEndIcon} bubblingMouseEvents>
            <Popup><div className="text-xs font-semibold">Road segment end</div></Popup>
          </Marker>
        )}

        {/* Active Flood Zones */}
        {(state?.floodZones || []).map((fz) => {
          const ring = fz.polygon?.coordinates?.[0] || [];
          const positions = ring.map(([lng, lat]) => [lat, lng]);
          return (
            <Polygon
              key={fz.id}
              positions={positions}
              pathOptions={{
                color: '#ef4444',
                fillColor: '#ef4444',
                fillOpacity: 0.28,
                weight: 2,
              }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-2 text-xs">
                  <div className="font-bold text-red-400">🌊 {fz.name}</div>
                  <div>Severity: {fz.severity}</div>
                  <button
                    type="button"
                    disabled={removingFloodWarningId === fz.id}
                    onClick={() => onRemoveFloodWarning?.(fz.id)}
                    className="w-full rounded-md border border-red-500/40 bg-red-600/20 px-2 py-1.5 font-semibold text-red-200 hover:bg-red-600/35 disabled:cursor-wait disabled:opacity-50"
                  >
                    {removingFloodWarningId === fz.id ? 'Removing…' : 'Remove warning'}
                  </button>
                </div>
              </Popup>
            </Polygon>
          );
        })}

        {/* Damaged Roads */}
        {(state?.damagedRoads || [])
          .filter((r) => r.active)
          .map((road) => {
            const coords = road.segment?.coordinates || [];
            const positions = coords.map(([lng, lat]) => [lat, lng]);
            return (
              <Polyline
                key={road.id}
                positions={positions}
                pathOptions={{
                  color: '#f59e0b',
                  weight: 5,
                  dashArray: '8, 6',
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[180px]">
                    <div className="font-bold text-amber-400">⚠️ {road.name}</div>
                    <div className="text-slate-300">{road.reason}</div>
                    <div className="flex gap-2 pt-1 font-semibold">
                      <span className={road.bikePassable ? 'text-emerald-400' : 'text-red-400'}>
                        Bike: {road.bikePassable ? 'OK' : 'NO'}
                      </span>
                      <span className={road.carPassable ? 'text-emerald-400' : 'text-red-400'}>
                        Car: {road.carPassable ? 'OK' : 'NO'}
                      </span>
                      <span className={road.lorryPassable ? 'text-emerald-400' : 'text-red-400'}>
                        Lorry: {road.lorryPassable ? 'OK' : 'NO'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={updatingRoadId === road.id}
                      onClick={() => onToggleRoad?.(road.id, { active: false })}
                      className="mt-2 w-full rounded-md border border-emerald-500/40 bg-emerald-600/15 px-2 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:cursor-wait disabled:opacity-50"
                    >
                      {updatingRoadId === road.id ? 'Updating…' : 'Mark road clear'}
                    </button>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

        {/* Geo-Broadcast Radius Circles */}
        {(state?.broadcastAlerts || []).slice(0, 5).map((b) => (
          <Circle
            key={b.id}
            center={[b.targetLat, b.targetLng]}
            radius={b.radiusKm * 1000}
            pathOptions={{
              color: '#a855f7',
              fillColor: '#a855f7',
              fillOpacity: 0.08,
              weight: 1.5,
              dashArray: '4, 6',
            }}
          >
            <Popup>
              <div className="text-xs space-y-1">
                <div className="font-bold text-purple-300">📢 {b.category}</div>
                <div className="text-purple-100">{b.targetName || 'Alert location'}</div>
                <div>{b.message}</div>
                <div className="text-slate-400">
                  Estimated reach: {b.recipientCount.toLocaleString()} ({b.radiusKm}km)
                </div>
              </div>
            </Popup>
          </Circle>
        ))}

        {(state?.broadcastAlerts || []).slice(0, 5).map((b) => (
          <Marker
            key={`broadcast-${b.id}`}
            position={[b.targetLat, b.targetLng]}
            icon={alertIcon}
            bubblingMouseEvents
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-purple-300">📢 {b.category}</div>
                <div className="font-semibold">{b.targetName || 'Alert location'}</div>
                <div>{b.message}</div>
                <div className="text-slate-400">
                  Estimated reach: {b.recipientCount.toLocaleString()} ({b.radiusKm} km)
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Active Delivery Routes */}
        {(state?.deliveries || [])
          .filter((d) => d.status === 'IN_TRANSIT')
          .map((d) => {
            const coords = d.routeGeometry?.coordinates || [];
            const positions = coords.map(([lng, lat]) => [lat, lng]);
            return (
              <Polyline
                key={d.id}
                positions={positions}
                pathOptions={{
                  color: d.replannedCount > 0 ? '#a855f7' : '#38bdf8',
                  weight: 4,
                  opacity: 0.85,
                }}
              >
                <Popup>
                  <div className="min-w-[190px] space-y-2 text-xs">
                    <div className="font-bold text-sky-300">
                      {d.vehicle?.callsign} →{' '}
                      {d.order?.request?.destinationName || d.order?.request?.centre?.name || 'Unknown destination'}
                    </div>
                    <div>
                      {d.order?.quantity} {d.order?.item}
                    </div>
                    <div>
                      Progress: {Math.round(d.progress * 100)}% · ETA {d.etaMinutes}m
                      {d.replannedCount > 0 ? ` · Replanned ${d.replannedCount}x` : ''}
                    </div>
                    <button
                      type="button"
                      disabled={updatingDeliveryId === d.id}
                      onClick={() => onMarkDeliveryDelivered?.(d.id)}
                      className="w-full rounded-md border border-emerald-500/40 bg-emerald-600/15 px-2 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-600/30 disabled:cursor-wait disabled:opacity-50"
                    >
                      {updatingDeliveryId === d.id ? 'Updating…' : 'Mark supplies delivered'}
                    </button>
                  </div>
                </Popup>
              </Polyline>
            );
          })}

        {/* Suppliers */}
        {(state?.suppliers || []).map((sup) => (
          <Marker key={sup.id} position={[sup.lat, sup.lng]} icon={supplierIcon} bubblingMouseEvents>
            <Popup>
              <div className="text-xs space-y-1 min-w-[170px]">
                <div className="font-bold text-cyan-300">🏭 {sup.name}</div>
                {(sup.inventory || []).map((inv) => (
                  <div key={inv.id} className="flex justify-between text-slate-300">
                    <span>{inv.item}</span>
                    <span className="font-semibold">
                      {inv.quantity} {inv.unit}
                    </span>
                  </div>
                ))}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Relief Centres */}
        {(state?.reliefCentres || []).map((c) => {
          const pct = Math.round((c.currentOccupancy / c.maxCapacity) * 100);
          const color = pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#10b981';
          const icon = createDivIcon(
            `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:#0f172a;border:2px solid ${color};color:${color};font-size:12px;font-weight:800;">🏕️</div>`,
            [28, 28]
          );
          return (
            <Marker key={c.id} position={[c.lat, c.lng]} icon={icon} bubblingMouseEvents>
              <Popup>
                <div className="text-xs space-y-1 min-w-[180px]">
                  <div className="font-bold text-emerald-300">{c.name}</div>
                  <div>
                    Capacity: {c.currentOccupancy}/{c.maxCapacity} ({pct}%)
                  </div>
                  <div>Food Stock: {c.foodStockUnits} units</div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* SOS Alerts */}
        {(state?.sosAlerts || [])
          .filter((sos) => sos.status !== 'RESOLVED')
          .map((sos) => (
            <Marker key={sos.id} position={[sos.lat, sos.lng]} icon={sosIcon} bubblingMouseEvents>
              <Popup>
                <div className="min-w-[190px] space-y-2 text-xs">
                  <div className="font-bold text-rose-400">
                    🆘 {sos.citizenName} ({sos.emergencyType.replaceAll('_', ' ')})
                  </div>
                  <div>People: {sos.peopleCount} · Phone: {sos.phone}</div>
                  <div>Status: {sos.status.replaceAll('_', ' ')}</div>
                  {sos.notes && <div className="text-slate-300">{sos.notes}</div>}
                  <div className="text-emerald-300">
                    Assigned: {sos.assignedCentre || 'Pending'}
                  </div>
                  <button
                    type="button"
                    disabled={updatingSOSId === sos.id}
                    onClick={() => onUpdateSOSStatus?.(sos.id, 'RESOLVED')}
                    className="w-full rounded-md border border-rose-500/40 bg-rose-600/20 px-2 py-1.5 font-semibold text-rose-200 hover:bg-rose-600/35 disabled:cursor-wait disabled:opacity-50"
                  >
                    {updatingSOSId === sos.id ? 'Updating…' : 'Resolve emergency'}
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Fleet Vehicles */}
        {(state?.vehicles || []).map((v) => (
          <AnimatedVehicleMarker key={v.id} vehicle={v} />
        ))}
      </MapContainer>

      {/* Map Legend Overlay */}
      <div className="absolute bottom-4 left-1/2 z-[400] flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-full border border-[#3e484d] bg-[#131b2e]/95 px-4 py-2 text-[11px] text-slate-200 shadow-xl backdrop-blur-md">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500 inline-block" /> Supplier
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Relief Centre
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> SOS Beacon
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-400 inline-block" /> Damaged Road
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-red-500/60 border border-red-400 inline-block" /> Flood Zone
        </span>
        <span className="text-slate-400">· Click map to pick a location</span>
      </div>
    </div>
  );
}
