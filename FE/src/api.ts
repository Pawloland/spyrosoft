export interface Charger {
  id: number;
  code: string;
  name: string;
  location: string;
  power_kw: number;
  created_at: string;
}

export interface GenerationMixItem {
  fuel: string;
  perc: number;
}

export interface DailyMixSummary {
  date: string;
  fuelAverages: Record<string, number>;
  totalCleanShare: number;
  slotCount: number;
}

export interface ChargingWindowResult {
  startsAt: string;
  endsAt: string;
  durationHours: number;
  averageCleanShare: number;
  slotsCount: number;
}

export interface Reservation {
  id: number;
  chargerId: number;
  chargerName: string;
  chargerLocation: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

const getApiBase = () => {
  // Support multiple env var names for flexibility across hosting platforms
  return (
    import.meta.env.VITE_API_BASE_URL ||
    process.env.VITE_API_BASE_URL ||
    '/api'
  );
};

export async function fetchChargers(): Promise<Charger[]> {
  const res = await fetch(`${getApiBase()}/chargers`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Failed to fetch chargers');
  return res.json();
}

export async function fetchEnergyMix(): Promise<DailyMixSummary[]> {
  const res = await fetch(`${getApiBase()}/energy/mix`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Failed to fetch energy mix');
  return res.json();
}

export async function fetchBestWindow(hours: number): Promise<ChargingWindowResult> {
  const res = await fetch(`${getApiBase()}/energy/best-window?hours=${hours}`, { headers: { Accept: 'application/json' } });
  const data = await res.json();
  if (!res.ok) {
    throw { errorCode: data.errorCode, message: data.message || 'Failed to find best window' };
  }
  return data;
}

export async function fetchReservations(): Promise<Reservation[]> {
  const res = await fetch(`${getApiBase()}/reservations`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Failed to fetch reservations');
  return res.json();
}

export async function createReservation(chargerId: number, startsAt: string, endsAt: string): Promise<Reservation> {
  const res = await fetch(`${getApiBase()}/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ chargerId, startsAt, endsAt }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw { errorCode: data.errorCode, message: data.message || 'Failed to create reservation' };
  }
  return data;
}

export async function cancelReservation(id: number): Promise<void> {
  const res = await fetch(`${getApiBase()}/reservations/${id}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json' },
  });
  const data = await res.json();
  if (!res.ok) {
    throw { errorCode: data.errorCode, message: data.message || 'Failed to cancel reservation' };
  }
}

export interface User {
  id: number;
  email: string;
}

export async function loginUser(email: string, password: string): Promise<User> {
  const res = await fetch(`${getApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw { errorCode: data.errorCode, message: data.message || 'Login failed' };
  }
  return data.user;
}

export async function registerUser(email: string, password: string): Promise<User> {
  const res = await fetch(`${getApiBase()}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw { errorCode: data.errorCode, message: data.message || 'Registration failed' };
  }
  return data;
}

export async function logoutUser(): Promise<void> {
  await fetch(`${getApiBase()}/auth/logout`, { method: 'POST' });
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const res = await fetch(`${getApiBase()}/auth/me`, { method: 'POST' });
    if (!res.ok) return null;
    const data = await res.json();
    return data.user || null;
  } catch {
    return null;
  }
}

export async function deleteAccount(): Promise<void> {
  const res = await fetch(`${getApiBase()}/auth/account`, { method: 'DELETE' });
  if (!res.ok) {
    const data = await res.json();
    throw { errorCode: data.errorCode, message: data.message || 'Failed to delete account' };
  }
}

export function formatUtcToLocal(utcStr: string): string {
  if (!utcStr) return '';
  try {
    const d = new Date(utcStr);
    return d.toLocaleString();
  } catch {
    return utcStr;
  }
}
