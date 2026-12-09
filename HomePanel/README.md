# Home Panel: wall kiosk for Home Assistant

One Android app for wall tablets and old wall-mounted phones. Each device points at its
own HA dashboard. (For the phone in your pocket, use the official Home Assistant
Companion app instead.)

**APK:** `HomePanel-0.2.0.apk` (Android 8.0 and newer)

---

## 1. Install it

1. Copy `HomePanel-0.2.0.apk` to the tablet or phone (USB cable, Google Drive, email to yourself…).
2. Open it from **My Files**. Android asks to allow installs from that app: allow it, then tap **Install**.
   Google Play Protect may warn that the app is unknown. That's expected for an app you built yourself.
3. Open **Home Panel** and allow the camera (it's used only for motion wake; frames never leave the device).

Nothing takes over the device until you turn on the kiosk options in step 4. Testing on your own phone is safe.

## 2. First-time setup

Open settings: **tap the top-left corner 5 times quickly.**

| Setting | What to put |
|---|---|
| Dashboard URL | Your HA address plus dashboard, `http://10.0.0.101/wall-panel/home`. Prefer the IP over `homeassistant.local`, because older phones can't resolve `.local`. |
| Device name | e.g. `kitchen_panel` |
| API token | Make up a long random string. HA will send it. |
| Settings PIN | So guests and kids can't change things |

Then log in to HA inside the panel. **Create a dedicated HA user** (e.g. `wallpanel`, not an
admin) for the panels and tick **Keep me logged in**.

## 3. Samsung settings (each device)

- **Settings → Battery → More battery settings → Protect battery: ON** (stops charging at 80–85%).
- **Settings → Network → Wi-Fi → (your network) → IP settings:** or better, reserve a fixed IP for
  each panel in your router so HA can always find it.
- For the "Turn screen off" screensaver type, set **Display → Screen timeout** to 30 seconds.

## 4. Lock it down for the wall

In Panel settings:
- **Use as home screen:** then pick *Home Panel* as the default home app. The panel starts at boot
  and the Home button always returns to it.
- **Lock to this app:** pins the app so swipes can't leave it. Android asks you to confirm once.
- **Leave kiosk:** unpins and opens Android settings when you need to do maintenance.

## 5. The Wall Panel dashboard

- Dashboard URL: `http://10.0.0.101/wall-panel/home` (the app's default from v0.2.0).
- The app hides HA's sidebar and header, so only the dashboard shows.
- **Swipe down with two fingers** to bring up the full Home Assistant. It returns to the dashboard
  after 2 minutes idle (change this in Panel settings), or when the screensaver starts.
- The dashboard itself is the `festive-panel` card (`../dashboard/festive-panel.js`, installed at
  `/config/www/festive-panel.js`). Rooms come from your HA areas automatically.

---

## 6. Control panels from Home Assistant

Every panel runs a small API on port **2323**. Replace the IP and token with your own.
Test it from a browser first: `http://192.168.1.50:2323/api/status?token=YOUR_TOKEN`

| Endpoint | Does |
|---|---|
| `/api/status` | Battery %, charging, battery temperature, screen state, current page, last motion |
| `/api/screen/on` · `/api/screen/off` | Wake or sleep the screen |
| `/api/reload` | Reload the dashboard |
| `/api/navigate?url=/dashboard-cams/0` | Switch page (a path or a full URL) |
| `/api/brightness?value=40` | Set brightness 0–100 (`-1` returns to the settings value) |

### configuration.yaml

```yaml
rest_command:
  kitchen_panel_wake:
    url: "http://192.168.1.50:2323/api/screen/on"
    method: post
    headers:
      Authorization: "Bearer YOUR_TOKEN"
  kitchen_panel_sleep:
    url: "http://192.168.1.50:2323/api/screen/off"
    method: post
    headers:
      Authorization: "Bearer YOUR_TOKEN"
  kitchen_panel_show:
    url: "http://192.168.1.50:2323/api/navigate?url={{ path | urlencode }}"
    method: post
    headers:
      Authorization: "Bearer YOUR_TOKEN"
  kitchen_panel_brightness:
    url: "http://192.168.1.50:2323/api/brightness?value={{ value }}"
    method: post
    headers:
      Authorization: "Bearer YOUR_TOKEN"

rest:
  - resource: "http://192.168.1.50:2323/api/status"
    headers:
      Authorization: "Bearer YOUR_TOKEN"
    scan_interval: 60
    sensor:
      - name: "Kitchen panel battery"
        value_template: "{{ value_json.battery }}"
        unit_of_measurement: "%"
        device_class: battery
      - name: "Kitchen panel battery temperature"
        value_template: "{{ value_json.battery_temp_c }}"
        unit_of_measurement: "°C"
        device_class: temperature
    binary_sensor:
      - name: "Kitchen panel charging"
        value_template: "{{ value_json.charging }}"
        device_class: battery_charging
      - name: "Kitchen panel screen"
        value_template: "{{ value_json.screen == 'on' }}"

# The panel's camera as a motion sensor. In Panel settings set
# "Send motion to Home Assistant webhook" to:
#   http://192.168.1.10:8123/api/webhook/kitchen_panel_motion
template:
  - triggers:
      - trigger: webhook
        webhook_id: kitchen_panel_motion
        allowed_methods: [POST]
        local_only: true
    binary_sensor:
      - name: "Kitchen panel motion"
        state: "on"
        device_class: motion
        auto_off: 60
```

### Example automations

```yaml
automation:
  # Doorbell rings: wake the kitchen panel and show the cameras.
  - alias: "Doorbell → kitchen panel shows cameras"
    triggers:
      - trigger: state
        entity_id: binary_sensor.front_doorbell   # your doorbell entity
        to: "on"
    actions:
      - action: rest_command.kitchen_panel_show
        data:
          path: "/dashboard-cams/0"

  # Dim all panels at night.
  - alias: "Panels dim at night"
    triggers:
      - trigger: time
        at: "22:30:00"
    actions:
      - action: rest_command.kitchen_panel_brightness
        data:
          value: 15

  # Warn if a panel's battery runs hot (e.g. wireless charging).
  - alias: "Panel battery too hot"
    triggers:
      - trigger: numeric_state
        entity_id: sensor.kitchen_panel_battery_temperature
        above: 40
    actions:
      - action: notify.notify
        data:
          message: "Kitchen panel battery is {{ states('sensor.kitchen_panel_battery_temperature') }}°C"
```

---

## Known limits (v0.1)

- **"Turn screen off" mode:** motion wake doesn't work, because Android stops the camera when the
  display is off. Wake from HA or by touch instead. "Dim to black" keeps motion wake working.
- Android shows its green camera dot while motion wake is on. That's a system privacy indicator.
- HTTPS with a self-signed certificate won't load. Use plain `http://` on your home network, or
  your Nabu Casa URL.
- The token is sent unencrypted on your home network. Keep the API off guest Wi-Fi.

## Rebuilding

Tools live in `C:\Users\Ali\Android` (JDK 17, Android SDK). From this folder in PowerShell:

```powershell
$env:JAVA_HOME="C:\Users\Ali\Android\jdk-17.0.21.1+2"; .\gradlew.bat assembleDebug
```

Output: `app\build\outputs\apk\debug\app-debug.apk`
