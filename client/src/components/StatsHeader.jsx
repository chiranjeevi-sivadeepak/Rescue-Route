'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Activity,
  ChevronDown,
  CloudRain,
  Clock,
  LogOut,
  Navigation,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
  Truck,
  UserRound,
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
  user,
  onSignOut,
}) {
  const [localTime, setLocalTime] = useState('');
  const weatherRisk = kpis?.weatherRisk || 'LOW';
  const riskClass = WEATHER_RISK_STYLE[weatherRisk] || WEATHER_RISK_STYLE.LOW;
  const weatherSummary = weather
    ? [
        Number.isFinite(weather.temperatureC) ? `${weather.temperatureC}°C` : null,
        Number.isFinite(weather.precipitationMm)
          ? `${weather.precipitationMm}mm ${weather.precipitationPeriod}`
          : null,
        weather?.condition || null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Weather unavailable';

  useEffect(() => {
    const updateTime = () => {
      setLocalTime(
        new Intl.DateTimeFormat(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        }).format(new Date())
      );
    };

    updateTime();
    const timer = setInterval(updateTime, 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#3e484d] bg-[#131b2e]/95 px-3 py-2 backdrop-blur-md sm:px-4 lg:flex-nowrap">
      {/* Brand + Sector */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative h-10 w-12 shrink-0">
          <Image
            src="/rescue-route-navigation-emblem.webp"
            alt="Rescue Route logo"
            width={60}
            height={50}
            priority
            className="h-full w-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-wide text-white uppercase">
              Rescue Route
            </h1>
            <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              LIVE
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            {region?.name || 'Hyderabad & Musi Basin Sector'}
          </p>
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center justify-end gap-2">
        <div className="flex max-w-[220px] items-center gap-2 rounded-lg border border-[#3e484d] bg-[#171f33] px-2.5 py-1.5 text-xs" aria-label={`Weather: ${weatherSummary}; risk ${weatherRisk}`}>
          <CloudRain className="h-4 w-4 shrink-0 text-[#6cd3f7]" />
          <span className="truncate text-[#dae2fd]">{weatherSummary}</span>
          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${riskClass}`}>{weatherRisk}</span>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-[#3e484d] bg-[#171f33] px-2.5 py-1.5 text-xs text-[#dae2fd]" aria-label={`Local time ${localTime}`}>
          <Clock className="h-4 w-4 text-slate-400" />
          <time className="tabular-nums">{localTime || '--:--'}</time>
        </div>

        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/40">
            <Activity className="h-3.5 w-3.5 text-cyan-300" />
            <span>Overview</span>
            <ChevronDown className="h-3 w-3" />
          </summary>
          <div className="absolute right-0 top-full z-[500] mt-2 flex w-72 flex-col gap-2 rounded-xl border border-slate-700 bg-slate-950 p-3 shadow-2xl">
            <div className="grid grid-cols-2 gap-2 border-b border-slate-800 pb-3">
              <MenuMetric icon={<PackageCheck className="h-3.5 w-3.5 text-emerald-400" />} label="Requests" value={kpis?.requestsServed ?? 0} />
              <MenuMetric icon={<Truck className="h-3.5 w-3.5 text-cyan-400" />} label="In transit" value={kpis?.activeDeliveries ?? 0} />
              <MenuMetric icon={<Navigation className="h-3.5 w-3.5 text-sky-400" />} label="Routes updated" value={kpis?.replannedCount ?? 0} />
              <MenuMetric icon={<Clock className="h-3.5 w-3.5 text-sky-400" />} label="Average delivery" value={`${kpis?.avgEtaMinutes ?? 0}m`} />
              <MenuMetric icon={<CloudRain className="h-3.5 w-3.5 text-emerald-400" />} label="Weather risk" value={weatherRisk} />
              <MenuMetric icon={<ShieldAlert className="h-3.5 w-3.5 text-rose-400" />} label="Emergencies" value={kpis?.openSosCount ?? 0} />
            </div>
            <button
              onClick={onSyncWeather}
              disabled={loadingAction === 'weather'}
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-left text-xs font-medium text-sky-300 transition hover:bg-slate-700 disabled:opacity-50"
              title="Refresh current weather and precipitation risk"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingAction === 'weather' ? 'animate-spin' : ''}`} />
              <span>Refresh weather</span>
            </button>
            <button
              onClick={onSimulateFlood}
              disabled={loadingAction === 'flood'}
              className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-600/20 px-2.5 py-2 text-left text-xs font-medium text-red-300 transition hover:bg-red-600/35 disabled:opacity-50"
              title="Test flood response and route replanning"
            >
              <Waves className="h-3.5 w-3.5" />
              <span>Test flood warning</span>
            </button>
            <button
              onClick={onManualTick}
              disabled={loadingAction === 'tick'}
              className="flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-600/20 px-2.5 py-2 text-left text-xs font-medium text-cyan-300 transition hover:bg-cyan-600/35 disabled:opacity-50"
              title="Advance active deliveries"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Advance deliveries</span>
            </button>
          </div>
        </details>

        <details className="relative">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 hover:border-cyan-400/40">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00647c] font-semibold text-white">
              {user?.name?.trim()?.[0]?.toUpperCase() || <UserRound className="h-4 w-4" />}
            </span>
            <span className="hidden max-w-28 truncate font-medium sm:inline">{user?.name || 'Profile'}</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </summary>
          <div className="absolute right-0 top-full z-[500] mt-2 w-60 rounded-xl border border-slate-700 bg-slate-950 p-2 shadow-2xl">
            <div className="border-b border-slate-800 px-2 py-2">
              <p className="truncate text-sm font-semibold text-slate-100">{user?.name || 'Profile'}</p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
            </div>
            <button
              onClick={onSignOut}
              className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-rose-300 transition hover:bg-rose-500/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </details>
      </div>
    </header>
  );
}

function MenuMetric({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-[#3e484d] bg-[#171f33] px-2 py-2">
      {icon}
      <div className="min-w-0">
        <p className="truncate text-[10px] text-slate-400">{label}</p>
        <p className="truncate text-xs font-semibold text-slate-100">{value}</p>
      </div>
    </div>
  );
}
