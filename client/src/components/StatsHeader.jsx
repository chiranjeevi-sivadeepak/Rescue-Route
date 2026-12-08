'use client';

import {
  Activity,
  AlertTriangle,
  CloudRain,
  Clock,
  LogOut,
  Navigation,
  PackageCheck,
  Radio,
  RefreshCw,
  ShieldAlert,
  Truck,
  Waves,
} from 'lucide-react';

const WEATHER_RISK_STYLE = {
  LOW: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  MODERATE: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  HIGH: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  SEVERE: 'bg-red-500/15 text-red-300 border-red-500/40 animate-pulse',
};

export default function StatsHeader({
  region,
  weather,
  kpis,
  loadingAction,
  onSyncWeather,
  onSimulateFlood,
  onManualTick,
  lastUpdated,
  user,
  onSignOut,
}) {
  const weatherRisk = kpis?.weatherRisk || 'LOW';
  const riskClass = WEATHER_RISK_STYLE[weatherRisk] || WEATHER_RISK_STYLE.LOW;
  const weatherSummary = weather
    ? [
        Number.isFinite(weather.temperatureC) ? `${weather.temperatureC}°C` : null,
        Number.isFinite(weather.precipitationMm)
          ? `${weather.precipitationMm}mm ${weather.precipitationPeriod}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <header className="h-16 px-4 bg-[#0b1120]/95 border-b border-slate-800/90 flex items-center justify-between gap-3 shrink-0 z-20">
      {/* Brand + Sector */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 shrink-0">
          <Radio className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-wide text-white uppercase">
              ReliefSwarm
            </h1>
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              LIVE COMMAND
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            {region?.name || 'Hyderabad & Musi Basin Sector'} ·{' '}
            {weatherSummary || 'Weather monitor connecting...'}
          </p>
        </div>
      </div>

      {/* Live KPIs */}
      <div className="hidden xl:flex items-center gap-2">
        <KpiPill
          icon={<PackageCheck className="w-3.5 h-3.5 text-emerald-400" />}
          label="Requests"
          value={kpis?.requestsServed ?? 0}
        />
        <KpiPill
          icon={<Truck className="w-3.5 h-3.5 text-cyan-400" />}
          label="In Transit"
          value={kpis?.activeDeliveries ?? 0}
        />
        <KpiPill
          icon={<Navigation className="w-3.5 h-3.5 text-violet-400" />}
          label="Re-Planned"
          value={kpis?.replannedCount ?? 0}
        />
        <KpiPill
          icon={<Clock className="w-3.5 h-3.5 text-sky-400" />}
          label="Avg ETA"
          value={`${kpis?.avgEtaMinutes ?? 0}m`}
        />
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium ${riskClass}`}
        >
          <CloudRain className="w-3.5 h-3.5" />
          <span className="text-[10px] uppercase opacity-80">Weather Risk:</span>
          <span className="font-bold">{weatherRisk}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border bg-rose-500/15 text-rose-300 border-rose-500/30 text-xs font-medium">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span className="text-[10px] uppercase opacity-80">Open SOS:</span>
          <span className="font-bold">{kpis?.openSosCount ?? 0}</span>
        </div>
      </div>

      {/* Quick Simulation Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onSyncWeather}
          disabled={loadingAction === 'weather'}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 transition cursor-pointer disabled:opacity-50"
          title="Refresh current weather and precipitation risk"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loadingAction === 'weather' ? 'animate-spin' : ''}`}
          />
          <span className="hidden sm:inline">Weather Sync</span>
        </button>

        <button
          onClick={onSimulateFlood}
          disabled={loadingAction === 'flood'}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-600/20 hover:bg-red-600/35 text-red-300 border border-red-500/40 transition cursor-pointer disabled:opacity-50"
          title="Inject a Flash Flood polygon and trigger autonomous route re-planning"
        >
          <Waves className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Simulate Flood</span>
        </button>

        <button
          onClick={onManualTick}
          disabled={loadingAction === 'tick'}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-cyan-600/20 hover:bg-cyan-600/35 text-cyan-300 border border-cyan-500/40 transition cursor-pointer disabled:opacity-50"
          title="Step active deliveries forward"
        >
          <Activity className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Step Fleet</span>
        </button>

        <button
          onClick={onSignOut}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-400/40 hover:text-rose-200"
          title={`Sign out${user?.name ? ` ${user.name}` : ''}`}
          aria-label={`Sign out${user?.name ? ` ${user.name}` : ''}`}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign out</span>
        </button>

        {lastUpdated && (
          <span className="hidden 2xl:inline text-[10px] text-slate-500 ml-1">
            {new Date(lastUpdated).toLocaleTimeString()}
          </span>
        )}
      </div>
    </header>
  );
}

function KpiPill({ icon, label, value }) {
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs">
      {icon}
      <span className="text-[10px] uppercase text-slate-400">{label}:</span>
      <span className="font-bold text-slate-100">{value}</span>
    </div>
  );
}
