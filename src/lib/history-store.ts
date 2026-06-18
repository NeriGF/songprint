import { TruthfulDNAStats } from './music-dna';

export interface LightweightSession {
  id: string;
  fingerprintName: string;
  stats: TruthfulDNAStats | any; 
  imageUrl?: string;
}

const STORAGE_KEY = 'songprint_history_v3';

export const getHistory = (): LightweightSession[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
};

export const saveToHistory = (session: LightweightSession) => {
  if (typeof window === 'undefined') return;
  const h = getHistory();
  h.push(session);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(h));
};
