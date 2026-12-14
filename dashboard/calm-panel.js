/*
 * Calm Panel: the living room wall dashboard (layout C).
 * Big clock, inside/outside temperature, three round "liquid fill" sliders
 * (Accent lights, Big lights, Kobe), a Spotify card with whole-house shortcuts
 * and swipe to skip, a volume card that fades, Irish green with falling snow
 * that piles up in the bottom-right corner, a minimal analog idle clock and a
 * full-screen doorbell camera.
 *
 * Install: copy to /config/www/calm-panel.js, add the Lovelace resource
 * /local/calm-panel.js (JavaScript module), then use  type: custom:calm-panel
 * as the only card in a panel view.
 *
 * Every option is optional. Defaults match the house as surveyed.
 *   weather: weather.toronto_forecast
 *   climate: climate.nest_thermostat         (default: first climate.* entity)
 *   accent_lights: [light.living_room_living_room_cove_lights, ...]
 *   big_lights: [light.living_room_living_room_main_lights, ...]
 *   kobe: [switch.tp_link_smart_plug_73d0_handrails_gazebo, switch.tp_link_smart_plug_73d0_gazebo_fan]
 *   cameras: [camera.deck, camera.front_door]  (default: every camera.* entity)
 *   doorbell_sensor: binary_sensor.front_door_visitor  (default: first binary_sensor with doorbell/ding/visitor/ring in its id)
 *   doorbell_camera: camera.front_door        (default: first camera with door/bell in its id)
 *   player: media_player.house_speakers       the speaker the Spotify card controls (default: the spotify entity)
 *   spotify: media_player.spotify_ali         used to list your playlists (default: first media_player.spotify* entity)
 *   shortcuts:                                (default: scripts with "ambien" and "liked" in their id)
 *     - { name: Ambience, script: script.ambience_whole_house }
 *     - { name: Liked Songs, uri: "spotify:user:XXXX:collection", source: "Whole house" }
 *   playlists: [{ name: Morning, uri: spotify:playlist:XXXX }]  (default: your first 5 Spotify playlists)
 *   idle_seconds: 90     seconds without a touch before the idle clock (0 = never)
 *   snow: auto           auto = December and January only
 *   return_home_seconds: 30
 *   night_start: 22, night_end: 6, night_level: 30
 *   zones: [media_player.tv_surround, ...]   speakers that can join the music (default: every Sonos player)
 *   panel_token: "..."   Home Panel's API token, so the screen can dim at night (panel_api, night_dim)
 *   chime: true          soft chime on the tablet when the doorbell rings
 *   music_assistant: <config entry id>   for song search (default: found by itself; needed if the tablet's user isn't an admin)
 *   search_player: media_player.house_speakers   Music Assistant's copy of the music player (default: same name)
 */
const CP_VERSION = '2.7.3';

const CP_DEFAULTS = {
  weather: 'weather.toronto_forecast',
  climate: null,
  accent_lights: [
    'light.living_room_living_room_cove_lights', 'light.living_room_floor_lamp', 'light.beams',
    'light.floor_leds', 'light.smart_led_strip', 'light.front_foyer_front_foyer_front_accent',
  ],
  big_lights: [
    'light.living_room_living_room_main_lights', 'light.kitchen_kitchen_main_lights',
    'light.kitchen_kitchen_island_multilights', 'light.kitchen_kitchen_island_single',
    'light.dining_room_dining_room_main_lights', 'light.office_office_main_lights',
    'light.front_foyer_front_foyer_main_lights', 'light.stairs_stairs_main_lights',
  ],
  kobe: ['switch.tp_link_smart_plug_73d0_handrails_gazebo', 'switch.tp_link_smart_plug_73d0_gazebo_fan'],
  cameras: null,           // Kobe's screen
  all_cameras: null,       // the all-cameras screen (default: every camera; the doorbell is shown biggest)
  doorbell_sensor: null,
  doorbell_camera: null,
  spotify: null,
  player: null,
  shortcuts: null,
  playlists: null,
  idle_seconds: 90,
  snow: 'auto',            // auto = December and January only; true/false to force
  return_home_seconds: 30, // an opened screen goes back home after this long without a touch
  night_start: 22,         // from this hour until night_end, tapping a circle turns lights on at night_level
  night_end: 6,
  night_level: 30,
  zones: null,             // speakers that can join the music player's group (default: every Sonos player)
  panel_api: 'http://127.0.0.1:2323', // Home Panel's API on the tablet, for night dimming
  panel_token: '',
  night_dim: 3,            // screen brightness % while the idle clock shows at night
  chime: true,
  music_assistant: null,   // Music Assistant config entry, for song search on the music screen
  search_player: null,     // Music Assistant player that plays search results (default: the one named like the music player)
  room_of: null,           // move a light to another room on the Big lights screen, e.g. { light.stairs: Front Foyer }
  theme: 'irish',          // colours: irish, midnight, plum, ember, berry, graphite (swipe from the top-right corner to change)
  wake_sensor: null,       // a motion/presence sensor (or a list): when it turns on, the idle clock goes away
  kiosk: true,             // hide Home Assistant's top bar and sidebar on this dashboard (add ?kiosk=off to the address to get them back)
};

const THEMES = [
  { id: 'irish', name: 'Irish green', bg: '#061c13', panel: '#0d2a1e', accent: '#2BD681', rgb: '43,214,129', fill: '#128353', full: '#169B62', deep: '#0E7C4A', muted: '#9DB5A8', on: '#D6F5E5' },
  { id: 'midnight', name: 'Midnight blue', bg: '#070f22', panel: '#101d3a', accent: '#6FA8FF', rgb: '111,168,255', fill: '#2B57B8', full: '#3A6FE0', deep: '#234A9E', muted: '#9AA9C7', on: '#DCE7FF' },
  { id: 'plum', name: 'Plum', bg: '#160a1c', panel: '#261232', accent: '#D58BFF', rgb: '213,139,255', fill: '#7B3BA0', full: '#9448C2', deep: '#6A2E8C', muted: '#B9A3C4', on: '#F1DEFF' },
  { id: 'ember', name: 'Ember', bg: '#1a0c05', panel: '#2d170a', accent: '#FFA05C', rgb: '255,160,92', fill: '#B4561C', full: '#D06522', deep: '#9A4716', muted: '#C9AE9C', on: '#FFE6D2' },
  { id: 'berry', name: 'Holly red', bg: '#1c0709', panel: '#300d11', accent: '#FF6B70', rgb: '255,107,112', fill: '#A3262B', full: '#C0303A', deep: '#8C1F24', muted: '#C9A3A5', on: '#FFDADB' },
  { id: 'graphite', name: 'Graphite', bg: '#0c0e0f', panel: '#1a1d1f', accent: '#E6E6E6', rgb: '230,230,230', fill: '#4A4F53', full: '#5C6266', deep: '#3B4044', muted: '#A4A9AD', on: '#FFFFFF' },
];

const MOODS = [
  { name: 'Pink & Blue', colors: [[255, 95, 162], [61, 107, 255]] },
  { name: 'Sunset', colors: [[255, 106, 31], [255, 179, 71], [255, 61, 110]] },
  { name: 'Christmas', colors: [[227, 38, 47], [31, 158, 70], [255, 241, 193]] },
  { name: 'Irish', colors: [[22, 155, 98], [255, 255, 255], [255, 136, 62]] },
  { name: 'Ocean', colors: [[31, 181, 201], [61, 107, 255], [123, 92, 255]] },
  { name: 'Warm white', colors: [[255, 213, 154]], kelvin: 2700 },
];
const COLOR_MODES = ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'];

