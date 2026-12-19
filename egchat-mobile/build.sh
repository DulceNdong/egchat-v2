#!/bin/sh
set -e
npx expo export --platform web --output-dir dist
mkdir -p dist/admin
[ -f public/admin/index.html ] && cp public/admin/index.html dist/admin/index.html
[ -f public/admin/business.html ] && cp public/admin/business.html dist/admin/business.html
[ -f public/landing.html ] && cp public/landing.html dist/landing.html
[ -f public/egchat-logo.png ] && cp public/egchat-logo.png dist/egchat-logo.png
[ -f public/lia-avatar.jpg ] && cp public/lia-avatar.jpg dist/lia-avatar.jpg
echo "Build complete."
