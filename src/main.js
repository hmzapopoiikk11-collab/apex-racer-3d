import { TRACKS, CARS, DIFF, POINTS, COINS } from './data.js';
import { Game } from './game.js';
import { AudioSys } from './audio.js';
import * as api from './api.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const audio = new AudioSys();
let settings = api.loadSettings(), progress = api.loadProgress(), account = api.loadAccount();
const sel = { mode: 'single', diff: 'normal', track: 'valley', car: CARS.find((c) => c.id === progress.car) ? progress.car : 'falcon' };
let champ = null, game, cur = 'main', raceOpts = null, finished = false, lastCount = -1, orientPause = false, gIdx = 0, lbTrack = 'valley', authMode = 'login';
const keys = { left: 0, right: 0, gas: 0, brake: 0 };

const fmt = (t) => { if (t == null) return '--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0'); };
const isTouch = () => settings.touch === 'on' || (settings.touch === 'auto' && matchMedia('(pointer:coarse)').matches);
const carDef = (id) => CARS.find((c) => c.id === id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function show(id) {
  cur = id; $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 's-' + id));
  if (id === 'main') renderProfile(); if (id === 'setup') renderSetup(); if (id === 'garage') { gIdx = Math.max(0, CARS.findIndex((c) => c.id === sel.car)); renderGarage(); } if (id === 'auth') renderAuth(); if (id === 'lb') renderLB(); if (id === 'settings') renderSettings();
  if (id === 'main' || id === 'setup' || id === 'lb' || id === 'auth' || id === 'settings') game.setPreview(carDef(sel.car));
}
function persist() {
  progress.car = sel.car; api.saveProgress(progress);
  if (account) { clearTimeout(persist.t); persist.t = setTimeout(() => api.apiSaveProgress(account.token, progress).catch(() => {}), 800); }
}
function renderProfile() {
  $('#profile').innerHTML = `<span>${account ? '👤 ' + esc(account.username) : 'ضيف'}</span><span>🪙 ${progress.coins}</span><span>🏁 ${progress.races}</span>`;
  $('#btn-account').textContent = account ? '👤 ' + account.username : '👤 تسجيل الدخول';
}
function chips(id, val, fn) { $$(id + ' button').forEach((b) => { b.classList.toggle('on', b.dataset.v === val); b.onclick = () => { audio.init(); audio.play('click'); fn(b.dataset.v); }; }); }
function renderSetup() {
  chips('#ch-mode', sel.mode, (v) => { sel.mode = v; renderSetup(); });
  chips('#ch-diff', sel.diff, (v) => { sel.diff = v; renderSetup(); });
  $('#track-list').innerHTML = TRACKS.map((t) => `<div class="tcard ${t.id === sel.track ? 'on' : ''} ${sel.mode === 'champ' ? 'dis' : ''}" data-t="${t.id}">${t.name}<small>${progress.best[t.id] ? '⏱ ' + fmt(progress.best[t.id]) : 'لا يوجد رقم'}</small></div>`).join('');
  $$('.tcard').forEach((e) => (e.onclick = () => { audio.play('click'); sel.track = e.dataset.t; renderSetup(); }));
  $('#setup-car').textContent = carDef(sel.car).name;
}
function renderGarage() {
  const c = CARS[gIdx], owned = progress.unlocked.includes(c.id); game.setPreview(c);
  $('#g-coins').textContent = progress.coins; $('#g-name').textContent = c.name;
  $('#st-v').style.width = ((c.vmax - 50) / 40) * 100 + '%'; $('#st-a').style.width = ((c.acc - 15) / 25) * 100 + '%'; $('#st-g').style.width = ((c.grip - 25) / 25) * 100 + '%';
  $('#g-state').textContent = owned ? (sel.car === c.id ? '✔ السيارة المختارة' : 'مفتوحة') : '🔒 مقفلة — السعر ' + c.cost + ' عملة';
  const b = $('#g-action'); b.disabled = false;
  b.textContent = owned ? (sel.car === c.id ? 'مختارة' : 'اختيار') : 'شراء (' + c.cost + ' 🪙)';
  if (owned && sel.car === c.id) b.disabled = true; if (!owned && progress.coins < c.cost) b.disabled = true;
}
function renderAuth() {
  $('#auth-in').style.display = account ? 'none' : ''; $('#auth-out').style.display = account ? '' : 'none';
  if (account) $('#a-hello').textContent = 'مسجّل الدخول باسم: ' + account.username + ' — يتم حفظ تقدمك ونتائجك أونلاين.';
  chips('#ch-auth', authMode, (v) => { authMode = v; $('#a-submit').textContent = v === 'login' ? 'دخول' : 'إنشاء الحساب'; renderAuth(); });
  $('#a-submit').textContent = authMode === 'login' ? 'دخول' : 'إنشاء الحساب'; $('#a-err').textContent = '';
}
const ERR = { username_taken: 'اسم المستخدم مستخدم بالفعل', invalid_credentials: 'اسم المستخدم أو كلمة المرور غير صحيحة', password_too_short: 'كلمة المرور قصيرة (4 أحرف على الأقل)' };
async function submitAuth() {
  const u = $('#a-user').value.trim(), p = $('#a-pass').value, err = $('#a-err'), b = $('#a-submit');
  if (!/^[A-Za-z0-9_]{3,16}$/.test(u)) { err.textContent = 'اسم المستخدم: 3-16 حرفاً إنجليزياً أو أرقاماً'; return; }
  if (p.length < 4) { err.textContent = ERR.password_too_short; return; }
  b.disabled = true; err.textContent = 'جارٍ الاتصال...';
  try {
    const r = await (authMode === 'login' ? api.apiLogin(u, p) : api.apiRegister(u, p));
    account = { username: r.username, token: r.token }; api.saveAccount(account);
    progress = api.mergeProgress(progress, r.progress); api.saveProgress(progress); persist();
    audio.play('win'); show('main');
  } catch (e) { err.textContent = ERR[e.message] || 'تعذّر الاتصال بالخادم، حاول مرة أخرى'; }
  b.disabled = false;
}
async function renderLB() {
  $('#lb-tabs').innerHTML = TRACKS.map((t) => `<button data-v="${t.id}">${t.name}</button>`).join('');
  chips('#lb-tabs', lbTrack, (v) => { lbTrack = v; renderLB(); });
  const body = $('#lb-body'); body.innerHTML = '<div class="empty">جارٍ التحميل...</div>'; const my = lbTrack;
  try {
    const rows = await api.apiLeaderboard(my, 20); if (my !== lbTrack) return;
    body.innerHTML = rows.length ? '<table><tr><th>#</th><th>اللاعب</th><th>أفضل لفة</th><th>السيارة</th></tr>' + rows.map((r) => `<tr class="${account && r.username === account.username ? 'me' : ''}"><td>${r.rank}</td><td dir="ltr">${esc(r.username)}</td><td dir="ltr">${fmt(r.best_lap_ms / 1000)}</td><td dir="ltr">${esc(r.car)}</td></tr>`).join('') + '</table>' : '<div class="empty">لا توجد نتائج بعد على هذا المضمار — كن الأول!</div>';
  } catch (e) { body.innerHTML = '<div class="empty">تعذّر تحميل لوحة المتصدرين. تحقق من الاتصال.</div>'; }
}
function renderSettings() {
  $('#set-music').value = settings.music; $('#set-sfx').value = settings.sfx;
  chips('#ch-quality', settings.quality, (v) => { settings.quality = v; api.saveSettings(settings); game.setQuality(v); renderSettings(); });
  chips('#ch-touch', settings.touch, (v) => { settings.touch = v; api.saveSettings(settings); document.body.classList.toggle('touch', isTouch()); renderSettings(); });
}