const ICON = {
  led: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.5" y="9" width="19" height="6" rx="3"/><circle cx="6.5" cy="12" r=".9"/><circle cx="10" cy="12" r=".9"/><circle cx="13.5" cy="12" r=".9"/><circle cx="17" cy="12" r=".9"/><path d="M6 5.5l1 1.5M12 4.5v2M18 5.5l-1 1.5"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.4 1 2.5h6c0-1.1.3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg>',
  paw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><circle cx="6.5" cy="9.5" r="1.8"/><circle cx="10.5" cy="6" r="1.8"/><circle cx="15" cy="6.3" r="1.8"/><circle cx="18.3" cy="10" r="1.8"/><path d="M12 12c-3 0-5.5 3.2-5.5 5.5 0 1.6 1.3 2.5 2.8 2.5 1 0 1.8-.5 2.7-.5s1.7.5 2.7.5c1.5 0 2.8-.9 2.8-2.5C17.5 15.2 15 12 12 12z"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l11 7-11 7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6v12l8.5-6zM16 6h2v12h-2z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 6v12l-8.5-6zM6 6h2v12H6z"/></svg>',
  vdown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 12h4"/></svg>',
  vup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 12h4M19 10v4"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-9.3-9.3C1.5 8 3.6 4.5 7 4.5c2 0 3.5 1.2 5 3 1.5-1.8 3-3 5-3 3.4 0 5.5 3.5 4.3 6.7-1.8 4.7-9.3 9.3-9.3 9.3z"/></svg>',
  wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2"/></svg>',
  cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5l13-3.5 1.6 6L4.6 13.5z"/><path d="M17.2 8.6l3.3-.9M8 12.4l1.2 4.1M5 19.5h5.6l-1.4-3"/><circle cx="7" cy="8.8" r=".8"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

const CP_CSS = `
:host{--bg:#061c13;--panel:#0d2a1e;--accent:#2BD681;--accent-rgb:43,214,129;--fill:#128353;--fill-full:#169B62;--deep:#0E7C4A;--muted:#9DB5A8;--on-text:#D6F5E5;display:block;position:relative;overflow:hidden;background:var(--bg);color:#F2F5EF;
  font-family:Manrope,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
*{box-sizing:border-box}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;outline:none}
button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
svg{display:block}
.stage{position:absolute;left:0;top:0;width:1280px;height:800px;transform-origin:0 0;overflow:hidden;background:var(--bg);touch-action:none}
.snow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.pile{transition:transform 30s linear,opacity .3s;position:absolute;right:0;bottom:0;width:440px;height:130px;pointer-events:none;transform-origin:100% 100%}
.screen{position:absolute;inset:0;transition:opacity .25s ease,transform .25s ease}
.screen.hidden{opacity:0;pointer-events:none;transform:scale(.98)}
.temps{position:absolute;z-index:2;right:48px;top:40px;display:flex;gap:28px;align-items:flex-end;text-align:right}
.temp-v{font-size:34px;font-weight:500;line-height:1}
.temp-l{margin-top:6px;font-size:14px;color:var(--muted)}
.temp-sep{width:1px;align-self:stretch;background:rgba(255,255,255,.12)}
.heat{display:flex;align-items:center;justify-content:flex-end;gap:5px;margin-bottom:6px;font-size:13px;font-weight:600;color:#FFB070}
.heat svg{width:16px;height:16px}
.heat[hidden]{display:none}
.home{position:absolute;inset:0;padding:44px 48px 28px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;text-align:center}
.time{font-family:Fraunces,Georgia,serif;font-weight:300;font-size:84px;line-height:.9;letter-spacing:-2px}
.date{margin-top:14px;font-size:15px;font-weight:600;letter-spacing:.22em;text-transform:uppercase;color:var(--muted)}
.circles{display:flex;gap:64px}
.cwrap{width:220px;display:flex;flex-direction:column;align-items:center;gap:16px}
.circle{position:relative;width:180px;height:180px;border-radius:50%;overflow:hidden;border:1.5px solid rgba(255,255,255,.12);
  background:rgba(255,255,255,.05);touch-action:none;transition:border-color .25s,box-shadow .25s}
.circle.on{border-color:var(--accent)}
.circle .lvl{position:absolute;left:0;right:0;bottom:0;height:0;background:var(--fill);transition:height .2s ease,background .25s}
.circle.full .lvl{background:var(--fill-full)}
.circle.dragging .lvl{transition:none}
.circle .in{position:relative;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;pointer-events:none}
.circle .in svg{width:54px;height:54px}
.circle .pct{font-size:17px;font-weight:700}
.circle.unavail{opacity:.4}
.cname{font-size:23px;font-weight:700}
.music{display:flex;flex-direction:column;align-items:center;gap:12px}
.spot{width:1080px;height:148px;border-radius:34px;padding:0 20px 0 0;overflow:hidden;background:rgba(255,255,255,.055);border:1.5px solid rgba(255,255,255,.1);
  display:flex;align-items:center;gap:20px;text-align:left;touch-action:none}
.spot-open{flex:1;min-width:0;display:flex;align-items:center;gap:16px;text-align:left}
.art{position:relative;width:148px;height:148px;border-radius:32px 0 0 32px;flex:none;background:var(--deep);display:grid;place-items:center;overflow:hidden}
.art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.art svg{width:48px;height:48px}
.art.has-img svg{display:none}
.song-wrap{min-width:0;transition:transform .25s ease,opacity .25s ease}
.song-wrap.out-l{transform:translateX(-40px);opacity:0;transition:none}
.song-wrap.out-r{transform:translateX(40px);opacity:0;transition:none}
.song{font-size:26px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.artist{font-size:18px;margin-top:2px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{height:72px;padding:0 24px;border-radius:36px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);
  font-size:17px;font-weight:700;line-height:1.15;text-align:left;flex:none}
.chip span{font-weight:500;color:var(--muted)}
.chip.active{border-color:var(--accent)}
.pp{width:96px;height:96px;border-radius:50%;background:#F2F5EF;color:var(--bg);display:grid;place-items:center;flex:none}
.pp svg{width:36px;height:36px}
.vol{width:640px;height:80px;border-radius:40px;padding:0 8px;background:rgba(255,255,255,.055);border:1.5px solid rgba(255,255,255,.1);
  display:flex;align-items:center;justify-content:center;gap:12px;transition:opacity .6s ease}
.vol.hidden{opacity:0;pointer-events:none}
.rb{width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.07);display:grid;place-items:center;flex:none}
.rb svg{width:30px;height:30px}
.rb.big{width:72px;height:72px}
.hbar{position:relative;height:18px;border-radius:10px;background:rgba(255,255,255,.12);touch-action:none;cursor:pointer}
.hbar .f{position:absolute;left:0;top:0;bottom:0;border-radius:10px;background:var(--accent)}
.hbar .k{position:absolute;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;background:#F2F5EF;box-shadow:0 2px 10px rgba(0,0,0,.45)}
.hbar::before{content:'';position:absolute;left:0;right:0;top:-16px;bottom:-16px}
.detail{position:absolute;inset:0;padding:36px 48px 40px;display:flex;flex-direction:column;gap:24px;touch-action:none}
.dhead{display:flex;align-items:center;gap:20px;height:72px;flex:none}
.backb{width:72px;height:72px;border-radius:50%;background:rgba(255,255,255,.07);display:grid;place-items:center;flex:none}
.backb svg{width:28px;height:28px}
.dtitle{flex:1;min-width:0;text-align:left}
.dtitle h1{margin:0;font-size:34px;font-weight:700;letter-spacing:-.5px}
.dtitle div{font-size:16px;color:var(--muted)}
.pill{height:64px;padding:0 28px;border-radius:32px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);font-size:18px;font-weight:700;
  display:flex;align-items:center;gap:12px}
.pill.on{border-color:var(--accent);background:var(--deep);box-shadow:0 0 30px rgba(var(--accent-rgb),.25)}
.pill svg{width:32px;height:32px}
.h2{margin:0 0 12px;font-size:13px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--accent);text-align:left}
.moods{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px}
.mood{height:104px;border-radius:22px;border:1.5px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);display:flex;flex-direction:column;
  align-items:flex-start;justify-content:space-between;padding:16px 18px;text-align:left;font-size:18px;font-weight:700}
.dots{display:flex;padding-left:8px}
.dots i{width:30px;height:30px;border-radius:50%;margin-left:-8px;border:2px solid var(--panel)}
.grid{flex:1;min-height:0;display:grid;gap:14px}
.ltile{border-radius:22px;border:1.5px solid rgba(255,255,255,.09);background:rgba(255,255,255,.045);display:flex;gap:12px;padding:12px;min-height:0;
  transition:background .25s,border-color .25s}
.ltile.on{background:var(--deep);border-color:var(--accent);box-shadow:0 0 30px rgba(var(--accent-rgb),.2)}
.ltile.unavail{opacity:.4}
.ltog{flex:1;min-width:0;padding:8px 10px;text-align:left;display:flex;align-items:center;gap:16px}
.ltog.col{flex-direction:column;align-items:flex-start;justify-content:space-between}
.ltog svg{width:40px;height:40px}
.ldot{width:44px;height:44px;border-radius:50%;flex:none;border:2px solid rgba(255,255,255,.25);background:var(--panel)}
.lname{display:block;font-size:20px;font-weight:700;line-height:1.2}
.lsub{display:block;margin-top:4px;font-size:15px;color:var(--muted)}
.ltile.on .lsub{color:var(--on-text)}
.vbar{position:relative;width:52px;flex:none;border-radius:18px;background:rgba(255,255,255,.08);overflow:hidden;touch-action:none;cursor:pointer}
.vbar .f{position:absolute;left:0;right:0;bottom:0;background:rgba(255,255,255,.28)}
.ltile.on .vbar .f{background:var(--accent)}
.cams{flex:1;min-height:0;display:grid;gap:18px}
.cam{position:relative;border-radius:22px;overflow:hidden;background:var(--panel)}
.cam img,.live{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.live ha-camera-stream{display:block;width:100%;height:100%;--video-max-height:100%}
.ring .live{position:absolute;inset:0}
.cam .tag{position:absolute;left:14px;top:14px;display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;background:rgba(0,0,0,.6);font-size:15px;font-weight:700}
.cam .tag i,.ring-tag i{width:9px;height:9px;border-radius:50%;background:#FF5A4E}
.empty{display:grid;place-items:center;color:var(--muted);font-size:18px;border:1.5px dashed rgba(255,255,255,.15);border-radius:22px}
.feat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
.fbtn{height:100px;border-radius:26px;border:1.5px solid rgba(255,255,255,.09);background:rgba(255,255,255,.05);padding:14px;display:flex;align-items:center;gap:20px;text-align:left}
.fbtn.active,.pl.active{border-color:var(--accent)}
.fart{width:72px;height:72px;border-radius:18px;flex:none;display:grid;place-items:center}
.fart svg{width:44px;height:44px}
.ftitle{display:block;font-size:26px;font-weight:700}
.fsub{display:block;margin-top:4px;font-size:16px;color:var(--muted)}
.pls{flex:1;min-height:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}
.pl{border-radius:22px;border:1.5px solid rgba(255,255,255,.09);background:rgba(255,255,255,.05);padding:12px;display:flex;flex-direction:column;gap:10px;text-align:left;min-height:0}
.plart{width:100%;flex:1;min-height:0;border-radius:14px;background:#2E5A8C center/cover no-repeat;display:grid;place-items:center}
.plart svg{width:34px;height:34px}
.plart.has-img svg{display:none}
.plname{font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nowpill{display:flex;align-items:center;gap:14px;padding:8px 8px 8px 22px;border-radius:40px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.09);max-width:460px}
.nowpill .t{min-width:0;text-align:right}
.nowpill .pp{width:60px;height:60px}
.nowpill .pp svg{width:26px;height:26px}
.nowpill .pp,.nowpill .rb{width:60px;height:60px}
.bigvol{display:flex;align-items:center;justify-content:center;gap:16px}
.idle{position:absolute;inset:0;z-index:5;background:#000;transition:opacity .8s ease}
.idle.hidden{opacity:0;pointer-events:none}
.hand{position:absolute;left:640px;top:400px;transform-origin:50% 100%}
.hand.h{width:8px;height:176px;margin-left:-4px;margin-top:-176px;background:var(--fill-full);clip-path:polygon(50% 0,100% 88%,50% 100%,0 88%);filter:drop-shadow(0 0 6px rgba(31,168,106,.35))}
.hand.m{width:5px;height:296px;margin-left:-2.5px;margin-top:-296px;background:#EDEBE4;clip-path:polygon(50% 0,100% 92%,50% 100%,0 92%);filter:drop-shadow(0 0 5px rgba(237,235,228,.25))}
.ring{position:absolute;inset:0;z-index:6;background:#0b0f0d;transition:opacity .3s}
.ring.hidden{opacity:0;pointer-events:none}
.ring img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.ring-tag{position:absolute;left:40px;top:36px;display:flex;align-items:center;gap:12px;padding:12px 20px;border-radius:999px;background:rgba(0,0,0,.6);font-size:18px;font-weight:700}
.ring-tag i{width:12px;height:12px}
.ring-close{position:absolute;right:40px;bottom:40px;height:80px;padding:0 36px;border-radius:40px;background:rgba(0,0,0,.65);font-size:22px;font-weight:700;display:flex;align-items:center;gap:12px}
.ring-close svg{width:26px;height:26px}
.ring-note{position:absolute;left:40px;bottom:52px;font-size:16px;color:#C9D6CE;background:rgba(0,0,0,.55);padding:10px 16px;border-radius:12px}
.camsbtn{touch-action:none;position:absolute;left:44px;top:40px;z-index:2;width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.1);display:grid;place-items:center;color:#C9D6CE}
.camsbtn svg{width:30px;height:30px}
.allcams{flex:1;min-height:0;display:grid;gap:14px;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(3,minmax(0,1fr))}
.allcams .cam.bell{grid-column:span 3;grid-row:span 2}
.allcams.zoom .cam:not(.big){display:none}
.allcams .cam.big{grid-column:1/-1;grid-row:1/-1}
.poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;transition:opacity .5s}
.poster:not([src]){display:none}
.zvols{display:grid;gap:14px}
.zv{border-radius:22px;border:1.5px solid rgba(255,255,255,.09);background:rgba(255,255,255,.045);padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.zv.on{border-color:var(--accent)}
.zv .top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.zname{text-align:left;font-size:18px;font-weight:700;min-width:0}
.zname span{display:block;font-size:13px;font-weight:500;color:var(--muted)}
.zv.on .zname span{color:var(--accent)}
.zpct{font-size:17px;font-weight:700;color:#C9D6CE}
.zv .row{display:flex;align-items:center;gap:12px}
.zv .rb{width:52px;height:52px}
.zv:not(.on) .hbar .f{background:rgba(255,255,255,.3)}
.tbtn{text-align:right;border-radius:14px;padding:4px 6px;margin:-4px -6px}
.time-btn{display:block;margin:0 auto}
.pop{position:absolute;right:40px;top:150px;min-width:300px;padding:18px 20px;border-radius:24px;background:var(--panel);border:1.5px solid rgba(255,255,255,.12);
  box-shadow:0 20px 50px rgba(0,0,0,.5);text-align:left;z-index:3;transition:opacity .2s,transform .2s}
.pop.hidden{opacity:0;transform:translateY(-8px);pointer-events:none}
.pop h3{margin:0 0 12px;font-size:13px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--accent)}
.setp{display:flex;align-items:center;justify-content:space-between;gap:18px}
.setp .v{font-size:48px;font-weight:500;min-width:110px;text-align:center}
.setp .rb{width:72px;height:72px;font-size:34px;font-weight:500}
.hilo{display:flex;gap:24px;font-size:20px;font-weight:600;margin-bottom:14px}
.hilo span{color:var(--muted);font-weight:500;font-size:14px;display:block}
.hours{display:flex;gap:16px}
.hours div{text-align:center;font-size:18px;font-weight:600}
.hours div span{display:block;font-size:13px;color:var(--muted);font-weight:500;margin-bottom:4px}
.zone{display:block;font-size:17px;color:var(--accent);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left}
.zrow{display:flex;gap:10px;flex-wrap:wrap}
.zbtn{height:56px;padding:0 20px;border-radius:28px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);font-size:16px;font-weight:700}
.zbtn.on{border-color:var(--accent);background:var(--deep)}
.kobet{display:flex;align-items:baseline;gap:10px;font-size:40px;font-weight:600;font-variant-numeric:tabular-nums;margin-right:8px}
.kobet span{font-size:16px;font-weight:600;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}
.msearch{position:absolute;inset:0;z-index:3;background:var(--bg);padding:36px 48px 40px;display:flex;flex-direction:column;gap:22px;transition:opacity .2s}
.msearch.hidden{opacity:0;pointer-events:none}
.sbox{flex:1;min-width:0;height:72px;display:flex;align-items:center;gap:14px;padding:0 24px;border-radius:36px;background:rgba(255,255,255,.07);border:1.5px solid rgba(var(--accent-rgb),.5)}
.sbox svg{width:28px;height:28px;flex:none;color:var(--muted)}
.sbox input{flex:1;min-width:0;height:100%;background:none;border:0;outline:0;color:inherit;font:inherit;font-size:26px}
.sbox input::placeholder{color:var(--muted)}
.sbox input::-webkit-search-cancel-button{display:none;-webkit-appearance:none}
.sclear{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.08);flex:none}
.sclear svg{width:20px;height:20px;color:inherit}
.stypes{display:flex;gap:12px;flex:none}
.stype{height:56px;padding:0 26px;border-radius:28px;border:1.5px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);font-size:18px;font-weight:700}
.stype.on{border-color:var(--accent);background:var(--deep)}
.sres{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:16px}
.sres .empty{grid-column:1/-1;grid-row:1/-1}
.spin{width:26px;height:26px;flex:none;border-radius:50%;border:3px solid rgba(255,255,255,.15);border-top-color:var(--accent);animation:cpspin .8s linear infinite;display:none}
.sbox.busy .spin{display:block}
.sres.busy{opacity:.45;transition:opacity .2s}
.sres .pl{position:relative}
.sres .pl.starting{border-color:var(--accent)}
.sres .pl .startcov{position:absolute;inset:0;border-radius:22px;background:rgba(0,0,0,.6);display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-size:18px;font-weight:700}
.sres .pl.starting .startcov{display:flex}
.sres .pl .startcov .spin{display:block;width:40px;height:40px}
@keyframes cpspin{to{transform:rotate(360deg)}}
.sres .pl .plsub{font-size:14px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:-6px}
.sres .pl.round .plart{border-radius:50%;aspect-ratio:1;width:auto;align-self:center}
.themes{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:4;width:900px;padding:28px 30px;border-radius:30px;background:var(--panel);
  border:1.5px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.6);transition:opacity .25s}
.themes.hidden{opacity:0;pointer-events:none}
.themes h3{margin:0 0 18px;font-size:13px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:var(--accent)}
.tgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.tsw{height:120px;border-radius:22px;border:2px solid rgba(255,255,255,.1);padding:16px 18px;display:flex;flex-direction:column;justify-content:space-between;text-align:left;font-size:19px;font-weight:700}
.tsw.on{border-color:#fff}
.tsw .dots i{width:34px;height:34px}
.rooms{flex:1;min-height:0;display:grid;gap:16px;grid-auto-rows:minmax(0,1fr)}
.rtile{flex-direction:column;padding:0;overflow:hidden}
.rtile .rbody{flex:1;min-height:0;display:flex;gap:12px;padding:12px}
.rtile .lname{font-size:24px}
.rmore{flex:none;height:56px;border-top:1.5px solid rgba(255,255,255,.08);font-size:16px;font-weight:700;color:#C9D6CE;text-align:left;padding:0 22px}
.rtile.on .rmore{border-top-color:rgba(255,255,255,.18);color:#fff}
.areas{flex:1;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);grid-auto-flow:dense;gap:14px}
.area{display:flex;flex-direction:column;gap:8px;min-height:0}
.area .h2{margin:0}
.area .row{flex:1;min-height:0;display:grid;gap:14px}
.cam{padding:0;text-align:left}
.cams.zoom .cam:not(.big){display:none}
.cam.big{grid-column:1/-1;grid-row:1/-1}
.toast{z-index:7;position:absolute;left:50%;top:24px;transform:translate(-50%,-20px);opacity:0;padding:12px 20px;border-radius:999px;background:#2a1212;
  border:1px solid rgba(255,120,120,.4);color:#ffd6d6;font-size:15px;transition:all .3s;pointer-events:none}
.toast.show{opacity:1;transform:translate(-50%,0)}
`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = (v) => (v == null || isNaN(v) ? '--' : String(Math.round(v * 10) / 10).replace('-', '\u2212'));
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

class CalmPanel extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign({}, CP_DEFAULTS, config || {});
  }

  getCardSize() { return 12; }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._root) this._init();
    if (first) { this._discover(); this._loadPlaylists(); this._loadHistory(); setTimeout(() => this._warmSnaps(), 3000); }
    this._update();
    this._searchWatch();
  }

  connectedCallback() { if (this._root) this._start(); }
  disconnectedCallback() { this._stop(); }

  // ------------------------------------------------------------ helpers

  _st(id) { return id ? this._hass.states[id] : undefined; }
  _on(id) { const w = this._wantOf(id); if (w) return w.on; const s = this._st(id); return !!s && s.state === 'on'; }
  _ok(id) { const s = this._st(id); return !!s && s.state !== 'unavailable'; }
  _name(id) {
    const s = this._st(id);
    let n = (s && s.attributes.friendly_name) || id.split('.')[1].replace(/_/g, ' ');
    // "Living Room Living Room Main Lights" -> "Living Room Main Lights"
    n = n.replace(/^(.+?) \1 /i, '$1 ');
    return n.charAt(0).toUpperCase() + n.slice(1);
  }
  _rawBri(s) { if (!s || s.state !== 'on') return 0; const b = s.attributes.brightness; return b == null ? 100 : Math.max(1, Math.round(b / 2.55)); }
  _bri(id) { const w = this._wantOf(id); if (w) return w.on ? (w.bri != null ? w.bri : this._rawBri(this._st(id)) || 100) : 0; return this._rawBri(this._st(id)); }

  // Some lights (Lutron through its bridge, cloud lamps) take a few seconds to report a change. Until a light
  // reports what was asked, or 10 seconds pass, every tile and circle shows the asked-for state.
  _wantOf(id) {
    const w = this._wantIds && this._wantIds[id];
    if (!w) return null;
    const s = this._st(id), real = !!s && s.state === 'on';
    const reached = real === w.on && (!w.on || w.bri == null || Math.abs(this._rawBri(s) - w.bri) <= 3);
    if (reached || Date.now() > w.until) { delete this._wantIds[id]; return null; }
    return w;
  }
  _wantLight(service, data) {
    if (!data || !data.entity_id) return;
    this._wantIds = this._wantIds || {};
    [].concat(data.entity_id).forEach((id) => {
      if (!id.startsWith('light.')) return;
      const on = service === 'turn_on' ? true : service === 'turn_off' ? false : service === 'toggle' ? !this._on(id) : null;
      if (on == null) return;
      this._wantIds[id] = { on, bri: on && data.brightness_pct != null ? +data.brightness_pct : null, until: Date.now() + 10000 };
    });
  }
  _colorable(id) { const s = this._st(id); const m = (s && s.attributes.supported_color_modes) || []; return m.some((x) => COLOR_MODES.includes(x)); }
  _call(domain, service, data) {
    if (domain === 'light') this._wantLight(service, data);
    return this._hass.callService(domain, service, data).catch((e) => this._toast((e && e.message) || 'That didn’t work'));
  }
  _toast(msg) {
    const t = this.$('.toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(this._toastT); this._toastT = setTimeout(() => t.classList.remove('show'), 3500);
  }
  _groupList(key) { return (this._config[key] || []).filter((id) => this._st(id)); }

  _discover() {
    const ids = Object.keys(this._hass.states);
    const c = this._config;
    const find = (pre, words) => ids.find((i) => i.startsWith(pre) && words.some((w) => i.includes(w)));
    this._climate = c.climate || ids.filter((i) => i.startsWith('climate.')).sort()[0];
    this._weather = c.weather && this._st(c.weather) ? c.weather : ids.find((i) => i.startsWith('weather.'));
    this._spotifySrc = c.spotify || find('media_player.', ['spotify']);
    this._spotify = c.player || this._spotifySrc; // the player the card controls
    this._bellSensor = c.doorbell_sensor || find('binary_sensor.', ['visitor', 'ding', '_ring', 'doorbell_press', 'button_press']);
    this._bellCam = c.doorbell_camera || find('camera.', ['doorbell', 'door', 'bell']);
    const ents = this._hass.entities || {};
    this._zones = (c.zones || ids.filter((i) => i.startsWith('media_player.') && ents[i] && ents[i].platform === 'sonos').sort()).map((z) => (typeof z === 'string' ? { entity: z } : z)).filter((z) => this._st(z.entity));
    const cams = ids.filter((i) => i.startsWith('camera.')).sort();
    const fluent = cams.filter((i) => /_fluent$/.test(i));
    this._allCams = (c.all_cameras || (fluent.length ? fluent : cams)).filter((i) => this._st(i));
    if (this._bellCam && this._allCams.includes(this._bellCam)) this._allCams = [this._bellCam].concat(this._allCams.filter((i) => i !== this._bellCam));
    this._cameras = (c.cameras || ids.filter((i) => i.startsWith('camera.')).sort()).filter((i) => this._st(i));
    let sc = c.shortcuts;
    if (!sc) {
      const amb = find('script.', ['ambien']);
      const liked = find('script.', ['liked']);
      sc = [{ name: 'Ambience', script: amb }, { name: 'Liked Songs', script: liked }];
    }
    this._shortcuts = sc.slice(0, 2).map((s, i) => Object.assign({ name: i ? 'Liked Songs' : 'Ambience' }, s));
  }

  // ------------------------------------------------------------ setup

  _init() {
    if (!this._config) this.setConfig({});
    if (!document.getElementById('cp-fonts')) {
      const l = document.createElement('link');
      l.id = 'cp-fonts'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,500&family=Manrope:wght@400;500;600;700&display=swap';
      document.head.appendChild(l);
    }
    this._root = this.attachShadow({ mode: 'open' });
    this._root.innerHTML = '<style>' + CP_CSS + '</style><div class="stage">' + this._stageHtml() + '</div>';
    this.$ = (s) => this._root.querySelector(s);
    this.$$ = (s) => Array.from(this._root.querySelectorAll(s));
    this._drag = null;
    this._pending = {};
    this._volShown = true;
    this._screen = 'home';
    this._wire();
    this._applyTheme(this._themeId());
    this._start();
  }

  _stageHtml() {
    const circle = (k, name, icon) => `
      <div class="cwrap">
        <button class="circle" data-c="${k}" aria-label="${name}"><span class="lvl"></span><span class="in">${icon}<span class="pct">Off</span></span></button>
        <button class="cname" data-open="${k}">${name}</button>
      </div>`;
    return `
<canvas class="snow"></canvas>
<svg class="pile" viewBox="0 0 440 130" preserveAspectRatio="none" aria-hidden="true"><path d="M0 130 C70 122 125 106 195 95 C255 86 305 56 355 40 C390 29 418 15 440 4 L440 130 Z" fill="#EEF4F1"/><path d="M115 130 C175 117 235 108 295 87 C345 70 392 57 440 44 L440 130 Z" fill="#fff"/></svg>
<div class="screen" data-screen="home">
  <button class="camsbtn" data-open="cams" aria-label="All cameras">${ICON.cam}</button>
  <div class="temps">
    <button class="tbtn" data-pop="out" aria-label="Outside forecast"><div class="temp-v" id="t-out">--°</div><div class="temp-l" id="t-out-l">Outside</div></button>
    <div class="temp-sep"></div>
    <button class="tbtn" data-pop="in" aria-label="Set the temperature"><div class="heat" id="heat" hidden>${ICON.flame}<span></span></div><div class="temp-v" id="t-in">--°</div><div class="temp-l">Inside</div></button>
  </div>
  <div class="pop hidden" data-popbox="in"><h3>Set temperature</h3>
    <div class="setp"><button class="rb" data-setp="-1" aria-label="One degree cooler">−</button><div class="v" id="setp-v">--°</div><button class="rb" data-setp="1" aria-label="One degree warmer">+</button></div></div>
  <div class="pop hidden" data-popbox="out"><h3>Today</h3><div class="hilo" id="hilo"></div><div class="hours" id="hours"></div></div>
  <div class="home">
    <header><button class="time-btn" data-goidle aria-label="Show the idle clock"><div class="time"></div></button><div class="date"></div></header>
    <div class="circles">${circle('acc', 'Accent lights', ICON.led)}${circle('big', 'Big lights', ICON.bulb)}${circle('kobe', 'Kobe', ICON.paw)}</div>
    <div class="music">
      <section class="spot" aria-label="Spotify. Swipe left for the next song, right for the previous one">
        <button class="spot-open" data-open="spot"><span class="art">${ICON.note}<img alt="" hidden></span><span class="song-wrap"><span class="song" style="display:block">Nothing playing</span><span class="artist" style="display:block">Spotify</span></span></button>
        <button class="zone-btn" data-pop="zone" aria-label="Choose speakers" style="flex:none;max-width:150px;text-align:left"><span class="zone"></span><span style="display:block;font-size:13px;color:var(--muted)">Speakers</span></button>
        <button class="pp" data-pp aria-label="Play">${ICON.play}</button>
      </section>
      <div class="vol" data-vol>
        <button class="rb" data-vstep="-5" aria-label="Volume down">${ICON.vdown}</button>
        <div class="hbar" data-hbar="vol" style="width:430px" role="slider" aria-label="Volume"><div class="f"></div><div class="k"></div></div>
        <button class="rb" data-vstep="5" aria-label="Volume up">${ICON.vup}</button>
      </div>
    </div>
  </div>
</div>
<div class="screen hidden" data-screen="detail"><div class="detail"></div></div>
<div class="msearch hidden" role="dialog" aria-label="Search Spotify">
  <div class="dhead"><button class="backb sback" aria-label="Back to music">${ICON.back}</button>
    <label class="sbox">${ICON.search}<input type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Songs, artists, albums or playlists"><span class="spin" aria-hidden="true"></span><button class="sclear" aria-label="Clear">${ICON.close}</button></label></div>
  <div class="stypes">${[['track', 'Songs'], ['artist', 'Artists'], ['album', 'Albums'], ['playlist', 'Playlists']].map(([k, n]) => `<button class="stype" data-stype="${k}">${n}</button>`).join('')}</div>
  <div class="sres"></div>
</div>
<div class="idle hidden" aria-hidden="true"><div class="hand h"></div><div class="hand m"></div></div>
<div class="ring hidden" role="dialog" aria-label="Doorbell">
  <div class="live" data-ringlive></div>
  <div class="ring-tag"><i></i>Someone’s at the front door</div>
  <div class="ring-note">Goes back by itself after 1 minute</div>
  <button class="ring-close">${ICON.close}Close</button>
</div>
<div class="pop hidden" data-popbox="zone" style="top:auto;bottom:250px;right:auto;left:300px"><h3>Play on</h3><div class="zrow" id="zrow"></div></div>
<div class="themes hidden" role="dialog" aria-label="Colours"><h3>Colours</h3><div class="tgrid"></div></div>
<div class="toast"></div>`;
  }

  _start() {
    this._stop();
    this._fit();
    this._ro = new ResizeObserver(() => this._fit());
    this._ro.observe(this);
    window.addEventListener('resize', this._fitBound = () => this._fit());
    this._tick();
    this._clockT = setInterval(() => this._tick(), 1000);
    this._histT = setInterval(() => { this._loadHistory(); this._warmSnaps(); }, 5 * 60 * 1000);
    this._lastTouch = Date.now();
    this._snowShown = null;
    this._syncSnow();
    this._kiosk(true);
  }

  // Full screen: hide Home Assistant's top bar and sidebar while this dashboard is open.
  _kiosk(on) {
    if (on && (!this._config.kiosk || /[?&]kiosk=off/.test(location.search))) return;
    try {
      const add = (root, id, css) => {
        if (!root) return;
        let st = root.querySelector('#' + id);
        if (!on) { if (st) st.remove(); return; }
        if (!st) { st = document.createElement('style'); st.id = id; st.textContent = css; root.appendChild(st); }
      };
      let n = this, hui = null;
      while (n && !hui) { const r = n.getRootNode(); if (r && r.host && r.host.localName === 'hui-root') hui = r; n = r && r.host; }
      add(hui, 'cp-kiosk', '.header,.toolbar,app-header{display:none!important}#view,hui-view-container{padding-top:0!important;min-height:100vh!important;margin-top:0!important}:host{--header-height:0px!important}');
      const ha = document.querySelector('home-assistant'), main = ha && ha.shadowRoot && ha.shadowRoot.querySelector('home-assistant-main');
      add(main && main.shadowRoot, 'cp-kiosk', 'ha-sidebar{display:none!important}ha-drawer{--mdc-drawer-width:0px!important;--ha-sidebar-width:0px!important}');
      setTimeout(() => this._fit(), 50);
    } catch (e) { /* not inside Home Assistant (preview) */ }
  }

  _stop() {
    this._kiosk(false);
    clearInterval(this._clockT); clearInterval(this._histT);
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._fitBound) window.removeEventListener('resize', this._fitBound);
  }

  // Fill the space below any HA header, keep the 1280x800 design and scale it to fit.
  _fit() {
    const top = Math.max(0, this.getBoundingClientRect().top);
    const h = Math.max(300, window.innerHeight - top);
    this.style.height = h + 'px';
    const w = this.clientWidth || window.innerWidth;
    const s = Math.min(w / 1280, h / 800);
    const st = this.$('.stage');
    st.style.transform = `translate(${(w - 1280 * s) / 2}px, ${(h - 800 * s) / 2}px) scale(${s})`;
    this._scale = s;
  }

  // ------------------------------------------------------------ events

  _wire() {
    const r = this._root;
    // Any touch counts as activity; a touch on the idle clock only wakes it.
    r.addEventListener('pointerdown', (e) => {
      this._lastTouch = Date.now();
      if (this._config.chime && !this._actx) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this._actx = new AC(); } catch (er) { /* none */ } }
      if (this._idle) { e.stopPropagation(); e.preventDefault(); this._setIdle(false); this._swallow = true; }
    }, true);
    r.addEventListener('click', (e) => { if (this._swallow) { e.stopPropagation(); e.preventDefault(); this._swallow = false; } }, true);
    r.addEventListener('pointerup', () => { setTimeout(() => { this._swallow = false; }, 400); }, true);

    r.addEventListener('pointerdown', (e) => {
      if (this._popOpen && !e.target.closest('.pop,[data-pop]')) this._popClose();
    });
    this.$$('.circle').forEach((el) => this._wireCircle(el));
    // Fast taps: a button acts when the finger lifts, even if it slid a little on the way.
    // (Android drops the click when a finger moves more than a few pixels, so taps needed 2-3 tries.)
    let tp = null;
    r.addEventListener('pointerdown', (e) => {
      const btn = !this._swallow && !this._idle && e.isPrimary && e.target.closest('button');
      tp = btn && !btn.classList.contains('circle') ? { b: btn, x: e.clientX, y: e.clientY, id: e.pointerId } : null;
    }, true);
    r.addEventListener('pointerup', (e) => {
      const t = tp; tp = null;
      if (!t || e.pointerId !== t.id || this._swallow) return;
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) / (this._scale || 1) > 30) return; // that was a swipe, not a tap
      this._tapped = { b: t.b, at: Date.now() };
      this._act(t.b);
    }, true);
    r.addEventListener('pointercancel', () => { tp = null; }, true);
    r.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t || !r.contains(t)) return;
      if (this._tapped && this._tapped.b === t && Date.now() - this._tapped.at < 1000) { this._tapped = null; return; } // already done on lift
      this._act(t);
    });
    this._act = (t) => {
      if (t.dataset.open) return this._open(t.dataset.open);
      if (t.hasAttribute('data-goidle')) { this._popClose(); return this._setIdle(true); }
      if (t.dataset.pop) return this._popToggle(t.dataset.pop);
      if (t.dataset.setp) return this._setpStep(+t.dataset.setp);
      if (t.dataset.theme) return this._pickTheme(t.dataset.theme);
      if (t.dataset.zone) return this._toggleZone(t.dataset.zone);
      if (t.dataset.cam) return this._camZoom(t.dataset.cam);
      if (t.dataset.sc != null) return this._runShortcut(+t.dataset.sc);
      if (t.hasAttribute('data-pp')) return this._playPause();
      if (t.dataset.vstep) return this._volStep(+t.dataset.vstep);
      if (t.dataset.zstep) return this._zoneStep(t.dataset.zid, +t.dataset.zstep);
      if (t.dataset.skip) return this._skip(+t.dataset.skip);
      if (t.classList.contains('sback')) return this._searchOpen(false);
      if (t.classList.contains('backb')) return this._open(this._screen === 'room' ? 'big' : 'home');
      if (t.classList.contains('ring-close')) return this._ring(false);
      if (t.dataset.act) return this._detailAction(t);
      if (t.classList.contains('sclear')) { const i = this.$('.sbox input'); i.value = ''; i.focus(); return this._searchRun(''); }
      if (t.dataset.stype) { this._sType = t.dataset.stype; return this._searchRun(this.$('.sbox input').value, true); }
      if (t.dataset.sres != null) return this._searchPlay(+t.dataset.sres);
    };
    this._wireSearch();
    this._wireSwipe(this.$('.spot'));
    this._wireCornerSwipe(r);
    this._wireCamSwipe(this.$('.camsbtn'));
    this._wirePinchBack(this.$('.detail'));
    this._wireBars(r);
  }

  _wireCircle(el) {
    const k = el.dataset.c;
    const pts = new Map();
    el.addEventListener('pointerdown', (e) => {
      if (this._swallow) return;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { this._pinch = { k, d0: this._dist(pts) }; this._drag = null; el.classList.remove('dragging'); return; }
      const lvl = this._shown(k);
      this._drag = { k, el, y: e.clientY, start: lvl.on ? lvl.bri : 0, moved: false, v: null };
      clearTimeout(this._lpT);
      this._lpT = setTimeout(() => { // long-press opens the circle's screen
        const d = this._drag;
        if (d && d.k === k && !d.moved) { this._drag = null; el.classList.remove('dragging'); this._open(k); }
      }, 550);
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._pinch && pts.size >= 2) {
        if (this._dist(pts) - this._pinch.d0 > 50 * (this._scale || 1)) { this._pinch = null; pts.clear(); this._open(k); }
        return;
      }
      const d = this._drag;
      if (!d || d.k !== k || k === 'kobe') return;
      const dy = (d.y - e.clientY) / (this._scale || 1);
      if (!d.moved && Math.abs(dy) < 8) return;
      d.moved = true;
      clearTimeout(this._lpT);
      el.classList.add('dragging');
      d.v = clamp(Math.round(d.start + dy / 3.6), 0, 100); // two circle-heights = 0 to 100%
      this._want(k, { on: d.v > 0, bri: d.v });
      this._sendGroupBri(k, d.v, false);
    });
    const end = (e) => {
      clearTimeout(this._lpT);
      pts.delete(e.pointerId);
      if (pts.size === 0) this._pinch = null;
      const d = this._drag;
      if (!d || d.k !== k) return;
      this._drag = null;
      el.classList.remove('dragging');
      if (e.type === 'pointercancel') return;
      if (d.moved) this._sendGroupBri(k, d.v, true);
      else if (k === 'kobe') this._open('kobe'); // tap, pinch or hold: all open Kobe's screen with his lights on
      else this._toggleGroup(k);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  // Pinch in (two fingers together) on an open screen: a big camera goes back to normal first, otherwise back home.
  _wirePinchBack(el) {
    const pts = new Map();
    let d0 = null;
    const down = (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) d0 = this._dist(pts);
    };
    const move = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size < 2 || d0 == null) return;
      if (d0 - this._dist(pts) > 60 * (this._scale || 1)) {
        d0 = null; pts.clear();
        this._bar = null;
        if (this._camBig) this._camZoom(this._camBig); else this._open('home');
      }
    };
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = null; };
    el.addEventListener('pointerdown', down, true);
    el.addEventListener('pointermove', move, true);
    el.addEventListener('pointerup', up, true);
    el.addEventListener('pointercancel', up, true);
  }

  _dist(pts) { const [a, b] = Array.from(pts.values()); return Math.hypot(a.x - b.x, a.y - b.y); }

  _wireSwipe(el) {
    let sx = null, sy = null, d0 = null;
    const pts = new Map();
    el.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { d0 = this._dist(pts); sx = null; return; } // two fingers: a pinch, not a swipe
      sx = e.clientX; sy = e.clientY; this._volTouch();
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2 && d0 != null && this._dist(pts) - d0 > 50 * (this._scale || 1)) { d0 = null; pts.clear(); this._open('spot'); }
    });
    const lift = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = null; };
    el.addEventListener('pointerup', lift, true);
    el.addEventListener('pointercancel', lift, true);
    el.addEventListener('pointerup', (e) => {
      if (sx == null) return;
      const dx = (e.clientX - sx) / (this._scale || 1), dy = (e.clientY - sy) / (this._scale || 1);
      sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        this._swiped = true; setTimeout(() => { this._swiped = false; }, 350);
        this._skip(dx < 0 ? 1 : -1); // swipe left = next, swipe right = previous
      }
    });
    el.addEventListener('pointercancel', () => { sx = null; });
    el.addEventListener('click', (e) => { if (this._swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // Swipe left on the camera button (or tap it) to see all the cameras.
  _wireCamSwipe(el) {
    let sx = null, sy = null;
    el.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; el.setPointerCapture && el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointerup', (e) => {
      if (sx == null) return;
      const dx = (e.clientX - sx) / (this._scale || 1), dy = (e.clientY - sy) / (this._scale || 1);
      sx = null;
      if (dx < -30 && Math.abs(dx) > Math.abs(dy)) { this._swallowCam = true; setTimeout(() => { this._swallowCam = false; }, 350); this._open('cams'); }
    });
    el.addEventListener('pointercancel', () => { sx = null; });
    el.addEventListener('click', (e) => { if (this._swallowCam) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  // Horizontal (.hbar) and vertical (.vbar) drag sliders, by event delegation.
  _wireBars(r) {
    r.addEventListener('pointerdown', (e) => {
      const bar = e.target.closest('.hbar,.vbar');
      if (!bar || this._swallow) return;
      bar.setPointerCapture && bar.setPointerCapture(e.pointerId);
      this._bar = bar;
      this._barMove(e);
    });
    r.addEventListener('pointermove', (e) => { if (this._bar) this._barMove(e); });
    const up = (e) => { if (!this._bar) return; this._barMove(e, true); this._bar = null; };
    r.addEventListener('pointerup', up);
    r.addEventListener('pointercancel', () => { this._bar = null; });
  }

  _barMove(e, final) {
    const bar = this._bar, rc = bar.getBoundingClientRect();
    const v = bar.classList.contains('vbar')
      ? clamp(Math.round((rc.bottom - e.clientY) / rc.height * 100), 0, 100)
      : clamp(Math.round((e.clientX - rc.left) / rc.width * 100), 0, 100);
    this._paintBar(bar, v);
    const key = bar.dataset.hbar || bar.dataset.vbar;
    if (key === 'vol') { this._volTouch(); this._throttle('vol', final, () => this._call('media_player', 'volume_set', { entity_id: this._spotify, volume_level: v / 100 })); }
    else if (key.startsWith('room:')) {
      const g = this._rooms().find((x) => x.name === key.slice(5));
      if (g) this._throttle(key, final, () => this._setBri(g.ids.filter((i) => this._ok(i)), v));
      const tile = bar.closest('.ltile'); if (tile) { tile.classList.toggle('on', v > 0); tile.querySelector('.lsub').textContent = v > 0 ? v + '%' : 'Off'; }
    }
    else if (key.startsWith('zvol:')) { const id = key.slice(5); this._volTouch(); this._throttle(key, final, () => this._call('media_player', 'volume_set', { entity_id: id, volume_level: v / 100 })); const pc = bar.closest('.zv'); if (pc) pc.querySelector('.zpct').textContent = v + '%'; }
    else if (key.startsWith('grp:')) { const k = key.slice(4); this._want(k, { on: v > 0, bri: v }); this._sendGroupBri(k, v, final); }
    else this._throttle(key, final, () => this._setBri([key], v));
  }

  _paintBar(bar, v) {
    const f = bar.querySelector('.f'), k = bar.querySelector('.k');
    if (bar.classList.contains('vbar')) f.style.height = v + '%';
    else { f.style.width = v + '%'; if (k) k.style.left = v + '%'; }
    bar.setAttribute('aria-valuenow', v);
  }

  // Send at most every 300 ms while dragging, and always on release.
  _throttle(key, final, fn) {
    const p = this._pending[key] || (this._pending[key] = { t: 0, timer: null });
    clearTimeout(p.timer);
    const now = Date.now();
    if (final || now - p.t > 300) { p.t = now; fn(); }
    else p.timer = setTimeout(() => { p.t = Date.now(); fn(); }, 300 - (now - p.t));
    this._holdUntil = Date.now() + 1500;
  }

  // ------------------------------------------------------------ lights

  _level(k) {
    if (k === 'kobe') { const ids = this._groupList('kobe'); return { on: ids.some((i) => this._on(i)), bri: 100, ok: ids.some((i) => this._ok(i)) }; }
    const ids = this._groupList(k === 'acc' ? 'accent_lights' : 'big_lights');
    const on = ids.filter((i) => this._on(i));
    const bri = on.length ? Math.round(on.reduce((a, i) => a + this._bri(i), 0) / on.length) : 0;
    return { on: on.length > 0, bri, ok: ids.some((i) => this._ok(i)) };
  }

  _paintCircle(k, lv) {
    const el = this.$(`.circle[data-c="${k}"]`);
    const left = k === 'kobe' && this._kobeOffAt ? Math.max(0, this._kobeOffAt - Date.now()) : null;
    const level = left != null ? left / 30 : lv.on ? (k === 'kobe' ? 100 : lv.bri) : 0;
    el.querySelector('.lvl').style.height = level + '%';
    el.classList.toggle('on', lv.on);
    el.classList.toggle('full', level >= 100);
    el.classList.toggle('unavail', lv.ok === false);
    el.style.boxShadow = lv.on ? `0 0 ${Math.round(10 + level * 0.4)}px rgba(var(--accent-rgb),${(0.12 + level * 0.0025).toFixed(2)})` : 'none';
    el.querySelector('.pct').textContent = left != null ? `Off in ${Math.max(1, Math.ceil(left / 1000))}` : lv.on ? (k === 'kobe' ? this._kobeFor() : lv.bri + '%') : 'Off';
    const name = { acc: 'Accent lights', big: 'Big lights', kobe: 'Kobe' }[k];
    el.setAttribute('aria-label', `${name}, ${lv.on ? (k === 'kobe' ? 'on' : 'on at ' + lv.bri + ' percent') : 'off'}. ${k === 'kobe' ? 'Tap to watch the backyard' : 'Tap to switch, drag up or down to dim'}`);
    el.setAttribute('aria-pressed', lv.on);
  }

  // How long Kobe has been out, as a running clock on his screen.
  _paintKobeTimer() {
    const el = this.$('#kobet'); if (!el) return;
    const on = this._groupList('kobe').filter((i) => this._on(i)).map((i) => new Date(this._st(i).last_changed || this._st(i).last_updated).getTime());
    if (!on.length) { el.innerHTML = ''; return; }
    const sec = Math.max(0, Math.floor((Date.now() - Math.min(...on)) / 1000));
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, ss = String(sec % 60).padStart(2, '0');
    el.innerHTML = `<span>Out for</span>${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${ss}`;
  }

  // Leaving Kobe's screen: the circle drains over 3 seconds, then the backyard lights go off.
  _kobeOffStart() {
    this._kobeOffCancel();
    this._kobeOffAt = Date.now() + 3000;
    const el = this.$('.circle[data-c="kobe"]');
    el.classList.add('dragging'); // smooth, continuous drain
    this._kobeOffT = setInterval(() => {
      if (Date.now() >= this._kobeOffAt) {
        this._kobeOffCancel();
        const ids = this._groupList('kobe');
        if (ids.length) this._call('homeassistant', 'turn_off', { entity_id: ids });
        this._want('kobe', { on: false, bri: 0 });
      } else this._paintCircle('kobe', this._shown('kobe'));
    }, 100);
    this._paintCircle('kobe', this._shown('kobe'));
  }

  _kobeOffCancel() {
    clearInterval(this._kobeOffT);
    this._kobeOffT = null; this._kobeOffAt = null;
    const el = this.$('.circle[data-c="kobe"]');
    if (el) { el.classList.remove('dragging'); this._paintCircle('kobe', this._shown('kobe')); }
  }

  _kobeFor() {
    const on = this._groupList('kobe').filter((i) => this._on(i)).map((i) => new Date(this._st(i).last_changed || this._st(i).last_updated).getTime());
    if (!on.length) return 'Out back';
    const m = Math.floor((Date.now() - Math.min(...on)) / 60000);
    return m < 1 ? 'Out now' : m < 60 ? `Out ${m} min` : `Out ${Math.floor(m / 60)} h ${m % 60} min`;
  }

  _isNight() {
    const h = new Date().getHours(), a = +this._config.night_start, b = +this._config.night_end;
    return a > b ? (h >= a || h < b) : (h >= a && h < b);
  }

  _toggleGroup(k) {
    const lv = this._level(k);
    if (k === 'kobe') {
      const ids = this._groupList('kobe');
      if (ids.length) this._call('homeassistant', lv.on ? 'turn_off' : 'turn_on', { entity_id: ids });
      this._want(k, { on: !lv.on, bri: 100 });
      return;
    }
    const ids = this._groupList(k === 'acc' ? 'accent_lights' : 'big_lights').filter((i) => this._ok(i));
    if (!ids.length) return this._toast('No lights found for this circle');
    const night = !lv.on && this._isNight();
    if (lv.on) this._call('light', 'turn_off', { entity_id: ids });
    else if (night) this._call('light', 'turn_on', { entity_id: ids, brightness_pct: +this._config.night_level });
    else this._turnOnRemembered(ids);
    this._rememberBri();
    const avg = ids.reduce((a, i) => a + (this._lastBri[i] || 80), 0) / ids.length;
    this._want(k, { on: !lv.on, bri: lv.on ? 0 : night ? +this._config.night_level : Math.round(avg) });
  }

  // Show what was asked for right away and keep showing it until Home Assistant reports the
  // lights got there (some, like cloud lamps, take a few seconds), or 10 seconds pass.
  _want(k, lv) {
    this._wanted = this._wanted || {};
    this._wanted[k] = Object.assign({}, lv, { until: Date.now() + 10000 });
    this._paintCircle(k, lv);
  }

  _shown(k) {
    const real = this._level(k), w = this._wanted && this._wanted[k];
    if (!w) return real;
    const reached = real.on === w.on && (!w.on || k === 'kobe' || Math.abs(real.bri - w.bri) <= 3);
    if (reached || Date.now() > w.until) { delete this._wanted[k]; return real; }
    return Object.assign({}, real, { on: w.on, bri: w.bri });
  }

  _sendGroupBri(k, v, final) {
    const ids = this._groupList(k === 'acc' ? 'accent_lights' : 'big_lights').filter((i) => this._ok(i));
    this._throttle('grp:' + k, final, () => this._setBri(ids, v));
  }

  // Lutron (and some others) turn on at 100% when HA has no brightness to restore, e.g. after a
  // restart or after the light was used at the wall. So always send the level each light last had.
  _rememberBri() {
    if (!this._lastBri) { try { this._lastBri = JSON.parse(localStorage.getItem('calm-panel-bri') || '{}'); } catch (e) { this._lastBri = {}; } }
    let changed = false;
    (this._config.accent_lights || []).concat(this._config.big_lights || []).forEach((id) => {
      const s = this._st(id);
      if (s && s.state === 'on' && s.attributes.brightness) {
        const v = Math.max(1, Math.round(s.attributes.brightness / 2.55));
        if (this._lastBri[id] !== v) { this._lastBri[id] = v; changed = true; }
      }
    });
    if (changed) { try { localStorage.setItem('calm-panel-bri', JSON.stringify(this._lastBri)); } catch (e) { /* private mode */ } }
  }

  _turnOnRemembered(ids) {
    this._rememberBri();
    const byLevel = {};
    ids.forEach((id) => { const v = this._lastBri[id] || 80; (byLevel[v] = byLevel[v] || []).push(id); });
    Object.keys(byLevel).forEach((v) => this._call('light', 'turn_on', { entity_id: byLevel[v], brightness_pct: +v }));
  }

  _setBri(ids, v) {
    if (!ids.length) return;
    if (v <= 0) this._call('light', 'turn_off', { entity_id: ids });
    else this._call('light', 'turn_on', { entity_id: ids, brightness_pct: v });
  }

  _applyMood(i) {
    const m = MOODS[i];
    const ids = this._groupList('accent_lights').filter((id) => this._ok(id));
    const color = shuffle(ids.filter((id) => this._colorable(id)));
    const pool = shuffle(m.colors);
    let n = Math.floor(Math.random() * pool.length);
    color.forEach((id) => {
      const s = this._st(id), modes = s.attributes.supported_color_modes || [];
      if (m.kelvin && modes.includes('color_temp')) this._call('light', 'turn_on', { entity_id: id, color_temp_kelvin: m.kelvin });
      else this._call('light', 'turn_on', { entity_id: id, rgb_color: pool[(n++) % pool.length] });
    });
    const plain = ids.filter((id) => !color.includes(id) && !this._on(id));
    if (plain.length) this._turnOnRemembered(plain);
  }

  // ------------------------------------------------------------ music

  _sp() { return this._st(this._spotify); }
  _playing() { const s = this._sp(); return !!s && s.state === 'playing'; }

  _runShortcut(i) {
    const s = this._shortcuts[i];
    this._volTouch();
    if (!s) return;
    this._activeShortcut = i;
    if (s.script) return this._call('script', 'turn_on', { entity_id: s.script });
    if (s.uri && this._spotify) {
      const go = () => this._call('media_player', 'play_media', { entity_id: this._spotify, media_content_id: s.uri, media_content_type: s.type || 'playlist' });
      if (s.source) this._call('media_player', 'select_source', { entity_id: this._spotify, source: s.source }).then(go);
      else go();
      return;
    }
    this._toast(`Set up the ${s.name} shortcut in the card settings`);
  }

  _playPause() {
    if (!this._spotify) return this._toast('No Spotify player found');
    this._volTouch();
    this._call('media_player', 'media_play_pause', { entity_id: this._spotify });
  }

  _skip(dir) {
    if (!this._spotify) return;
    this._volTouch();
    this._call('media_player', dir > 0 ? 'media_next_track' : 'media_previous_track', { entity_id: this._spotify });
    const w = this.$('.song-wrap');
    w.classList.remove('out-l', 'out-r'); void w.offsetWidth;
    w.classList.add(dir > 0 ? 'out-r' : 'out-l');
    requestAnimationFrame(() => requestAnimationFrame(() => w.classList.remove('out-l', 'out-r')));
  }

  _zoneStep(id, d) {
    const s = this._st(id); if (!s) return;
    this._volTouch();
    const v = clamp(Math.round(((s.attributes.volume_level || 0) * 100) + d), 0, 100);
    const card = this.$(`.zv[data-zv="${id}"]`);
    if (card) { this._paintBar(card.querySelector('.hbar'), v); card.querySelector('.zpct').textContent = v + '%'; }
    this._call('media_player', 'volume_set', { entity_id: id, volume_level: v / 100 });
    this._holdUntil = Date.now() + 1500;
  }

  _volStep(d) {
    const s = this._sp(); if (!s) return;
    this._volTouch();
    const v = clamp(Math.round(((s.attributes.volume_level || 0) * 100) + d), 0, 100);
    this.$$('[data-hbar="vol"]').forEach((b) => this._paintBar(b, v));
    this._call('media_player', 'volume_set', { entity_id: this._spotify, volume_level: v / 100 });
    this._holdUntil = Date.now() + 1500;
  }

  // The volume card shows when you touch the music and stays while it plays;
  // 5 seconds after the music stops (or after your last touch, if nothing plays) it fades.
  _volTouch() { this._volShown = true; this._volArm(true); }
  _volArm(touched) {
    const playing = this._playing();
    if (playing) { clearTimeout(this._volT); this._volT = null; this._volShown = true; }
    else if (touched || this._wasPlaying || (this._volShown && !this._volT)) {
      clearTimeout(this._volT);
      this._volT = setTimeout(() => { this._volT = null; if (!this._playing()) { this._volShown = false; this._paintVol(); } }, 5000);
    }
    this._wasPlaying = playing;
    this._paintVol();
  }
  _paintVol() {
    const v = this.$('[data-vol]');
    v.classList.toggle('hidden', !this._volShown);
    v.querySelectorAll('button').forEach((b) => { b.tabIndex = this._volShown ? 0 : -1; });
  }

  // playlists can be full entries ({name, uri}), just names, or a label with the Spotify playlist to
  // look up ({name: 'Dine', playlist: 'Dinner Jazz'}); names are looked up in your Spotify library.
  async _loadPlaylists() {
    const want = (this._config.playlists || []).slice(0, 5).map((p) => (typeof p === 'string' ? { name: p } : p));
    if (want.length && want.every((p) => p.uri)) { this._playlists = want; return; }
    if (want.length) this._playlists = want.map((p) => Object.assign({ missing: !p.uri }, p));
    // The Spotify entity can only browse while it's active; a Sonos player can always browse the Spotify library.
    const srcs = [this._spotifySrc, this._spotify].filter((x, i, l) => x && l.indexOf(x) === i);
    const browse = (src, c) => this._hass.callWS(Object.assign({ type: 'media_player/browse_media', entity_id: src }, c ? { media_content_id: c.media_content_id, media_content_type: c.media_content_type } : {}));
    const isPl = (c) => /current_user_playlists/.test(c.media_content_id || '') || /^playlists$/i.test(c.title || '');
    let res = null;
    for (const src of srcs) {
      try {
        let root = await browse(src);
        let kid = (root.children || []).find(isPl);
        if (!kid) {
          const lib = (root.children || []).find((c) => /^spotify:\/\//.test(c.media_content_id || ''));
          if (lib) { root = await browse(src, lib); kid = (root.children || []).find(isPl); }
        }
        if (kid) { res = await browse(src, kid); break; }
      } catch (e) { /* try the next player */ }
    }
    if (!res) return;
    try {
      const all = (res.children || []).map((c) => ({ name: c.title, uri: c.media_content_id, type: c.media_content_type, image: c.thumbnail }));
      const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      this._playlists = want.length
        ? want.map((p) => {
          if (p.uri) return p;
          const q = norm(p.playlist || p.name);
          const m = all.find((c) => norm(c.name) === q) || all.find((c) => norm(c.name).includes(q));
          return m ? Object.assign({}, m, { name: p.name, sub: m.name }) : { name: p.name, missing: true };
        })
        : all.slice(0, 5);
      if (this._screen === 'spot') this._renderDetail();
    } catch (e) { /* no browse support: list stays as configured */ }
  }

  _playPlaylist(p) {
    this._volTouch();
    let id = p.uri, type = p.type || 'playlist';
    // Playing on a speaker that isn't the Spotify entity (e.g. Sonos): hand it a plain Spotify link.
    if (this._spotify !== this._spotifySrc) {
      const m = /spotify:(playlist|album|artist|track):([A-Za-z0-9]+)/.exec(id || '');
      if (m) { id = `https://open.spotify.com/${m[1]}/${m[2]}`; type = m[1] === 'track' ? 'music' : 'playlist'; }
    }
    this._call('media_player', 'play_media', { entity_id: this._spotify, media_content_id: id, media_content_type: type, enqueue: 'replace' });
  }

  // ------------------------------------------------------------ climate

  // Nest doesn't report its time-to-temperature, so estimate it from how fast the room has been warming.
  async _loadHistory() {
    const id = this._climate;
    if (!id || !this._hass.callApi) return;
    try {
      const start = new Date(Date.now() - 90 * 60000).toISOString();
      const res = await this._hass.callApi('GET', `history/period/${start}?filter_entity_id=${id}&significant_changes_only=0`);
      const rows = (res && res[0]) || [];
      this._samples = rows.map((r) => ({ t: new Date(r.last_updated || r.last_changed).getTime(), temp: r.attributes && r.attributes.current_temperature, heating: r.attributes && r.attributes.hvac_action === 'heating' }))
        .filter((s) => typeof s.temp === 'number');
    } catch (e) { this._samples = this._samples || []; }
  }

  _sample() {
    const s = this._st(this._climate); if (!s) return;
    const temp = s.attributes.current_temperature;
    if (typeof temp !== 'number') return;
    this._samples = this._samples || [];
    const last = this._samples[this._samples.length - 1];
    if (!last || last.temp !== temp || last.heating !== (s.attributes.hvac_action === 'heating')) {
      this._samples.push({ t: Date.now(), temp, heating: s.attributes.hvac_action === 'heating' });
      if (this._samples.length > 200) this._samples.shift();
    }
  }

  _eta(cur, target) {
    const s = this._samples || [];
    let i = s.length - 1;
    while (i > 0 && s[i - 1].heating) i--; // start of the current heating run
    const run = s.slice(i).filter((x) => x.heating);
    let rate = null; // degrees per minute
    if (run.length >= 2) {
      const a = run[0], b = run[run.length - 1];
      const mins = (b.t - a.t) / 60000;
      if (mins >= 5 && b.temp > a.temp) rate = (b.temp - a.temp) / mins;
    }
    if (!rate) return null;
    const m = (target - cur) / rate;
    if (!(m > 0) || m > 240) return null;
    return m < 5 ? 'a few min' : 'about ' + Math.round(m / 5) * 5 + ' min';
  }

  // ------------------------------------------------------------ screens

  // auto = the card went back by itself (time-out, idle clock); only leaving Kobe's screen by hand
  // starts the 3-second countdown that turns the backyard lights off.
  _open(which, auto) {
    if (!auto && this._screen === 'kobe' && which !== 'kobe' && this._level('kobe').on) this._kobeOffStart();
    // Opening Kobe's screen (tap, pinch, long-press or the name) always turns his backyard lights on
    if (which === 'kobe' && this._screen !== 'kobe') {
      if (this._kobeOffAt) this._kobeOffCancel();
      if (!this._shown('kobe').on) {
        const ids = this._groupList('kobe');
        if (ids.length) this._call('homeassistant', 'turn_on', { entity_id: ids });
        this._want('kobe', { on: true, bri: 100 });
      }
    }
    this._popClose();
    if (which !== 'spot') this._searchOpen(false);
    if (which !== this._screen) this._camBig = null;
    this._screen = which;
    this.$('.pile').style.opacity = which === 'home' ? '' : '0'; // keep the drift off the busy screens
    const home = this.$('[data-screen="home"]'), det = this.$('[data-screen="detail"]');
    if (which === 'home') this.$('.detail').innerHTML = ''; // stops any camera video
    home.classList.toggle('hidden', which !== 'home');
    det.classList.toggle('hidden', which === 'home');
    if (which !== 'home') this._renderDetail();
  }

  _head(title, sub, right) {
    return `<div class="dhead"><button class="backb" aria-label="Back to home">${ICON.back}</button>
      <div class="dtitle"><h1>${esc(title)}</h1><div>${esc(sub)}</div></div>${right || ''}</div>`;
  }

  _renderDetail() {
    if (this._bar || this._drag) return; // don't redraw under a finger
    const el = this.$('.detail');
    const w = this._screen;
    if (w === 'acc') el.innerHTML = this._accHtml();
    else if (w === 'big') el.innerHTML = this._bigHtml();
    else if (w === 'room') el.innerHTML = this._roomHtml();
    else if (w === 'kobe') el.innerHTML = this._kobeHtml();
    else if (w === 'spot') el.innerHTML = this._spotHtml();
    else if (w === 'cams') el.innerHTML = this._camsHtml();
    this._mountLives(el);
    if (w === 'kobe') this._paintKobeTimer();
    this._detailKey = this._detailSig();
  }

  // Redraw only when something the open screen shows has changed.
  _detailSig() {
    const w = this._screen, h = this._hass;
    let ids = [];
    if (w === 'acc') ids = this._config.accent_lights || [];
    else if (w === 'big') ids = this._config.big_lights || [];
    else if (w === 'room') ids = ((this._rooms().find((x) => x.name === this._room) || {}).ids) || [];
    else if (w === 'kobe') ids = (this._config.kobe || []).concat(this._cameras || []);
    else if (w === 'spot') ids = [this._spotify].concat((this._zones || []).map((z) => z.entity));
    else if (w === 'cams') ids = this._allCams || [];
    return w + ids.map((i) => { const s = h.states[i], wa = this._wantOf(i); return (wa ? (wa.on ? 'W1' : 'W0') : '') + (s ? s.last_updated + (w === 'kobe' && i.startsWith('camera.') ? s.attributes.access_token : '') : 'x'); }).join('|');
  }

  _lightTile(id, opts) {
    const on = this._on(id), ok = this._ok(id), s = this._st(id), b = this._bri(id);
    const rgb = s && s.attributes.rgb_color;
    const dot = opts.dot ? `<span class="ldot" style="${on ? `background:${rgb ? `rgb(${rgb.join(',')})` : '#FFD59A'};box-shadow:0 0 18px ${rgb ? `rgb(${rgb.join(',')})` : '#FFD59A'}` : ''}"></span>` : ICON.bulb;
    const sub = !ok ? 'Offline' : on ? (opts.dot ? (this._colorable(id) ? 'Colour' : 'White') + ' · ' : '') + b + '%' : 'Off';
    return `<div class="ltile${on ? ' on' : ''}${ok ? '' : ' unavail'}">
      <button class="ltog${opts.dot ? '' : ' col'}" data-act="toggle" data-id="${esc(id)}" aria-pressed="${on}">${dot}
        <span style="min-width:0"><span class="lname">${esc(this._tileName(id, opts.area))}</span><span class="lsub">${sub}</span></span></button>
      <div class="vbar" data-vbar="${esc(id)}" role="slider" aria-label="${esc(this._name(id))} brightness" aria-valuenow="${b}"><div class="f" style="height:${on ? b : 0}%"></div></div>
    </div>`;
  }

  _tileName(id, area) {
    const n = this._name(id);
    if (!area || area === 'Other') return n;
    const own = this._areaOf(id);
    if (own !== area && own !== 'Other') return own; // a light moved into this room goes by its own room's name
    const rest = n.replace(new RegExp('^' + area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s+', 'i'), '');
    return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : n;
  }

  _accHtml() {
    const lv = this._level('acc');
    const ids = this._groupList('accent_lights');
    const moods = MOODS.map((m, i) => `<button class="mood" data-act="mood" data-i="${i}"><span class="dots">${m.colors.map((c) => `<i style="background:rgb(${c.join(',')})"></i>`).join('')}</span>${esc(m.name)}</button>`).join('');
    const cols = ids.length > 6 ? 4 : 3;
    return this._head('Accent lights', 'LED strips, lamps and cove',
      `<button class="pill${lv.on ? ' on' : ''}" data-act="grp" data-k="acc">${lv.on ? 'All on' : 'All off'}</button>
       <div class="hbar" data-hbar="grp:acc" style="width:260px" role="slider" aria-label="All accent lights brightness"><div class="f" style="width:${lv.bri}%"></div><div class="k" style="left:${lv.bri}%"></div></div>`) + `
      <div><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 class="h2">Colour moods</h2><span style="font-size:14px;color:var(--muted)">Each press shuffles which light gets which colour</span></div>
      <div class="moods">${moods}</div></div>
      <div style="flex:1;min-height:0;display:flex;flex-direction:column"><h2 class="h2">Lights</h2>
      <div class="grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:minmax(0,1fr)">${ids.map((id) => this._lightTile(id, { dot: true })).join('') || '<div class="empty">No accent lights found</div>'}</div></div>`;
  }

  // The room a light is in, from Home Assistant's areas (the entity's own, else its device's).
  _areaOf(id) {
    const h = this._hass, e = h.entities && h.entities[id];
    let a = e && e.area_id;
    if (!a && e && e.device_id && h.devices && h.devices[e.device_id]) a = h.devices[e.device_id].area_id;
    return (a && h.areas && h.areas[a] && h.areas[a].name) || 'Other';
  }

  // Big lights by room. room_of moves a light into another room (the stairs belong to the foyer).
  _rooms() {
    const map = this._config.room_of || {};
    const rooms = [];
    this._groupList('big_lights').forEach((id) => {
      const n = map[id] || this._areaOf(id);
      let g = rooms.find((x) => x.name === n);
      if (!g) rooms.push(g = { name: n, ids: [] });
      g.ids.push(id);
    });
    return rooms;
  }

  _roomTile(g) {
    const ok = g.ids.filter((i) => this._ok(i));
    const on = ok.filter((i) => this._on(i));
    const bri = on.length ? Math.round(on.reduce((a, i) => a + this._bri(i), 0) / on.length) : 0;
    const sub = !ok.length ? 'Offline' : !on.length ? 'Off' : g.ids.length > 1 ? `${on.length} of ${g.ids.length} on · ${bri}%` : bri + '%';
    return `<div class="ltile rtile${on.length ? ' on' : ''}${ok.length ? '' : ' unavail'}">
      <div class="rbody"><button class="ltog col" data-act="room" data-room="${esc(g.name)}" aria-pressed="${on.length > 0}">${ICON.bulb}
        <span style="min-width:0"><span class="lname">${esc(g.name)}</span><span class="lsub">${sub}</span></span></button>
      <div class="vbar" data-vbar="room:${esc(g.name)}" role="slider" aria-label="${esc(g.name)} brightness" aria-valuenow="${bri}"><div class="f" style="height:${bri}%"></div></div></div>
      ${g.ids.length > 1 ? `<button class="rmore" data-act="roomopen" data-room="${esc(g.name)}">See the ${g.ids.length} lights</button>` : ''}
    </div>`;
  }

  _roomHtml() {
    const g = this._rooms().find((x) => x.name === this._room);
    if (!g) return this._bigHtml();
    const n = g.ids.length, cols = n <= 3 ? n : n === 4 ? 2 : 3;
    return this._head(g.name, `${n} lights`,
      `<button class="pill on" data-act="roomset" data-v="on">All on</button><button class="pill" data-act="roomset" data-v="off">All off</button>`) + `
      <div class="grid" style="grid-template-columns:repeat(${cols},minmax(0,1fr));grid-auto-rows:minmax(0,1fr)">${g.ids.map((id) => this._lightTile(id, { area: g.name })).join('')}</div>`;
  }

  _roomToggle(name, force) {
    const g = this._rooms().find((x) => x.name === name); if (!g) return;
    const ids = g.ids.filter((i) => this._ok(i)); if (!ids.length) return;
    const turnOn = force ? force === 'on' : !ids.some((i) => this._on(i));
    this._holdUntil = Date.now() + 4000;
    if (!turnOn) this._call('light', 'turn_off', { entity_id: ids });
    else if (this._isNight()) this._call('light', 'turn_on', { entity_id: ids, brightness_pct: +this._config.night_level });
    else this._turnOnRemembered(ids);
    return turnOn;
  }

  _bigHtml() {
    const rooms = this._rooms(), n = rooms.length;
    // 3 or fewer in a row; 4 as 2 x 2; 5 as 3 over 2; 6 as 3 x 2; more in rows of 4
    const cols = n <= 3 ? n * 2 : n === 4 ? 4 : n <= 6 ? 6 : 8;
    const span = (i) => (n <= 3 ? 2 : n === 4 ? 2 : n === 5 ? (i < 3 ? 2 : 3) : n === 6 ? 2 : 2);
    const body = rooms.map((g, i) => `<div style="display:flex;min-height:0;grid-column:span ${span(i)}">${this._roomTile(g).replace('class="ltile', 'style="flex:1" class="ltile')}</div>`).join('');
    return this._head('Big lights', 'Room by room',
      `<button class="pill on" data-act="all" data-v="on">All on</button><button class="pill" data-act="all" data-v="off">All off</button>`) + `
      ${n ? `<div class="rooms" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${body}</div>` : '<div class="empty" style="flex:1">No lights found</div>'}`;
  }

  // Live video goes in a placeholder that _mountLive fills after the screen is drawn.
  _camImg(id) {
    return this._st(id) ? `<div class="live" data-live="${esc(id)}"></div>` : '';
  }

  // Home Assistant's own camera player uses WebRTC, which starts in a fraction of a second.
  // Without it (older HA, or the preview) fall back to the slower MJPEG stream.
  _loadPlayer() {
    if (customElements.get('ha-camera-stream') || this._playerReq || !window.loadCardHelpers) return;
    const any = Object.keys(this._hass.states).find((i) => i.startsWith('camera.'));
    if (!any) return;
    this._playerReq = window.loadCardHelpers().then((h) => h.createCardElement({ type: 'picture-entity', entity: any, camera_view: 'live' })).catch(() => {});
  }

  // Big live views use the camera's sharp main stream (Reolink "_clear") when it is turned on.
  _liveId(id) {
    const c = id.replace(/_fluent$/, '_clear');
    return c !== id && this._ok(c) ? c : id;
  }

  // The last picture of the camera shows right away, on top, and fades out once the video plays.
  _mountLive(box, id) {
    const s = this._st(id);
    clearInterval(box._watch);
    box.innerHTML = '';
    if (!s) return;
    const lid = this._liveId(id), ls = this._st(lid);
    if (customElements.get('ha-camera-stream')) {
      const el = document.createElement('ha-camera-stream');
      el.hass = this._hass; el.stateObj = ls; el.muted = true; el.controls = false; el.fitMode = 'cover';
      box.appendChild(el);
    } else {
      box.innerHTML = `<img alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" onerror="this.style.visibility='hidden'" src="/api/camera_proxy_stream/${esc(lid)}?token=${esc(ls.attributes.access_token || '')}">`;
    }
    const poster = document.createElement('img');
    poster.className = 'poster'; poster.alt = ''; poster.dataset.snap = id;
    if (this._snaps && this._snaps[id]) poster.src = this._snaps[id];
    box.appendChild(poster);
    this._fetchSnap(id);
    const playing = (root) => { for (const e of root.querySelectorAll('*')) { if ((e.localName === 'video' && e.readyState >= 2) || (e.localName === 'img' && !e.classList.contains('poster') && e.naturalWidth)) return true; if (e.shadowRoot && playing(e.shadowRoot)) return true; } return false; };
    let n = 0;
    box._watch = setInterval(() => {
      if (!box.isConnected || ++n > 120) return clearInterval(box._watch);
      if (playing(box)) { poster.style.opacity = '0'; clearInterval(box._watch); }
    }, 250);
  }

  // Keep the newest picture of each camera so a screen can show it instantly next time.
  _fetchSnap(id) {
    this._snaps = this._snaps || {}; this._snapBusy = this._snapBusy || {};
    const s = this._st(id);
    if (!s || this._snapBusy[id]) return;
    this._snapBusy[id] = true;
    fetch(`/api/camera_proxy/${id}?width=640&token=${s.attributes.access_token || ''}`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (!b || !b.size) return;
        const old = this._snaps[id];
        this._snaps[id] = URL.createObjectURL(b);
        this.$$(`img[data-snap="${id}"]`).forEach((im) => { im.src = this._snaps[id]; im.style.visibility = ''; });
        if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
      })
      .catch(() => {})
      .finally(() => { this._snapBusy[id] = false; });
  }

  _warmSnaps() {
    const ids = (this._allCams || []).concat(this._cameras || []);
    ids.filter((x, i) => ids.indexOf(x) === i).forEach((id) => this._fetchSnap(id));
  }

  _mountLives(root) {
    root.querySelectorAll('[data-live]').forEach((b) => this._mountLive(b, b.dataset.live));
  }

  // Small tiles show a picture that refreshes every few seconds (lighter for the tablet); the doorbell and
  // an enlarged camera show live video.
  _camSnap(id) {
    if (!this._st(id)) return '';
    const c = this._snaps && this._snaps[id];
    setTimeout(() => this._fetchSnap(id), 0);
    return `<img alt="" data-snap="${esc(id)}" style="${c ? '' : 'visibility:hidden'}" onerror="this.style.visibility='hidden'" ${c ? `src="${c}"` : ''}>`;
  }

  _camsHtml() {
    const cams = this._allCams || [];
    const body = cams.length ? cams.map((id) => {
      const bell = id === this._bellCam;
      const live = bell || this._camBig === id;
      return `<button class="cam${bell ? ' bell' : ''}${this._camBig === id ? ' big' : ''}" data-cam="${esc(id)}" aria-label="${esc(this._name(id))}, tap to make it bigger">${live ? this._camImg(id) : this._camSnap(id)}<div class="tag"><i></i>${esc(bell ? 'Doorbell · Live' : this._name(id).replace(/ fluent$/i, ''))}</div></button>`;
    }).join('') : '<div class="empty" style="grid-column:1/-1;grid-row:1/-1">No cameras found</div>';
    return this._head('Cameras', 'Tap one to make it bigger') + `<div class="cams allcams${this._camBig ? ' zoom' : ''}">${body}</div>`;
  }

  _kobeHtml() {
    const lv = this._level('kobe');
    const cams = this._cameras || [];
    const n = cams.length;
    const tpl = n <= 1 ? '1fr' : n === 2 ? '1fr 1fr' : n === 3 ? '2fr 1fr' : 'repeat(2,minmax(0,1fr))';
    const rows = n === 3 ? 'repeat(2,minmax(0,1fr))' : n > 4 ? 'repeat(3,minmax(0,1fr))' : n > 2 ? 'repeat(2,minmax(0,1fr))' : '1fr';
    const body = n ? cams.map((id, i) => `<button class="cam${this._camBig === id ? ' big' : ''}" data-cam="${esc(id)}" aria-label="${esc(this._name(id))}, tap to make it bigger" style="${n === 3 && i === 0 ? 'grid-row:span 2' : ''}">${this._camImg(id)}<div class="tag"><i></i>${esc(this._name(id))}</div></button>`).join('')
      : '<div class="empty">No cameras found</div>';
    return this._head('Kobe', `Backyard camera · Calm version ${CP_VERSION.replace(/\.0$/, '')}`,
      `<div class="kobet" id="kobet"></div><button class="pill${lv.on ? ' on' : ''}" data-act="kobe">${ICON.paw}${lv.on ? 'Backyard lights on' : 'Backyard lights off'}</button>`) + `
      <div class="cams${this._camBig ? ' zoom' : ''}" style="grid-template-columns:${n > 4 ? 'repeat(3,minmax(0,1fr))' : tpl};grid-template-rows:${rows}">${body}</div>`;
  }

  _spotHtml() {
    const s = this._sp(), a = (s && s.attributes) || {};
    const playing = this._playing();
    const vol = Math.round((a.volume_level || 0) * 100);
    const sc = this._shortcuts.map((x, i) => `<button class="fbtn${this._activeShortcut === i ? ' active' : ''}" data-sc="${i}">
        <span class="fart" style="background:${i ? 'var(--deep)' : '#2E5A8C'}">${i ? ICON.heart : ICON.wave}</span>
        <span><span class="ftitle">${esc(x.name)}</span><span class="fsub">Whole house</span></span></button>`).join('');
    const tints = ['#7A3B5E', '#2E5A8C', '#8C5A2E', '#3B6E4F', '#5B4A8C'];
    const pls = (this._playlists || []).map((p, i) => `<button class="pl${a.media_playlist === p.name ? ' active' : ''}" data-act="pl" data-i="${i}">
        <span class="plart${p.image ? ' has-img' : ''}" style="background-color:${tints[i % 5]};${p.image ? `background-image:url('${esc(p.image)}')` : ''}">${ICON.note}</span>
        <span class="plname">${esc(p.name)}</span></button>`).join('') || '<div class="empty" style="grid-column:1/-1">Your playlists will show here</div>';
    return this._head('Music', 'Spotify', `<button class="pill" data-act="search">${ICON.search}Search</button><div class="nowpill"><div class="t"><div style="font-size:17px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.media_title || 'Nothing playing')}</div><div style="font-size:14px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.media_artist || '')}</div></div>
        <button class="pp" data-pp aria-label="${playing ? 'Pause' : 'Play'}">${playing ? ICON.pause : ICON.play}</button>
        <button class="rb" data-skip="1" aria-label="Next">${ICON.next}</button></div>`) + `
      <div class="feat">${sc}</div>
      <div style="flex:1;min-height:0;display:flex;flex-direction:column"><h2 class="h2">Your top 5</h2><div class="pls">${pls}</div></div>
      ${this._zvolsHtml(vol)}`;
  }

  _zvolsHtml(mainVol) {
    const zs = (this._zones || []).length ? this._zones.slice().sort((a, b) => (b.entity === this._spotify) - (a.entity === this._spotify)) : [{ entity: this._spotify }];
    const cards = zs.map((z) => {
      const s = this._st(z.entity), on = this._zoneOn(z), main = z.entity === this._spotify;
      const v = main ? mainVol : Math.round((((s && s.attributes.volume_level) || 0)) * 100);
      return `<div class="zv${on ? ' on' : ''}" data-zv="${esc(z.entity)}">
        <div class="top"><button class="zname" data-zone="${esc(z.entity)}" aria-pressed="${on}">${esc(this._zoneName(z))}<span>${main ? 'Main speakers' : on ? 'Playing here · tap to remove' : 'Tap to add'}</span></button><span class="zpct">${v}%</span></div>
        <div class="row"><button class="rb" data-zstep="-5" data-zid="${esc(z.entity)}" aria-label="${esc(this._zoneName(z))} quieter">${ICON.vdown}</button>
          <div class="hbar" data-hbar="${main ? 'vol' : 'zvol:' + esc(z.entity)}" style="flex:1" role="slider" aria-label="${esc(this._zoneName(z))} volume"><div class="f" style="width:${v}%"></div><div class="k" style="left:${v}%"></div></div>
          <button class="rb" data-zstep="5" data-zid="${esc(z.entity)}" aria-label="${esc(this._zoneName(z))} louder">${ICON.vup}</button></div></div>`;
    }).join('');
    return `<div><h2 class="h2">Speakers</h2><div class="zvols" style="grid-template-columns:repeat(${Math.min(zs.length, 3)},minmax(0,1fr))">${cards}</div></div>`;
  }

  _detailAction(t) {
    const a = t.dataset.act;
    if (a === 'toggle') {
      const id = t.dataset.id;
      if (!this._ok(id)) return;
      const tile = t.closest('.ltile');
      if (tile) { const on = !tile.classList.contains('on'); tile.classList.toggle('on', on); t.querySelector('.lsub').textContent = on ? 'Turning on…' : 'Off'; }
      this._holdUntil = Date.now() + 4000;
      if (id.startsWith('light.') && !this._on(id)) this._turnOnRemembered([id]);
      else this._call(id.split('.')[0] === 'light' ? 'light' : 'homeassistant', 'toggle', { entity_id: id });
    } else if (a === 'room') {
      const on = this._roomToggle(t.dataset.room);
      const tile = t.closest('.ltile');
      if (tile && on != null) { tile.classList.toggle('on', on); t.querySelector('.lsub').textContent = on ? 'Turning on…' : 'Off'; }
    } else if (a === 'roomopen') { this._room = t.dataset.room; this._open('room'); }
    else if (a === 'roomset') this._roomToggle(this._room, t.dataset.v);
    else if (a === 'mood') this._applyMood(+t.dataset.i);
    else if (a === 'grp') this._toggleGroup(t.dataset.k);
    else if (a === 'kobe') this._toggleGroup('kobe');
    else if (a === 'all') {
      const ids = this._groupList('big_lights').filter((i) => this._ok(i));
      if (ids.length) { if (t.dataset.v === 'on') this._turnOnRemembered(ids); else this._call('light', 'turn_off', { entity_id: ids }); }
    } else if (a === 'search') this._searchOpen(true);
    else if (a === 'pl') {
      const p = (this._playlists || [])[+t.dataset.i];
      if (p && p.missing) this._toast(`Couldn’t find “${p.name}” in your Spotify playlists`);
      else if (p) this._playPlaylist(p);
    }
  }

  // ------------------------------------------------------------ search (Music Assistant)

  _wireSearch() {
    const inp = this.$('.sbox input');
    inp.addEventListener('input', () => {
      this._lastTouch = Date.now();
      clearTimeout(this._sDeb);
      this._sDeb = setTimeout(() => this._searchRun(inp.value), 300);
    });
    inp.addEventListener('keydown', (e) => {
      this._lastTouch = Date.now();
      if (e.key === 'Enter') { clearTimeout(this._sDeb); this._searchRun(inp.value, true); inp.blur(); }
    });
    // the 30 s trip home waits while the keyboard is up
    inp.addEventListener('focus', () => { this._sFocus = true; });
    inp.addEventListener('blur', () => { this._sFocus = false; this._lastTouch = Date.now(); });
  }

  _searchOpen(v) {
    const box = this.$('.msearch');
    if (!box) return;
    if (!!v === !box.classList.contains('hidden')) return;
    box.classList.toggle('hidden', !v);
    this._searching = !!v;
    if (!v && this._sStarting) this._searchStarted(false);
    if (v) {
      this._sType = this._sType || 'track';
      const inp = this.$('.sbox input');
      this._searchPaint();
      setTimeout(() => inp.focus(), 60);
    } else {
      const inp = this.$('.sbox input');
      if (inp) inp.blur();
    }
  }

  async _maEntry() {
    if (this._config.music_assistant) return this._config.music_assistant;
    if (this._maId) return this._maId;
    try {
      const es = await this._hass.callWS({ type: 'config_entries/get', domain: 'music_assistant' });
      const e = (es || []).find((x) => x.state === 'loaded') || (es || [])[0];
      this._maId = e && e.entry_id;
    } catch (e) { /* not an admin: set music_assistant in the card config */ }
    return this._maId;
  }

  // Music Assistant's own copy of the music player (same name as the Sonos one).
  _maPlayer() {
    if (this._config.search_player) return this._config.search_player;
    const h = this._hass, ents = h.entities || {};
    const ma = Object.keys(ents).filter((i) => i.startsWith('media_player.') && ents[i].platform === 'music_assistant' && h.states[i]);
    const want = this._name(this._spotify).toLowerCase();
    return ma.find((i) => this._name(i).toLowerCase() === want) || ma[0] || null;
  }

  async _searchRun(q, now) {
    q = String(q || '').trim();
    this._sQuery = q;
    if (!q) { this._sKey = null; this._sBusy = false; this._sRes = null; this._sMsg = null; return this._searchPaint(); }
    const type = this._sType || 'track', key = type + ':' + q;
    if (!now && this._sKey === key) return;
    this._sKey = key;
    this._sBusy = true; if (!this._sRes || !this._sRes.length) this._sMsg = 'Searching…'; this._searchPaint();
    const entry = await this._maEntry();
    if (!entry) { this._sBusy = false; this._sMsg = 'Search needs Music Assistant'; this._sRes = null; return this._searchPaint(); }
    try {
      const r = await this._hass.callWS({ type: 'call_service', domain: 'music_assistant', service: 'search', return_response: true,
        service_data: { config_entry_id: entry, name: q, media_type: [type], limit: 8 } });
      if (this._sKey !== key) return; // a newer search is on its way
      this._sBusy = false;
      const res = (r && r.response) || {};
      this._sRes = (res[type + 's'] || []).slice(0, 8);
      this._sMsg = this._sRes.length ? null : `Nothing found for “${q}”`;
    } catch (e) {
      if (this._sKey !== key) return;
      this._sBusy = false;
      this._sRes = null; this._sMsg = 'Search didn’t work. Try again.';
    }
    this._searchPaint();
  }

  _searchPaint() {
    const box = this.$('.msearch');
    if (!box) return;
    box.querySelector('.sbox').classList.toggle('busy', !!this._sBusy);
    box.querySelector('.sres').classList.toggle('busy', !!this._sBusy && !this._sMsg);
    box.querySelectorAll('[data-stype]').forEach((b) => b.classList.toggle('on', b.dataset.stype === (this._sType || 'track')));
    const tints = ['#7A3B5E', '#2E5A8C', '#8C5A2E', '#3B6E4F', '#5B4A8C'];
    const res = this._sRes || [];
    const by = (x) => (x.artists || []).map((a) => a.name).join(', ');
    const img = (x) => x.image || (x.album && x.album.image) || '';
    const sub = (x) => x.media_type === 'track' ? by(x) : x.media_type === 'album' ? by(x) : x.media_type === 'playlist' ? (x.owner || 'Playlist') : 'Artist';
    const body = this._sMsg || !this._sQuery
      ? `<div class="empty">${esc(this._sMsg || 'Type to search Spotify')}</div>`
      : res.map((x, i) => `<button class="pl${x.media_type === 'artist' ? ' round' : ''}" data-sres="${i}">
          <span class="plart${img(x) ? ' has-img' : ''}" style="background-color:${tints[i % 5]};${img(x) ? `background-image:url('${esc(img(x))}')` : ''}">${ICON.note}</span>
          <span class="plname">${esc(x.name)}</span><span class="plsub">${esc(sub(x))}</span>
          <span class="startcov"><span class="spin"></span>Starting…</span></button>`).join('');
    box.querySelector('.sres').innerHTML = body;
  }

  _searchPlay(i) {
    const x = (this._sRes || [])[i];
    if (!x || this._sStarting) return;
    const ent = this._maPlayer();
    if (!ent) return this._toast('Music Assistant player not found');
    this._volTouch();
    const tile = this.$(`.sres [data-sres="${i}"]`);
    if (tile) tile.classList.add('starting');
    const before = this._st(ent);
    this._sStarting = { ent, name: x.name, type: x.media_type, since: (before && before.last_updated) || '', tile };
    clearTimeout(this._sStartT);
    this._sStartT = setTimeout(() => this._searchStarted(true), 20000); // give up waiting; it may still start
    const data = { entity_id: ent, media_id: x.uri, media_type: x.media_type, enqueue: 'replace' };
    if (x.media_type === 'track') data.radio_mode = true; // keeps going with similar songs after this one
    this._hass.callService('music_assistant', 'play_media', data)
      .catch((e) => { this._searchStarted(false); this._toast((e && e.message) || 'That didn’t work'); });
  }

  // "Starting…" stays on the tile until the speakers are actually playing it, then the search closes.
  _searchWatch() {
    const w = this._sStarting;
    if (!w) return;
    const s = this._st(w.ent);
    if (!s || s.state !== 'playing' || s.last_updated === w.since) return;
    const t = String(s.attributes.media_title || '').toLowerCase();
    if (w.type !== 'track' || !t || t.includes(String(w.name).toLowerCase()) || String(w.name).toLowerCase().includes(t)) this._searchStarted(true);
  }

  _searchStarted(close) {
    clearTimeout(this._sStartT);
    const w = this._sStarting;
    this._sStarting = null;
    if (w && w.tile) w.tile.classList.remove('starting');
    if (close && w) this._searchOpen(false);
  }


  // ------------------------------------------------------------ colours

  _themeId() {
    let id = null;
    try { id = localStorage.getItem('calm-panel-theme'); } catch (e) { /* private mode */ }
    return THEMES.some((t) => t.id === id) ? id : (this._config.theme || 'irish');
  }

  _applyTheme(id) {
    const t = THEMES.find((x) => x.id === id) || THEMES[0];
    const v = { '--bg': t.bg, '--panel': t.panel, '--accent': t.accent, '--accent-rgb': t.rgb, '--fill': t.fill, '--fill-full': t.full, '--deep': t.deep, '--muted': t.muted, '--on-text': t.on };
    Object.keys(v).forEach((k) => this.style.setProperty(k, v[k]));
    this._theme = t.id;
  }

  _themesOpen(v) {
    const box = this.$('.themes');
    if (v) {
      box.querySelector('.tgrid').innerHTML = THEMES.map((t) => `<button class="tsw${t.id === this._theme ? ' on' : ''}" data-theme="${t.id}" style="background:${t.bg}">
        <span class="dots"><i style="background:${t.accent};border-color:${t.bg}"></i><i style="background:${t.full};border-color:${t.bg}"></i><i style="background:${t.panel};border-color:${t.bg}"></i></span>${esc(t.name)}</button>`).join('');
    }
    box.classList.toggle('hidden', !v);
    this._themesShown = v;
  }

  _pickTheme(id) {
    this._applyTheme(id);
    try { localStorage.setItem('calm-panel-theme', id); } catch (e) { /* private mode */ }
    this.$$('.tsw').forEach((b) => b.classList.toggle('on', b.dataset.theme === id));
    setTimeout(() => this._themesOpen(false), 400);
  }

  // Hidden gesture: start in the top-right corner and swipe towards the bottom-left corner.
  _wireCornerSwipe(r) {
    let st = null;
    const pos = (e) => { const rc = this.$('.stage').getBoundingClientRect(), k = this._scale || 1; return { x: (e.clientX - rc.left) / k, y: (e.clientY - rc.top) / k }; };
    r.addEventListener('pointerdown', (e) => { const p = pos(e); st = p.x > 1080 && p.y < 200 ? p : null; }, true);
    r.addEventListener('pointerup', (e) => {
      if (!st) return;
      const p = pos(e), dx = p.x - st.x, dy = p.y - st.y;
      st = null;
      if (dx < -140 && dy > 110 && Math.abs(Math.abs(dx) / dy - 1.6) < 1.2) { // roughly along the diagonal
        this._swallow = true; this._popClose();
        this._themesOpen(true);
      }
    }, true);
    r.addEventListener('pointercancel', () => { st = null; }, true);
    r.addEventListener('pointerdown', (e) => { if (this._themesShown && !e.target.closest('.themes')) this._themesOpen(false); });
  }

  // ------------------------------------------------------------ popovers

  _popToggle(n) {
    const was = this._popOpen;
    this._popClose();
    if (was === n) return;
    this._popOpen = n;
    if (n === 'in') this._paintSetp();
    if (n === 'out') this._loadForecast();
    if (n === 'zone') this._paintZones();
    this.$(`[data-popbox="${n}"]`).classList.remove('hidden');
  }

  _popClose() {
    this.$$('.pop').forEach((p) => p.classList.add('hidden'));
    this._popOpen = null;
  }

  // Inside temperature: one degree warmer or cooler. Taps are gathered for a moment, then sent once.
  _target() {
    const c = this._st(this._climate); if (!c) return null;
    if (this._setpWant != null && Date.now() < this._setpUntil) return this._setpWant;
    const a = c.attributes;
    return a.temperature != null ? a.temperature : c.state === 'heat_cool' ? a.target_temp_low : null;
  }

  _paintSetp() {
    const c = this._st(this._climate), t = this._target();
    const v = this.$('#setp-v');
    v.textContent = !c ? '--°' : c.state === 'off' ? 'Off' : fmtT(t) + '°';
    this.$$('[data-setp]').forEach((b) => { b.disabled = !c || c.state === 'off' || t == null; b.style.opacity = b.disabled ? 0.35 : 1; });
  }

  _setpStep(d) {
    const c = this._st(this._climate);
    if (!c) return this._toast('No thermostat found');
    if (c.state === 'off') return this._toast('The heating is off');
    const cur = this._target(); if (cur == null) return;
    const a = c.attributes;
    const t = clamp(d > 0 ? Math.floor(cur) + d : Math.ceil(cur) + d, a.min_temp != null ? a.min_temp : 5, a.max_temp != null ? a.max_temp : 32);
    this._setpWant = t; this._setpUntil = Date.now() + 8000;
    this._paintSetp();
    clearTimeout(this._setpT);
    this._setpT = setTimeout(() => {
      const data = { entity_id: this._climate };
      if (c.state === 'heat_cool') { data.target_temp_low = t; data.target_temp_high = Math.max(t + 1, a.target_temp_high || t + 3); }
      else data.temperature = t;
      this._call('climate', 'set_temperature', data);
    }, 900);
  }

  // Outside: today's high and low, and the next few hours.
  _loadForecast() {
    const box = this.$('#hours');
    if (!this._weather || !this._hass.connection) { this.$('#hilo').textContent = ''; box.textContent = 'No forecast available'; return; }
    if (this._fcSubs) return this._paintForecast();
    this._fc = this._fc || {};
    this._fcSubs = ['daily', 'hourly'].map((type) => this._hass.connection.subscribeMessage((m) => { this._fc[type] = m.forecast || []; this._paintForecast(); },
      { type: 'weather/subscribe_forecast', entity_id: this._weather, forecast_type: type }).catch(() => null));
    this._paintForecast();
  }

  _paintForecast() {
    const fc = this._fc || {}, d = (fc.daily || [])[0], hrs = (fc.hourly || []).filter((x) => new Date(x.datetime).getTime() > Date.now() - 30 * 60000).slice(0, 5);
    const cond = (c) => esc(String(c || '').replace('partlycloudy', 'partly cloudy').replace(/-/g, ' '));
    this.$('#hilo').innerHTML = d ? `<div><span>High</span>${fmtT(d.temperature)}°</div><div><span>Low</span>${fmtT(d.templow)}°</div><div style="flex:1;text-align:right;font-size:16px;color:#C9D6CE;align-self:flex-end">${cond(d.condition)}${d.precipitation_probability ? ` · ${d.precipitation_probability}% chance` : ''}</div>` : '';
    this.$('#hours').innerHTML = hrs.length ? hrs.map((x) => `<div><span>${new Date(x.datetime).toLocaleTimeString([], { hour: 'numeric' }).replace(/\s?([AP])M/i, (m, p) => p.toLowerCase())}</span>${fmtT(x.temperature)}°</div>`).join('') : '<div style="font-size:15px;color:var(--muted)">Loading…</div>';
  }

  // Speaker zones: Sonos speakers grouped with the music player. Tap one to add it to the music or take it out.
  _zoneName(z) {
    return z.name || this._name(z.entity).replace(/^(.+?) \1$/i, '$1');
  }

  _zoneOn(z) {
    const w = this._zoneWant && this._zoneWant[z.entity];
    if (w && Date.now() < w.until) return w.on;
    if (z.entity === this._spotify) return true;
    const p = this._sp();
    return !!(p && (p.attributes.group_members || []).includes(z.entity));
  }

  _paintZones() {
    const zs = this._zones || [];
    const btn = this.$('.zone-btn');
    btn.hidden = !zs.length;
    const on = zs.filter((z) => this._zoneOn(z)).map((z) => this._zoneName(z));
    this.$('.zone').textContent = on.length ? on.join(' + ') : this._zoneName({ entity: this._spotify || '' });
    if (this._popOpen === 'zone' || !this.$('#zrow').children.length) {
      this.$('#zrow').innerHTML = zs.map((z) => `<button class="zbtn${this._zoneOn(z) ? ' on' : ''}" data-zone="${esc(z.entity)}" aria-pressed="${this._zoneOn(z)}">${esc(this._zoneName(z))}</button>`).join('');
    }
  }

  _toggleZone(id) {
    const z = (this._zones || []).find((x) => x.entity === id); if (!z) return;
    if (id === this._spotify) return this._toast(`Music always plays on ${this._zoneName(z)}`);
    const on = !this._zoneOn(z);
    this._zoneWant = this._zoneWant || {};
    this._zoneWant[id] = { on, until: Date.now() + 8000 };
    this._volTouch();
    if (on) this._call('media_player', 'join', { entity_id: this._spotify, group_members: [id] });
    else this._call('media_player', 'unjoin', { entity_id: id });
    this._paintZones();
    if (this._screen === 'spot') this._renderDetail();
  }

  // Kobe screen: tap a camera to fill the screen with it, tap again to go back to both.
  _camZoom(id) {
    this._camBig = this._camBig === id ? null : id;
    this.$$('.cam[data-cam]').forEach((c) => c.classList.toggle('big', c.dataset.cam === this._camBig));
    const g = this.$('.cams'); if (g) g.classList.toggle('zoom', !!this._camBig);
    if (this._screen === 'cams') this._renderDetail();
  }

  // ------------------------------------------------------------ tablet screen (Home Panel app)

  _panelBright(v) {
    const api = this._config.panel_api;
    if (!api || this._config.night_dim == null || this._config.night_dim === false) return;
    const url = `${api.replace(/\/$/, '')}/api/brightness?value=${v}${this._config.panel_token ? '&token=' + encodeURIComponent(this._config.panel_token) : ''}`;
    try { fetch(url, { method: 'POST', mode: 'no-cors' }).catch(() => {}); } catch (e) { /* not in the Home Panel app */ }
  }

  _syncDim() {
    const want = this._idle && this._isNight();
    if (want === !!this._dimmed) return;
    this._dimmed = want;
    this._panelBright(want ? +this._config.night_dim : -1);
  }

  // ------------------------------------------------------------ doorbell chime

  _chime() {
    if (!this._config.chime) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = this._actx || (this._actx = new AC());
      if (ctx.state === 'suspended') ctx.resume();
      const t0 = ctx.currentTime + 0.05;
      [[659.3, 0], [523.3, 0.55]].forEach(([f, at]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(0.5, t0 + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 1.4);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0 + at); o.stop(t0 + at + 1.5);
      });
    } catch (e) { /* no sound available */ }
  }

  // ------------------------------------------------------------ idle & doorbell

  _setIdle(v) {
    this._idle = v;
    this.$('.idle').classList.toggle('hidden', !v);
    if (v) { this._popClose(); if (this._screen !== 'home') this._open('home', true); }
    this._syncDim();
  }

  _ring(v) {
    this._ringing = v;
    const r = this.$('.ring');
    clearTimeout(this._ringT);
    if (v) {
      this._setIdle(false);
      this._chime();
      const box = r.querySelector('[data-ringlive]');
      if (this._bellCam && !box.firstChild) this._mountLive(box, this._bellCam);
      this._ringT = setTimeout(() => this._ring(false), 60000);
    } else {
      r.querySelector('[data-ringlive]').innerHTML = ''; // stop streaming
    }
    r.classList.toggle('hidden', !v);
  }

  // ------------------------------------------------------------ clock & snow

  _tick() {
    const d = new Date();
    const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '');
    if (this.$('.time').textContent !== t) this.$('.time').textContent = t;
    const ds = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    if (this.$('.date').textContent !== ds) this.$('.date').textContent = ds;
    const m = d.getMinutes() + d.getSeconds() / 60, h = d.getHours() % 12;
    this.$('.hand.m').style.transform = `rotate(${(m * 6).toFixed(2)}deg)`;
    this.$('.hand.h').style.transform = `rotate(${(h * 30 + m * 0.5).toFixed(2)}deg)`;
    const idleS = +this._config.idle_seconds;
    const away = Date.now() - this._lastTouch;
    // Kobe's screen stays up (camera and timer) while you watch him, until you go back yourself
    const watching = this._screen === 'kobe';
    if (idleS > 0 && !this._idle && !this._ringing && !watching && away > idleS * 1000) this._setIdle(true);
    const backS = +this._config.return_home_seconds;
    if (watching) this._paintKobeTimer();
    if (this._sFocus) this._lastTouch = Date.now(); // typing a search counts as being here
    if (backS > 0 && !watching && away > backS * 1000 && !this._bar && !this._drag) {
      if (this._screen !== 'home') this._open('home', true);
      else if (this._popOpen) this._popClose();
    }
    this._syncDim();
    if (this._screen === 'cams' && d.getSeconds() % 3 === 0) {
      // Cameras can take several seconds to hand over a picture: each one is fetched in the background
      // and swapped in when it arrives, so a tile always shows its last picture, never a blank.
      this.$$('img[data-snap]:not(.poster)').forEach((im) => this._fetchSnap(im.dataset.snap));
    }
    if (d.getSeconds() === 0 || this._snowShown == null) this._syncSnow();
    this.$('.pile').style.transform = `scale(${this._drift(d).toFixed(3)})`;
  }

  // The drift in the corner grows through the day (6 AM to 6 PM), stays full in the evening,
  // and melts back overnight (10 PM to 6 AM).
  _drift(d) {
    const h = d.getHours() + d.getMinutes() / 60;
    if (h >= 6 && h < 18) return 0.4 + 0.6 * (h - 6) / 12;
    if (h >= 18 && h < 22) return 1;
    return 1 - 0.6 * (((h - 22) + 24) % 24) / 8;
  }

  // Snow falls in December and January only (or always / never, if set).
  _snowOn() {
    const v = this._config.snow;
    if (v === true || v === false) return v;
    const m = new Date().getMonth();
    return m === 11 || m === 0;
  }

  _syncSnow() {
    const on = this._snowOn();
    if (on === this._snowShown) return;
    this._snowShown = on;
    this.$('.snow').style.display = on ? '' : 'none';
    this.$('.pile').style.display = on ? '' : 'none';
    if (on && !this._raf) this._startSnow();
    if (!on && this._raf) { cancelAnimationFrame(this._raf); this._raf = null; }
  }

  _startSnow() {
    const cv = this.$('.snow'), ctx = cv.getContext('2d');
    cv.width = 1280; cv.height = 800;
    const flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * 1280, y: Math.random() * 800, r: 1 + Math.random() * 2.6, s: 0.25 + Math.random() * 0.7, w: Math.random() * Math.PI * 2, a: 0.3 + Math.random() * 0.6 }));
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(50, now - last) / 16.7; last = now;
      ctx.clearRect(0, 0, 1280, 800);
      if (!this._idle) {
        for (const f of flakes) {
          f.y += f.s * dt; f.w += 0.01 * dt; f.x += Math.sin(f.w) * 0.35 * dt;
          if (f.y > 805) { f.y = -6; f.x = Math.random() * 1280; }
          ctx.globalAlpha = f.a; ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  // ------------------------------------------------------------ state → screen

  _update() {
    if (!this._root) return;
    const hold = this._holdUntil && Date.now() < this._holdUntil;
    // Temperatures
    const w = this._st(this._weather);
    if (w) {
      this.$('#t-out').textContent = fmtT(w.attributes.temperature) + '°';
      this.$('#t-out-l').textContent = 'Outside' + (w.state ? ' · ' + w.state.replace(/-/g, ' ').replace('partlycloudy', 'partly cloudy').replace('clear night', 'clear') : '');
    }
    const c = this._st(this._climate);
    const heat = this.$('#heat');
    this._rememberBri();
    if (c) {
      this._sample();
      const cur = c.attributes.current_temperature;
      this.$('#t-in').textContent = fmtT(cur) + '°';
      const target = c.attributes.temperature != null ? c.attributes.temperature : c.attributes.target_temp_low;
      const heating = c.attributes.hvac_action ? c.attributes.hvac_action === 'heating' : (c.state === 'heat' && cur < target);
      heat.hidden = !(heating && target != null);
      if (!heat.hidden) {
        const eta = this._eta(cur, target);
        heat.querySelector('span').textContent = fmtT(target) + '°' + (eta ? ' · ' + eta : '');
      }
    } else heat.hidden = true;

    // Circles
    if (!this._drag) ['acc', 'big', 'kobe'].forEach((k) => this._paintCircle(k, this._shown(k)));

    // Spotify
    const s = this._sp(), a = (s && s.attributes) || {};
    const playing = this._playing();
    const active = s && !['off', 'idle', 'unavailable', 'standby'].includes(s.state) && a.media_title;
    this.$('.song').textContent = active ? a.media_title : 'Nothing playing';
    this.$('.artist').textContent = active ? (a.media_artist || '') : 'Spotify';
    const art = this.$('.art'), img = art.querySelector('img');
    const pic = (active && a.entity_picture) || '';
    if (pic !== this._artSrc) {
      this._artSrc = pic;
      if (pic) {
        img.onload = () => { img.hidden = false; art.classList.add('has-img'); };
        img.onerror = () => { img.hidden = true; art.classList.remove('has-img'); };
        img.src = pic;
      } else { img.hidden = true; img.removeAttribute('src'); art.classList.remove('has-img'); }
    }
    this._paintZones();
    const pp = this.$('.spot [data-pp]');
    pp.innerHTML = playing ? ICON.pause : ICON.play;
    pp.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    this.$$('.spot .chip').forEach((b) => {
      const sc = this._shortcuts[+b.dataset.sc];
      b.innerHTML = `${esc(sc ? sc.name : '')}<br><span>Whole house</span>`;
      b.classList.toggle('active', !!(sc && (this._activeShortcut === +b.dataset.sc && playing || (a.media_playlist && a.media_playlist.toLowerCase().includes(sc.name.toLowerCase().split(' ')[0])))));
    });
    if (!this._bar && !hold) this.$$('[data-hbar="vol"]').forEach((b) => this._paintBar(b, Math.round((a.volume_level || 0) * 100)));
    if (playing !== this._wasPlaying) this._volArm(false);

    // Detail screen
    if (this._screen !== 'home' && !hold && this._detailSig() !== this._detailKey) this._renderDetail();

    // Walk-up wake: a motion or presence sensor near the tablet ends the idle clock
    const ws = [].concat(this._config.wake_sensor || []);
    const seen = ws.some((i) => this._on(i));
    if (seen && !this._seenWas && this._idle) { this._lastTouch = Date.now(); this._setIdle(false); }
    this._seenWas = seen;
    this._loadPlayer();

    // Doorbell
    const bell = this._st(this._bellSensor);
    const ringing = !!bell && bell.state === 'on';
    if (ringing && !this._bellWas) this._ring(true);
    this._bellWas = ringing;
  }
}

if (!customElements.get('calm-panel')) customElements.define('calm-panel', CalmPanel);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === 'calm-panel')) {
  window.customCards.push({ type: 'calm-panel', name: 'Calm Panel', description: 'Living room wall dashboard: clock, liquid-fill light circles, Spotify, cameras' });
}
console.info(`%c CALM-PANEL %c ${CP_VERSION} `, 'background:var(--fill-full);color:#fff;font-weight:700', 'background:var(--bg);color:#F2F5EF');
