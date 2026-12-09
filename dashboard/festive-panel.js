/*
 * Festive Panel: a premium wall dashboard card for Home Assistant.
 * Festive luxe theme (evergreen + gold), falling snow in December and January,
 * clock, weather, scenes, rooms built from your HA areas, and climate.
 *
 * Install: copy to /config/www/festive-panel.js, add the Lovelace resource
 * /local/festive-panel.js (JavaScript module), then use  type: custom:festive-panel
 * in a panel view.
 *
 * Options (all optional):
 *   snow: auto | on | off          auto = December and January only
 *   weather: weather.toronto_forecast
 *   climate: [climate.nest_thermostat, climate.nuheat_floor]
 *   exclude: [light.some_light]
 *   floor_heat_placeholder: true   shows a "Connect Nuheat" tile until a floor-heat climate exists
 */
const FP_VERSION = '1.0.0';

const ROOM_ORDER = [
  'Living Room', 'Kitchen', 'Dining Room', 'Bedroom', 'Master Bedroom', 'Office',
  'Front Foyer', 'Stairs', 'Master Bathroom', 'Powder Bathroom', 'Basement Storage Area', 'Exterior',
];
const ROOM_ICONS = {
  'Living Room': 'mdi:sofa-outline', 'Kitchen': 'mdi:countertop-outline', 'Dining Room': 'mdi:table-chair',
  'Bedroom': 'mdi:bed-outline', 'Master Bedroom': 'mdi:bed-king-outline', 'Office': 'mdi:desk',
  'Front Foyer': 'mdi:door-open', 'Stairs': 'mdi:stairs', 'Master Bathroom': 'mdi:bathtub-outline',
  'Powder Bathroom': 'mdi:mirror', 'Basement Storage Area': 'mdi:archive-outline', 'Exterior': 'mdi:home-outline',
  'Accents': 'mdi:led-strip-variant',
};
const SCENES = [
  { entity: 'scene.pink_blue', name: 'Pink & Blue', icon: 'mdi:heart-multiple', bg: 'linear-gradient(135deg,#ff5fa2 10%,#5b7cff 90%)' },
  { entity: 'scene.sunset_orange', name: 'Sunset Orange', icon: 'mdi:weather-sunset', bg: 'linear-gradient(135deg,#ffb347 0%,#ff5a1f 100%)' },
  { entity: 'scene.bright', name: 'Bright', icon: 'mdi:white-balance-sunny', bg: 'linear-gradient(135deg,#fff1c1 0%,#e2b857 100%)' },
  { entity: 'scene.panel_movie', name: 'Movie', icon: 'mdi:movie-open-outline', bg: 'linear-gradient(135deg,#8a4b2c 0%,#2b160d 100%)' },
  { entity: 'scene.panel_goodnight', name: 'Goodnight', icon: 'mdi:weather-night', bg: 'linear-gradient(135deg,#3a4f8f 0%,#141c3a 100%)' },
  { entity: 'scene.all_off', name: 'All Off', icon: 'mdi:power', bg: 'linear-gradient(135deg,#4a4a4a 0%,#151515 100%)' },
];
const SWATCHES = [
  { name: 'Warm white', kelvin: 2700, css: '#ffd59a' },
  { name: 'Cool white', kelvin: 5000, css: '#eef3ff' },
  { name: 'Pink', hs: [325, 75], css: '#ff5fa2' },
  { name: 'Blue', hs: [215, 90], css: '#3d6bff' },
  { name: 'Sunset', hs: [22, 100], css: '#ff6a1f' },
  { name: 'Red', hs: [0, 100], css: '#e3262f' },
  { name: 'Green', hs: [130, 85], css: '#1f9e46' },
];
const MODE_LABEL = { off: 'Off', heat: 'Heat', cool: 'Cool', heat_cool: 'Auto', auto: 'Auto', dry: 'Dry', fan_only: 'Fan' };
const WEATHER_ICON = {
  'clear-night': 'mdi:weather-night', cloudy: 'mdi:weather-cloudy', exceptional: 'mdi:alert-circle-outline',
  fog: 'mdi:weather-fog', hail: 'mdi:weather-hail', lightning: 'mdi:weather-lightning',
  'lightning-rainy': 'mdi:weather-lightning-rainy', partlycloudy: 'mdi:weather-partly-cloudy',
  pouring: 'mdi:weather-pouring', rainy: 'mdi:weather-rainy', snowy: 'mdi:weather-snowy',
  'snowy-rainy': 'mdi:weather-snowy-rainy', sunny: 'mdi:weather-sunny', windy: 'mdi:weather-windy',
  'windy-variant': 'mdi:weather-windy-variant',
};

