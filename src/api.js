import { CONFIG } from './config';
import { getToken } from './auth';

async function request(path, options = {}) {
  const token = await getToken();
  const res = await fetch(`${CONFIG.API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${res.status}: ${body}`);
  }
  return res.json();
}

export const api = {
  listOwners: () => request('/owners'),
  addOwner: (name, phone) =>
    request('/owners', { method: 'POST', body: JSON.stringify({ name, phone }) }),
  deleteOwner: (ownerId) =>
    request(`/owners/${ownerId}`, { method: 'DELETE' }),
  sendAlert: (trip, language, ownerIds) =>
    request('/alerts', {
      method: 'POST',
      body: JSON.stringify({ trip, language, owner_ids: ownerIds }),
    }),
  listAlerts: () => request('/alerts'),
  getResponses: (alertId) => request(`/alerts/${alertId}/responses`),
};
