#!/bin/sh
npx expo export --platform web --output-dir dist
mkdir -p dist/admin
cp public/admin/index.html dist/admin/index.html
cp public/admin/business.html dist/admin/business.html
cp public/landing.html dist/landing.html
cp public/egchat-logo.png dist/egchat-logo.png
cp public/lia-avatar.jpg dist/lia-avatar.jpg
