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

const LEVEL_BADGE = {
  INFO: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  WARN: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ALERT: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function AgentFeed({ logs = [] }) {
  const [filter, setFilter] = useState('ALL');
  const [expandedId, setExpandedId] = useState(null);

  const filtered =
    filter === 'ALL' ? logs : logs.filter((l) => l.agent === filter);
  const activeAgentCount = new Set(filtered.map((log) => log.agent)).size;
  const flaggedEventCount = filtered.filter((log) =>
    ['WARN', 'ALERT'].includes(log.level)
  ).length;

  return (
    <aside className="w-full lg:w-[360px] bg-[#0b1120] border-l border-slate-800/90 flex flex-col h-full shrink-0 overflow-hidden">
      <div className="px-3.5 py-3 border-b border-slate-800 bg-gradient-to-r from-cyan-500/[0.08] to-transparent">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10">
            <Terminal className="w-4 h-4 text-cyan-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Agent activity
              </h2>
              <span className="flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">
              {activeAgentCount} agents · refreshes every 3 seconds
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
          <span>{filter === 'ALL' ? 'All agents' : filter}</span>
          <span className="flex items-center gap-2">
            {flaggedEventCount > 0 && (
              <span className="text-amber-300">{flaggedEventCount} flagged</span>
            )}
            {filtered.length} events
          </span>
        </div>
      </div>

      {/* Agent Filter Pills */}
      <div className="px-3 py-2 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto">
        {AGENTS.map((a) => (
          <button
            key={a}
            onClick={() => setFilter(a)}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap transition cursor-pointer ${
              filter === a
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            {a === 'ALL' ? 'All Agents' : a.replace('Agent', '')}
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
          return (
            <div
              key={log.id}
              className="p-2.5 rounded-lg bg-slate-900/85 border border-slate-800/90 text-xs space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-semibold text-cyan-300 truncate">
                    {log.agent}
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

              <p className="text-[11px] text-slate-200 leading-relaxed">{log.message}</p>

              {log.payload && (
                <div>
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="flex items-center gap-1 text-[10px] text-slate-400 hover:text-cyan-300 cursor-pointer"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                    Inspect Payload
                  </button>
                  {isExpanded && (
                    <pre className="mt-1.5 p-2 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300 overflow-x-auto">
                      {JSON.stringify(log.payload, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
