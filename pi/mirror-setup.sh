#!/bin/bash
# One-time setup for the ensuite mirror screens (Raspberry Pi 5, Raspberry Pi OS desktop).
# Run on the Pi (or over SSH):
#   curl -sL https://raw.githubusercontent.com/condopotlight/home-assistant-wall-panel/<commit>/pi/mirror-setup.sh | bash
# What it does:
#   - screen on HDMI 0 (next to the power port) shows Mirror His, HDMI 1 shows Mirror Hers,
#     both full screen and upside down (the monitors are mounted inverted), from power-on
#   - true black, no screen blanking, no mouse pointer
#   - each screen can be switched fully off (monitor sleeps) from Home Assistant (input_boolean.mirror_his_screen /
#     input_boolean.mirror_hers_screen), e.g. with a Pico remote
# Safe to run again; it keeps the saved logins and the Home Assistant token.
# NOTE: pi/mirror-agent.py is pasted in below; edit that file and re-run make, keep them the same.
set -e
HA="${HA:-http://10.0.0.101}"

echo "== Installing helpers and the Chromium browser (a few minutes) =="
sudo apt-get update -qq
sudo apt-get install -y -qq unclutter x11-xserver-utils python3 ddcutil xdotool >/dev/null
# Let the Pi change the monitors' brightness over HDMI (DDC/CI)
sudo usermod -aG i2c "$USER" || true
echo i2c-dev | sudo tee /etc/modules-load.d/i2c-dev.conf >/dev/null
sudo modprobe i2c-dev || true
sudo apt-get install -y -qq chromium >/dev/null || sudo apt-get install -y -qq chromium-browser >/dev/null

echo "== Desktop settings =="
sudo raspi-config nonint do_wayland W1 || true   # X11
sudo raspi-config nonint do_blanking 1 || true   # never blank the screens

mkdir -p ~/mirror ~/.config/autostart
cat > ~/mirror/mirror-agent.py <<'PY'
#!/usr/bin/env python3
"""Runs the two mirror screens on the Pi and lets Home Assistant switch each one on and off.

- Turns the picture upside down (the monitors are mounted inverted) and sends true black.
- Opens one full-screen browser per screen: first HDMI port = His, second = Hers.
- Monitor backlight brightness follows input_number.mirror_brightness (5-100) using DDC/CI
  (ddcutil), so the glow of "black" drops too. Needs DDC/CI turned on in each monitor's menu.
- Every half second it reads two Home Assistant switches. When a switch goes off, that
  dashboard fades to black, then the Pi stops sending a picture to that monitor only, so the
  monitor goes to sleep (no glow). It may show "No signal" for a few seconds first.
  The desktop keeps its full size and both browsers stay open, so nothing moves between screens
  and a screen comes back instantly. Set "off": "black" in settings.json to keep the signal on
  instead (black dashboard + lowest backlight).

Settings live in ~/mirror/settings.json (made by mirror-setup.sh):
  {"ha": "http://10.0.0.101", "token": "<long-lived token>",
   "rotate": "inverted",
   "screens": [{"name": "his", "url": "/mirror-his/screen", "switch": "input_boolean.mirror_his_screen"},
               {"name": "hers", "url": "/mirror-hers/screen", "switch": "input_boolean.mirror_hers_screen"}]}
Without a token both screens simply stay on.
"""
import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.request

HOME = os.path.expanduser('~')
SETTINGS = os.path.join(HOME, 'mirror', 'settings.json')
os.environ.setdefault('DISPLAY', ':0')


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


def sh(*cmd):
    return subprocess.run(cmd, capture_output=True, text=True).stdout


def outputs():
    """Connected outputs in port order, with their preferred width."""
    found = []
    name = None
    for line in sh('xrandr', '--query').splitlines():
        m = re.match(r'^(\S+) connected', line)
        if m:
            name = m.group(1)
            found.append({'name': name, 'width': 1920})
            continue
        if re.match(r'^\S', line):
            name = None
            continue
        m = re.match(r'^\s+(\d+)x(\d+)\s.*\+', line)
        if name and m:
            found[-1]['width'] = int(m.group(1))
            name = None
    return sorted(found, key=lambda o: o['name'])


