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
 *   calendars:               # Google calendars added to Home Assistant (any calendar.* works)
 *     - calendar.ali
 *   weather: weather.toronto_forecast
 *   temperature: sensor.toronto_temperature
 *   high: sensor.toronto_high_temperature
 *   low: sensor.toronto_low_temperature
 *   styler_url: ''           # optional web page shown in a box (the Styler app, e.g. ...?mode=mirror)
 *   styler_shuffle: input_button.styler_shuffle         # pressing it shuffles the Styler outfit
 *   styler_next: input_button.styler_next_category      # pressing it moves to the next category
 *   kiosk: true              # hide HA's top bar and sidebar (add ?kiosk=off to the address to undo)
 */
const MP_VERSION = '1.2';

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
    sunny: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
    'clear-night': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    partlycloudy: '<path d="M8 4.5a4 4 0 0 1 6.5 2.3"/><path d="M8 20h9a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.5A2.8 2.8 0 0 0 8 20z"/>',
    rainy: `<path d="${cloud}" transform="translate(0 -3)"/><path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3"/>`,
    pouring: `<path d="${cloud}" transform="translate(0 -3)"/><path d="M8 17l-1.5 4.5M12 17l-1.5 4.5M16 17l-1.5 4.5"/>`,
    snowy: `<path d="${cloud}" transform="translate(0 -3)"/><path d="M9 19.5h.01M13 21h.01M17 19.5h.01"/>`,
    fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
    lightning: `<path d="${cloud}" transform="translate(0 -3)"/><path d="M12 15l-2 4h4l-2 4"/>`,
  };
  p['lightning-rainy'] = p.lightning; p['snowy-rainy'] = p.snowy; p.hail = p.snowy;
  const d = p[cond] || `<path d="${cloud}"/>`;
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="${colour}" stroke-width="${stroke || 1.4}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
}

const mpEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class MirrorPanel extends HTMLElement {
  setConfig(config) {
    const c = Object.assign({}, MP_DEFAULTS, config || {});
    if (typeof c.calendars === 'string') c.calendars = [c.calendars];
    c.layout = c.layout === 'bands' ? 'bands' : 'strip';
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
    this._relayStyler();
  }

  // Pico / Home Assistant buttons -> the Styler app inside the box.
  _relayStyler() {
    const c = this._config, h = this._hass;
    if (!c.styler_url || !h) return;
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
    if (this._hass) { this._loadEvents(); this._weather(); }
    this._kiosk(true);
    window.addEventListener('message', this._msgBound = (e) => {
      const f = this.$('.styler iframe');
      if (!f || e.source !== f.contentWindow || !e.data || e.data.type !== 'styler') return;
      if (e.data.occasion) this.$('.styler-cap').textContent = e.data.occasion;
    });
  }

  disconnectedCallback() {
    if (this._msgBound) window.removeEventListener('message', this._msgBound);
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
    const body = c.layout === 'strip'
      ? `<div class="strip">${clock}${weather}${greet}${reminder}<div class="events"></div>${styler}</div>`
      : `<div class="top">${clock}<div class="mid">${greet}${reminder}</div>${weather}</div>
         <div class="bottom"><div class="events"></div>${styler}</div>`;

    this._root.innerHTML = `
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${L.fonts}&display=swap">
<style>
:host{display:block;position:relative;width:100%;height:100vh;background:#000;overflow:hidden;cursor:none}
.stage{position:absolute;left:0;top:0;width:1280px;height:720px;transform-origin:0 0;background:#000;color:${L.ink};font-family:${L.body};-webkit-font-smoothing:antialiased}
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
.styler-wrap{display:flex;flex-direction:column;gap:8px}
.styler-cap{font-size:18px;color:${L.dim};letter-spacing:.08em;text-transform:uppercase;min-height:22px}
.styler iframe{border:0;width:100%;height:100%;display:block;background:#000}
.empty{color:${L.dim};font-size:22px}
.dot{width:12px;height:12px;border-radius:6px;flex:none}
/* His: side strip */
.strip{position:absolute;left:0;top:0;bottom:0;width:520px;box-sizing:border-box;padding:40px 40px 36px;display:flex;flex-direction:column;gap:18px}
.strip .hm{font-size:84px}
.strip .temp{font-size:56px}
.strip .wi svg{width:40px;height:40px}
.strip .greet{font-size:32px;margin-top:8px}
.strip .rule{height:1px;background:#2a2a2a;flex:none}
.strip .events{display:flex;flex-direction:column;gap:10px;min-height:0;overflow:hidden;margin-top:6px}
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
</style>
<div class="stage">${body}</div>`;
    this._tick();
    this._weather();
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
      setTimeout(() => this._fit(), 50);
    } catch (e) { /* not inside Home Assistant (preview) */ }
  }

  // ------------------------------------------------------------ clock and greeting

  _tick() {
    if (!this._root || !this.$('.hm')) return;
    const d = new Date();
    const h = d.getHours(), m = d.getMinutes();
    const hm = `${h % 12 || 12}:${String(m).padStart(2, '0')}`;
    if (this.$('.hm').textContent !== hm) {
      this.$('.hm').textContent = hm;
      this.$('.ap').textContent = h < 12 ? 'AM' : 'PM';
      this.$('.date').textContent = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      const part = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
      const name = this._config.name ? `, ${this._config.name}` : '';
      this.$('.greet').textContent = part + name;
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
    this.$('.wtext').textContent = parts.filter(Boolean).join(' · ');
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
    const max = c.layout === 'strip' ? 6 : 4;
    const all = this._events.filter((e) => e.allDay || e.end > now);
    const left = all.slice(0, max);
    const more = all.length - left.length;
    const fmt = (d) => { const hh = d.getHours(), mm = d.getMinutes(); return `${hh % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${hh < 12 ? 'AM' : 'PM'}`; };
    if (!left.length) { box.innerHTML = '<div class="empty">Nothing else today</div>'; return; }
    box.innerHTML = left.map((e) => {
      const on = !e.allDay && e.start <= now;
      const t = e.allDay ? 'All day' : (on ? 'Now' : fmt(e.start));
      return c.layout === 'strip'
        ? `<div class="ev${on ? ' now' : ''}"><span class="dot" style="background:${e.colour}"></span><span class="t">${t}</span><span class="n" style="color:${e.colour}">${mpEsc(e.title)}</span></div>`
        : `<div class="ev" style="border-color:${e.colour}"><div class="t">${t}</div><div class="n" style="color:${e.colour}">${mpEsc(e.title)}</div></div>`;
    }).join('') + (more > 0 && c.layout === 'strip' ? `<div class="more">+${more} more today</div>` : '');
  }
}

if (!customElements.get('mirror-panel')) customElements.define('mirror-panel', MirrorPanel);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'mirror-panel', name: 'Mirror Panel', description: 'Display-only screen for behind a one-way mirror (clock, weather, today\'s schedule).' });
console.info(`%c MIRROR-PANEL %c ${MP_VERSION} `, 'background:#000;color:#fff', 'background:#333;color:#fff');
