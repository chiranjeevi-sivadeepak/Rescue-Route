const OSRM_NEAREST_URL = 'https://router.project-osrm.org/nearest/v1/driving';
const MAX_ROAD_SNAP_DISTANCE_METERS = 100;

export async function snapToRoad({ lat, lng }) {
  const url = new URL(`${OSRM_NEAREST_URL}/${lng},${lat}`);
  url.searchParams.set('number', '1');
  url.searchParams.set('radiuses', String(MAX_ROAD_SNAP_DISTANCE_METERS));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Road lookup failed (HTTP ${response.status}).`);
    }

    const data = await response.json();
    const waypoint = data?.code === 'Ok' ? data.waypoints?.[0] : null;
    const [snappedLng, snappedLat] = waypoint?.location || [];
    if (
      !waypoint ||
      !Number.isFinite(snappedLat) ||
      !Number.isFinite(snappedLng) ||
      !Number.isFinite(waypoint.distance) ||
      waypoint.distance > MAX_ROAD_SNAP_DISTANCE_METERS
    ) {
      throw new Error('No road found within 100 meters. Choose a point closer to a road.');
    }

    return {
      lat: Number(snappedLat.toFixed(5)),
      lng: Number(snappedLng.toFixed(5)),
    };
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Road lookup timed out. Try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
