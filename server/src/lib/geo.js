import * as turf from '@turf/turf';

/**
 * Compute distance in kilometers between two lat/lng coordinates.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const from = turf.point([lng1, lat1]);
  const to = turf.point([lng2, lat2]);
  return turf.distance(from, to, { units: 'kilometers' });
}

/**
 * Check if a GeoJSON LineString intersects a GeoJSON Polygon.
 */
export function lineIntersectsPolygon(lineGeoJson, polygonGeoJson) {
  if (!lineGeoJson?.coordinates?.length || !polygonGeoJson?.coordinates?.length) {
    return false;
  }
  try {
    const line = turf.lineString(lineGeoJson.coordinates);
    const poly = turf.polygon(polygonGeoJson.coordinates);
    return turf.booleanIntersects(line, poly);
  } catch {
    return false;
  }
}

/**
 * Check if a GeoJSON LineString comes within `thresholdKm` of a damaged road LineString.
 */
export function lineIntersectsDamagedRoad(routeLine, roadSegment, thresholdKm = 0.25) {
  if (!routeLine?.coordinates?.length || !roadSegment?.coordinates?.length) {
    return false;
  }
  try {
    const lineA = turf.lineString(routeLine.coordinates);
    const lineB = turf.lineString(roadSegment.coordinates);
    if (turf.booleanIntersects(lineA, lineB)) {
      return true;
    }
    // Also check proximity to segment vertices/midpoint so near-overlaps are caught
    for (const coord of roadSegment.coordinates) {
      const pt = turf.point(coord);
      const dist = turf.pointToLineDistance(pt, lineA, { units: 'kilometers' });
      if (dist <= thresholdKm) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Check whether a vehicle type can pass a DamagedRoad record.
 */
export function isVehiclePassable(vehicleType, road) {
  if (!road.active) return true;
  if (vehicleType === 'BIKE') return Boolean(road.bikePassable);
  if (vehicleType === 'CAR') return Boolean(road.carPassable);
  if (vehicleType === 'LORRY') return Boolean(road.lorryPassable);
  return false;
}

/**
 * Check if a coordinate (lat, lng) is within radiusKm of a target coordinate.
 */
export function isWithinRadiusKm(lat, lng, targetLat, targetLng, radiusKm) {
  return haversineKm(lat, lng, targetLat, targetLng) <= radiusKm;
}

/**
 * Interpolate a point along a GeoJSON LineString given progress in [0, 1].
 * Returns { lat, lng }.
 */
export function interpolateAlongRoute(routeGeometry, progress) {
  const coords = routeGeometry?.coordinates;
  if (!Array.isArray(coords) || coords.length === 0) {
    return null;
  }
  if (coords.length === 1 || progress <= 0) {
    return { lat: coords[0][1], lng: coords[0][0] };
  }
  if (progress >= 1) {
    const last = coords[coords.length - 1];
    return { lat: last[1], lng: last[0] };
  }
  try {
    const line = turf.lineString(coords);
    const totalLen = turf.length(line, { units: 'kilometers' });
    if (totalLen === 0) {
      return { lat: coords[0][1], lng: coords[0][0] };
    }
    const along = turf.along(line, totalLen * progress, { units: 'kilometers' });
    const [lng, lat] = along.geometry.coordinates;
    return { lat, lng };
  } catch {
    const idx = Math.min(coords.length - 1, Math.floor(progress * (coords.length - 1)));
    return { lat: coords[idx][1], lng: coords[idx][0] };
  }
}
