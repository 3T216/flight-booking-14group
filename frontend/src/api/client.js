/** Lỗi máy chủ trả về dạng {code, message, details}. */
export class ApiError extends Error {
  constructor(status, { code, message, details } = {}) {
    super(message ?? 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.');
    this.status = status;
    this.code = code ?? 'NETWORK_ERROR';
    this.details = details;
  }

  /** Lỗi theo trường: {email: '...'} hoặc {'2.passportNo': '...'} khi có số thứ tự hành khách. */
  get fieldErrors() {
    return Object.fromEntries((this.details?.fields ?? []).map((f) => [f.seq ? `${f.seq}.${f.field}` : f.field, f.message]));
  }
}

export const SESSION_KEYS = { customer: '14group.customer', staff: '14group.staff' };

export function readSession(kind) {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEYS[kind]));
  } catch {
    return null;
  }
}

async function request(kind, method, path, body) {
  const token = kind && readSession(kind)?.token;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  const data = await response.json().catch(() => undefined);
  if (response.ok) return data;
  if (response.status === 401 && token) window.dispatchEvent(new CustomEvent('session-expired', { detail: kind }));
  throw new ApiError(response.status, data);
}

const clientFor = (kind) => ({
  get: (path) => request(kind, 'GET', path),
  post: (path, body = {}) => request(kind, 'POST', path, body),
  put: (path, body) => request(kind, 'PUT', path, body),
  patch: (path, body) => request(kind, 'PATCH', path, body),
});

export const publicClient = clientFor(null);
export const customerClient = clientFor('customer');
export const staffClient = clientFor('staff');

export const queryString = (params) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
