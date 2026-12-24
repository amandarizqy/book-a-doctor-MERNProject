const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function api(path, { body, token } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Server tidak bisa dihubungi. Pastikan backend sudah jalan.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.message || 'Terlalu banyak percobaan atau server bermasalah.');
    error.status = res.status;
    throw error;
  }
  return data;
}
