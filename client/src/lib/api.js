const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:4001' : '');

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.details?.[0]?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(detail);
  }
  return data;
}

export const api = {
  getState: () => request('/api/state', { cache: 'no-store' }),

  createReliefRequest: (payload) =>
    request('/api/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitSOS: (payload) =>
    request('/api/sos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSOSStatus: (id, status) =>
    request(`/api/sos/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  createDamagedRoad: (payload) =>
    request('/api/roads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDamagedRoad: (id, payload) =>
    request(`/api/roads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  sendBroadcast: (payload) =>
    request('/api/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateFlood: (payload = {}) =>
    request('/api/flood/simulate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeFloodWarning: (id) =>
    request(`/api/flood/${id}`, {
      method: 'DELETE',
    }),

  syncWeather: () =>
    request('/api/weather/sync', {
      method: 'POST',
    }),

  tickDeliveries: () =>
    request('/api/tick', {
      method: 'POST',
    }),

  markDeliveryDelivered: (id) =>
    request(`/api/deliveries/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'DELIVERED' }),
    }),
};
