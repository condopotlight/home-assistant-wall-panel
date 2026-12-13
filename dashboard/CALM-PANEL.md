# Calm Panel: install and try it

## Try it without Home Assistant

Open `calm-panel-preview-standalone.html` in Chrome (one file, nothing else needed), or `calm-panel-preview.html` from the same folder as `calm-panel.js`. It uses made-up
entities; the small buttons bottom-left ring the doorbell, show the idle clock and flip heating.

## Put it in Home Assistant

1. Copy `calm-panel.js` and `calm-panel-loader.js` to `/config/www/` (File editor or Samba add-on).
2. **Settings → Dashboards → ⋮ → Resources → Add resource:** `/local/calm-panel-loader.js`, type
   *JavaScript module*. The loader always pulls the newest `calm-panel.js`, so you never edit
   Resources again. (Turn on Advanced mode in your profile if Resources isn't there.)
3. Make a test view so the festive dashboard stays as it is: open the `wall-panel` dashboard →
   ✏️ → **+ Add view** → *View type: Panel (single card)*, URL `calm`. Add a **Manual** card:

   ```yaml
   type: custom:calm-panel
   ```

4. Open `http://10.0.0.101/wall-panel/calm` on the tablet (or point Home Panel's Dashboard URL at it).

Everything works with no options. Add any of these only if the defaults guess wrong:

```yaml
type: custom:calm-panel
weather: weather.toronto_forecast
climate: climate.nest_thermostat
spotify: media_player.spotify_ali
shortcuts:                       # default: scripts with "ambien" / "liked" in their id
  - name: Ambience
    script: script.ambience_whole_house
  - name: Liked Songs
    script: script.liked_songs_whole_house
cameras: [camera.deck, camera.front_door]          # default: every camera
doorbell_sensor: binary_sensor.front_door_visitor  # turns on when someone rings
doorbell_camera: camera.front_door
accent_lights: [light.living_room_living_room_cove_lights, light.living_room_floor_lamp, light.beams, light.floor_leds, light.smart_led_strip, light.front_foyer_front_foyer_front_accent]
big_lights: [light.living_room_living_room_main_lights, light.kitchen_kitchen_main_lights, light.kitchen_kitchen_island_multilights, light.kitchen_kitchen_island_single, light.dining_room_dining_room_main_lights, light.office_office_main_lights, light.front_foyer_front_foyer_main_lights, light.stairs_stairs_main_lights]
kobe: [switch.tp_link_smart_plug_73d0_handrails_gazebo, switch.tp_link_smart_plug_73d0_gazebo_fan]
idle_seconds: 90                 # 0 = never show the idle clock
```

A shortcut can also play a Spotify URI directly instead of a script:
`{ name: Ambience, uri: "spotify:playlist:XXXX", source: "Whole house" }` (`source` is the
Spotify Connect device or speaker group to play on).

## Updating from GitHub with one tap

`ha/calm_panel.yaml` is a Home Assistant package that adds a script, **Update Calm Panel**. It
downloads the newest `calm-panel.js` from this repo's `claude/project-thread-2jsrtz` branch (where
every change lands first) and reloads the tablet. Setup steps are at the top of the file. After that,
run the script from Settings → Automations & scenes → Scripts, or add it to any dashboard as a button.

## How it behaves

- **Circles:** tap to switch the whole group on or off; drag up or down to dim (Kobe only switches).
  Pinch out on a circle, or tap its name, to open that screen. Full circle = 100%.
- **Spotify card:** swipe left for the next song, right for the previous one. Tap the song to see
  playlists. The volume card shows when you touch the music, stays while it plays, and fades 5 s
  after it stops.
- **Heating:** while Nest heats, the set temperature shows small above the inside temperature. Nest
  doesn't share its own time-to-temperature, so the card estimates it from how fast the room has
  warmed during this heating run (it appears after about 5 minutes of heating).
- **Doorbell:** when the doorbell sensor turns on, the camera fills the screen for 1 minute.
- **Idle:** after `idle_seconds` with no touch, the screen goes black with just the two clock hands.
  The first touch only wakes it. If Home Panel's own screensaver is on, pick one or the other.