class Agent:
    def __init__(self):
        with open(SETTINGS) as f:
            self.cfg = json.load(f)
        self.browser = shutil.which('chromium') or shutil.which('chromium-browser')
        self.state = {}
        self.pids = {}

    def ha_state(self, entity):
        token = self.cfg.get('token')
        if not token or not entity:
            return None
        try:
            req = urllib.request.Request(f"{self.cfg['ha']}/api/states/{entity}",
                                         headers={'Authorization': f'Bearer {token}'})
            with urllib.request.urlopen(req, timeout=3) as r:
                return json.load(r).get('state')
        except Exception:
            return None

    def ddc_buses(self):
        """Which I2C bus talks to which HDMI port, e.g. {'HDMI-1': '13', 'HDMI-2': '14'}."""
        if getattr(self, '_buses', None) is not None or not shutil.which('ddcutil'):
            return getattr(self, '_buses', None) or {}
        buses, bus = {}, None
        for line in sh('ddcutil', 'detect').splitlines():
            m = re.search(r'/dev/i2c-(\d+)', line)
            if m:
                bus = m.group(1)
            m = re.search(r'HDMI-A-(\d+)', line)
            if m and bus:
                buses[f'HDMI-{m.group(1)}'] = bus
        self._buses = buses
        log('DDC buses', buses or 'none (turn on DDC/CI in the monitor menus)')
        return buses

    def backlight(self, out_name, value):
        bus = self.ddc_buses().get(out_name)
        if not bus:
            return False
        r = subprocess.run(['ddcutil', '--bus', bus, '--noverify', '--sleep-multiplier', '0.3',
                            'setvcp', '10', str(value)], capture_output=True, text=True)
        if r.returncode != 0:
            log('brightness failed', out_name, (r.stderr or r.stdout).strip()[:120])
        return r.returncode == 0

    def brightness(self, outs, on):
        """Each monitor's backlight: the HA slider when its screen is on, lowest when it's off.
        Runs in the background because ddcutil is slow."""
        ent = self.cfg.get('brightness', 'input_number.mirror_brightness')
        v = self.ha_state(ent)
        try:
            v = max(0, min(100, int(float(v))))
        except (TypeError, ValueError):
            v = getattr(self, 'last_slider', 70)
        self.last_slider = v
        black = self.cfg.get('off', 'signal') == 'black'
        self.want_bright = {o['name']: (v if on[i] else 0) for i, o in enumerate(outs) if on[i] or black}
        if getattr(self, 'bright_busy', False) or not shutil.which('ddcutil'):
            return
        if self.want_bright == getattr(self, 'set_bright', {}):
            return
        self.bright_busy = True

        def work():
            try:
                while True:
                    target = dict(self.want_bright)
                    done = getattr(self, 'set_bright', {})
                    for name, val in target.items():
                        if done.get(name) != val and self.backlight(name, val):
                            log('brightness', name, val)
                    self.set_bright = target
                    if self.want_bright == target:
                        break
            finally:
                self.bright_busy = False
        threading.Thread(target=work, daemon=True).start()

    def ha_on(self, entity):
        token = self.cfg.get('token')
        if not token or not entity:
            return True
        try:
            req = urllib.request.Request(f"{self.cfg['ha']}/api/states/{entity}",
                                         headers={'Authorization': f'Bearer {token}'})
            with urllib.request.urlopen(req, timeout=3) as r:
                return json.load(r).get('state') != 'off'
        except Exception:  # HA restarting or switch missing: keep what we have
            return None

    def place(self):
        """Where each screen sits on the desktop: His at 0, Hers to the right of it."""
        outs = outputs()
        x = 0
        for i, o in enumerate(outs[:2]):
            o['x'] = x
            x += o['width']
        return outs

    def launch(self, scr, out):
        """Open this screen's full-screen browser on its own monitor."""
        prof = f"{HOME}/.config/mirror-profile-{scr['name']}"
        # Chromium remembers where its window was; point that memory at the right monitor too.
        pref = os.path.join(prof, 'Default', 'Preferences')
        try:
            with open(pref) as f:
                pj = json.load(f)
            wp = pj.setdefault('browser', {}).setdefault('window_placement', {})
            wp.update({'left': out['x'], 'top': 0, 'right': out['x'] + out['width'], 'bottom': 1080, 'maximized': False})
            for k in list(pj.get('browser', {}).get('app_window_placement', {}) or {}):
                pj['browser']['app_window_placement'][k].update({'left': out['x'], 'top': 0, 'right': out['x'] + out['width'], 'bottom': 1080})
            with open(pref, 'w') as f:
                json.dump(pj, f)
        except Exception:
            pass
        url = self.cfg['ha'] + scr['url']
        proc = subprocess.Popen([self.browser, '--kiosk', f'--app={url}', f"--window-position={out['x']},0",
                          f"--window-size={out['width']},1080", f"--user-data-dir={prof}",
                          '--force-dark-mode', '--noerrdialogs', '--disable-infobars', '--no-first-run', '--password-store=basic',
                          '--disable-session-crashed-bubble', '--disable-features=Translate',
                          '--check-for-update-interval=31536000'],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        self.pids[scr['name']] = proc.pid

    def tidy_desktop(self):
        """Pure black behind the dashboards: no wallpaper, icons or taskbar ever show."""
        for proc in ('lxpanel', 'wf-panel-pi', 'pcmanfm'):
            subprocess.run(['pkill', '-x', proc], stderr=subprocess.DEVNULL)
        subprocess.run(['xsetroot', '-solid', 'black'], stderr=subprocess.DEVNULL)

    def fb(self, outs):
        """Desktop size stays the size of both monitors, even with one switched off."""
        return ['--fb', f"{sum(o['width'] for o in outs)}x1080"]

    def signal(self, outs, i, on):
        """Start or stop the picture on one monitor only."""
        out = outs[i]
        if on:
            subprocess.run(['xrandr'] + self.fb(outs) + ['--output', out['name'], '--auto',
                            '--rotate', self.cfg.get('rotate', 'inverted'), '--pos', f"{out['x']}x0"])
            subprocess.run(['xrandr', '--output', out['name'], '--set', 'Broadcast RGB', 'Full'],
                           stderr=subprocess.DEVNULL)
            self.set_bright = {}  # monitor woke up: send it its brightness again
        else:
            subprocess.run(['xrandr'] + self.fb(outs) + ['--output', out['name'], '--off'])
        log(out['name'], 'signal', 'on' if on else 'off')

    def keep_windows(self, scrs, outs):
        """Each dashboard window stays exactly on its own monitor."""
        if not shutil.which('xdotool'):
            return
        for i, scr in enumerate(scrs):
            pid = self.pids.get(scr['name'])
            if not pid:
                continue
            for wid in sh('xdotool', 'search', '--onlyvisible', '--pid', str(pid)).split():
                geo = sh('xdotool', 'getwindowgeometry', wid)
                m = re.search(r'Position: (-?\d+),(-?\d+)', geo)
                if m and (int(m.group(1)), int(m.group(2))) != (outs[i]['x'], 0):
                    subprocess.run(['xdotool', 'windowmove', wid, str(outs[i]['x']), '0',
                                    'windowsize', wid, str(outs[i]['width']), '1080'])
                    log(scr['name'], 'window moved back from', m.group(1), m.group(2))

    def setup_screens(self, outs):
        rot = self.cfg.get('rotate', 'inverted')
        cmd = ['xrandr'] + self.fb(outs)
        for out in outs:
            cmd += ['--output', out['name'], '--auto', '--rotate', rot, '--pos', f"{out['x']}x0"]
        subprocess.run(cmd)
        for out in outs:
            subprocess.run(['xrandr', '--output', out['name'], '--set', 'Broadcast RGB', 'Full'],
                           stderr=subprocess.DEVNULL)
        time.sleep(2)

    def running(self, scr):
        return subprocess.run(['pgrep', '-f', f"mirror-profile-{scr['name']}"],
                              stdout=subprocess.DEVNULL).returncode == 0

    def run(self):
        """Both monitors always get a picture and both dashboards stay open.
        "Off" = the dashboard turns itself black (it watches the same switch) and the
        monitor's backlight goes to its lowest, so no "No signal" box and no desktop flash."""
        for cmd in (['xset', 's', 'off'], ['xset', 's', 'noblank'], ['xset', '-dpms']):
            subprocess.run(cmd)
        subprocess.Popen(['unclutter', '-idle', '0.5', '-root'], stderr=subprocess.DEVNULL)
        if not self.browser:
            log('Chromium is not installed')
            return
        self.tidy_desktop()
        outs = self.place()[:2]
        self.setup_screens(outs)
        subprocess.run(['pkill', '-f', 'mirror-profile-'])
        time.sleep(1)
        scrs = self.cfg['screens'][:len(outs)]
        for i, scr in enumerate(scrs):
            log(scr['name'], 'open', outs[i]['name'])
            self.launch(scr, outs[i])
            time.sleep(4)
        cut = self.cfg.get('off', 'signal') != 'black'
        last, tick, sig = None, 0, [True] * len(scrs)
        while True:
            got = [self.ha_on(s.get('switch')) for s in scrs]
            want = [g if g is not None else (last[i] if last and i < len(last) else True) for i, g in enumerate(got)]
            if want != last:
                log('screens', dict(zip([s['name'] for s in scrs], want)))
                if cut:
                    for i in range(len(scrs)):
                        if want[i] and not sig[i]:
                            self.signal(outs, i, True)
                            sig[i] = True
                    if any(sig[i] and not want[i] for i in range(len(scrs))):
                        time.sleep(1.2)  # let the dashboard fade to black first
                        for i in range(len(scrs)):
                            if sig[i] and not want[i]:
                                self.signal(outs, i, False)
                                sig[i] = False
                    time.sleep(0.5)
                    self.keep_windows(scrs, outs)
                last = want
            self.brightness(outs, want)
            tick += 1
            if tick % 20 == 0:  # every ~10 s: reopen a dashboard that crashed, keep the desktop black
                for i, scr in enumerate(scrs):
                    if not self.running(scr):
                        log(scr['name'], 'reopen')
                        self.launch(scr, outs[i])
                self.tidy_desktop()
                self.keep_windows(scrs, outs)
            time.sleep(0.5)


if __name__ == '__main__':
    time.sleep(8)  # let the desktop finish starting
    Agent().run()
PY
chmod +x ~/mirror/mirror-agent.py

# Home Assistant token, so the Pi can read the on/off switches. Kept from an earlier run.
TOKEN=""
if [ -f ~/mirror/settings.json ]; then
  TOKEN=$(python3 -c 'import json,os;print(json.load(open(os.path.expanduser("~/mirror/settings.json"))).get("token",""))' 2>/dev/null || true)
fi
if [ -z "$TOKEN" ]; then
  echo
  echo "Paste the Home Assistant token (right-click), then press Enter."
  echo "Nothing shows while you paste. Press Enter without pasting to skip (screens stay always on)."
  read -r -s TOKEN < /dev/tty || true
  echo
fi
HA="$HA" TOKEN="$TOKEN" python3 - <<'PY'
import json, os
s = {"ha": os.environ["HA"], "token": os.environ.get("TOKEN", "").strip(), "rotate": "inverted",
     "brightness": "input_number.mirror_brightness",
     "screens": [{"name": "his", "url": "/mirror-his/screen", "switch": "input_boolean.mirror_his_screen"},
                 {"name": "hers", "url": "/mirror-hers/screen", "switch": "input_boolean.mirror_hers_screen"}]}
p = os.path.expanduser("~/mirror/settings.json")
with open(p, "w") as f:
    json.dump(s, f, indent=1)
os.chmod(p, 0o600)
PY

rm -f ~/mirror/start.sh

# No taskbar, desktop icons or wallpaper: copy the desktop's start-up list without them.
for d in /etc/xdg/lxsession/*/; do
  prof=$(basename "$d")
  if [ -f "$d/autostart" ]; then
    mkdir -p ~/.config/lxsession/$prof
    grep -v -E 'lxpanel|pcmanfm|wf-panel' "$d/autostart" > ~/.config/lxsession/$prof/autostart || true
  fi
done
cat > ~/.config/autostart/mirror.desktop <<DESK
[Desktop Entry]
Type=Application
Name=Mirror screens
Exec=sh -c 'python3 $HOME/mirror/mirror-agent.py > $HOME/mirror/log.txt 2>&1'
X-GNOME-Autostart-enabled=true
DESK

echo
echo "== Done. The Pi will restart in 10 seconds. =="
echo "Logins on each screen are kept. A screen that was never logged in shows the login page."
sleep 10
sudo reboot
