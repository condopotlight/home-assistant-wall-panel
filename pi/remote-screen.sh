#!/bin/bash
# Lets you see and control the Pi's two screens from a laptop (VNC), now and after every restart.
# Run over SSH:  curl -sL <this file's address> | bash
set -e
sudo apt-get install -y -qq x11vnc >/dev/null
mkdir -p ~/.vnc ~/.config/autostart
echo "Choose a password for seeing the screens from your laptop (letters won't show)."
x11vnc -storepasswd ~/.vnc/passwd < /dev/tty
cat > ~/.config/autostart/remote-screen.desktop <<DESK
[Desktop Entry]
Type=Application
Name=Remote screen
Exec=x11vnc -display :0 -auth guess -rfbauth $HOME/.vnc/passwd -forever -shared -bg -o $HOME/.vnc/x11vnc.log
DESK
pkill x11vnc 2>/dev/null || true
DISPLAY=:0 x11vnc -display :0 -auth guess -rfbauth ~/.vnc/passwd -forever -shared -bg -o ~/.vnc/x11vnc.log >/dev/null
echo "Ready. On your laptop, open VNC Viewer and connect to: mirror-pi.local"
