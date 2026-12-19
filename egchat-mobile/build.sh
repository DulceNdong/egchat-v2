#!/bin/sh
set -e
npx expo export --platform web --output-dir dist
# Assets estáticos
mkdir -p dist/admin
[ -f public/admin/index.html ]    && cp public/admin/index.html    dist/admin/index.html
[ -f public/admin/business.html ] && cp public/admin/business.html dist/admin/business.html
[ -f public/landing.html ]        && cp public/landing.html        dist/landing.html
# Logo: usar public/egchat-logo.png, o caer en assets/icon.png
if [ -f public/egchat-logo.png ]; then
  cp public/egchat-logo.png dist/egchat-logo.png
elif [ -f assets/icon.png ]; then
  cp assets/icon.png dist/egchat-logo.png
fi
[ -f public/lia-avatar.jpg ] && cp public/lia-avatar.jpg dist/lia-avatar.jpg
echo "Build OK — $(du -sh dist | cut -f1)"
