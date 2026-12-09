const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export async function searchPlaces(query) {
  const searchTerm = query.trim();
  if (searchTerm.length < 2) {
    throw new Error('Enter at least two characters to search for a place.');
  }

  const url = new URL(GEOCODING_URL);
  url.searchParams.set('name', searchTerm);
  url.searchParams.set('count', '6');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Place search failed (HTTP ${response.status}).`);
  }

  const data = await response.json();
  return (Array.isArray(data.results) ? data.results : [])
    .filter(
      (place) =>
        Number.isFinite(place.latitude) &&
        Number.isFinite(place.longitude) &&
        typeof place.name === 'string'
    )
    .map((place) => ({
      name: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
      lat: place.latitude,
      lng: place.longitude,
    }));
}
