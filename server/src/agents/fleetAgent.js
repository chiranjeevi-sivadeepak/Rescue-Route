import prisma from '../lib/prisma.js';
import { haversineKm, isVehiclePassable } from '../lib/geo.js';

/**
 * Select the nearest AVAILABLE vehicle matching capacity and road passability.
 * If all vehicles are busy, falls back to the closest vehicle overall so demos stay resilient.
 */
export async function runFleetAgent({
  quantity,
  originLat,
  originLng,
  destLat,
  destLng,
  damagedRoads = [],
  preferLightVehicle = false,
}) {
  const vehicles = await prisma.vehicle.findMany();
  const available = vehicles.filter((v) => v.status === 'AVAILABLE');
  const pool = available.length > 0 ? available : vehicles;

  if (pool.length === 0) {
    throw new Error('No vehicles registered in fleet');
  }

  // Check if any active damaged road near the corridor blocks lorries/cars
  const activeRoads = damagedRoads.filter((r) => r.active);
  const corridorMidLat = (originLat + destLat) / 2;
  const corridorMidLng = (originLng + destLng) / 2;

  const nearbyRoads = activeRoads.filter((road) => {
    const coords = road.segment?.coordinates || [];
    return coords.some(([lng, lat]) => haversineKm(corridorMidLat, corridorMidLng, lat, lng) <= 4.0);
  });

  const scored = pool.map((v) => {
    const distKm = Number(haversineKm(v.lat, v.lng, originLat, originLng).toFixed(2));
    const capacityOk = v.capacity >= quantity;
    const roadPassable = nearbyRoads.every((road) => isVehiclePassable(v.type, road));

    let score = 0;
    if (v.status === 'AVAILABLE') score += 500;
    if (capacityOk) score += 300;
    if (roadPassable) score += 400;
    if (preferLightVehicle && v.type === 'BIKE') score += 250;
    score -= distKm * 10;

    return {
      ...v,
      distKm,
      capacityOk,
      roadPassable,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const selected = scored[0];

  return {
    selectedVehicle: selected,
    candidates: scored,
    nearbyRestrictedRoads: nearbyRoads.length,
  };
}
