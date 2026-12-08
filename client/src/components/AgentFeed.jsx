'use client';

import { useState } from 'react';
import { Bot, ChevronDown, ChevronRight, Terminal } from 'lucide-react';

const AGENTS = [
  'ALL',
  'orchestrator',
  'weatherAgent',
  'supplyAgent',
  'fleetAgent',
  'routeAgent',
  'coordinatorAgent',
];

const AGENT_LABELS = {
  ALL: 'All updates',
  orchestrator: 'Response coordinator',
  weatherAgent: 'Weather monitor',
  supplyAgent: 'Supply team',
  fleetAgent: 'Delivery team',
  routeAgent: 'Route planner',
  coordinatorAgent: 'Planning assistant',
};

const LEVEL_BADGE = {
  INFO: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  WARN: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ALERT: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const DETAIL_LABELS = {
  adjustedQuantity: 'Final quantity',
  antiWastageApplied: 'Surplus prevention used',
  antiWastageWarning: 'Surplus warning',
  blockedBy: 'Route restrictions',
  centreId: 'Shelter ID',
  distanceKm: 'Route distance',
  etaMinutes: 'Estimated delivery',
  finalCentre: 'Delivery shelter',
  item: 'Supply item',
  priority: 'Urgency',
  quantity: 'Quantity',
  requestId: 'Request ID',
  roadPassable: 'Road passable',
  shelterRedirected: 'Shelter changed',
  source: 'Planning source',
  supplierId: 'Supplier ID',
  type: 'Vehicle type',
  vehicleId: 'Vehicle ID',
};

export default function AgentFeed({ logs = [] }) {
  const [filter, setFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);

  const filtered =
    filter === 'ALL' ? logs : logs.filter((l) => l.agent === filter);
  const flaggedEventCount = filtered.filter((log) =>
    ['WARN', 'ALERT'].includes(log.level)
  ).length;

  return (
    <aside className="flex min-h-[40vh] w-full shrink-0 flex-col overflow-hidden border-l border-[#3e484d] bg-[#131b2e] lg:h-full lg:min-h-0 lg:w-auto">
      <div className="border-b border-[#3e484d] bg-[#131b2e] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#6cd3f7]/20 bg-[#6cd3f7]/10">
            <Terminal className="w-4 h-4 text-cyan-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#dae2fd]">
                Recent activity
              </h2>
              <span className="flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Latest response updates · refreshes every 3 seconds
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
          <span>{AGENT_LABELS[filter]}</span>
          <span className="flex items-center gap-2">
            {flaggedEventCount > 0 && (
              <span className="text-amber-300">{flaggedEventCount} flagged</span>
            )}
            {filtered.length} events
          </span>
        </div>
      </div>

      {/* Agent Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#3e484d] px-3 py-2">
        {AGENTS.map((a) => (
          <button
            key={a}
            onClick={() => setFilter(a)}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition cursor-pointer ${
              filter === a
                ? 'border border-[#6cd3f7] bg-[#6cd3f7] text-[#003543]'
                : 'border border-[#3e484d] bg-[#222a3d] text-slate-300 hover:text-[#dae2fd]'
            }`}
          >
            {AGENT_LABELS[a]}
          </button>
        ))}
      </div>

      {/* Log Stream */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filtered.length === 0 && (
          <div className="text-xs text-slate-500 text-center py-8">
            No agent activity yet.
          </div>
        )}

        {filtered.map((log) => {
          const isExpanded = expandedId === log.id;
          const badgeCls = LEVEL_BADGE[log.level] || LEVEL_BADGE.INFO;
          const payloadEntries =
            log.payload && typeof log.payload === 'object' && !Array.isArray(log.payload)
              ? Object.entries(log.payload)
              : [];
          return (
            <article
              key={log.id}
              className="space-y-2 rounded-lg border border-[#3e484d] bg-[#171f33] p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="truncate rounded-full bg-[#00647c]/25 px-2 py-0.5 font-semibold text-[#6cd3f7]">
                    {AGENT_LABELS[log.agent] || 'Response team'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${badgeCls}`}>
                    {log.level}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(log.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                </div>
              </div>

              <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-200">{log.message}</p>

              {(log.payload || log.timestamp) && (
                <div>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={`activity-details-${log.id}`}
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="flex items-center gap-1 rounded text-[10px] font-semibold text-[#6cd3f7] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6cd3f7]"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                    {isExpanded ? 'Hide details' : 'View details'}
                  </button>
                  {isExpanded && (
                    <div id={`activity-details-${log.id}`} className="mt-2 space-y-2 rounded-md border border-[#3e484d] bg-[#0b1326] p-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-slate-400">Full update</p>
                        <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-200">{log.message}</p>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {new Date(log.timestamp).toLocaleString()} · {log.level.toLowerCase()} update from{' '}
                        <span className="font-semibold text-[#6cd3f7]">{AGENT_LABELS[log.agent] || 'Response team'}</span>
                      </p>
                      {payloadEntries.length > 0 && (
                        <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-3 gap-y-1 border-t border-[#3e484d] pt-2">
                          {payloadEntries.map(([key, value]) => (
                            <DetailRow key={key} label={DETAIL_LABELS[key] || humanizeKey(key)} value={value} />
                          ))}
                        </dl>
                      )}
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </aside>
  );
}

function DetailRow({ label, value }) {
  const displayValue = formatDetailValue(value);
  const isName = /name|shelter|supplier|vehicle/i.test(label);

  return (
    <>
      <dt className="text-[10px] text-slate-400">{label}</dt>
      <dd className={`break-words text-[10px] ${isName ? 'font-semibold text-[#6cd3f7]' : 'text-slate-200'}`}>
        {displayValue}
      </dd>
    </>
  );
}

function humanizeKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, (character) => character.toUpperCase());
}

function formatDetailValue(value) {
  if (value === null || value === undefined) return 'Not provided';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None';
  if (typeof value === 'object') return 'Additional map or route data';
  return String(value).replaceAll('_', ' ');
}
