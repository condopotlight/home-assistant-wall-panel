# Home Assistant wall panels

Ongoing work moving the house from Google Home to Home Assistant, with wall-mounted
Samsung Galaxy Tab A11+ tablets (landscape) and old phones as wall panels.

| Folder | What it is |
|---|---|
| `HomePanel/` | Android kiosk app ("Home Panel") for the wall tablets and phones. Shows only the HA dashboard; two fingers down opens the full HA UI, which returns after 2 min idle. See `HomePanel/README.md` for install, setup and rebuilding. |
| `dashboard/` | `festive-panel.js`, the custom Lovelace card behind the `wall-panel` dashboard (evergreen + gold, December–January snow, clock, weather, climate, scenes, rooms). Installed in HA at `/config/www/festive-panel.js`. |
| `survey/` | The lighting survey page used to sort every light into Task / Accent / Outdoor / Utility layers by room. |
| `concepts/project/` | Lighting-control design concepts (Design canvas files). Chosen: **A1 throttle card** (`A1-Throttle.dc.html`) for the two of us, **B3 three big buttons** for family and visitors. `Main.dc.html` is the first A1 version. |

## Home Assistant

- HA OS on the local network, port 80. Dashboard: `/wall-panel/home`.
- Scenes: `scene.pink_blue`, `scene.sunset_orange`, `scene.bright`, `scene.all_off`,
  `scene.panel_goodnight`, `scene.panel_movie`.

## Where things stand

- Done: kiosk app 0.2.0, festive dashboard, scenes, lighting survey, design concepts.
- Next: build the A1 throttle card (two side-by-side levers, Task and Mood; two fingers move both,
  hold one and slide the other to move one; three fingers right for the bedroom set) and B3 into
  the dashboard and app.
- Open: Nuheat floor heat not integrated; weather uses the Toronto station; two-finger swipe not yet
  tested on a real tablet.

The APK isn't stored here. Rebuild it with the command in `HomePanel/README.md`; keep
`C:\Users\Ali\.android\debug.keystore` so updates install over the old version.