const FP_CSS = `
:host{display:block;position:relative;min-height:100vh;overflow:hidden;color:#f4ecd8;
  font-family:Inter,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-tap-highlight-color:transparent;
  --gold:#e2b857;--gold-soft:rgba(226,184,87,.28);--cream:#f4ecd8;--muted:#b6aa8c;user-select:none}
.bg{position:absolute;inset:0;background:
  radial-gradient(1100px 600px at 10% -14%,rgba(226,184,87,.20),transparent 60%),
  radial-gradient(900px 540px at 106% -8%,rgba(150,28,42,.24),transparent 62%),
  radial-gradient(900px 600px at 50% 125%,rgba(226,184,87,.08),transparent 60%),
  linear-gradient(165deg,#0f2d21 0%,#0a1f16 45%,#06140d 100%)}
.snow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
.wrap{position:relative;z-index:1;box-sizing:border-box;min-height:100vh;padding:26px 32px 28px;
  display:grid;grid-template-rows:auto auto auto auto minmax(0,1fr);row-gap:12px}
@media (min-width:900px) and (min-height:600px){.wrap{height:100vh}}
.glass{background:linear-gradient(160deg,rgba(255,255,255,.075),rgba(255,255,255,.022));
  border:1px solid var(--gold-soft);border-radius:22px;
  box-shadow:0 12px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.07)}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;outline:none}
.hero{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:6px}
.greet{font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:26px;color:var(--gold);margin-bottom:4px}
.time{display:flex;align-items:baseline;font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;color:var(--cream);line-height:.85}
.hm{font-size:118px;letter-spacing:-1px;text-shadow:0 4px 30px rgba(226,184,87,.18)}
.ampm{font-size:30px;color:var(--gold);margin-left:10px;letter-spacing:.08em}
.date{margin-top:14px;font-size:14px;font-weight:500;letter-spacing:.24em;text-transform:uppercase;color:var(--muted)}
.hero-right{display:flex;gap:14px;align-items:stretch}
.weather{display:flex;align-items:center;gap:16px;padding:18px 24px;min-width:200px}
.w-icon{--mdc-icon-size:46px;color:var(--gold)}
.w-temp{font-family:'Cormorant Garamond',Georgia,serif;font-size:46px;line-height:1}
.w-cond{font-size:14px;color:var(--cream);text-transform:capitalize;margin-top:4px}
.w-hilo{font-size:12px;color:var(--muted);letter-spacing:.08em;margin-top:3px}
.climates{display:flex;gap:14px}
.clim{padding:14px 18px;min-width:196px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;box-sizing:border-box}
.label{font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.clim-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.clim-target{font-family:'Cormorant Garamond',Georgia,serif;font-size:40px;line-height:1;white-space:nowrap}
.step{width:40px;height:40px;border-radius:50%;border:1px solid var(--gold-soft);display:grid;place-items:center;
  color:var(--gold);--mdc-icon-size:20px;transition:transform .15s,background .2s,opacity .2s}
.step:active{transform:scale(.9);background:rgba(226,184,87,.15)}
.step:disabled{opacity:.25}
.clim-sub{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.clim-mode{padding:5px 12px;border-radius:999px;border:1px solid var(--gold-soft);font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold)}
.clim.heat{border-color:rgba(255,140,60,.55);box-shadow:0 12px 30px rgba(0,0,0,.35),0 0 30px rgba(255,120,40,.14)}
.clim.heat .clim-mode{color:#ffb070;border-color:rgba(255,140,60,.5)}
.clim.cool{border-color:rgba(110,170,255,.5);box-shadow:0 12px 30px rgba(0,0,0,.35),0 0 30px rgba(80,140,255,.14)}
.clim.cool .clim-mode{color:#9cc3ff;border-color:rgba(110,170,255,.5)}
.placeholder{opacity:.55}
.placeholder ha-icon{--mdc-icon-size:34px;color:var(--gold)}
.section-label{display:flex;align-items:center;gap:14px;font-size:11px;letter-spacing:.32em;text-transform:uppercase;color:var(--gold);opacity:.9;margin-top:4px}
.section-label::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,var(--gold-soft),transparent)}
.scenes{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px}
.scene{display:flex;align-items:center;gap:12px;padding:12px 14px;text-align:left;transition:transform .15s,border-color .3s,box-shadow .3s}
.scene:active{transform:scale(.96)}
.orb{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;--mdc-icon-size:22px;color:#fff;
  box-shadow:0 6px 18px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.35)}
.scene-name{font-size:15px;font-weight:500;line-height:1.2}
.scene.active{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold),0 0 28px rgba(226,184,87,.25),0 12px 30px rgba(0,0,0,.35)}
.scene.active .scene-name{color:var(--gold)}
.scene.missing{opacity:.35}
.scene.pulse .orb{animation:pulse .7s ease-out}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(226,184,87,.75)}100%{box-shadow:0 0 0 24px rgba(226,184,87,0)}}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));grid-auto-rows:minmax(112px,1fr);
  gap:14px;min-height:0;overflow-y:auto;padding:2px}
.room{position:relative;overflow:hidden;padding:16px 18px;display:flex;flex-direction:column;justify-content:space-between;
  cursor:pointer;transition:transform .15s,border-color .3s;--glow:rgb(226,184,87)}
.room:active{transform:scale(.97)}
.glow{position:absolute;right:-50px;top:-50px;width:170px;height:170px;border-radius:50%;
  background:radial-gradient(circle,var(--glow),transparent 70%);opacity:0;transition:opacity .4s,background .4s;pointer-events:none}
.room.on .glow{opacity:.32}
.room.on{border-color:rgba(226,184,87,.55)}
.room-top{display:flex;justify-content:space-between;align-items:flex-start;position:relative}
.room-icon{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.06);
  --mdc-icon-size:22px;color:var(--muted);transition:all .3s}
.room.on .room-icon{background:rgba(226,184,87,.18);color:var(--gold)}
.room-toggle{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;border:1px solid rgba(255,255,255,.14);
  --mdc-icon-size:18px;color:var(--muted);transition:all .25s}
.room.on .room-toggle{background:var(--gold);border-color:var(--gold);color:#1a1405;box-shadow:0 0 16px rgba(226,184,87,.45)}
.room-name{font-size:17px;font-weight:600;position:relative;margin-top:8px}
.room-sub{font-size:13px;color:var(--muted);position:relative;margin-top:2px}
.room.on .room-sub{color:#e8d9b0}
.sheet-backdrop{position:fixed;inset:0;z-index:5;background:rgba(2,8,5,.62);display:flex;align-items:center;justify-content:center;
  opacity:0;pointer-events:none;transition:opacity .25s}
.sheet-backdrop.open{opacity:1;pointer-events:auto}
.sheet{width:min(760px,92vw);max-height:82vh;display:flex;flex-direction:column;border-radius:26px;
  background:linear-gradient(165deg,#14392b,#0a2018);border:1px solid var(--gold-soft);box-shadow:0 30px 80px rgba(0,0,0,.6);
  transform:translateY(16px) scale(.98);transition:transform .25s}
.open .sheet{transform:none}
.sheet-head{display:flex;justify-content:space-between;align-items:center;padding:22px 26px 10px}
.sheet-title{font-family:'Cormorant Garamond',Georgia,serif;font-size:36px}
.close{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--gold-soft);color:var(--gold)}
.sheet-body{overflow-y:auto;padding:8px 26px 26px;display:flex;flex-direction:column;gap:12px}
.light-row{display:flex;gap:16px;align-items:center;padding:14px 16px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07)}
.lt-toggle{flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:rgba(255,255,255,.07);
  color:var(--muted);--mdc-icon-size:26px;transition:all .25s}
.light-row.on .lt-toggle{background:var(--lc,var(--gold));color:#1a1405;box-shadow:0 0 18px var(--lc,rgba(226,184,87,.5))}
.light-row.unavailable{opacity:.4}
.lt-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}
.lt-head{display:flex;justify-content:space-between;gap:10px;font-size:15px;font-weight:500}
.lt-pct{color:var(--muted);font-size:13px}
.slider{position:relative;height:30px;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden;touch-action:none;cursor:pointer}
.fill{position:absolute;top:0;bottom:0;left:0;width:0;background:linear-gradient(90deg,rgba(226,184,87,.4),var(--lc,var(--gold)));
  border-radius:999px;transition:width .2s}
.slider.dragging .fill{transition:none}
.swatches{display:flex;gap:10px;flex-wrap:wrap}
.swatch{width:30px;height:30px;border-radius:50%;border:2px solid rgba(255,255,255,.25);box-shadow:0 2px 8px rgba(0,0,0,.4);transition:transform .15s}
.swatch:active{transform:scale(.88)}
.modes{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}
.mode-btn{padding:20px;border-radius:18px;border:1px solid var(--gold-soft);font-size:17px}
.mode-btn.active{background:var(--gold);color:#1a1405;border-color:var(--gold)}
.toast{position:fixed;left:50%;bottom:28px;transform:translate(-50%,30px);opacity:0;z-index:6;padding:12px 20px;border-radius:999px;
  background:#2a1212;border:1px solid rgba(255,120,120,.4);color:#ffd6d6;font-size:14px;transition:all .3s;pointer-events:none}
.toast.show{opacity:1;transform:translate(-50%,0)}
@media (max-width:899px){
  .wrap{padding:18px}
  .hero{flex-direction:column;align-items:flex-start}
  .hm{font-size:84px}
  .hero-right{flex-wrap:wrap}
  .climates{flex-wrap:wrap}
  .scenes{grid-template-columns:repeat(3,minmax(0,1fr))}
  .rooms{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:112px;overflow:visible}
}
@media (max-width:480px){
  .hero-right,.climates{flex-direction:column;width:100%}
  .weather,.clim{min-width:0}
  .scene{padding:10px;gap:8px}
  .orb{width:36px;height:36px}
  .scene-name{font-size:13px}
}
`;

