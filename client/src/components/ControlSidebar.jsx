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

const TABS = [
  { id: 'request', label: 'Relief', icon: PackagePlus },
  { id: 'sos', label: 'SOS Desk', icon: ShieldAlert },
  { id: 'roads', label: 'Roads', icon: Construction },
  { id: 'broadcast', label: 'Alerts', icon: Megaphone },
];

export default function ControlSidebar({
  state,
  selectedCoord,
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
  const [bLat, setBLat] = useState(17.38);
  const [bLng, setBLng] = useState(78.495);
  const [bRadiusKm, setBRadiusKm] = useState(3.5);

  useEffect(() => {
    if (selectedCoord) {
      setSosLat(selectedCoord.lat);
      setSosLng(selectedCoord.lng);
      setBLat(selectedCoord.lat);
      setBLng(selectedCoord.lng);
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
    <aside className="w-full lg:w-[360px] bg-[#0b1120] border-r border-slate-800/90 flex flex-col h-full shrink-0 overflow-hidden">
      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-950/60">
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
                  ? 'border-cyan-400 text-cyan-300 bg-slate-900/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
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
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {activeTab === 'request' && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(
                () =>
                  onCreateRequest({
                    centreId,
                    item,
                    quantity: Number(quantity),
                    priority,
                  }),
                'AI Swarm dispatched relief delivery!'
              );
            }}
          >
            <SectionTitle title="Dispatch Relief Supply" subtitle="Runs Supply → Fleet → Gemini Coordinator → OSRM Route" />

            <Field label="Target Relief Centre">
              <select
                value={centreId}
                onChange={(e) => setCentreId(e.target.value)}
                className="input-dark"
                required
              >
                {centres.map((c) => {
                  const pct = Math.round((c.currentOccupancy / c.maxCapacity) * 100);
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name} ({pct}% full · {c.foodStockUnits} food)
                    </option>
                  );
                })}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Supply Item">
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

            <Field label="Priority">
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className="input-dark">
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </Field>

            <button
              type="submit"
              disabled={submitting || !centreId}
              className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {submitting ? 'Orchestrating Swarm...' : 'Launch AI Dispatch'}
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

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Latitude">
                  <input
                    type="number"
                    min="-90"
                    max="90"
                    step="0.00001"
                    value={sosLat}
                    onChange={(e) => setSosLat(e.target.value)}
                    className="input-dark"
                    required
                  />
                </Field>
                <Field label="Longitude">
                  <input
                    type="number"
                    min="-180"
                    max="180"
                    step="0.00001"
                    value={sosLng}
                    onChange={(e) => setSosLng(e.target.value)}
                    className="input-dark"
                    required
                  />
                </Field>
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
                    Department response queue
                  </h3>
                  <p className="text-[11px] text-slate-500">Latest SOS cases and response status</p>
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
                  setFeedback({ type: 'err', text: 'Pick both road endpoints from the map first.' });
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
                  'Damaged road segment added!'
                );
              }}
            >
              <SectionTitle title="Road conditions" subtitle="Map each segment so routing agents can avoid it." />
              <Field label="Road / Bridge Name">
                <input
                  value={roadName}
                  onChange={(e) => setRoadName(e.target.value)}
                  className="input-dark"
                  required
                />
              </Field>
              <Field label="Damage Reason">
                <input
                  value={roadReason}
                  onChange={(e) => setRoadReason(e.target.value)}
                  className="input-dark"
                  required
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'start', label: 'Start point', coord: roadStartCoord },
                  { id: 'end', label: 'End point', coord: roadEndCoord },
                ].map((point) => (
                  <div key={point.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase text-slate-400">
                      <MapPin className="h-3 w-3 text-amber-300" />
                      {point.label}
                    </div>
                    <p className="mb-2 min-h-8 break-all font-mono text-[10px] text-slate-300">
                      {point.coord
                        ? `${point.coord.lat.toFixed(5)}, ${point.coord.lng.toFixed(5)}`
                        : 'Not selected'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSetRoadPoint(point.id, selectedCoord)}
                      disabled={!selectedCoord}
                      className="w-full rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Use selected map point
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-[10px] leading-relaxed text-slate-500">
                Click the map to choose a point, then assign it as the start or end of this road segment.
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
                Save road restriction
              </button>
            </form>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Road segments ({roads.filter((road) => road.active).length} active)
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
                      {r.active ? 'MARK CLEAR' : 'CLEARED'}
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
                    targetLat: Number(bLat),
                    targetLng: Number(bLng),
                    radiusKm: Number(bRadiusKm),
                  }),
                'Geo-targeted alert recorded for the response team.'
              );
            }}
          >
            <SectionTitle title="Area alert" subtitle="Record a geo-fenced alert for the response team." />

            <Field label="Alert Category">
              <select
                value={bCategory}
                onChange={(e) => setBCategory(e.target.value)}
                className="input-dark"
              >
                <option value="FLOOD_EVACUATION">FLOOD_EVACUATION</option>
                <option value="ROAD_CLOSURE">ROAD_CLOSURE</option>
                <option value="SUPPLY_SHORTAGE">SUPPLY_SHORTAGE</option>
              </select>
            </Field>

            <div className="grid grid-cols-3 gap-2">
              <Field label="Lat">
                <input
                  type="number"
                  step="0.0001"
                  value={bLat}
                  onChange={(e) => setBLat(e.target.value)}
                  className="input-dark"
                />
              </Field>
              <Field label="Lng">
                <input
                  type="number"
                  step="0.0001"
                  value={bLng}
                  onChange={(e) => setBLng(e.target.value)}
                  className="input-dark"
                />
              </Field>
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

            <Field label="Broadcast Message">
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
              disabled={submitting}
              className="w-full py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Megaphone className="w-3.5 h-3.5" />
              {submitting ? 'Saving alert…' : 'Create area alert'}
            </button>
          </form>
        )}

      </div>

      <style jsx>{`
        .input-dark {
          width: 100%;
          background: #0f172a;
          border: 1px solid #1e293b;
          border-radius: 0.5rem;
          padding: 0.45rem 0.6rem;
          font-size: 0.75rem;
          color: #f1f5f9;
          outline: none;
        }
        .input-dark:focus {
          border-color: #22d3ee;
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
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">{title}</h2>
      <p className="text-[11px] text-slate-400">{subtitle}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="block text-[11px] font-medium text-slate-400">{label}</span>
      {children}
    </label>
  );
}
