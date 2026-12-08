import { haversineKm } from './geo.js';

const routeCache = new Map();

/**
 * Generate a deterministic curved fallback GeoJSON LineString between two points,
 * optionally bending around a detour offset when avoiding flood zones.
 */
export function buildFallbackPolyline(startLat, startLng, endLat, endLng, detourDirection = 0) {
  const steps = 12;
  const coords = [];
  const dLat = endLat - startLat;
  const dLng = endLng - startLng;
  const len = Math.hypot(dLat, dLng) || 0.001;

  // Perpendicular unit vector for smooth curve / detour
  const perpLat = -dLng / len;
  const perpLng = dLat / len;
  const curveScale = detourDirection !== 0 ? detourDirection * 0.014 : 0.003;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bell = Math.sin(Math.PI * t);
    const lat = startLat + dLat * t + perpLat * curveScale * bell;
    const lng = startLng + dLng * t + perpLng * curveScale * bell;
    coords.push([Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
  }

  const distanceKm = haversineKm(startLat, startLng, endLat, endLng) * (detourDirection !== 0 ? 1.28 : 1.12);
  const etaMinutes = Math.max(4, Math.round((distanceKm / 28) * 60));

  return {
    geometry: {
      type: 'LineString',
      coordinates: coords,
    },
    distanceKm: Number(distanceKm.toFixed(2)),
    etaMinutes,
    source: 'fallback',
  };
}

/**
 * Fetch driving route from public OSRM API with in-memory caching and fallback polyline.
 */
export async function fetchOSRMRoute(startLat, startLng, endLat, endLng, options = {}) {
  const { detourDirection = 0, bypassCache = false } = options;
  const key = `${startLat.toFixed(4)},${startLng.toFixed(4)}->${endLat.toFixed(4)},${endLng.toFixed(4)}:d${detourDirection}`;

  if (!bypassCache && routeCache.has(key)) {
    return routeCache.get(key);
  }

  // If a forced detour is requested, compute an offset waypoint for OSRM or fallback
  if (detourDirection !== 0) {
    const midLat = (startLat + endLat) / 2;
    const midLng = (startLng + endLng) / 2;
    const dLat = endLat - startLat;
    const dLng = endLng - startLng;
    const len = Math.hypot(dLat, dLng) || 0.001;
    const wpLat = midLat + (-dLng / len) * detourDirection * 0.016;
    const wpLng = midLng + (dLat / len) * detourDirection * 0.016;

    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${wpLng},${wpLat};${endLng},${endLat}?overview=full&geometries=geojson`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates?.length >= 2) {
          const result = {
            geometry: route.geometry,
            distanceKm: Number((route.distance / 1000).toFixed(2)),
            etaMinutes: Math.max(4, Math.round(route.duration / 60)),
            source: 'osrm-detour',
          };
          routeCache.set(key, result);
          return result;
        }
      }
    } catch {
      // Fall through to deterministic curved detour
    }

    const fallback = buildFallbackPolyline(startLat, startLng, endLat, endLng, detourDirection);
    routeCache.set(key, fallback);
    return fallback;
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route?.geometry?.coordinates?.length >= 2) {
        const result = {
          geometry: route.geometry,
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          etaMinutes: Math.max(4, Math.round(route.duration / 60)),
          source: 'osrm',
        };
        routeCache.set(key, result);
        return result;
      }
    }
  } catch {
    // OSRM rate-limited or offline -> use deterministic fallback
  }

  const fallback = buildFallbackPolyline(startLat, startLng, endLat, endLng, 0);
  routeCache.set(key, fallback);
  return fallback;
}