const FP_HTML = `
<div class="bg"></div><canvas class="snow"></canvas>
<div class="wrap">
  <header class="hero">
    <div class="clock">
      <div class="greet"></div>
      <div class="time"><span class="hm"></span><span class="ampm"></span></div>
      <div class="date"></div>
    </div>
    <div class="hero-right">
      <div class="glass weather">
        <ha-icon class="w-icon" icon="mdi:weather-cloudy"></ha-icon>
        <div><div class="w-temp">--°</div><div class="w-cond"></div><div class="w-hilo"></div></div>
      </div>
      <div class="climates"></div>
    </div>
  </header>
  <div class="section-label">Scenes</div>
  <section class="scenes"></section>
  <div class="section-label">Rooms</div>
  <section class="rooms"></section>
</div>
<div class="sheet-backdrop">
  <div class="sheet">
    <div class="sheet-head"><div class="sheet-title"></div><button class="close"><ha-icon icon="mdi:close"></ha-icon></button></div>
    <div class="sheet-body"></div>
  </div>
</div>
<div class="toast"></div>
`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtT = (v) => (v == null || isNaN(v) ? '--' : (Math.round(v * 2) / 2).toFixed(Number.isInteger(Math.round(v * 2) / 2) ? 0 : 1));
const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

function greeting(d) {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md === 1224) return 'Merry Christmas Eve';
  if (md === 1225) return 'Merry Christmas';
  if (md === 1226) return 'Happy Boxing Day';
  if (md === 1231) return "Happy New Year's Eve";
  if (md === 101) return 'Happy New Year';
  const h = d.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function drawCrystal(ctx, f) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.rot);
  ctx.globalAlpha = f.a;
  ctx.strokeStyle = '#fff6dc';
  ctx.lineWidth = Math.max(0.8, f.r / 7);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.moveTo(0, 0); ctx.lineTo(0, -f.r);
    ctx.moveTo(0, -f.r * 0.55); ctx.lineTo(f.r * 0.24, -f.r * 0.78);
    ctx.moveTo(0, -f.r * 0.55); ctx.lineTo(-f.r * 0.24, -f.r * 0.78);
  }
  ctx.stroke();
  ctx.restore();
}

