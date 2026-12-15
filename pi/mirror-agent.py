#!/usr/bin/env python3
"""Runs the two mirror screens on the Pi and lets Home Assistant switch each one on and off.

- Turns the picture upside down (the monitors are mounted inverted) and sends true black.
- Opens one full-screen browser per screen: first HDMI port = His, second = Hers.
- Monitor backlight brightness follows input_number.mirror_brightness (5-100) using DDC/CI
  (ddcutil), so the glow of "black" drops too. Needs DDC/CI turned on in each monitor's menu.
- Every second it reads two Home Assistant switches. When a switch goes off, that screen's
  browser closes and the HDMI port stops sending a picture, so the monitor goes to sleep
  (backlight dark). When it goes on, the port and the browser come back.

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

    def brightness(self):
        """Set every monitor's backlight to the HA slider value (in the background; ddcutil is slow)."""
        ent = self.cfg.get('brightness', 'input_number.mirror_brightness')
        v = self.ha_state(ent)
        try:
            v = max(0, min(100, int(float(v))))
        except (TypeError, ValueError):
            return
        self.want_bright = v
        if v == getattr(self, 'set_bright', None) or getattr(self, 'bright_busy', False) or not shutil.which('ddcutil'):
            return
        self.bright_busy = True

        def work():
            try:
                while True:
                    target = self.want_bright
                    for n in (1, 2):
                        r = subprocess.run(['ddcutil', '--display', str(n), '--noverify', '--sleep-multiplier', '0.3',
                                            'setvcp', '10', str(target)], capture_output=True, text=True)
                        if r.returncode != 0 and n == 1:
                            log('brightness failed:', (r.stderr or r.stdout).strip()[:120])
                    self.set_bright = target
                    log('brightness', target)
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
        subprocess.Popen([self.browser, '--kiosk', f'--app={url}', f"--window-position={out['x']},0",
                          f"--window-size={out['width']},1080", f"--user-data-dir={prof}",
                          '--noerrdialogs', '--disable-infobars', '--no-first-run', '--password-store=basic',
                          '--disable-session-crashed-bubble', '--disable-features=Translate',
                          '--check-for-update-interval=31536000'],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

    def apply(self, want, outs):
        """Set every monitor on/off in one go, then reopen the browsers on the screens that are on.

        Switching one HDMI port off makes the desktop rearrange, which can push the other screen's
        window onto the wrong monitor, so both browsers are reopened in their places every time.
        """
        rot = self.cfg.get('rotate', 'inverted')
        subprocess.run(['pkill', '-f', 'mirror-profile-'])
        time.sleep(1)
        cmd = ['xrandr']
        for i, out in enumerate(outs):
            if want[i]:
                cmd += ['--output', out['name'], '--auto', '--rotate', rot, '--pos', f"{out['x']}x0"]
            else:
                cmd += ['--output', out['name'], '--off']
        subprocess.run(cmd)
        for i, out in enumerate(outs):
            if want[i]:
                subprocess.run(['xrandr', '--output', out['name'], '--set', 'Broadcast RGB', 'Full'],
                               stderr=subprocess.DEVNULL)
        time.sleep(2)
        for i, scr in enumerate(self.cfg['screens'][:len(outs)]):
            log(scr['name'], 'on' if want[i] else 'off', outs[i]['name'])
            if want[i]:
                self.launch(scr, outs[i])
                time.sleep(4)

    def run(self):
        for cmd in (['xset', 's', 'off'], ['xset', 's', 'noblank'], ['xset', '-dpms']):
            subprocess.run(cmd)
        subprocess.Popen(['unclutter', '-idle', '0.5', '-root'], stderr=subprocess.DEVNULL)
        if not self.browser:
            log('Chromium is not installed')
            return
        last = None
        while True:
            outs = self.place()[:2]
            scrs = self.cfg['screens'][:len(outs)]
            got = [self.ha_on(s.get('switch')) for s in scrs]
            want = [g if g is not None else (last[i] if last and i < len(last) else True) for i, g in enumerate(got)]
            if want != last:
                self.apply(want, outs)
                last = want
            self.brightness()
            time.sleep(0.5)


if __name__ == '__main__':
    time.sleep(8)  # let the desktop finish starting
    Agent().run()
