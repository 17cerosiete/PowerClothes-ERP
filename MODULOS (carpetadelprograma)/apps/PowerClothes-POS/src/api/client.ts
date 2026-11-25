const DEFAULT_API_BASE = 'http://localhost:3001';
const STORAGE_KEY = 'powerclothes.apiBase';

let authToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

let apiBaseActual: string | null = null;
let apiBasePromesa: Promise<string> | null = null;

export function setAuthToken(token: string | null) { authToken = token; }
export function getAuthToken() { return authToken; }
export function setOnSessionExpired(cb: () => void) { onSessionExpired = cb; }

export function normalizarApiBase(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  let texto = valor.trim();
  if (!texto) return null;
  if (!/^https?:\/\//i.test(texto)) texto = `http://${texto}`;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

export async function getApiBase(): Promise<string> {
  if (apiBaseActual) return apiBaseActual;
  if (!apiBasePromesa) {
    apiBasePromesa = (async () => {
      let candidata: string | null = null;
      try {
        const electron = (window as any).electronAPI;
        if (electron?.getServerUrl) {
          candidata = normalizarApiBase(await electron.getServerUrl());
        }
      } catch {}
      if (!candidata) {
        try {
          candidata = normalizarApiBase(localStorage.getItem(STORAGE_KEY));
        } catch {}
      }
      if (!candidata) {
        candidata = normalizarApiBase(import.meta.env.VITE_API_BASE);
      }
      apiBaseActual = candidata ?? DEFAULT_API_BASE;
      return apiBaseActual;
    })();
  }
  return apiBasePromesa;
}

export async function setApiBase(valor: string): Promise<string> {
  const normalizada = normalizarApiBase(valor);
  if (!normalizada) throw new Error('Dirección de servidor no válida');
  const electron = (window as any).electronAPI;
  if (electron?.setServerUrl) {
    await electron.setServerUrl(normalizada);
  }
  apiBaseActual = normalizada;
  apiBasePromesa = Promise.resolve(normalizada);
  try {
    localStorage.setItem(STORAGE_KEY, normalizada);
  } catch {}
  return normalizada;
}

export async function getApiBaseConfigPath(): Promise<string | null> {
  try {
    const electron = (window as any).electronAPI;
    if (electron?.getConfigPath) return await electron.getConfigPath();
  } catch {}
  return null;
}

// Las pantallas existentes usan fetch('/ruta'). Este envoltorio las envía al
// servidor configurado en este equipo sin tener que cambiar cada pantalla.
// También añade el token de la sesión: login lo guarda en memoria, no en localStorage.
const fetchNativo = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  let destino = input;
  if (typeof input === 'string' && input.startsWith('/') && !input.startsWith('//')) {
    const base = await getApiBase();
    destino = `${base}${input}`;
  }
  const headers = new Headers(init?.headers || {});
  const autorizacion = headers.get('Authorization');
  if (authToken && (!autorizacion || autorizacion === 'Bearer null' || autorizacion === 'null')) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const respuesta = await fetchNativo(destino, { cache: 'no-store', ...init, headers });
  if (respuesta.status === 401 && onSessionExpired) onSessionExpired();
  return respuesta;
};

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  // Add PC name header
  try {
    const pcName = (window as any).electronAPI?.getPCName?.() ?? 'POS';
    headers['x-pc'] = pcName;
  } catch {}

  const base = await getApiBase();
  const res = await fetchNativo(`${base}${path}`, { cache: 'no-store', ...options, headers });

  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    // En el login un 401 significa credenciales incorrectas, no una sesión caducada.
    if (!path.startsWith('/auth/login')) onSessionExpired?.();
    throw new ApiError(body.message || 'Sesión expirada', 401);
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(body.message || `Error ${res.status}`, res.status);
  }
  // Handle 204 No Content and empty 200 responses (used by findFirst/null).
  if (res.status === 204) return undefined as T;
  const texto = await res.text();
  if (!texto) return undefined as T;
  return JSON.parse(texto) as T;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}
