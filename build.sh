#!/bin/bash
# Build script: generates JSON indexes from CMS markdown files
# This runs during Netlify build so the site loads content locally (no GitHub API needed)

node geocode-missing.js
node build-quiz-from-sheet.js
node build-wijnquiz.js
node build-own-experience.js
node build-indexes.js
node build-en-site.js
node inject-follow-bar.js
node inject-adsense.js
