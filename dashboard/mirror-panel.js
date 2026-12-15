/*
 * Mirror Panel: a display-only Home Assistant card for the two screens behind the
 * one-way mirrors in the ensuite. Black background, bright text, schedule in colour,
 * and the rest of the screen left black so the mirror still works as a mirror.
 *
 *   type: custom:mirror-panel
 *   layout: strip            # strip = everything in a column on the left (His)
 *                            # bands = clock/greeting/weather on top, schedule along the bottom (Hers)
 *   look: his                # his = modern sans, cool white; hers = elegant serif, warm white
 *   name: Ali                # used in the greeting; leave out for a plain "Good morning"
 *   reminder: Make money     # optional gold line under the greeting
 *   schedule: list           # list = Google "Schedule" list; day = Google "Day" page (hour grid, His only).
 *                            # day = one column on the left: clock, small weather + 3-day forecast, reminder,
 *                            # then the day by the hour in plain dark boxes (no greeting)
 *   calendars:               # Google calendars added to Home Assistant (any calendar.* works)
 *     - calendar.ali
 *   weather: weather.toronto_forecast
 *   temperature: sensor.toronto_temperature
 *   high: sensor.toronto_high_temperature
 *   low: sensor.toronto_low_temperature
 *   styler_url: ''           # optional web page shown in a box (the Styler app, e.g. ...?mode=mirror)
 *   styler_shuffle: input_button.styler_shuffle         # pressing it shuffles the Styler outfit
 *   styler_next: input_button.styler_next_category      # pressing it moves to the next category
 *   styler_visible: input_boolean.styler_visible        # off = Styler box fades away
 *   brightness: input_number.mirror_brightness   # shows "Brightness 45%" for a moment when it changes
 *   screen_switch: input_boolean.mirror_his_screen   # off = this dashboard goes fully black
 *   kiosk: true              # hide HA's top bar and sidebar (add ?kiosk=off to the address to undo)
 */
const MP_VERSION = '1.6.1';

const MP_DEFAULTS = {
  layout: 'strip',
  look: 'his',
  name: '',
  reminder: '',
  calendars: [],
  weather: 'weather.toronto_forecast',
  temperature: 'sensor.toronto_temperature',
  high: 'sensor.toronto_high_temperature',
  low: 'sensor.toronto_low_temperature',
  styler_url: '',
  styler_shuffle: 'input_button.styler_shuffle',
  styler_next: 'input_button.styler_next_category',
  styler_visible: 'input_boolean.styler_visible',
  screen_switch: '',
  schedule: 'list',
  brightness: 'input_number.mirror_brightness',
  kiosk: true,
};

// Bright colours that read well through a one-way mirror, close to Google Calendar's own.
const MP_COLOURS = ['#4F9BFF', '#33B679', '#F4511E', '#B26CE0', '#F6BF26', '#E67C73', '#3FC7D9'];

const MP_LOOKS = {
  his: { ink: '#F2F5F7', dim: '#C9D1D8', stroke: 2, head: "'Space Grotesk', sans-serif", body: "'Inter', sans-serif",
    fonts: 'family=Space+Grotesk:wght@300;500&family=Inter:wght@400;500' },
  hers: { ink: '#FFF4EA', dim: '#B8A99B', stroke: 1.4, head: "'Cormorant Garamond', serif", body: "'Inter', sans-serif",
    fonts: 'family=Cormorant+Garamond:wght@400;500&family=Inter:wght@400;500' },
};

const MP_CONDITIONS = {
  'clear-night': 'Clear', cloudy: 'Cloudy', exceptional: 'Unusual weather', fog: 'Fog', hail: 'Hail',
  lightning: 'Thunder', 'lightning-rainy': 'Thunderstorms', partlycloudy: 'Partly cloudy', pouring: 'Heavy rain',
  rainy: 'Rain', snowy: 'Snow', 'snowy-rainy': 'Sleet', sunny: 'Sunny', windy: 'Windy', 'windy-variant': 'Windy',
};