class FestivePanel extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign(
      { snow: 'auto', weather: null, climate: null, exclude: [], scenes: SCENES, floor_heat_placeholder: true },
      config || {}
    );
  }

  getCardSize() { return 12; }

  set hass(hass) {
    this._hass = hass;
    if (!this._root) this._init();
    this._update();
  }

  connectedCallback() { if (this._root) this._start(); }
  disconnectedCallback() { this._stop(); }

  // ------------------------------------------------------------ setup

  _init() {
    if (!this._config) this.setConfig({});
    if (!document.getElementById('fp-fonts')) {
      const l = document.createElement('link');
      l.id = 'fp-fonts';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&display=swap';
      document.head.appendChild(l);
    }
    this._root = this.attachShadow({ mode: 'open' });
    this._root.innerHTML = '<style>' + FP_CSS + '</style>' + FP_HTML;
    this.$ = (s) => this._root.querySelector(s);
    this._pending = {};
    this._climTimers = {};
    this._rooms = [];
    this._roomEls = {};
    this._climEls = {};
    this._buildScenes();
    this._buildClimate();
    this._loadRegistry();
    this._subscribeForecast();
    this.$('.sheet-backdrop').addEventListener('click', (e) => { if (e.target.classList.contains('sheet-backdrop')) this._closeSheet(); });
    this.$('.close').addEventListener('click', () => this._closeSheet());
    this._start();
  }

  _start() {
    this._stop();
    this._tickClock();
    this._clockTimer = setInterval(() => this._tickClock(), 1000);
    this._startSnow();
  }

  _stop() {
    clearInterval(this._clockTimer);
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
  }

  async _loadRegistry() {
    const h = this._hass;
    this._areaNames = {}; this._devArea = {}; this._entReg = {};
    try {
      const [areas, devs, ents] = await Promise.all([
        h.callWS({ type: 'config/area_registry/list' }),
        h.callWS({ type: 'config/device_registry/list' }),
        h.callWS({ type: 'config/entity_registry/list' }),
      ]);
      areas.forEach((a) => { this._areaNames[a.area_id] = a.name; });
      devs.forEach((d) => { this._devArea[d.id] = d.area_id; });
      ents.forEach((e) => { this._entReg[e.entity_id] = { area: e.area_id, dev: e.device_id, hidden: !!(e.hidden_by || e.disabled_by) }; });
    } catch (e) {
      // Non-admin users may not list registries; fall back to the lighter display registry.
      try {
        const [areas, disp] = await Promise.all([
          h.callWS({ type: 'config/area_registry/list' }),
          h.callWS({ type: 'config/entity_registry/list_for_display' }),
        ]);
        areas.forEach((a) => { this._areaNames[a.area_id] = a.name; });
        (disp.entities || []).forEach((e) => { this._entReg[e.ei] = { area: e.ai, dev: e.di, hidden: !!e.hb }; });
        const devs = await h.callWS({ type: 'config/device_registry/list' }).catch(() => []);
        devs.forEach((d) => { this._devArea[d.id] = d.area_id; });
      } catch (e2) { /* rooms fall back to "Accents" */ }
    }
    this._registryReady = true;
    this._buildRooms();
    this._update();
  }

  async _subscribeForecast() {
    const wid = this._weatherId();
    if (!wid || this._fcUnsub) return;
    try {
      this._fcUnsub = await this._hass.connection.subscribeMessage(
        (msg) => { this._forecast = msg.forecast; this._update(); },
        { type: 'weather/subscribe_forecast', forecast_type: 'daily', entity_id: wid }
      );
    } catch (e) { /* no daily forecast; show humidity instead */ }
  }

  _weatherId() {
    return this._config.weather || Object.keys(this._hass.states).find((i) => i.startsWith('weather.'));
  }

  // ------------------------------------------------------------ clock & snow

  _tickClock() {
    const now = new Date();
    const h = now.getHours();
    setText(this.$('.hm'), (h % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0'));
    setText(this.$('.ampm'), h >= 12 ? 'PM' : 'AM');
    setText(this.$('.date'), now.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' }));
    setText(this.$('.greet'), greeting(now));
  }

  _snowOn() {
    const m = this._config.snow;
    if (m === true || m === 'on' || m === 'always') return true;
    if (m === false || m === 'off') return false;
    const mo = new Date().getMonth();
    return mo === 11 || mo === 0;
  }

  _startSnow() {
    const cv = this.$('.snow');
    if (!this._snowOn()) { cv.style.display = 'none'; return; }
    cv.style.display = 'block';
    const ctx = cv.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const flakes = [];
    let W = 1, H = 1;
    const make = (anyY) => {
      const crystal = Math.random() < 0.12;
      const r = crystal ? 5 + Math.random() * 6 : 0.8 + Math.random() * 2.4;
      return {
        x: Math.random() * W, y: anyY ? Math.random() * H : -14, r, crystal,
        vy: 0.25 + r * 0.12 + Math.random() * 0.35,
        phase: Math.random() * 6.283, sway: 0.3 + Math.random() * 0.8,
        rot: Math.random() * 6.283, vr: (Math.random() - 0.5) * 0.012,
        a: crystal ? 0.5 + Math.random() * 0.35 : 0.3 + Math.random() * 0.55,
      };
    };
    const resize = () => {
      const r = this.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round(Math.min(150, Math.max(45, (W * H) / 14000)));
      while (flakes.length < target) flakes.push(make(true));
      flakes.length = target;
    };
    this._ro = new ResizeObserver(resize);
    this._ro.observe(this);
    resize();
    let last = performance.now();
    const draw = (t) => {
      this._raf = requestAnimationFrame(draw);
      const dt = Math.min(50, t - last) / 16.7;
      last = t;
      if (document.hidden) return;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fffaf0';
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += 0.012 * dt;
        f.x += Math.sin(f.phase) * f.sway * 0.5 * dt;
        f.rot += f.vr * dt;
        if (f.y > H + 14) Object.assign(f, make(false));
        if (f.x < -14) f.x = W + 14; else if (f.x > W + 14) f.x = -14;
        if (f.crystal) {
          drawCrystal(ctx, f);
        } else {
          ctx.globalAlpha = f.a;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, 6.283);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };
    this._raf = requestAnimationFrame(draw);
  }

  // ------------------------------------------------------------ builders

  _buildScenes() {
    const wrap = this.$('.scenes');
    wrap.innerHTML = '';
    this._sceneEls = {};
    for (const s of this._config.scenes) {
      const b = mk('button', 'scene glass',
        '<span class="orb" style="background:' + s.bg + '"><ha-icon icon="' + s.icon + '"></ha-icon></span>' +
        '<span class="scene-name">' + esc(s.name) + '</span>');
      b.addEventListener('click', () => {
        this._call('scene', 'turn_on', { entity_id: s.entity });
        b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
      });
      wrap.appendChild(b);
      this._sceneEls[s.entity] = b;
    }
  }

  _climateIds() {
    const c = this._config.climate;
    if (Array.isArray(c) && c.length) return c;
    return Object.keys(this._hass.states).filter((i) => i.startsWith('climate.')).sort();
  }

  _buildClimate() {
    const wrap = this.$('.climates');
    wrap.innerHTML = '';
    this._climEls = {};
    const ids = this._climateIds();
    this._climSig = ids.join(',');
    for (const id of ids) {
      const c = mk('div', 'glass clim',
        '<div class="label"></div>' +
        '<div class="clim-row"><button class="step minus"><ha-icon icon="mdi:minus"></ha-icon></button>' +
        '<div class="clim-target"></div><button class="step plus"><ha-icon icon="mdi:plus"></ha-icon></button></div>' +
        '<div class="clim-sub"><span class="clim-cur"></span><button class="clim-mode"></button></div>');
      c.querySelector('.minus').addEventListener('click', () => this._nudge(id, -1));
      c.querySelector('.plus').addEventListener('click', () => this._nudge(id, 1));
      c.querySelector('.clim-mode').addEventListener('click', () => this._openModeSheet(id));
      wrap.appendChild(c);
      this._climEls[id] = c;
    }
    const hasFloor = ids.some((i) => /nuheat|floor/i.test(i + ' ' + (this._hass.states[i]?.attributes.friendly_name || '')));
    if (this._config.floor_heat_placeholder && !hasFloor) {
      wrap.appendChild(mk('div', 'glass clim placeholder',
        '<div class="label">Floor heat</div><div class="clim-row"><ha-icon icon="mdi:heating-coil"></ha-icon></div>' +
        '<div class="clim-sub">Connect Nuheat in HA</div>'));
    }
  }

  _computeRooms() {
    const h = this._hass;
    const rooms = {};
    for (const id of Object.keys(h.states)) {
      if (!id.startsWith('light.') || this._config.exclude.includes(id)) continue;
      const st = h.states[id];
      if (Array.isArray(st.attributes.entity_id)) continue; // groups and Hue rooms
      const r = this._entReg[id] || {};
      if (r.hidden) continue;
      const name = this._areaNames[r.area || this._devArea[r.dev]] || 'Accents';
      (rooms[name] = rooms[name] || []).push(id);
    }
    const rank = (n) => (n === 'Accents' ? 999 : ROOM_ORDER.indexOf(n) + 1 || 500);
    return Object.keys(rooms)
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
      .map((n) => ({ name: n, lights: rooms[n].sort((x, y) => this._lightName(x, n).localeCompare(this._lightName(y, n))) }));
  }

  _lightName(id, room) {
    const full = this._hass.states[id]?.attributes.friendly_name || id;
    if (room && full.toLowerCase().startsWith(room.toLowerCase() + ' ')) {
      const rest = full.slice(room.length + 1).trim();
      if (rest) return rest;
    }
    return full;
  }

  _buildRooms() {
    this._rooms = this._computeRooms();
    this._roomSig = this._rooms.map((r) => r.name + ':' + r.lights.join(',')).join('|');
    const wrap = this.$('.rooms');
    wrap.innerHTML = '';
    this._roomEls = {};
    for (const room of this._rooms) {
      const c = mk('div', 'room glass',
        '<div class="glow"></div>' +
        '<div class="room-top"><span class="room-icon"><ha-icon icon="' + (ROOM_ICONS[room.name] || 'mdi:lightbulb-group-outline') + '"></ha-icon></span>' +
        '<button class="room-toggle" aria-label="Toggle room"><ha-icon icon="mdi:power"></ha-icon></button></div>' +
        '<div><div class="room-name">' + esc(room.name) + '</div><div class="room-sub"></div></div>');
      c.addEventListener('click', (e) => { if (!e.target.closest('.room-toggle')) this._openRoom(room.name); });
      c.querySelector('.room-toggle').addEventListener('click', () => this._toggleRoom(room));
      wrap.appendChild(c);
      this._roomEls[room.name] = c;
    }
  }

  // ------------------------------------------------------------ updates

  _update() {
    if (!this._root || !this._hass) return;
    const h = this._hass;

    if (this._registryReady) {
      const rooms = this._computeRooms();
      const sig = rooms.map((r) => r.name + ':' + r.lights.join(',')).join('|');
      if (sig !== this._roomSig) this._buildRooms();
    }
    if (this._climateIds().join(',') !== this._climSig) this._buildClimate();

    // Scenes: the most recently activated one (within 6 h) gets the gold ring.
    let best = null, bestT = 0;
    for (const s of this._config.scenes) {
      const st = h.states[s.entity];
      this._sceneEls[s.entity]?.classList.toggle('missing', !st);
      const t = st ? Date.parse(st.state) : NaN;
      if (!isNaN(t) && t > bestT) { bestT = t; best = s.entity; }
    }
    if (Date.now() - bestT > 6 * 3600e3) best = null;
    for (const [id, b] of Object.entries(this._sceneEls)) b.classList.toggle('active', id === best);

    // Rooms
    for (const room of this._rooms) {
      const c = this._roomEls[room.name];
      if (!c) continue;
      const sts = room.lights.map((i) => h.states[i]).filter(Boolean);
      const avail = sts.filter((s) => s.state !== 'unavailable');
      const on = avail.filter((s) => s.state === 'on');
      c.classList.toggle('on', on.length > 0);
      setText(c.querySelector('.room-sub'),
        avail.length === 0 ? 'Unavailable'
          : on.length === 0 ? (avail.length === 1 ? 'Off' : 'All off')
          : on.length === avail.length ? (avail.length === 1 ? 'On' : 'All on')
          : on.length + ' of ' + avail.length + ' on');
      const colored = on.find((s) => s.attributes.rgb_color && s.attributes.color_mode && s.attributes.color_mode !== 'color_temp');
      c.style.setProperty('--glow', 'rgb(' + (colored ? colored.attributes.rgb_color : [226, 184, 87]).join(',') + ')');
    }

    // Climate
    for (const [id, c] of Object.entries(this._climEls)) {
      const st = h.states[id];
      if (!st) continue;
      const a = st.attributes;
      const unavailable = st.state === 'unavailable';
      const off = st.state === 'off' || unavailable;
      const dual = a.temperature == null && a.target_temp_low != null;
      const p = this._pending[id];
      let txt;
      if (unavailable) txt = '—';
      else if (off) txt = a.current_temperature != null ? fmtT(a.current_temperature) + '°' : 'Off';
      else if (dual) txt = fmtT(p ? p.low : a.target_temp_low) + '–' + fmtT(p ? p.high : a.target_temp_high) + '°';
      else txt = fmtT(p ? p.t : a.temperature) + '°';
      setText(c.querySelector('.label'), a.friendly_name || id);
      setText(c.querySelector('.clim-target'), txt);
      setText(c.querySelector('.clim-cur'), off ? (unavailable ? 'Unavailable' : 'Inside now') : a.current_temperature != null ? 'Inside ' + fmtT(a.current_temperature) + '°' : '');
      setText(c.querySelector('.clim-mode'), MODE_LABEL[st.state] || st.state);
      c.classList.toggle('heat', st.state === 'heat' || a.hvac_action === 'heating');
      c.classList.toggle('cool', st.state === 'cool' || a.hvac_action === 'cooling');
      c.querySelectorAll('.step').forEach((b) => { b.disabled = off; });
    }

    // Weather
    const wid = this._weatherId();
    const w = wid && h.states[wid];
    if (w) {
      this.$('.w-icon').setAttribute('icon', WEATHER_ICON[w.state] || 'mdi:weather-cloudy');
      setText(this.$('.w-temp'), w.attributes.temperature != null ? Math.round(w.attributes.temperature) + '°' : '--°');
      setText(this.$('.w-cond'), (w.state || '').replace('partlycloudy', 'partly cloudy').replace('clear-night', 'clear').replace(/-/g, ' '));
      const f = this._forecast && this._forecast[0];
      let hilo = '';
      if (f && f.temperature != null && f.templow != null) hilo = 'H ' + Math.round(f.temperature) + '°   L ' + Math.round(f.templow) + '°';
      else if (f && f.templow != null) hilo = 'Low ' + Math.round(f.templow) + '°';
      else if (w.attributes.humidity != null) hilo = 'Humidity ' + Math.round(w.attributes.humidity) + '%';
      setText(this.$('.w-hilo'), hilo);
    }
    if (wid && !this._fcUnsub) this._subscribeForecast();

    if (this._sheet && this._sheet.type === 'room') this._renderRoomSheet(false);
    if (this._sheet && this._sheet.type === 'mode') this._renderModeSheet(false);
  }

  // ------------------------------------------------------------ actions

  _call(domain, service, data) {
    return this._hass.callService(domain, service, data).catch((e) => this._toast((e && e.message) || 'Something went wrong'));
  }

  _toast(msg) {
    const t = this.$('.toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
  }

  _toggleRoom(room) {
    const h = this._hass;
    const avail = room.lights.filter((i) => h.states[i] && h.states[i].state !== 'unavailable');
    if (!avail.length) return;
    const anyOn = avail.some((i) => h.states[i].state === 'on');
    this._call('light', anyOn ? 'turn_off' : 'turn_on', { entity_id: avail });
  }

  _nudge(id, dir) {
    const st = this._hass.states[id];
    if (!st) return;
    const a = st.attributes;
    const step = a.target_temp_step || 0.5;
    const dual = a.temperature == null && a.target_temp_low != null;
    const p = this._pending[id] || (dual ? { low: a.target_temp_low, high: a.target_temp_high } : { t: a.temperature });
    const clamp = (v) => Math.min(a.max_temp ?? 35, Math.max(a.min_temp ?? 5, Math.round(v / step) * step));
    if (dual) { p.low = clamp(p.low + dir * step); p.high = clamp(p.high + dir * step); }
    else { if (p.t == null) return; p.t = clamp(p.t + dir * step); }
    this._pending[id] = p;
    this._update();
    clearTimeout(this._climTimers[id]);
    this._climTimers[id] = setTimeout(() => {
      const data = dual ? { entity_id: id, target_temp_low: p.low, target_temp_high: p.high } : { entity_id: id, temperature: p.t };
      this._call('climate', 'set_temperature', data).finally(() => {
        setTimeout(() => { delete this._pending[id]; this._update(); }, 1500);
      });
    }, 900);
  }

  // ------------------------------------------------------------ sheets

  _openSheet(title) {
    setText(this.$('.sheet-title'), title);
    this.$('.sheet-backdrop').classList.add('open');
  }

  _closeSheet() {
    this.$('.sheet-backdrop').classList.remove('open');
    this._sheet = null;
  }

  _openRoom(name) {
    this._sheet = { type: 'room', name };
    this._renderRoomSheet(true);
    this._openSheet(name);
  }

  _renderRoomSheet(build) {
    const room = this._rooms.find((r) => r.name === this._sheet.name);
    if (!room) { this._closeSheet(); return; }
    const h = this._hass;
    const body = this.$('.sheet-body');
    if (build || !this._rowEls) {
      body.innerHTML = '';
      this._rowEls = {};
      for (const id of room.lights) {
        const st = h.states[id];
        const modes = (st && st.attributes.supported_color_modes) || [];
        const dimmable = modes.some((m) => m !== 'onoff');
        const color = modes.some((m) => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(m));
        const temp = color || modes.includes('color_temp');
        const row = mk('div', 'light-row',
          '<button class="lt-toggle"><ha-icon icon="mdi:lightbulb"></ha-icon></button>' +
          '<div class="lt-main"><div class="lt-head"><span class="lt-name"></span><span class="lt-pct"></span></div>' +
          (dimmable ? '<div class="slider"><div class="fill"></div></div>' : '') +
          (temp ? '<div class="swatches"></div>' : '') + '</div>');
        if (temp) {
          const sw = row.querySelector('.swatches');
          for (const s of SWATCHES) {
            if (s.hs && !color) continue;
            const b = mk('button', 'swatch');
            b.style.background = s.css;
            b.title = s.name;
            b.addEventListener('click', () => this._call('light', 'turn_on',
              s.hs ? { entity_id: id, hs_color: s.hs } : { entity_id: id, color_temp_kelvin: s.kelvin }));
            sw.appendChild(b);
          }
        }
        row.querySelector('.lt-toggle').addEventListener('click', () => this._call('light', 'toggle', { entity_id: id }));
        if (dimmable) this._bindSlider(row.querySelector('.slider'), id);
        body.appendChild(row);
        this._rowEls[id] = row;
      }
    }
    for (const id of room.lights) {
      const row = this._rowEls[id];
      const st = h.states[id];
      if (!row || !st) continue;
      const on = st.state === 'on';
      const pct = on ? Math.max(1, Math.round(((st.attributes.brightness ?? 255) / 255) * 100)) : 0;
      row.classList.toggle('on', on);
      row.classList.toggle('unavailable', st.state === 'unavailable');
      const rgb = on && st.attributes.rgb_color && st.attributes.color_mode !== 'color_temp' ? st.attributes.rgb_color : null;
      if (rgb) row.style.setProperty('--lc', 'rgb(' + rgb.join(',') + ')'); else row.style.removeProperty('--lc');
      setText(row.querySelector('.lt-name'), this._lightName(id, room.name));
      const sl = row.querySelector('.slider');
      const holding = sl && (sl.classList.contains('dragging') || (sl._holdUntil && Date.now() < sl._holdUntil));
      if (!holding) {
        setText(row.querySelector('.lt-pct'), st.state === 'unavailable' ? 'Unavailable' : on ? (sl ? pct + '%' : 'On') : 'Off');
        if (sl) sl.querySelector('.fill').style.width = pct + '%';
      }
    }
  }

  _bindSlider(sl, id) {
    const pctAt = (e) => {
      const r = sl.getBoundingClientRect();
      return Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
    };
    const show = (p) => {
      sl.querySelector('.fill').style.width = p + '%';
      setText(sl.closest('.light-row').querySelector('.lt-pct'), p ? p + '%' : 'Off');
    };
    sl.addEventListener('pointerdown', (e) => {
      sl.setPointerCapture(e.pointerId);
      sl.classList.add('dragging');
      sl._p = pctAt(e);
      show(sl._p);
    });
    sl.addEventListener('pointermove', (e) => {
      if (!sl.classList.contains('dragging')) return;
      sl._p = pctAt(e);
      show(sl._p);
    });
    const end = () => {
      if (!sl.classList.contains('dragging')) return;
      sl.classList.remove('dragging');
      sl._holdUntil = Date.now() + 1500;
      if (sl._p <= 0) this._call('light', 'turn_off', { entity_id: id });
      else this._call('light', 'turn_on', { entity_id: id, brightness_pct: sl._p });
    };
    sl.addEventListener('pointerup', end);
    sl.addEventListener('pointercancel', end);
  }

  _openModeSheet(id) {
    const st = this._hass.states[id];
    if (!st || !(st.attributes.hvac_modes || []).length) return;
    this._sheet = { type: 'mode', id };
    this._renderModeSheet(true);
    this._openSheet(st.attributes.friendly_name || id);
  }

  _renderModeSheet(build) {
    const st = this._hass.states[this._sheet.id];
    if (!st) { this._closeSheet(); return; }
    const body = this.$('.sheet-body');
    if (build) {
      body.innerHTML = '<div class="modes"></div>';
      const wrap = body.querySelector('.modes');
      for (const m of st.attributes.hvac_modes) {
        const b = mk('button', 'mode-btn', esc(MODE_LABEL[m] || m));
        b.dataset.mode = m;
        b.addEventListener('click', () => {
          this._call('climate', 'set_hvac_mode', { entity_id: this._sheet.id, hvac_mode: m });
          setTimeout(() => this._closeSheet(), 250);
        });
        wrap.appendChild(b);
      }
    }
    body.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === st.state));
  }
}

if (!customElements.get('festive-panel')) customElements.define('festive-panel', FestivePanel);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'festive-panel')) {
  window.customCards.push({ type: 'festive-panel', name: 'Festive Panel', description: 'Premium wall dashboard with falling snow' });
}
console.info('%c FESTIVE-PANEL %c ' + FP_VERSION + ' ', 'background:#e2b857;color:#0a1f16;font-weight:700', 'background:#0a1f16;color:#e2b857');
