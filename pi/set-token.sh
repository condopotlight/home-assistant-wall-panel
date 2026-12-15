#!/bin/bash
# Saves (or fixes) the Home Assistant token the mirror Pi uses, checks it works, then restarts the Pi.
# Run over SSH:  curl -sL <this file's address> | bash
# If the token was pasted twice by accident, the extra copies are removed.
echo "Paste the Home Assistant token ONCE (right-click once), then press Enter. Nothing shows."
echo "(Or just press Enter to fix the token that is already saved.)"
read -r -s T < /dev/tty; echo
T="$T" python3 - <<'PY'
import json, os, sys, urllib.request
p = os.path.expanduser("~/mirror/settings.json")
s = json.load(open(p))
t = "".join(os.environ.get("T", "").split()) or s.get("token", "")
# Pasted more than once? Keep one copy.
for n in range(1, len(t) // 2 + 1):
    if len(t) % n == 0 and t[:n] * (len(t) // n) == t:
        t = t[:n]
        break
try:
    req = urllib.request.Request(s["ha"] + "/api/", headers={"Authorization": "Bearer " + t})
    urllib.request.urlopen(req, timeout=5).read()
except Exception as e:
    print("That token didn't work (" + str(e) + "). Nothing was changed. Copy it again and retry.")
    sys.exit(1)
s["token"] = t
json.dump(s, open(p, "w"), indent=1)
os.chmod(p, 0o600)
print("Token works and is saved. Restarting the Pi...")
PY
[ $? -eq 0 ] && sudo reboot
