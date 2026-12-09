'use client';

import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Construction,
  LocateFixed,
  Megaphone,
  MapPin,
  PackagePlus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import PlaceSearch from './PlaceSearch';

const TABS = [
  { id: 'request', label: 'Supplies', icon: PackagePlus },
  { id: 'sos', label: 'Emergency', icon: ShieldAlert },
  { id: 'roads', label: 'Roads', icon: Construction },
  { id: 'broadcast', label: 'Alerts', icon: Megaphone },
];

export default function ControlSidebar({
  state,
  selectedCoord,
  currentLocation,
  roadStartCoord,
  roadEndCoord,
  locationStatus,
  locationError,
  onUseCurrentLocation,
  onSetRoadPoint,
  onCreateRequest,
  onSubmitSOS,
  onUpdateSOSStatus,
  onCreateRoad,
  onToggleRoad,
  onSendBroadcast,
}) {
  const [activeTab, setActiveTab] = useState('request');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const centres = state?.reliefCentres || [];
  const roads = state?.damagedRoads || [];
  const sosAlerts = state?.sosAlerts || [];

  // Relief Request Form
  const [centreId, setCentreId] = useState('');
  const [destinationMode, setDestinationMode] = useState('centre');
  const [customDestination, setCustomDestination] = useState(null);
  const [item, setItem] = useState('Food Packets');
  const [quantity, setQuantity] = useState(120);
  const [priority, setPriority] = useState('HIGH');

  useEffect(() => {
    if (!centreId && centres.length > 0) {
      setCentreId(centres[0].id);
    }
  }, [centres, centreId]);

  // Citizen SOS Form
  const [citizenName, setCitizenName] = useState('');
  const [phone, setPhone] = useState('');
  const [sosLat, setSosLat] = useState('');
  const [sosLng, setSosLng] = useState('');
  const [emergencyType, setEmergencyType] = useState('URGENT_FOOD');
  const [peopleCount, setPeopleCount] = useState(1);
  const [notes, setNotes] = useState('');

  // Road Damage Form
  const [roadName, setRoadName] = useState('');
  const [roadReason, setRoadReason] = useState('');
  const [bikePassable, setBikePassable] = useState(true);
  const [carPassable, setCarPassable] = useState(false);
  const [lorryPassable, setLorryPassable] = useState(false);

  // Geo-Broadcast Form
  const [bCategory, setBCategory] = useState('FLOOD_EVACUATION');
  const [bMessage, setBMessage] = useState(
    'Flood warning: avoid low-lying roads and follow instructions from emergency responders.'
  );
  const [alertLocation, setAlertLocation] = useState(null);
  const [bRadiusKm, setBRadiusKm] = useState(3.5);

  useEffect(() => {
    if (!alertLocation && state?.region) {
      setAlertLocation({
        name: state.region.name,
        lat: state.region.centerLat,
        lng: state.region.centerLng,
      });
    }
  }, [alertLocation, state?.region]);

  useEffect(() => {
    if (selectedCoord) {
      setSosLat(selectedCoord.lat);
      setSosLng(selectedCoord.lng);
      setAlertLocation({
        name: 'Map-selected location',
        lat: selectedCoord.lat,
        lng: selectedCoord.lng,
      });
    }
  }, [selectedCoord]);

  const handleAction = async (fn, successMsg) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', text: successMsg });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="flex min-h-[65vh] w-full shrink-0 flex-col overflow-hidden border-r border-[#3e484d] bg-[#131b2e] lg:h-full lg:min-h-0 lg:w-auto">
      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-[#3e484d] bg-[#171f33]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setActiveTab(t.id);
                setFeedback(null);
              }}
              className={`flex flex-col items-center justify-center py-2.5 text-[11px] font-medium border-b-2 transition cursor-pointer ${active
                  ? 'border-[#6cd3f7] bg-[#222a3d] text-[#6cd3f7]'
                  : 'border-transparent text-slate-400 hover:bg-[#222a3d] hover:text-[#dae2fd]'
                }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mx-3 mt-3 px-3 py-2 rounded-lg text-xs border ${feedback.type === 'ok'
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-red-500/15 text-red-300 border-red-500/30'
            }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tab Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {activeTab === 'request' && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(
                () => onCreateRequest({
                  ...(destinationMode === 'centre'
                    ? { centreId }
                    : {
                        destination:
                          destinationMode === 'current'
                            ? { name: 'Current location', ...currentLocation }
                            : customDestination,
                      }),
                  item,
                  quantity: Number(quantity),
                  priority,
                }),
                'Supply request sent to the response team.'
              );
            }}
          >
            <SectionTitle title="Request supplies" subtitle="Choose what is needed and where it should go." />

            <Field label="Delivery location">
              <div className="mb-2 grid grid-cols-3 gap-2">
                {[
                  ['centre', 'Relief centre'],
                  ['current', 'Current location'],
                  ['place', 'Search any place'],
                ].map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={destinationMode === mode}
                    onClick={() => setDestinationMode(mode)}
                    className={`rounded-lg border px-2 py-2 text-[11px] font-semibold ${
                      destinationMode === mode
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {destinationMode === 'centre' ? (
                centres.length > 0 ? (
                  <select
                    value={centreId}
                    onChange={(e) => setCentreId(e.target.value)}
                    className="input-dark"
                    required
                  >
                    {centres.map((c) => {
                      const pct = c.maxCapacity
                        ? Math.round((c.currentOccupancy / c.maxCapacity) * 100)
                        : 0;
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name} ({pct}% full · {c.foodStockUnits} food)
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <p className="text-[11px] text-amber-300">
                    No saved relief centres are available. Search for a place instead.
                  </p>
                )
              ) : destinationMode === 'current' ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onUseCurrentLocation()}
                    disabled={locationStatus === 'locating'}
                    className="w-full rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
                  >
                    {locationStatus === 'locating' ? 'Finding your location…' : 'Get current location'}
                  </button>
                  <p aria-live="polite" className={`text-[11px] ${locationError ? 'text-rose-300' : 'text-slate-400'}`}>
                    {locationError ||
                      (currentLocation
                        ? `Delivery location: ${currentLocation.lat.toFixed(5)}, ${currentLocation.lng.toFixed(5)}`
                        : 'Allow location access to use your current position as the delivery destination.')}
                  </p>
                </div>
              ) : (
                <PlaceSearch
                  selectedPlace={customDestination}
                  onSelect={setCustomDestination}
                />
              )}
            </Field>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="What is needed?">
                <select value={item} onChange={(e) => setItem(e.target.value)} className="input-dark">
                  <option>Food Packets</option>
                  <option>Drinking Water</option>
                  <option>Medical Kits</option>
                  <option>Tarpaulin Sheets</option>
                </select>
              </Field>

              <Field label="Quantity">
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="input-dark"
                />
              </Field>
            </div>

              <Field label="How urgent is it?">
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="input-dark">
                <option value="CRITICAL">Emergency</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Normal</option>
                <option value="LOW">Low</option>
              </select>
            </Field>

            <button
              type="submit"
              disabled={
                submitting ||
                (destinationMode === 'centre'
                  ? !centreId
                  : destinationMode === 'current'
                    ? !currentLocation
                    : !customDestination)
              }
              className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Sending request…' : 'Send supply request'}
            </button>
          </form>
        )}

        {activeTab === 'sos' && (
          <div className="space-y-4">
            <form
              className="space-y-3 pb-4 border-b border-slate-800"
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(
                  () =>
                    onSubmitSOS({
                      citizenName,
                      phone,
                      lat: Number(sosLat),
                      lng: Number(sosLng),
                      emergencyType,
                      peopleCount: Number(peopleCount),
                      notes,
                    }),
                  'SOS sent to the department response queue.'
                );
              }}
            >
              <SectionTitle
                title="Send an SOS"
                subtitle="Creates a department case and starts relief dispatch."
              />

              <button
                type="button"
                onClick={onUseCurrentLocation}
                disabled={locationStatus === 'locating'}
                className="w-full py-2 px-3 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-2 border border-cyan-400/25 transition cursor-pointer disabled:opacity-50"
              >
                <LocateFixed className="w-4 h-4" />
                {locationStatus === 'locating' ? 'Finding your location…' : 'Use my current location'}
              </button>
              <p aria-live="polite" className={`text-[11px] ${locationError ? 'text-rose-300' : 'text-slate-500'}`}>
                {locationError ||
                  (locationStatus === 'located'
                    ? 'Current location added to the SOS coordinates.'
                    : 'Allow location access, or click the map to choose a point.')}
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Your name">
                  <input
                    value={citizenName}
                    onChange={(e) => setCitizenName(e.target.value)}
                    className="input-dark"
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field label="Phone number">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-dark"
                    autoComplete="tel"
                    required
                  />
                </Field>
              </div>

              <div aria-live="polite" className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs">
                <p className="font-semibold text-slate-200">Where should help go?</p>
                <p className="mt-1 text-slate-400">
                  {sosLat && sosLng
                    ? `Location set: ${Number(sosLat).toFixed(5)}, ${Number(sosLng).toFixed(5)}`
                    : 'Choose your location above or click the map. A location is needed to send this request.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Emergency type">
                  <select
                    value={emergencyType}
                    onChange={(e) => setEmergencyType(e.target.value)}
                    className="input-dark"
                  >
                    <option value="STRANDED_RESCUE">Stranded rescue</option>
                    <option value="URGENT_FOOD">Food / water</option>
                    <option value="MEDICAL">Medical</option>
                    <option value="FLOOD_RESCUE">Flood rescue</option>
                  </select>
                </Field>
                <Field label="People needing help">
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={peopleCount}
                    onChange={(e) => setPeopleCount(e.target.value)}
                    className="input-dark"
                    required
                  />
                </Field>
              </div>

              <Field label="Message to responders">
                <textarea
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-dark"
                  placeholder="Describe what happened and any urgent needs."
                />
              </Field>

              <button
                type="submit"
                disabled={submitting || !sosLat || !sosLng}
                className="w-full py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
              >
                <AlertOctagon className="w-3.5 h-3.5" />
                {submitting ? 'Sending SOS…' : 'Send SOS to department'}
              </button>
            </form>

            <section className="space-y-2.5" aria-labelledby="sos-queue-title">
              <div className="flex items-center justify-between">
                <div>
                  <h3 id="sos-queue-title" className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Emergency reports
                  </h3>
                  <p className="text-[11px] text-slate-500">Recent requests for help and their status</p>
                </div>
                <span className="rounded-full bg-rose-500/10 border border-rose-500/20 px-2 py-1 text-[10px] text-rose-200">
                  {sosAlerts.length} cases
                </span>
              </div>
              {sosAlerts.length === 0 && (
                <p className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-500">
                  No SOS messages have been received.
                </p>
              )}
              {sosAlerts.slice(0, 8).map((alert) => (
                <SOSStatusCard
                  key={alert.id}
                  alert={alert}
                  submitting={submitting}
                  onUpdate={(status) =>
                    handleAction(
                      () => onUpdateSOSStatus(alert.id, status),
                      `SOS status changed to ${status.toLowerCase().replace('_', ' ')}.`
                    )
                  }
                />
              ))}
            </section>
          </div>
        )}

        {activeTab === 'roads' && (
          <div className="space-y-4">
            <form
              className="space-y-2.5 pb-3 border-b border-slate-800"
              onSubmit={(e) => {
                e.preventDefault();
                if (!roadStartCoord || !roadEndCoord) {
                  setFeedback({ type: 'err', text: 'Set both the start and end locations using GPS or the map.' });
                  return;
                }
                handleAction(
                  async () => {
                    await onCreateRoad({
                      name: roadName,
                      reason: roadReason,
                      startLat: roadStartCoord.lat,
                      startLng: roadStartCoord.lng,
                      endLat: roadEndCoord.lat,
                      endLng: roadEndCoord.lng,
                      bikePassable,
                      carPassable,
                      lorryPassable,
                    });
                    onSetRoadPoint('start', null);
                    onSetRoadPoint('end', null);
                    setRoadName('');
                    setRoadReason('');
                  },
                  'Road report saved.'
                );
              }}
            >
              <SectionTitle title="Report a road problem" subtitle="Mark where it starts and ends so drivers can avoid it." />
              <Field label="Road or bridge name">
                <input
                  value={roadName}
                  onChange={(e) => setRoadName(e.target.value)}
                  className="input-dark"
                  required
                />
              </Field>
              <Field label="What is wrong?">
                <input
                  value={roadReason}
                  onChange={(e) => setRoadReason(e.target.value)}
                  className="input-dark"
                  required
                />
              </Field>

              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'start', label: 'Start of problem', coord: roadStartCoord },
                  { id: 'end', label: 'End of problem', coord: roadEndCoord },
                ].map((point) => (
                  <div key={point.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <MapPin className="h-3 w-3 text-amber-300" />
                      {point.label}
                    </div>
                    <p className="mb-2 min-h-5 break-all font-mono text-[11px] text-slate-300">
                      {point.coord
                        ? `${point.coord.lat.toFixed(5)}, ${point.coord.lng.toFixed(5)}`
                        : 'No location selected'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onUseCurrentLocation(point.id)}
                        disabled={locationStatus === 'locating'}
                        className="rounded-md border border-cyan-400/20 bg-cyan-400/10 px-2 py-2 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-400/20 disabled:cursor-wait disabled:opacity-50"
                      >
                        Use my location
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetRoadPoint(point.id, selectedCoord)}
                        disabled={!selectedCoord || locationStatus === 'locating'}
                        className="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-2 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {locationStatus === 'locating' ? 'Finding road…' : 'Snap map pin to road'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <p aria-live="polite" className={`text-[11px] leading-relaxed ${locationError ? 'text-rose-300' : 'text-slate-400'}`}>
                {locationError || 'Choose a map point near the road, then snap it to the nearest road. GPS locations are snapped too; points more than 100 meters from a road are rejected.'}
              </p>

              <div className="flex items-center gap-4 pt-1 text-xs text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bikePassable}
                    onChange={(e) => setBikePassable(e.target.checked)}
                  />
                  Bike OK
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carPassable}
                    onChange={(e) => setCarPassable(e.target.checked)}
                  />
                  Car OK
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lorryPassable}
                    onChange={(e) => setLorryPassable(e.target.checked)}
                  />
                  Lorry OK
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting || !roadStartCoord || !roadEndCoord}
                className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
              >
                Send road report
              </button>
            </form>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Current road reports ({roads.filter((road) => road.active).length} open)
              </div>
              {roads.length === 0 && (
                <p className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-500">
                  No road reports yet.
                </p>
              )}
              {roads.map((r) => (
                <div
                  key={r.id}
                  className={`p-2.5 rounded-lg border text-xs space-y-2 ${
                    r.active
                      ? 'bg-amber-500/[0.06] border-amber-500/20'
                      : 'bg-slate-900/60 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-300 truncate">{r.name}</span>
                    <button
                      onClick={() =>
                        handleAction(
                          () => onToggleRoad(r.id, { active: !r.active }),
                          r.active ? 'Road marked clear.' : 'Road restriction reactivated.'
                        )
                      }
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${r.active
                          ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                    >
                      {r.active ? 'Mark as clear' : 'Reopen report'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">{r.reason}</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      ['bikePassable', 'Bike'],
                      ['carPassable', 'Car'],
                      ['lorryPassable', 'Lorry'],
                    ].map(([field, label]) => (
                      <button
                        key={field}
                        type="button"
                        aria-pressed={r[field]}
                        onClick={() =>
                          handleAction(
                            () => onToggleRoad(r.id, { [field]: !r[field] }),
                            `${label} passability updated.`
                          )
                        }
                        className={`rounded-md border px-1.5 py-1 text-[10px] font-medium ${
                          r[field]
                            ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/20 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        {label}: {r[field] ? 'Passable' : 'Blocked'}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'broadcast' && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(
                () =>
                  onSendBroadcast({
                    category: bCategory,
                    message: bMessage,
                    targetName: alertLocation?.name,
                    targetLat: alertLocation?.lat,
                    targetLng: alertLocation?.lng,
                    radiusKm: Number(bRadiusKm),
                  }),
                'Area alert saved and displayed on the map.'
              );
            }}
          >
            <SectionTitle title="Warn people in an area" subtitle="Choose where the warning applies and write a clear message." />

            <Field label="What is the warning about?">
              <select
                value={bCategory}
                onChange={(e) => setBCategory(e.target.value)}
                className="input-dark"
              >
                <option value="FLOOD_EVACUATION">Flood or evacuation</option>
                <option value="ROAD_CLOSURE">Road closure</option>
                <option value="SUPPLY_SHORTAGE">Supply shortage</option>
              </select>
            </Field>

            <button
              type="button"
              onClick={() => onUseCurrentLocation()}
              disabled={locationStatus === 'locating'}
              className="w-full rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              {locationStatus === 'locating' ? 'Finding your location…' : 'Use my current location'}
            </button>
            <p aria-live="polite" className={`text-[11px] ${locationError ? 'text-rose-300' : 'text-slate-400'}`}>
              {locationError || (alertLocation
                ? `Alert location: ${alertLocation.name} (${alertLocation.lat.toFixed(5)}, ${alertLocation.lng.toFixed(5)})`
                : 'Choose a place, use your current location, or click the map.')}
            </p>

            <PlaceSearch
              selectedPlace={alertLocation}
              onSelect={setAlertLocation}
            />

            <div>
              <Field label="Radius (km)">
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={50}
                  value={bRadiusKm}
                  onChange={(e) => setBRadiusKm(e.target.value)}
                  className="input-dark"
                />
              </Field>
            </div>

            <Field label="What should people know?">
              <textarea
                rows={3}
                value={bMessage}
                onChange={(e) => setBMessage(e.target.value)}
                className="input-dark"
                required
              />
            </Field>

            <button
              type="submit"
              disabled={submitting || !alertLocation || !state?.region}
              className="w-full py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Megaphone className="w-3.5 h-3.5" />
              {submitting ? 'Sending alert…' : 'Send area alert'}
            </button>
            {!state?.region && (
              <p role="alert" className="text-[11px] text-rose-300">
                Alerts need a configured region in the database.
              </p>
            )}
          </form>
        )}

      </div>

      <style jsx>{`
        .input-dark {
          width: 100%;
          background: #171f33;
          border: 1px solid #3e484d;
          border-radius: 0.5rem;
          padding: 0.55rem 0.7rem;
          font-size: 0.8125rem;
          color: #dae2fd;
          outline: none;
        }
        .input-dark:focus {
          border-color: #6cd3f7;
        }
      `}</style>
    </aside>
  );
}

