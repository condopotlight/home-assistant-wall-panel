#!/bin/bash
# One-time setup for the ensuite mirror screens (Raspberry Pi 5, Raspberry Pi OS desktop).
# Run on the Pi in a Terminal:
#   curl -sL https://raw.githubusercontent.com/condopotlight/home-assistant-wall-panel/main/pi/mirror-setup.sh | bash
# What it does:
#   - screen on HDMI 0 (next to the power port) shows Mirror His,
#     screen on HDMI 1 shows Mirror Hers, both full screen, from power-on
#   - turns off screen blanking and hides the mouse pointer
#   - switches the desktop to X11, which can place one window on each screen
# Change the addresses in ~/mirror/start.sh if needed.
set -e
HA="${HA:-http://10.0.0.101}"
ROTATE="${ROTATE:-inverted}"   # screens are mounted upside down; use normal to undo

echo "== Installing helpers =="
sudo apt-get update -qq
sudo apt-get install -y -qq unclutter x11-xserver-utils >/dev/null
echo "== Installing the Chromium browser (a few minutes) =="
sudo apt-get install -y -qq chromium >/dev/null || sudo apt-get install -y -qq chromium-browser >/dev/null

echo "== Desktop settings =="
sudo raspi-config nonint do_wayland W1 || true   # X11
sudo raspi-config nonint do_blanking 1 || true   # never blank the screens

mkdir -p ~/mirror ~/.config/autostart
cat > ~/mirror/start.sh <<SCRIPT
#!/bin/bash
# Starts one full-screen browser per screen. Made by mirror-setup.sh.
HIS="$HA/mirror-his/screen"
HERS="$HA/mirror-hers/screen"
export DISPLAY=:0
exec >\$HOME/mirror/log.txt 2>&1
set -x
sleep 8
xset s off; xset s noblank; xset -dpms
# The monitors are mounted upside down behind the mirrors: turn the picture over.
for o in \$(xrandr | awk '/ connected/{print \$1}'); do
  xrandr --output \$o --rotate $ROTATE
  # Send true black (full range). With limited range, black shows as dark grey.
  xrandr --output \$o --set "Broadcast RGB" "Full" 2>/dev/null || true
done
sleep 2
unclutter -idle 0.5 -root &
BROWSER=\$(command -v chromium || command -v chromium-browser)
[ -z "\$BROWSER" ] && { echo "Chromium is not installed"; exit 1; }
pkill -f mirror-profile- || true
# Screens sorted by port: HDMI-1 (next to power) first.
mapfile -t MONS < <(xrandr --listmonitors | awk 'NR>1 {print \$4, \$3}' | sort)
i=0
for m in "\${MONS[@]}"; do
  geo=\${m#* }                       # e.g. 1920/597x1080/336+0+0
  x=\$(echo "\$geo" | cut -d+ -f2); y=\$(echo "\$geo" | cut -d+ -f3)
  if [ \$i -eq 0 ]; then url=\$HIS; name=his; else url=\$HERS; name=hers; fi
  "\$BROWSER" --kiosk --app="\$url" --window-position=\$x,\$y \\
    --user-data-dir=\$HOME/.config/mirror-profile-\$name \\
    --noerrdialogs --disable-infobars --no-first-run --password-store=basic \\
    --disable-session-crashed-bubble --disable-features=Translate \\
    --check-for-update-interval=31536000 >/dev/null 2>&1 &
  i=\$((i+1))
  [ \$i -ge 2 ] && break
  sleep 3
done
SCRIPT
chmod +x ~/mirror/start.sh

cat > ~/.config/autostart/mirror.desktop <<DESK
[Desktop Entry]
Type=Application
Name=Mirror screens
Exec=$HOME/mirror/start.sh
X-GNOME-Autostart-enabled=true
DESK

echo
echo "== Done. The Pi will restart in 10 seconds. =="
echo "After it restarts, each screen opens Home Assistant. Log in once on each screen"
echo "(tick 'Keep me logged in'). After that they come up by themselves."
sleep 10
sudo reboot
