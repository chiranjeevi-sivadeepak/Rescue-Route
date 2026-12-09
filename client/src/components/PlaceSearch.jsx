'use client';

import { useState } from 'react';
import { LoaderCircle, MapPin, Search } from 'lucide-react';
import { searchPlaces } from '@/lib/geocoding';

export default function PlaceSearch({ selectedPlace, onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async () => {
    setSearching(true);
    setError('');
    setResults([]);
    try {
      const places = await searchPlaces(query);
      setResults(places);
      if (places.length === 0) {
        setError('No matching places found. Try adding a city or region.');
      }
    } catch (searchError) {
      setError(searchError.message || 'Unable to search for that place.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setResults([]);
            setError('');
            if (selectedPlace) onSelect(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleSearch();
            }
          }}
          placeholder="Type a place name"
          aria-label="Search for a place"
          className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#171f33] px-3 py-2 text-xs text-slate-100 outline-none focus:border-cyan-400"
        />
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching || query.trim().length < 2}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-3 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
        >
          {searching ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          Search
        </button>
      </div>

      {selectedPlace && (
        <p className="flex items-start gap-1.5 text-[11px] text-emerald-300" aria-live="polite">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {selectedPlace.name} · {selectedPlace.lat.toFixed(5)}, {selectedPlace.lng.toFixed(5)}
          </span>
        </p>
      )}

      {error && <p role="status" className="text-[11px] text-rose-300">{error}</p>}

      {results.length > 0 && (
        <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-700 bg-slate-950/90 p-1">
          {results.map((place, index) => (
            <li key={`${place.name}-${place.lat}-${index}`}>
              <button
                type="button"
                onClick={() => {
                  onSelect(place);
                  setQuery(place.name);
                  setResults([]);
                  setError('');
                }}
                className="w-full rounded-md px-2 py-2 text-left text-xs text-slate-200 hover:bg-slate-800"
              >
                <span className="block font-medium">{place.name}</span>
                <span className="mt-0.5 block text-[10px] text-slate-500">
                  {place.lat.toFixed(5)}, {place.lng.toFixed(5)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[10px] text-slate-500">
        Place matches use Open-Meteo geocoding; map coordinates are approximate.
      </p>
    </div>
  );
}
