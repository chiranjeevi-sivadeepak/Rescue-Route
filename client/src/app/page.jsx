'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { snapToRoad } from '@/lib/roads';
import StatsHeader from '@/components/StatsHeader';
import ControlSidebar from '@/components/ControlSidebar';
import AgentFeed from '@/components/AgentFeed';

const MapCanvas = dynamic(() => import('@/components/MapCanvas'), {
  ssr: false,
  loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-[#060e20] text-slate-400 text-xs">
        Loading map…
    </div>
  ),
});

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    if (!isPending && !session) {
      router.replace('/sign-in');
    }
  }, [isPending, router, session]);

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        throw new Error(result.error.message || 'Unable to sign out.');
      }
      router.replace('/sign-in');
    } catch (error) {
      setAuthError(error.message);
    }
  };

  if (isPending || !session) {
    return (
      <main className="flex h-screen items-center justify-center bg-[#090d16] text-sm text-slate-400">
        Checking your session…
      </main>
    );
  }

  return (
    <DashboardContent
      user={session.user}
      authError={authError}
      onSignOut={handleSignOut}
    />
  );
}

function DashboardContent({ user, authError, onSignOut }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [loadingAction, setLoadingAction] = useState(null);
  const [removingFloodWarningId, setRemovingFloodWarningId] = useState(null);
  const [updatingDeliveryId, setUpdatingDeliveryId] = useState(null);
  const [updatingRoadId, setUpdatingRoadId] = useState(null);
  const [updatingSOSId, setUpdatingSOSId] = useState(null);
  const [selectedCoord, setSelectedCoord] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [focusCoord, setFocusCoord] = useState(null);
  const [roadStartCoord, setRoadStartCoord] = useState(null);
  const [roadEndCoord, setRoadEndCoord] = useState(null);
  const [locationStatus, setLocationStatus] = useState('idle');
  const [locationError, setLocationError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchState = useCallback(async () => {
    try {
      const data = await api.getState();
      setState(data);
      setError(null);
      setLastUpdated(Date.now());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    fetchState();
    const timer = setInterval(fetchState, 3000);
    return () => clearInterval(timer);
  }, [fetchState]);

  const handleSyncWeather = async () => {
    setLoadingAction('weather');
    try {
      await api.syncWeather();
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSimulateFlood = async () => {
    setLoadingAction('flood');
    try {
      await api.simulateFlood(
        selectedCoord
          ? {
              name: 'Simulated Flash Flood Zone',
              centerLat: selectedCoord.lat,
              centerLng: selectedCoord.lng,
            }
          : {}
      );
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleManualTick = async () => {
    setLoadingAction('tick');
    try {
      await api.tickDeliveries();
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleRemoveFloodWarning = async (id) => {
    setRemovingFloodWarningId(id);
    setError(null);
    try {
      await api.removeFloodWarning(id);
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setRemovingFloodWarningId(null);
    }
  };

  const handleMarkDeliveryDelivered = async (id) => {
    setUpdatingDeliveryId(id);
    setError(null);
    try {
      await api.markDeliveryDelivered(id);
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingDeliveryId(null);
    }
  };

  const handleToggleRoad = async (id, patch) => {
    setUpdatingRoadId(id);
    setError(null);
    try {
      await api.updateDamagedRoad(id, patch);
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingRoadId(null);
    }
  };

  const handleUpdateSOSStatus = async (id, status) => {
    setUpdatingSOSId(id);
    setError(null);
    try {
      await api.updateSOSStatus(id, status);
      await fetchState();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingSOSId(null);
    }
  };

  const handleUseCurrentLocation = (roadEndpoint = null) => {
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setLocationError('Location access is not available in this browser.');
      return;
    }

    setLocationStatus('locating');
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const location = {
          lat: Number(coords.latitude.toFixed(5)),
          lng: Number(coords.longitude.toFixed(5)),
        };
        setCurrentLocation(location);
        if (roadEndpoint === 'start' || roadEndpoint === 'end') {
          handleSetRoadPoint(roadEndpoint, location);
        } else {
          setSelectedCoord(location);
          setFocusCoord(location);
          setLocationStatus('located');
        }
      },
      (geoError) => {
        const message =
          geoError.code === geoError.PERMISSION_DENIED
            ? 'Location permission was denied. Allow it in your browser or choose a point on the map.'
            : geoError.code === geoError.TIMEOUT
              ? 'Location lookup timed out. Try again or choose a point on the map.'
              : 'Unable to determine your location. Choose a point on the map instead.';
        setLocationStatus('error');
        setLocationError(message);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  };

  const handleSetRoadPoint = async (endpoint, coord) => {
    if (!coord) {
      if (endpoint === 'start') {
        setRoadStartCoord(null);
      } else {
        setRoadEndCoord(null);
      }
      return;
    }

    setLocationStatus('locating');
    setLocationError(null);
    try {
      const roadCoord = await snapToRoad(coord);
      if (endpoint === 'start') {
        setRoadStartCoord(roadCoord);
      } else {
        setRoadEndCoord(roadCoord);
      }
      setFocusCoord(roadCoord);
      setLocationStatus('located');
    } catch (roadError) {
      setLocationStatus('error');
      setLocationError(roadError.message || 'Unable to find a nearby road.');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0b1326] text-[#dae2fd] lg:h-screen lg:overflow-hidden">
      <StatsHeader
        region={state?.region}
        weather={state?.weather}
        kpis={state?.kpis}
        user={user}
        onSignOut={onSignOut}
        loadingAction={loadingAction}
        onSyncWeather={handleSyncWeather}
        onSimulateFlood={handleSimulateFlood}
        onManualTick={handleManualTick}
        lastUpdated={lastUpdated}
      />

      {authError && (
        <div role="alert" className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          Sign out failed: {authError}
        </div>
      )}

      {error && (
        <div className="px-4 py-1.5 bg-red-600/20 border-b border-red-500/40 text-red-200 text-xs flex items-center justify-between">
          <span>Backend connection notice: {error}</span>
          <button onClick={fetchState} className="underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      <main className="flex-1 grid min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-[340px_minmax(0,1fr)_360px] lg:overflow-hidden">
        <ControlSidebar
          state={state}
          selectedCoord={selectedCoord}
          currentLocation={currentLocation}
          roadStartCoord={roadStartCoord}
          roadEndCoord={roadEndCoord}
          locationStatus={locationStatus}
          locationError={locationError}
          onUseCurrentLocation={handleUseCurrentLocation}
          onSetRoadPoint={handleSetRoadPoint}
          onCreateRequest={async (payload) => {
            await api.createReliefRequest(payload);
            await fetchState();
          }}
          onSubmitSOS={async (payload) => {
            await api.submitSOS(payload);
            await fetchState();
          }}
          onUpdateSOSStatus={handleUpdateSOSStatus}
          onCreateRoad={async (payload) => {
            await api.createDamagedRoad(payload);
            await fetchState();
          }}
          onToggleRoad={handleToggleRoad}
          onSendBroadcast={async (payload) => {
            await api.sendBroadcast(payload);
            await fetchState();
          }}
        />

        <section className="relative min-h-[540px] overflow-hidden bg-[#060e20] lg:h-full">
          <MapCanvas
            state={state}
            selectedCoord={selectedCoord}
            currentLocation={currentLocation}
            focusCoord={focusCoord}
            roadStartCoord={roadStartCoord}
            roadEndCoord={roadEndCoord}
            onSelectCoord={setSelectedCoord}
            onRemoveFloodWarning={handleRemoveFloodWarning}
            removingFloodWarningId={removingFloodWarningId}
            onMarkDeliveryDelivered={handleMarkDeliveryDelivered}
            updatingDeliveryId={updatingDeliveryId}
            onToggleRoad={handleToggleRoad}
            updatingRoadId={updatingRoadId}
            onUpdateSOSStatus={handleUpdateSOSStatus}
            updatingSOSId={updatingSOSId}
          />
        </section>

        <AgentFeed logs={state?.agentLogs || []} />
      </main>
    </div>
  );
}