const SOS_STATUS = {
  OPEN: {
    label: 'Awaiting acknowledgement',
    className: 'border-amber-400/25 bg-amber-400/10 text-amber-200',
    next: 'ACKNOWLEDGED',
    action: 'Acknowledge',
  },
  ACKNOWLEDGED: {
    label: 'Acknowledged',
    className: 'border-sky-400/25 bg-sky-400/10 text-sky-200',
    next: 'IN_PROGRESS',
    action: 'Start response',
  },
  IN_PROGRESS: {
    label: 'Response in progress',
    className: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-200',
    next: 'RESOLVED',
    action: 'Mark resolved',
  },
  DISPATCHED: {
    label: 'Response in progress',
    className: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-200',
    next: 'RESOLVED',
    action: 'Mark resolved',
  },
  RESOLVED: {
    label: 'Resolved',
    className: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
    next: null,
    action: null,
  },
};

function SOSStatusCard({ alert, submitting, onUpdate }) {
  const status = SOS_STATUS[alert.status] || SOS_STATUS.OPEN;
  const createdAt = new Date(alert.createdAt);

  return (
    <article className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-100">{alert.citizenName}</p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {alert.emergencyType.replaceAll('_', ' ')} · {alert.peopleCount} {alert.peopleCount === 1 ? 'person' : 'people'}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-semibold ${status.className}`}>
          {status.label}
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        {alert.notes || 'No additional message provided.'}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
        <span className="font-mono">
          {Number(alert.lat).toFixed(4)}, {Number(alert.lng).toFixed(4)}
        </span>
        <span>{Number.isNaN(createdAt.getTime()) ? '' : createdAt.toLocaleString()}</span>
      </div>

      {alert.assignedCentre && (
        <p className="text-[10px] text-cyan-200/80">Assigned response point: {alert.assignedCentre}</p>
      )}

      {status.next ? (
        <button
          type="button"
          disabled={submitting}
          onClick={() => onUpdate(status.next)}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2 py-2 text-[10px] font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:text-cyan-200 disabled:opacity-50"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          {status.action}
        </button>
      ) : (
        <p className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Case closed
        </p>
      )}
    </article>
  );
}

function SectionTitle({ title, subtitle }) {
  return (
    <div>
      <h2 className="text-base font-bold text-[#dae2fd]">{title}</h2>
      <p className="text-xs text-slate-400">{subtitle}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-medium text-slate-300">{label}</span>
      {children}
    </label>
  );
}