function mpIcon(cond, colour, stroke) {
  const cloud = 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 2A3 3 0 0 0 7 18z';
  const p = {
    sunny: '<circle cx="12" cy="12" r="4.5"/><path class="rays" d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    'clear-night': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    partlycloudy: '<path d="M8 4.5a4 4 0 0 1 6.5 2.3"/><path class="cl" d="M8 20h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.5A2.8 2.8 0 0 0 8 20z"/>',
    rainy: `<path class="cl" d="${cloud}" transform="translate(0 -3)"/><path class="drop" d="M9 18l-1 3"/><path class="drop d2" d="M13 18l-1 3"/><path class="drop d3" d="M17 18l-1 3"/>`,
    pouring: `<path class="cl" d="${cloud}" transform="translate(0 -3)"/><path class="drop" d="M8 17l-1.5 4.5"/><path class="drop d2" d="M12 17l-1.5 4.5"/><path class="drop d3" d="M16 17l-1.5 4.5"/>`,
    snowy: `<path class="cl" d="${cloud}" transform="translate(0 -3)"/><path class="flake" d="M9 19.5h.01"/><path class="flake d2" d="M13 21h.01"/><path class="flake d3" d="M17 19.5h.01"/>`,
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    lightning: `<path d="${cloud}" transform="translate(0 -3)"/><path d="M12 15l-2 4h4l-2 4"/>`,
  };
  p['lightning-rainy'] = p.lightning; p['snowy-rainy'] = p.snowy; p.hail = p.snowy;
  const d = p[cond] || `<path class="cl" d="${cloud}"/>`;
  return `<svg class="anim" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="${stroke || 1.4}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
}

const mpEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class MirrorPanel extends HTMLElement {
  setConfig(config) {
    const c = Object.assign({}, MP_DEFAULTS, config || {});
    if (typeof c.calendars === 'string') c.calendars = [c.calendars];
    c.layout = c.layout === 'bands' ? 'bands' : 'strip';
    c.schedule = c.layout === 'strip' && c.schedule === 'day' ? 'day' : 'list';
    c.look = MP_LOOKS[c.look] ? c.look : 'his';
    this._config = c;
    this._events = null;
    if (this._root) this._render();
  }

  set hass(hass) {
    const ids = (this._config.calendars || []).map((x) => (typeof x === 'string' ? x : x.entity));
    const have = ids.filter((id) => hass.states[id]).join();
    const first = !this._hass || have !== this._calHave;
    this._calHave = have;
    this._hass = hass;
    if (!this._root) return;
    if (first) this._loadEvents();
    this._weather();
    this._forecast();
    this._relayStyler();
    const sw = this._config.screen_switch && hass.states[this._config.screen_switch];
    const bo = this.$('.blackout');
    if (bo) bo.classList.toggle('on', !!sw && sw.state === 'off');
    this._brightness();
  }

  // Pico brightness: show the level for a moment whenever it changes.
  _brightness() {
    const c = this._config, st = c.brightness && this._hass.states[c.brightness];
    if (!st) return;
    const v = Math.round(parseFloat(st.state));
    if (isNaN(v)) return;
    const was = this._brightSeen;
    this._brightSeen = v;
    if (was === undefined || was === v) return;
    const box = this.$('.bright');
    if (!box) return;
    box.querySelector('.bp').textContent = `${v}%`;
    box.querySelector('.bbar i').style.width = `${Math.max(0, Math.min(100, v))}%`;
    box.classList.add('on');
    clearTimeout(this._brightT);
    this._brightT = setTimeout(() => box.classList.remove('on'), 2500);
  }

  // Pico / Home Assistant buttons -> the Styler app inside the box.
  _relayStyler() {
    const c = this._config, h = this._hass;
    if (!c.styler_url || !h) return;
    const vis = c.styler_visible && h.states[c.styler_visible];
    const wrap = this.$('.styler-wrap');
    if (wrap) wrap.classList.toggle('hidden', !!vis && vis.state === 'off');
    const seen = this._stylerSeen || (this._stylerSeen = {});
    [['styler_shuffle', { action: 'shuffle' }], ['styler_next', { action: 'occasion', value: 'next' }]].forEach(([k, msg]) => {
      const st = c[k] && h.states[c[k]];
      if (!st) return;
      if (seen[k] !== undefined && seen[k] !== st.state) this._stylerSend(msg);
      seen[k] = st.state;
    });
  }

  _stylerSend(msg) {
    const f = this.$('.styler iframe');
    if (f && f.contentWindow) f.contentWindow.postMessage(Object.assign({ type: 'styler' }, msg), '*');
  }

  getCardSize() { return 12; }

  connectedCallback() {
    if (!this._root) {
      this._root = this.attachShadow({ mode: 'open' });
      this._render();
    }
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this);
    window.addEventListener('resize', this._fitBound = () => this._fit());
    this._tick();
    this._clockT = setInterval(() => this._tick(), 1000);
    this._calT = setInterval(() => this._loadEvents(), 5 * 60 * 1000);
    if (this._hass) { this._loadEvents(); this._weather(); this._forecast(); }
    this._kiosk(true);
    window.addEventListener('message', this._msgBound = (e) => {
      const f = this.$('.styler iframe');
      if (!f || e.source !== f.contentWindow || !e.data || e.data.type !== 'styler') return;
      if (e.data.occasion) this.$('.styler-cap').textContent = e.data.occasion;
    });
  }

  disconnectedCallback() {
    if (this._msgBound) window.removeEventListener('message', this._msgBound);
    if (this._fcUnsub) { this._fcUnsub.then((u) => u && u()).catch(() => {}); this._fcUnsub = null; }
    this._kiosk(false);
    clearInterval(this._clockT); clearInterval(this._calT);
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._fitBound) window.removeEventListener('resize', this._fitBound);
  }

  $(sel) { return this._root.querySelector(sel); }

  // ------------------------------------------------------------ layout

  _render() {
    const c = this._config, L = MP_LOOKS[c.look];
    const reminder = c.reminder ? `<div class="reminder"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg><span>${mpEsc(c.reminder)}</span></div>` : '';
    const styler = c.styler_url ? `<div class="styler-wrap"><div class="styler-cap"></div><div class="styler"><iframe src="${mpEsc(c.styler_url)}" title="Styler"></iframe></div></div>` : '';
    const clock = '<div class="clock"><div class="time"><span class="hm"></span><span class="ap"></span></div><div class="date"></div></div>';
    const weather = '<div class="weather"><div class="now"><span class="wi"></span><span class="temp">--</span></div><div class="wtext"></div></div>';
    const greet = '<div class="greet"></div>';
    const bright = `<div class="bright"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg><div class="bp"></div><div class="bbar"><i></i></div></div>`;
    const body = (c.layout === 'strip' && c.schedule === 'day'
      ? `<div class="strip dayl"><div class="dtop">${clock}<div class="wmini"><div class="now"><span class="wi"></span><span class="temp">--</span></div><div class="fc"></div></div></div>${reminder}<div class="dall"></div><div class="events dgrid"></div></div>`
      : c.layout === 'strip'
      ? `<div class="strip">${clock}${weather}${greet}${reminder}<div class="events"></div>${styler}</div>`
      : `<div class="top">${clock}<div class="mid">${greet}${reminder}</div>${weather}</div>
         <div class="bottom"><div class="events"></div>${styler}</div>`) + bright;

    this._root.innerHTML = `
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${L.fonts}&display=swap">
<style>
:host{display:block;position:relative;width:100%;height:100vh;background:#000;overflow:hidden;cursor:none}
.stage{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;background:#000;color:${L.ink};font-family:${L.body};-webkit-font-smoothing:antialiased}
.blackout{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .8s ease;z-index:10}
.blackout.on{opacity:1}
.hm{font-family:${L.head};font-weight:300;line-height:1;letter-spacing:-0.02em}
.ap{font-size:24px;color:${L.dim};margin-left:8px}
.date{font-size:24px;color:${L.dim};margin-top:8px}
.now{display:flex;align-items:center;gap:14px}
.wi svg{width:44px;height:44px;display:block}
.temp{font-family:${L.head};font-size:64px;font-weight:300;line-height:1}
.wtext{font-size:22px;color:${L.dim};margin-top:6px}
.greet{font-family:${L.head};font-size:34px}
.reminder{display:flex;align-items:center;gap:12px;font-size:22px;color:#F6BF26}
.reminder svg{width:22px;height:22px;flex:none}
.styler{border-radius:14px;overflow:hidden;background:#000}
.styler-wrap{display:flex;flex-direction:column;gap:8px;transition:opacity 1.2s ease}
.styler-wrap.hidden{opacity:0}
.styler-cap{font-size:18px;color:${L.dim};letter-spacing:.08em;text-transform:uppercase;min-height:22px}
.styler iframe{border:0;width:100%;height:100%;display:block;background:#000}
.empty{color:${L.dim};font-size:22px}
.dot{width:12px;height:12px;border-radius:6px;flex:none}
/* Calm motion: things fade in, nothing jumps */
@keyframes mpIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.strip>*,.top>*,.bottom>*{animation:mpIn 1.4s cubic-bezier(.2,.7,.2,1) both}
.strip>*:nth-child(2),.top>*:nth-child(2),.bottom>*:nth-child(2){animation-delay:.25s}
.strip>*:nth-child(3),.top>*:nth-child(3){animation-delay:.5s}
.strip>*:nth-child(4){animation-delay:.75s}
.strip>*:nth-child(5){animation-delay:1s}
.strip>*:nth-child(6){animation-delay:1.25s}
.bottom>*:nth-child(1){animation-delay:.75s}
.hm{transition:opacity .5s ease}
.hm.fade{opacity:0}
@keyframes mpRain{0%{transform:translate(0,-2px);opacity:0}30%{opacity:1}100%{transform:translate(-1px,3px);opacity:0}}
@keyframes mpSnow{0%{transform:translate(0,-2px);opacity:0}30%{opacity:1}100%{transform:translate(1px,3px);opacity:0}}
@keyframes mpSpin{to{transform:rotate(360deg)}}
@keyframes mpDrift{from{transform:translateX(-0.6px)}to{transform:translateX(0.6px)}}
.anim .drop{animation:mpRain 1.6s linear infinite}
.anim .flake{animation:mpSnow 3.2s ease-in-out infinite}
.anim .d2{animation-delay:.5s}.anim .d3{animation-delay:1s}
.anim .rays{transform-origin:12px 12px;animation:mpSpin 40s linear infinite}
.anim .cl{animation:mpDrift 5s ease-in-out infinite alternate}
.fadeout{-webkit-mask-image:linear-gradient(to bottom,#000 65%,transparent);mask-image:linear-gradient(to bottom,#000 65%,transparent)}
/* Google Calendar "Schedule" style rows */
.strip .events>*{flex:none}
.gev{display:grid;grid-template-columns:16px 1fr;column-gap:16px;align-items:start}
.gev .gdot{width:14px;height:14px;border-radius:7px;margin-top:7px}
.gev .gt{font-size:20px;color:${L.dim};line-height:1.3}
.gev .gn{font-size:24px;color:${L.ink};line-height:1.25;font-weight:500;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gev .gin{color:#8AB4F8}
.gpill{border-radius:8px;padding:6px 12px;font-size:21px;font-weight:500;color:#000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gnow{position:relative;height:2px;background:#EA4335;margin:2px 0 2px 5px}
.gnow::before{content:'';position:absolute;left:-6px;top:-5px;width:12px;height:12px;border-radius:6px;background:#EA4335}
/* His: side strip */
.strip{position:absolute;left:0;top:0;bottom:0;width:520px;box-sizing:border-box;padding:40px 40px 36px;display:flex;flex-direction:column;gap:18px}
.strip .hm{font-size:84px}
.strip .temp{font-size:56px}
.strip .wi svg{width:40px;height:40px}
.strip .greet{font-size:32px;margin-top:8px}
.strip .rule{height:1px;background:#2a2a2a;flex:none}
.strip .events{display:flex;flex-direction:column;gap:14px;min-height:0;overflow:hidden;margin-top:6px;flex:1 1 auto}
.strip .ev{display:flex;align-items:baseline;gap:14px;font-size:22px;line-height:1.25}
.strip .ev .dot{align-self:flex-start;margin-top:7px}
.strip .ev.now{font-size:26px;font-weight:500}
.strip .more{font-size:20px;color:${L.dim};padding-left:26px}
.strip .ev .t{color:${L.dim};width:108px;flex:none}
.strip .ev .n{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.strip .styler-wrap{flex:1 1 auto;min-height:140px}
.strip .styler{flex:1 1 auto}
/* Hers: top and bottom bands */
.top{position:absolute;left:56px;right:56px;top:44px;display:flex;justify-content:space-between;align-items:flex-start;gap:32px}
.top .hm{font-size:96px}
.top .mid{text-align:center;padding-top:20px;display:flex;flex-direction:column;align-items:center;gap:12px;flex:1}
.top .greet{font-size:38px}
.top .weather{text-align:right}
.top .now{justify-content:flex-end}
.bottom{position:absolute;left:56px;right:56px;bottom:44px;display:flex;gap:28px;align-items:flex-end}
.bottom .events{flex:1;display:flex;gap:28px;min-width:0}
.bottom .ev{flex:0 1 calc((100% - 84px) / 4);min-width:0;border-top:4px solid;padding-top:12px}
.bottom .ev .t{color:${L.dim};font-size:20px}
.bottom .ev .n{font-size:26px;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bottom .styler-wrap{width:400px;flex:none}
.bottom .styler{height:300px}
/* Brightness pop-up */
.bright{position:absolute;top:50%;left:${c.layout === 'strip' ? '280px' : '50%'};transform:translate(-50%,-50%) scale(.96);display:flex;flex-direction:column;align-items:center;gap:14px;padding:28px 44px;border-radius:24px;background:#111;opacity:0;transition:opacity .4s ease,transform .4s ease;z-index:5;color:${L.ink}}
.bright.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
.bright svg{width:44px;height:44px}
.bright .bp{font-family:${L.head};font-size:64px;font-weight:300;line-height:1}
.bright .bbar{width:220px;height:8px;border-radius:4px;background:#333;overflow:hidden}
.bright .bbar i{display:block;height:100%;background:${L.ink};border-radius:4px;transition:width .3s ease}
/* His: Google Calendar "Day" page, all in one column on the left */
.strip.dayl{width:560px;padding:36px 40px 26px;gap:14px}
.dayl .dtop{display:flex;justify-content:space-between;align-items:flex-start;flex:none}
.dayl .hm{font-size:76px}
.dayl .date{font-size:22px}
.wmini{display:flex;flex-direction:column;align-items:flex-end;gap:10px;padding-top:6px}
.wmini .wi svg{width:30px;height:30px}
.wmini .temp{font-size:36px}
.wmini .now{gap:10px}
.fc{display:flex;gap:16px}
.fc .fd{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:13px;color:${L.dim}}
.fc .fd svg{width:20px;height:20px}
.fc .fd b{font-weight:500;color:${L.ink}}
.dayl .reminder{flex:none}
.dall{display:flex;flex-direction:column;gap:3px;padding-left:56px;flex:none}
.dall:empty{display:none}
.dall .gpill,.dev{background:#161616;border:1px solid #3a3a3a;color:#fff}
.dall .gpill{font-size:16px;padding:3px 10px;border-radius:5px;font-weight:500}
.dgrid{position:relative;flex:1 1 auto;min-height:0}
.dhr{position:absolute;left:56px;right:0;height:0;border-top:1px solid #2a2a2a}
.dhl{position:absolute;left:0;width:48px;text-align:right;font-size:12px;color:${L.dim};transform:translateY(-50%)}
.dev{position:absolute;box-sizing:border-box;border-radius:5px;padding:1px 8px;overflow:hidden;font-size:15px;line-height:1.25}
.dev b{font-weight:500}
.dev .dt{color:${L.dim}}
.dev.one{white-space:nowrap;text-overflow:ellipsis;display:flex;align-items:center}
.dev.now{border-color:#8a8a8a}
.dev.past{opacity:.45}
.dnow{position:absolute;left:52px;right:0;height:2px;background:#EA4335;z-index:2}
.dnow::before{content:'';position:absolute;left:-6px;top:-5px;width:12px;height:12px;border-radius:6px;background:#EA4335}
</style>
<div class="stage">${body}</div><div class="blackout"></div>`;
    this._tick();
    this._weather();
    this._drawForecast();
    this._drawEvents();
    this._fit();
  }

  // Keep the 1280x720 design and scale it to fill the screen (27" 16:9 monitors).
  _fit() {
    const st = this.$('.stage');
    if (!st) return;
    const top = Math.max(0, this.getBoundingClientRect().top);
    const h = Math.max(300, window.innerHeight - top);
    this.style.height = h + 'px';
    const w = this.clientWidth || window.innerWidth;
    const s = Math.min(w / 1280, h / 720);
    st.style.transform = `translate(${(w - 1280 * s) / 2}px, ${(h - 720 * s) / 2}px) scale(${s})`;
  }

  // Full screen: hide Home Assistant's top bar and sidebar while this dashboard is open.
  _kiosk(on) {
    if (on && (!this._config || !this._config.kiosk || /[?&]kiosk=off/.test(location.search))) return;
    try {
      const add = (root, id, css) => {
        if (!root) return;
        let st = root.querySelector('#' + id);
        if (!on) { if (st) st.remove(); return; }
        if (!st) { st = document.createElement('style'); st.id = id; st.textContent = css; root.appendChild(st); }
      };
      let n = this, hui = null;
      while (n && !hui) { const r = n.getRootNode(); if (r && r.host && r.host.localName === 'hui-root') hui = r; n = r && r.host; }
      add(hui, 'mp-kiosk', '.header,.toolbar,app-header{display:none!important}#view,hui-view-container{padding-top:0!important;min-height:100vh!important;margin-top:0!important;background:#000!important}:host{--header-height:0px!important}');
      const ha = document.querySelector('home-assistant'), main = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
      add(main && main.shadowRoot, 'mp-kiosk', 'ha-sidebar{display:none!important}ha-drawer{--mdc-drawer-width:0px!important;--ha-sidebar-width:0px!important}');
      // No Home Assistant pop-ups ("Connection lost", "Reconnecting…") on a mirror.
      add(ha && ha.shadowRoot, 'mp-kiosk', 'notification-manager,ha-toast,ha-notification-toast{display:none!important}');
      document.documentElement.style.background = '#000';
      document.body.style.background = '#000';
      setTimeout(() => this._fit(), 50);
    } catch (e) { /* not inside Home Assistant (preview) */ }
  }

  // ------------------------------------------------------------ clock and greeting

  _tick() {
    if (!this._root || !this.$('.hm')) return;
    const d = new Date();
    const h = d.getHours(), m = d.getMinutes();
    const hm = `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
    if (this._hmShown !== hm) {
      const el = this.$('.hm'), firstTick = !this._hmShown;
      this._hmShown = hm;
      if (firstTick) el.textContent = hm;
      else { el.classList.add('fade'); setTimeout(() => { el.textContent = hm; el.classList.remove('fade'); }, 520); }
      this.$('.ap').textContent = h < 12 ? 'AM' : 'PM';
      this.$('.date').textContent = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      const part = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
      const name = this._config.name ? `, ${this._config.name}` : '';
      if (this.$('.greet')) this.$('.greet').textContent = part + name;
      if (this._hass && !this._fcList) { this._fcUnsub = null; this._forecast(); } // forecast not in yet: ask again
      // Past events drop off as the day goes on; a new day reloads the calendar.
      const day = d.toDateString();
      if (this._day && this._day !== day) this._loadEvents();
      this._day = day;
      this._drawEvents();
    }
  }

  // ------------------------------------------------------------ weather

  _weather() {
    const h = this._hass, c = this._config;
    if (!h || !this.$('.temp')) return;
    const num = (id) => { const s = id && h.states[id]; const v = s ? parseFloat(s.state) : NaN; return isNaN(v) ? null : Math.round(v); };
    const w = h.states[c.weather];
    let t = num(c.temperature);
    if (t == null && w && w.attributes.temperature != null) t = Math.round(w.attributes.temperature);
    const hi = num(c.high), lo = num(c.low);
    const cond = w ? w.state : '';
    const key = [t, hi, lo, cond].join('|');
    if (key === this._wKey) return;
    this._wKey = key;
    this.$('.temp').textContent = t == null ? '--' : `${t}°`;
    this.$('.wi').innerHTML = mpIcon(cond, MP_LOOKS[c.look].ink, MP_LOOKS[c.look].stroke);
    const parts = [MP_CONDITIONS[cond] || ''];
    if (hi != null && lo != null) parts.push(`High ${hi}° Low ${lo}°`);
    if (this.$('.wtext')) this.$('.wtext').textContent = parts.filter(Boolean).join(' · ');
  }

  // Next 3 days as tiny icons (Day page only). Home Assistant pushes forecast updates.
  _forecast() {
    const c = this._config, h = this._hass;
    if (c.schedule !== 'day' || !h || !h.connection || this._fcUnsub || !h.states[c.weather]) return;
    const sub = h.connection.subscribeMessage((msg) => { this._fcList = msg.forecast || []; this._drawForecast(); },
      { type: 'weather/subscribe_forecast', forecast_type: 'daily', entity_id: c.weather });
    this._fcUnsub = sub;
    sub.catch(() => { if (this._fcUnsub === sub) this._fcUnsub = null; });
  }

  _drawForecast() {
    const box = this.$('.fc'), L = MP_LOOKS[this._config.look];
    if (!box || !this._fcList) return;
    const today = new Date(); today.setHours(23, 59, 59, 0);
    const days = this._fcList.filter((f) => new Date(f.datetime) > today).slice(0, 3);
    const r = (v) => (v == null ? '' : `${Math.round(v)}°`);
    box.innerHTML = days.map((f) => `<div class="fd"><span>${new Date(f.datetime).toLocaleDateString('en-US', { weekday: 'short' })}</span>${mpIcon(f.condition, L.ink, L.stroke)}<span><b>${r(f.temperature)}</b> ${r(f.templow)}</span></div>`).join('');
  }

  // ------------------------------------------------------------ calendar

  async _loadEvents() {
    const h = this._hass, cals = this._config.calendars || [];
    if (!h || !cals.length) { this._events = []; this._drawEvents(); return; }
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const all = [];
    await Promise.all(cals.map(async (cal, ci) => {
      const id = typeof cal === 'string' ? cal : cal.entity;
      const colour = (typeof cal === 'object' && cal.colour) || null;
      try {
        const list = await h.callApi('GET', `calendars/${id}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
        (list || []).forEach((e) => {
          const allDay = !!(e.start && e.start.date && !e.start.dateTime);
          const s = allDay ? null : new Date(e.start.dateTime || e.start);
          const en = allDay ? null : new Date((e.end && (e.end.dateTime || e.end)) || s);
          all.push({ title: e.summary || 'Busy', allDay, start: s, end: en, colour, cal: ci });
        });
      } catch (err) { /* calendar not ready; try again next round */ }
    }));
    all.sort((a, b) => (a.allDay === b.allDay ? (a.start || 0) - (b.start || 0) : a.allDay ? -1 : 1));
    // Each event gets its own colour unless its calendar has one set.
    all.forEach((e, i) => { if (!e.colour) e.colour = MP_COLOURS[i % MP_COLOURS.length]; });
    this._events = all;
    this._drawEvents();
  }

  _drawEvents() {
    const box = this.$('.events');
    if (!box) return;
    const c = this._config, now = new Date();
    const ids = (c.calendars || []).map((x) => (typeof x === 'string' ? x : x.entity));
    if (!ids.length || (this._hass && !ids.some((id) => this._hass.states[id]))) { box.innerHTML = '<div class="empty">Calendar not connected yet</div>'; return; }
    if (this._events == null) { box.innerHTML = ''; return; }
    const all = this._events.filter((e) => e.allDay || e.end > now);
    if (!all.length && c.schedule !== 'day') { box.innerHTML = '<div class="empty">Nothing else today</div>'; box.classList.remove('fadeout'); return; }
    // Google Calendar style times: "9 – 10am", "11:30am – 12:30pm".
    const hm = (d) => `${d.getHours() % 12 || 12}${d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : ''}`;
    const ap = (d) => (d.getHours() < 12 ? 'am' : 'pm');
    const range = (a, b) => (ap(a) === ap(b) ? `${hm(a)} – ${hm(b)}${ap(b)}` : `${hm(a)}${ap(a)} – ${hm(b)}${ap(b)}`);
    const soon = (d) => { const m = Math.round((d - now) / 60000); return m < 60 ? `in ${m} min` : m < 180 ? `in ${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : ''; };
    const next = all.find((e) => !e.allDay && e.start > now);
    if (c.schedule === 'day') { this._drawDay(box, this._events, now, range, hm, ap); return; }
    if (c.layout === 'strip') {
      let html = '', lineDone = false;
      all.slice(0, 10).forEach((e) => {
        if (e.allDay) { html += `<div class="gpill" style="background:${e.colour}">${mpEsc(e.title)}</div>`; return; }
        if (!lineDone && e.start > now) { html += '<div class="gnow"></div>'; lineDone = true; }
        const rel = e === next ? soon(e.start) : (e.start <= now ? 'now' : '');
        html += `<div class="gev"><span class="gdot" style="background:${e.colour}"></span><div><div class="gn">${mpEsc(e.title)}</div><div class="gt">${range(e.start, e.end)}${rel ? ` · <span class="gin">${rel}</span>` : ''}</div></div></div>`;
      });
      box.innerHTML = html;
      requestAnimationFrame(() => box.classList.toggle('fadeout', box.scrollHeight > box.clientHeight + 2));
      return;
    }
    box.innerHTML = all.slice(0, 4).map((e) => {
      const rel = e === next ? soon(e.start) : (!e.allDay && e.start <= now ? 'now' : '');
      const t = e.allDay ? 'All day' : range(e.start, e.end);
      return `<div class="ev" style="border-color:${e.colour}"><div class="t">${t}${rel ? ` · <span class="gin">${rel}</span>` : ''}</div><div class="n" style="color:${e.colour}">${mpEsc(e.title)}</div></div>`;
    }).join('');
  }
  // Google Calendar "Day" page: hour lines, events as coloured blocks at their times, red now line.
  _drawDay(box, events, now, range, hm, ap) {
    const wd = this.$('.dwd'), dn = this.$('.dnum'), allBox = this.$('.dall');
    if (wd) wd.textContent = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
    if (dn) dn.textContent = now.getDate();
    if (allBox) allBox.innerHTML = events.filter((e) => e.allDay).map((e) => `<div class="gpill">${mpEsc(e.title)}</div>`).join('');
    const timed = events.filter((e) => !e.allDay);
    const day0 = new Date(now); day0.setHours(0, 0, 0, 0);
    const hrs = (d) => (d - day0) / 3600000;
    // Hours shown: 6 AM to midnight, stretched to fit any earlier event.
    let h0 = 6, h1 = 24;
    timed.forEach((e) => { h0 = Math.min(h0, Math.floor(Math.max(0, hrs(e.start)))); });
    const pad = 9, H = (box.clientHeight || 420) - pad, ph = H / (h1 - h0);
    const y = (h) => pad + (Math.min(h1, Math.max(h0, h)) - h0) * ph;
    let html = '';
    for (let h = h0; h < h1; h++) {
      const lbl = `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
      html += `<div class="dhr" style="top:${y(h)}px"></div>`;
      if (ph >= 18 || h % 2 === 0) html += `<div class="dhl" style="top:${y(h)}px">${lbl}</div>`;
    }
    // Side by side when events overlap, like Google.
    const items = timed.map((e) => ({ e, a: hrs(e.start), b: Math.max(hrs(e.end), hrs(e.start) + 0.25) })).sort((p, q) => p.a - q.a || q.b - p.b);
    let group = [], groupEnd = -1;
    const flush = () => {
      const cols = [];
      group.forEach((it) => { let k = cols.findIndex((end) => end <= it.a); if (k < 0) { k = cols.length; cols.push(0); } cols[k] = it.b; it.col = k; });
      group.forEach((it) => { it.n = cols.length; });
      group = [];
    };
    items.forEach((it) => { if (it.a >= groupEnd) flush(); group.push(it); groupEnd = Math.max(groupEnd, it.b); });
    flush();
    const W = (box.clientWidth || 420) - 56 - 4;
    items.forEach((it) => {
      const top = y(it.a), hgt = Math.max(18, y(it.b) - top - 1);
      const w = W / it.n, left = 56 + it.col * w;
      const e = it.e, past = e.end <= now ? ' past' : e.start <= now ? ' now' : '';
      const one = hgt < 38;
      const t = one ? `${hm(e.start)}${ap(e.start)}` : range(e.start, e.end);
      html += `<div class="dev${one ? ' one' : ''}${past}" style="top:${top}px;height:${hgt}px;left:${left}px;width:${w - 2}px">`
        + (one ? `<span><b>${mpEsc(e.title)}</b>, <span class="dt">${t}</span></span>` : `<div><b>${mpEsc(e.title)}</b></div><div class="dt">${t}</div>`) + '</div>';
    });
    const nh = hrs(now);
    if (nh >= h0 && nh <= h1) html += `<div class="dnow" style="top:${y(nh) - 1}px"></div>`;
    box.innerHTML = html;
  }
}

if (!customElements.get('mirror-panel')) customElements.define('mirror-panel', MirrorPanel);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'mirror-panel', name: 'Mirror Panel', description: 'Display-only screen for behind a one-way mirror (clock, weather, today\'s schedule).' });
console.info(`%c MIRROR-PANEL %c ${MP_VERSION} `, 'background:#000;color:#fff', 'background:#333;color:#fff');
