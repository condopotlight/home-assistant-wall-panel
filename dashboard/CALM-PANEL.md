# Calm Panel: install and try it

## Try it without Home Assistant

Open `calm-panel-preview-standalone.html` in Chrome (one file, nothing else needed), or `calm-panel-preview.html` from the same folder as `calm-panel.js`. It uses made-up
entities; the small buttons bottom-left ring the doorbell, show the idle clock and flip heating.

## Put it in Home Assistant

1. Copy `calm-panel.js` to `/config/www/calm-panel.js` (File editor or Samba add-on).
2. **Settings → Dashboards → ⋮ → Resources → Add resource:** `/local/calm-panel.js`, type
   *JavaScript module*. (After later updates, bump it to `/local/calm-panel.js?v=2` or hard-refresh.)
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
player: media_player.house_speakers_house_speakers   # what the music card controls
spotify: media_player.spotify_ali_farahzad          # where your playlists come from
shortcuts:                       # default: scripts with "ambien" / "liked" in their id
  - name: Ambience
    script: script.ambience_mix
  - name: Liked Songs
    script: script.play_liked_songs
cameras: [camera.deck, camera.front_door]          # default: every camera
doorbell_sensor: binary_sensor.reolink_video_doorbell_poe_visitor  # turns on when someone rings
doorbell_camera: camera.reolink_video_doorbell_poe_fluent
accent_lights: [light.living_room_living_room_cove_lights, light.living_room_floor_lamp, light.beams, light.floor_leds, light.smart_led_strip, light.front_foyer_front_foyer_front_accent]
big_lights: [light.living_room_living_room_main_lights, light.kitchen_kitchen_main_lights, light.kitchen_kitchen_island_multilights, light.kitchen_kitchen_island_single, light.dining_room_dining_room_main_lights, light.office_office_main_lights, light.front_foyer_front_foyer_main_lights, light.stairs_stairs_main_lights]
kobe: [switch.tp_link_smart_plug_73d0_handrails_gazebo, switch.tp_link_smart_plug_73d0_gazebo_fan]
idle_seconds: 90                 # 0 = never show the idle clock
```

A shortcut can also play a Spotify URI directly instead of a script:
`{ name: Ambience, uri: "spotify:playlist:XXXX", source: "Whole house" }` (`source` is the
Spotify Connect device or speaker group to play on).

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

## Options added in versions 2 and 3

| Option | What it does | Default |
|---|---|---|
| `cameras` | Cameras on Kobe's screen | every camera |
| `all_cameras` | Cameras on the all-cameras screen (camera button, or swipe left on the camera button); the doorbell is shown biggest | every `*_fluent` camera |
| `playlists` | Up to 5 music tiles: `{name, uri, image}`, a plain name, or `{name, playlist}` to look a playlist up by name | your first 5 Spotify playlists |
| `zones` | Speakers that can join the music, each with its own volume | every Sonos player |
| `return_home_seconds` | An open screen goes back home after this long without a touch | 30 |
| `night_start`, `night_end`, `night_level` | At night, tapping a circle turns lights on at this level | 22, 6, 30 |
| `panel_api`, `panel_token`, `night_dim` | Dims the tablet screen through the Home Panel app while the idle clock shows at night | `http://127.0.0.1:2323`, none, 3 |
| `chime` | Plays a ding-dong on the tablet when the doorbell rings | true |
| `wake_sensor` | A motion or presence sensor (or a list); when it turns on, the idle clock goes away | none |
| `snow` | `auto` = December and January only; `true`/`false` to force | auto |
| `room_of` | Moves a light into another room on the Big lights screen, e.g. the stairs into the foyer | none |
| `theme` | Starting colours: irish, midnight, plum, ember, berry, graphite. Swipe from the top-right corner towards the bottom-left to pick on the tablet | irish |
| `music_assistant` | Music Assistant's config entry id, for the Search button on the music screen. Found by itself when the tablet's user is an admin | found by itself |
| `search_player` | Music Assistant player that plays search results | the one named like `player` |
| `kiosk` | Hides Home Assistant's top bar and sidebar on this dashboard. Add `?kiosk=off` to the address to get them back | true |
