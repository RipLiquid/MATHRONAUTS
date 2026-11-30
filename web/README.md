# MATHRONAUTS browser edition

A standalone browser game using the original MATHRONAUTS artwork. Visitors can
play without Python, pip or an installer. This lives beside the native versions;
the original `U11-Final CPT.py`, images, fonts and sounds are unchanged.

## Play

- Arcade has three shields and five arithmetic stages. Correct answers earn
  10 points; wrong answers and missed waves cost a shield.
- Practice has ten untimed questions in a chosen topic, with results and review.
- Easy, Normal and Hard use the same arithmetic ranges as the enhanced desktop game.
- Click/tap a meteor, use an answer button, or press 1–4 to fire. Press P to pause.
- Leaving the tab pauses the mission. Resume explicitly when you return.
- Scores, accuracy and learning statistics are saved in this browser. Resetting
  learning statistics keeps Arcade best scores. Clearing browser data removes them.
- Sound starts off and can be enabled. Keyboard and touchscreen controls are supported.

The browser edition does not contact AWS. Its scores are local and do not sync
with desktop or mobile. The existing Lambda endpoint has no browser CORS policy;
online scores can be integrated separately if desired.

## Local preview

Developers need Node.js 22 or later. No npm packages need installing.
From the repository root:

```sh
node --test web/core.test.mjs
node web/build.mjs
node web/serve.mjs
```

Open `http://127.0.0.1:4173`. Stop the server with Ctrl+C. Serve the built directory
over HTTP; opening `index.html` directly as a file does not load JavaScript modules
in every browser.

The build copies selected artwork, fonts and valid WAV sounds into `web/dist/`.
All paths are relative so the game also works under a repository Pages subpath.
The generated directory is ignored by Git. No credentials or backend are needed.

## Publish on GitHub Pages

Publishing is manual so the owner controls when the site goes live.

1. Merge the browser-game pull request into `main` after its checks pass.
2. In GitHub, open **Settings → Pages** and choose **GitHub Actions** as the source.
3. Open **Actions → Browser game → Run workflow**, choose **main**, and run it.
4. The successful **Publish browser game** job provides the website URL.

Pull requests run the gameplay tests and build the site, but never deploy it.
The workflow also saves a `browser-game` build artifact for inspection. Once
published, add the returned URL near the top of the main README and in the
repository's About website field. Do not label a URL as live before deployment.

## Validation

`core.test.mjs` checks arithmetic and answer choices across all difficulties,
stage transitions, ten-question Practice completion, wrong/repeated/stale shots,
missed waves and storage failures. Browser checks should also cover touch-sized
controls, a full Practice round, Arcade shield loss, pause/resume, and progress
after reload. No live leaderboard submissions are made by these tests.