/* ------- race flow ------- */
function startRace(trackId) {
  audio.init(); audio.musicStop(); finished = false; lastCount = -1;
  const mode = sel.mode, trackIdx = champ ? champ.race : 0, tid = mode === 'champ' ? TRACKS[trackIdx].id : trackId;
  raceOpts = { trackId: tid, mode: mode === 'champ' ? 'single' : mode, difficulty: sel.diff, car: carDef(sel.car), name: account ? account.username : 'أنت' };
  raceOpts.uiMode = mode; $$('.screen').forEach((s) => s.classList.remove('active'));
  game.startRace(raceOpts); document.body.classList.add('racing'); document.body.classList.toggle('touch', isTouch());
  $('#h-msg').style.opacity = 0; $('#h-count').textContent = ''; orientPause = false; checkOrient();
  try { if (isTouch() && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) { /* ignore */ }
}
function toast(t) { const m = $('#h-msg'); m.textContent = t; m.style.opacity = 1; clearTimeout(toast.t); toast.t = setTimeout(() => (m.style.opacity = 0), 2200); }
function onEvent(e) {
  if (e.type === 'count') { $('#h-count').textContent = e.n; audio.play('beep'); }
  else if (e.type === 'go') { $('#h-count').textContent = 'GO!'; audio.play('go'); audio.engine(true); audio.musicStart(); setTimeout(() => ($('#h-count').textContent = ''), 900); }
  else if (e.type === 'lap' && e.car.isPlayer) { const r = game.race; toast('لفة ' + e.lap + ': ' + fmt(e.time) + (e.time <= e.car.best + 1e-6 ? ' ⭐ أفضل لفة' : '')); audio.play('lap'); }
  else if ((e.type === 'wall' || e.type === 'bump') && e.car.isPlayer) audio.crash(e.power);
  else if (e.type === 'finish' && e.car.isPlayer) { toast('🏁 أنهيت السباق!'); }
}
function onFrame() {
  const r = game.race; if (!r) return; const p = r.player, sp = Math.abs(p.speed || 0) * 3.6;
  $('#h-speed').textContent = Math.round(sp); $('#h-bar').style.width = Math.min(100, (Math.abs(p.speed || 0) / p.stat.vmax) * 100) + '%';
  $('#h-pos').textContent = r.rank(p) + '/' + r.cars.length; $('#h-lap').textContent = 'LAP ' + Math.min(Math.max(p.lap, 1), r.laps) + '/' + r.laps;
  $('#h-time').textContent = fmt(r.phase === 'countdown' ? 0 : r.time); $('#h-best').textContent = 'BEST ' + fmt(p.best || progress.best[r.track.id] || null);
  $('#h-wrong').style.display = p.wrong ? 'block' : 'none';
  game.drawMini($('#mini')); audio.engineUpdate(p.speed || 0, p.stat.vmax, p.thr || 0);
  if (r.phase === 'done' && !finished) finishRace();
}
async function finishRace() {
  finished = true; audio.engine(false); audio.musicStop();
  const r = game.race, p = r.player, res = r.results(), me = res.find((x) => x.isPlayer), pos = me.pos, tid = r.track.id, o = raceOpts, d = DIFF[o.difficulty];
  let coins = o.mode === 'time' ? 120 : Math.round(COINS[pos - 1] * d.coin), newBest = false;
  if (!progress.best[tid] || p.best < progress.best[tid]) { if (progress.best[tid]) coins += 60; newBest = true; progress.best[tid] = p.best; }
  progress.races++; if (pos === 1 && o.mode !== 'time') progress.wins++;
  let extra = '', last = false;
  if (o.uiMode === 'champ') {
    for (const x of res) champ.pts[x.name] = (champ.pts[x.name] || 0) + POINTS[x.pos - 1];
    champ.race++; last = champ.race >= TRACKS.length;
    const table = Object.entries(champ.pts).sort((a, b) => b[1] - a[1]);
    extra = `<h3>ترتيب البطولة ${last ? '(النهائي)' : '(' + champ.race + '/' + TRACKS.length + ')'}</h3><table>` + table.map(([n, v], i) => `<tr class="${n === raceOpts.name ? 'me' : ''}"><td>${i + 1}</td><td dir="ltr">${esc(n)}</td><td>${v} نقطة</td></tr>`).join('') + '</table>';
    if (last) { const w = table[0][0] === raceOpts.name; if (w) { coins += 300; progress.champs++; } extra += `<p>${w ? '🏆 فزت بالبطولة! +300 عملة' : 'انتهت البطولة. حاول مجدداً للفوز بالكأس!'}</p>`; }
  }
  progress.coins += coins; persist(); audio.play(pos <= 3 ? 'win' : 'lose');
  $('#r-title').textContent = o.mode === 'time' ? 'نتيجة ضد الوقت' : pos === 1 ? '🏆 المركز الأول!' : 'المركز ' + pos;
  $('#r-body').innerHTML = '<table><tr><th>#</th><th>السائق</th><th>الزمن</th><th>أفضل لفة</th></tr>' + res.map((x) => `<tr class="${x.isPlayer ? 'me' : ''}"><td>${x.pos}</td><td dir="ltr">${esc(x.name)}</td><td dir="ltr">${x.finished ? fmt(x.time) : 'لم ينهِ'}</td><td dir="ltr">${fmt(x.best)}</td></tr>`).join('') + '</table>' + extra;
  const note = $('#r-note'); note.textContent = `🪙 +${coins} عملة${newBest ? ' • رقم قياسي جديد على هذا المضمار ⭐' : ''}`;
  $('#r-next').textContent = o.uiMode === 'champ' && !last ? 'السباق التالي ◀' : 'سباق جديد'; $('#r-next').dataset.champ = o.uiMode === 'champ' && !last ? '1' : '';
  if (last) champ = null;
  document.body.classList.remove('racing'); show('results');
  if (account) {
    note.textContent += ' • جارٍ حفظ النتيجة...';
    try { await api.apiSubmit(account.token, { track: tid, car: o.car.name, mode: o.uiMode, difficulty: o.difficulty, position: pos, total: Math.round(p.finishT * 1000), best: Math.round(p.best * 1000) }); note.textContent = note.textContent.replace('جارٍ حفظ النتيجة...', '✔ تم حفظ النتيجة في لوحة المتصدرين'); }
    catch (e) { note.textContent = note.textContent.replace('جارٍ حفظ النتيجة...', '⚠ تعذّر حفظ النتيجة أونلاين'); }
  } else note.textContent += ' • سجّل الدخول لإدخال نتيجتك في لوحة المتصدرين';
}
function leaveRace() { document.body.classList.remove('racing'); audio.engine(false); audio.musicStop(); game.showMenu(); $('#rotate').classList.remove('show'); champ = null; show('main'); try { document.fullscreenElement && document.exitFullscreen(); } catch (e) { /* ignore */ } }
function pause(on) {
  if (!game.race || game.mode !== 'race' || finished || game.race.phase === 'done') return;
  game.paused = on; $('#s-pause').classList.toggle('active', on); audio.engine(!on && game.race.phase === 'racing');
  if (on) audio.ctx && audio.ctx.suspend(); else audio.ctx && audio.ctx.resume();
}
function checkOrient() {
  const bad = document.body.classList.contains('racing') && isTouch() && innerHeight > innerWidth;
  $('#rotate').classList.toggle('show', bad);
  if (bad && !game.paused) { orientPause = true; pause(true); $('#s-pause').classList.remove('active'); } else if (!bad && orientPause) { orientPause = false; pause(false); }
}
function applyInput() { game.input.steer = keys.right - keys.left; game.input.thr = keys.gas; game.input.brk = keys.brake; }

function boot() {
  game = new Game($('#c'), settings.quality); game.onEvent = onEvent; game.onFrame = onFrame; audio.setVol(settings.music, settings.sfx);
  document.body.classList.toggle('touch', isTouch());
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => { audio.init(); audio.play('click'); if (!audio.musicOn && cur === 'main') audio.musicStart(); show(b.dataset.go); }));
  $('#btn-start').onclick = () => { if (sel.mode === 'champ') champ = { race: 0, pts: {} }; startRace(sel.track); };
  $('#g-prev').onclick = () => { gIdx = (gIdx + CARS.length - 1) % CARS.length; audio.play('click'); renderGarage(); };
  $('#g-next').onclick = () => { gIdx = (gIdx + 1) % CARS.length; audio.play('click'); renderGarage(); };
  $('#g-action').onclick = () => { const c = CARS[gIdx]; if (!progress.unlocked.includes(c.id)) { if (progress.coins < c.cost) return; progress.coins -= c.cost; progress.unlocked.push(c.id); audio.play('win'); } sel.car = c.id; persist(); renderGarage(); };
  $('#a-submit').onclick = submitAuth; $('#a-pass').onkeydown = (e) => { if (e.key === 'Enter') submitAuth(); };
  $('#a-logout').onclick = () => { account = null; api.saveAccount(null); renderAuth(); renderProfile(); };
  $('#set-music').oninput = (e) => { settings.music = +e.target.value; audio.setVol(settings.music, settings.sfx); api.saveSettings(settings); };
  $('#set-sfx').oninput = (e) => { settings.sfx = +e.target.value; audio.setVol(settings.music, settings.sfx); api.saveSettings(settings); audio.play('click'); };
  $('#btn-fs').onclick = () => { const d = document.documentElement; document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen && d.requestFullscreen().catch(() => {}); };
  $('#btn-reset').onclick = () => { if (confirm('سيتم مسح تقدمك المحلي (العملات والسيارات المفتوحة). متأكد؟')) { progress = api.defaultProgress(); sel.car = 'falcon'; api.saveProgress(progress); renderProfile(); } };
  $('#r-next').onclick = () => { if ($('#r-next').dataset.champ) startRace(null); else { if (sel.mode === 'champ') champ = { race: 0, pts: {} }; startRace(sel.track); } };
  $('#r-again').onclick = () => { if (sel.mode === 'champ') champ = { race: 0, pts: {} }; startRace(sel.track); };
  $('#r-lb').onclick = () => { lbTrack = raceOpts.trackId; game.showMenu(); show('lb'); }; $('#r-menu').onclick = () => { game.showMenu(); show('main'); audio.musicStart(); };
  $('#btn-pause').onclick = () => pause(true); $('#p-resume').onclick = () => pause(false);
  $('#p-restart').onclick = () => { pause(false); if (sel.mode === 'champ') champ = { race: 0, pts: {} }; startRace(sel.track); }; $('#p-quit').onclick = () => { game.paused = false; $('#s-pause').classList.remove('active'); leaveRace(); };
  $('#btn-reset-car').onclick = () => game.race && game.race.reset(game.race.player); $('#btn-cam').onclick = () => game.cycleCam();
  const K = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'gas', w: 'gas', W: 'gas', ArrowDown: 'brake', s: 'brake', S: 'brake', ' ': 'brake' };
  addEventListener('keydown', (e) => { const k = K[e.key]; if (k && document.body.classList.contains('racing')) { keys[k] = 1; applyInput(); e.preventDefault(); }
    if (!document.body.classList.contains('racing')) return;
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') pause(!game.paused); else if (e.key === 'c' || e.key === 'C') game.cycleCam(); else if (e.key === 'r' || e.key === 'R') game.race && game.race.reset(game.race.player); });
  addEventListener('keyup', (e) => { const k = K[e.key]; if (k) { keys[k] = 0; applyInput(); } });
  $$('#touch button').forEach((b) => { const k = b.dataset.k, on = (e) => { e.preventDefault(); keys[k] = 1; b.classList.add('on'); applyInput(); audio.init(); }, off = (e) => { e.preventDefault(); keys[k] = 0; b.classList.remove('on'); applyInput(); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('resize', checkOrient); addEventListener('orientationchange', () => setTimeout(checkOrient, 300));
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointerdown', () => { audio.init(); if (!game.race || game.mode !== 'race') audio.musicStart(); }, { once: true });
  game.setPreview(carDef(sel.car)); show('main'); $('#loading').classList.add('hide'); setTimeout(() => $('#loading').remove(), 700);
  window.__apex = { game, sel, progress: () => progress, show, startRace };
}
try { boot(); } catch (e) { $('#loadmsg').textContent = 'تعذّر تشغيل اللعبة: ' + e.message + ' — تأكد من دعم WebGL وحدّث المتصفح.'; console.error(e); }
