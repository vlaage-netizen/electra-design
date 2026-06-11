const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8003';
console.log('[API] Using base URL:', API_BASE);
const RETRY_DELAY = 10000; // 10 секунд
const MAX_RETRIES = 1;    // 1 повторная попытка

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = MAX_RETRIES
): Promise<Response> {
  try {
    const res = await fetch(url, options);
    if (!res.ok && retries > 0) {
      console.warn(`API request failed (${res.status}), retrying in ${RETRY_DELAY / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      return fetchWithRetry(url, options, retries - 1);
    }
    return res;
  } catch (err) {
    if (retries > 0) {
      console.warn(`API request error, retrying in ${RETRY_DELAY / 1000}s...`, err);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
      return fetchWithRetry(url, options, retries - 1);
    }
    throw err;
  }
}

export const api = {
  base: API_BASE,

  async get(endpoint: string) {
    const res = await fetchWithRetry(`${API_BASE}${endpoint}`, { method: 'GET' });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  async post(endpoint: string, data: object | FormData) {
    const isFormData = data instanceof FormData;
    const res = await fetchWithRetry(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      body: isFormData ? data : JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  async patch(endpoint: string, data: object) {
    const res = await fetchWithRetry(`${API_BASE}${endpoint}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  async put(endpoint: string, data: object) {
    const res = await fetchWithRetry(`${API_BASE}${endpoint}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },

  async delete(endpoint: string) {
    const res = await fetchWithRetry(`${API_BASE}${endpoint}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await res.text());
    return true;
  },
};

export default api;