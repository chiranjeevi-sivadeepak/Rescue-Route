import { fetchOSRMRoute } from '../lib/osrm.js';
import {
  lineIntersectsPolygon,
  lineIntersectsDamagedRoad,
  isVehiclePassable,
} from '../lib/geo.js';

/**
 * Compute a flood-free, vehicle-compatible route between origin and destination.
 * Checks active FloodZone polygons and vehicle-specific DamagedRoad segments.
 */
export async function runRouteAgent({
  startLat,
  startLng,
  endLat,
  endLng,
  vehicleType,
  floodZones = [],
  damagedRoads = [],
  bypassCache = false,
}) {
  const activeFloods = floodZones.filter((f) => f.active);
  const activeRoads = damagedRoads.filter((r) => r.active);

  const checkHazards = (geometry) => {
    const hitFloods = activeFloods.filter((fz) =>
      lineIntersectsPolygon(geometry, fz.polygon)
    );
    const blockedRoads = activeRoads.filter(
      (road) =>
        !isVehiclePassable(vehicleType, road) &&
        lineIntersectsDamagedRoad(geometry, road.segment)
    );
    return {
      isClear: hitFloods.length === 0 && blockedRoads.length === 0,
      hitFloods,
      blockedRoads,
    };
  };

  // Try direct route first, then detour left (+1) and right (-1)
  const attempts = [0, 1, -1, 2, -2];
  let bestRoute = null;
  let bestHazards = null;

  for (const detourDir of attempts) {
    const route = await fetchOSRMRoute(startLat, startLng, endLat, endLng, {
      detourDirection: detourDir,
      bypassCache,
    });
    const hazards = checkHazards(route.geometry);

    bestRoute = route;
    bestHazards = hazards;

    if (hazards.isClear) {
      return {
        routeGeometry: route.geometry,
        distanceKm: route.distanceKm,
        etaMinutes: route.etaMinutes,
        source: route.source,
        detourUsed: detourDir !== 0,
        hazardsAvoided: detourDir !== 0,
        blockedBy: [],
      };
    }
  }

  // Return best effort route with hazard metadata
  return {
    routeGeometry: bestRoute.geometry,
    distanceKm: bestRoute.distanceKm,
    etaMinutes: bestRoute.etaMinutes,
    source: bestRoute.source,
    detourUsed: true,
    hazardsAvoided: false,
    blockedBy: [
      ...bestHazards.hitFloods.map((f) => f.name),
      ...bestHazards.blockedRoads.map((r) => `${r.name} (blocked for ${vehicleType})`),
    ],
  };
}
