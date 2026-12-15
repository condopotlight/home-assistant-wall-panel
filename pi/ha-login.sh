#!/bin/bash
# Types the Home Assistant login on the Pi's screen, for when no keyboard is plugged in.
# Run over SSH. Click the Username box on the screen first and tick "Keep me logged in".
#   curl -sL <this file's address> | bash
command -v xdotool >/dev/null || sudo apt-get install -y -qq xdotool >/dev/null
read -r -p "Home Assistant username: " U < /dev/tty
read -r -s -p "Home Assistant password (letters won't show): " P < /dev/tty; echo
export DISPLAY=:0
xdotool type --delay 60 -- "$U"
xdotool key Tab
xdotool type --delay 60 -- "$P"
xdotool key Return
unset P
echo "Typed. Check the screen."
