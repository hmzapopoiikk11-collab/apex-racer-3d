import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
async function rpc(name, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }, body: JSON.stringify(args) });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* ignore */ }
  if (!r.ok) throw new Error((j && j.message) || 'http_' + r.status);
  return j;
}
export const apiRegister = (u, p) => rpc('register_player', { p_username: u, p_password: p });
export const apiLogin = (u, p) => rpc('login_player', { p_username: u, p_password: p });
export const apiSaveProgress = (token, progress) => rpc('save_progress', { p_token: token, p_progress: progress });
export const apiSubmit = (token, r) => rpc('submit_result', { p_token: token, p_track: r.track, p_car: r.car, p_mode: r.mode, p_difficulty: r.difficulty, p_position: r.position, p_total_ms: r.total, p_best_lap_ms: r.best });
export const apiLeaderboard = (track, limit = 20) => rpc('get_leaderboard', { p_track: track, p_limit: limit });

const PK = 'apex_progress', SK = 'apex_settings', AK = 'apex_account';
export const defaultProgress = () => ({ coins: 0, unlocked: ['falcon'], best: {}, races: 0, wins: 0, champs: 0, car: 'falcon' });
export function loadProgress() { try { return Object.assign(defaultProgress(), JSON.parse(localStorage.getItem(PK))); } catch (e) { return defaultProgress(); } }
export function saveProgress(p) { try { localStorage.setItem(PK, JSON.stringify(p)); } catch (e) { /* ignore */ } }
export function mergeProgress(a, b) {
  const m = defaultProgress(); b = b || {};
  m.coins = Math.max(a.coins || 0, b.coins || 0); m.unlocked = [...new Set([...(a.unlocked || []), ...(b.unlocked || [])])];
  m.races = Math.max(a.races || 0, b.races || 0); m.wins = Math.max(a.wins || 0, b.wins || 0); m.champs = Math.max(a.champs || 0, b.champs || 0);
  m.best = Object.assign({}, b.best || {}); for (const k in (a.best || {})) if (!m.best[k] || a.best[k] < m.best[k]) m.best[k] = a.best[k];
  m.car = a.car || b.car || 'falcon'; return m;
}
export const defaultSettings = () => ({ music: 0.5, sfx: 0.8, quality: 'auto', touch: 'auto' });
export function loadSettings() { try { return Object.assign(defaultSettings(), JSON.parse(localStorage.getItem(SK))); } catch (e) { return defaultSettings(); } }
export function saveSettings(s) { try { localStorage.setItem(SK, JSON.stringify(s)); } catch (e) { /* ignore */ } }
export function loadAccount() { try { return JSON.parse(localStorage.getItem(AK)); } catch (e) { return null; } }
export function saveAccount(a) { try { a ? localStorage.setItem(AK, JSON.stringify(a)) : localStorage.removeItem(AK); } catch (e) { /* ignore */ } }
