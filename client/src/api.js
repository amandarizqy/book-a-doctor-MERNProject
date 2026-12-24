export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function api(path, { body, token = localStorage.getItem('token'), method } = {}) {
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(API_URL + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: {
        ...(!isForm && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: isForm ? body : body && JSON.stringify(body),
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

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function download(path, name) {
  const res = await fetch(API_URL + path, {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  });
  if (!res.ok) throw new Error('File tidak bisa diunduh');
  saveFile(await res.blob(), name || res.headers.get('content-disposition')?.match(/filename="(.+?)"/)?.[1] || 'file');
}
