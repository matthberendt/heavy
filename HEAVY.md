# Heavy

Heavy is a personal build of [openGym](https://github.com/DuarteSantos8/openGym) for one iPhone.
It runs on the phone only, with no server, and it is restyled in black and white. Everything
openGym does still works. The original README, docs and licence are unchanged.

- [What is different](#what-is-different)
- [The Mono Glass theme](#the-mono-glass-theme)
- [Routine from a photo](#routine-from-a-photo)
- [Pull to refresh](#pull-to-refresh)
- [Installing on the iPhone](#installing-on-the-iphone)
- [Keeping up with openGym](#keeping-up-with-opengym)
- [GitHub Actions](#github-actions)
- [Licence](#licence)

## What is different

| Area | Change | Where |
| --- | --- | --- |
| Look | Mono Glass: black, white and grey only, frosted glass bars and sheets | `frontend/src/apple.css` |
| Loading screen | Black, with a dumbbell that lifts while the app starts | `frontend/index.html`, `design-preview/ios-local/heavy-boot.py` |
| Name and icon | "Heavy", a white dumbbell that also reads as an H | `frontend/src/lib/brand.js`, `design-preview/ios-local/heavy-icon.swift` |
| Christmas | Lights, Advent card and presents in silver and frost | `frontend/src/apple.css` (Christmas section) |
| Shared images | Workout cards and share images drawn in black and white | `frontend/src/lib/card-draw.js`, `share-card.js`, `workout-card.js` |
| Plan | "Routine from a photo" in the Plan menu | `frontend/src/lib/plan-photo*.ts`, `sheets.jsx`, `views/Plan.jsx` |
| Everywhere | Pull down at the top of a screen to refresh | `frontend/src/components/PullToRefresh.jsx`, `lib/pull-refresh.ts` |
| Motion | Springy tab bar, rows and cards that ease in, sheets that settle | `frontend/src/apple.css` (Motion section) |
| Widgets | Home screen widgets and the Live Activity, in black and white | applied by the install script |

## The Mono Glass theme

All of the look lives in one file, `frontend/src/apple.css`. It loads last (`src/main.jsx`), so it
overrides the colours in `index.css` and the seasonal CSS without changing them. To go back to the
original openGym look, remove the `import './apple.css'` line.

Rules the file follows:

- **Colours.** Only black, white and greys. Red is kept for things that delete or warn. The
  system colour tokens (`--blue`, `--purple`, `--teal` and the rest) are set to greys.
- **Glass.** Bars, sheets and the tab bar use `--glass` with `--glass-blur`. Cards use `--pane`.
  Sticky headers have no full-width band. The Stats tabs float as a glass pill.
- **Speed.** A blur over the full screen width is redrawn on every scroll frame, so the theme
  avoids that. Animations move and fade only (`transform` and `opacity`), with no
  `filter:drop-shadow` and no endless shadow animations. Card entrances are scroll-driven CSS,
  with no JavaScript.
- **Seasonal CSS.** It loads after this file, so overrides that must beat it start with
  `html:root`.
- **Fallbacks.** Every `color-mix()` has a plain declaration before it, for older Safari (checked
  by `src/color-mix-fallback.test.js`).
- **Reduced Motion.** When Reduce Motion is on, every animation stops.

## Routine from a photo

Plan, then the menu, then **Routine from a photo**. Take or pick a photo of a written or printed
plan, and the app turns it into a routine you can check before importing.

It reads the photo with the AI provider set up for the Coach (Settings, then Coach). Gemini's free
tier works well. The key you paste there stays on the phone and goes only to that provider. The
photo is made smaller before it is sent.

- `lib/plan-photo.ts` holds the prompt and turns the answer into an import bundle (tested in
  `plan-photo.test.js`).
- `lib/plan-photo-ai.ts` sends the photo to Gemini, Anthropic or an OpenAI-style endpoint.

## Pull to refresh

At the top of any main screen, pull down. A glass circle follows your finger with a rubber-band
stretch and spins while the app re-reads Apple Health and redraws. It is off during a workout and
while a sheet is open. The stretch maths is in `lib/pull-refresh.ts`, with tests beside it.

## Installing on the iPhone

The scripts in `design-preview/ios-local/` build Heavy and put it on a phone connected to this Mac.

```bash
zsh design-preview/ios-local/install-iphone.sh
```

What it does:

1. Builds the mobile web bundle named Heavy (`VITE_APP_NAME=Heavy npm run build:mobile`).
2. Swaps the loading screen's mark for the dumbbell (`heavy-boot.py`).
3. Adds the widget extension, then signs both the app and the widgets with your own team, bundle
   id and App Group. Associated domains are removed, since they belong to the official app.
4. Names the app Heavy and draws the icon and launch images (`heavy-icon.swift`).
5. Makes the widgets and the Live Activity black and white.
6. Builds with Xcode, installs and launches on the phone.
7. Restores every tracked file it changed, so the working tree stays clean.

Before you run it, set these at the top of `install-iphone.sh`:

| Setting | What it is |
| --- | --- |
| `DEVICE` | The iPhone's UDID (`xcrun devicectl list devices`) |
| `TEAM` | Your Apple developer team id |
| `BUNDLE` | An app id you own, for example `com.yourname.heavy` |
| `GROUP` | An App Group under your team, `group.` plus the bundle id |

You need Xcode, CocoaPods (Homebrew) and Node 22. The phone must be unlocked and trust this Mac.
If the home screen still shows an old icon after an install, restart the phone.

To draw the icon alone:

```bash
swift design-preview/ios-local/heavy-icon.swift icon.png
```

Add `splash 2732` to the end of that command for the launch image. Set `ANGLE=30` before it to tilt
the dumbbell.

## Keeping up with openGym

This repository's `main` is Heavy, built on openGym's history. To bring in a new openGym release,
add openGym as a second remote once:

```bash
git remote add upstream https://github.com/DuarteSantos8/openGym.git
```

Then fetch and merge:

```bash
git fetch upstream --tags
```

```bash
git merge upstream/main
```

Conflicts, if any, come from the few openGym files Heavy edits (the table at the top lists them).
`apple.css` is Heavy's own file, so it never conflicts. Run the tests after a merge:

```bash
cd frontend && npm test
```

A handful of tests already failed before Heavy's changes and still do: two app icon checks in
`scripts/app-icons.test.mjs` and five search rows in `src/views/settings-pages.test.jsx`.

## GitHub Actions

GitHub Actions are switched off in this repository. openGym's workflows build Docker images, deploy
a demo and compile on Mac runners, which would use this account's minutes for nothing. Turn them
back on in Settings, then Actions, if you want them.

## Licence

openGym is AGPL-3.0-or-later, and so is Heavy. The exercise pictures and animations are licensed
separately (NOTICE.md). Only the 180 px files that openGym ships are in this repository. App
screenshots are left out too, because they can show those pictures.
