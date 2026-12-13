#!/bin/sh
# Publie dist/ sur la branche gh-pages (GitHub Pages). Usage : npm run deploy
set -e
cd "$(dirname "$0")/.."
npm test
npm run build
REMOTE=$(git remote get-url origin)
cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Déploiement $(date '+%Y-%m-%d %H:%M')"
git push -f "$REMOTE" gh-pages
rm -rf .git
echo "Publié sur la branche gh-pages."
