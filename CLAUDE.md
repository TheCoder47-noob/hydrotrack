# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```powershell
npx expo start               # start dev server (scan QR with Expo Go on phone)
npx expo start --web         # open in browser at localhost:8081
npx expo start --web --port 8082  # use if 8081 is already taken
```

No build, lint, or test scripts are configured yet.

## Dependency installs

This project uses npm with `legacy-peer-deps=true` (set in `.npmrc`) because `react-dom` has a stricter peer requirement than the installed `react@19.1.0`. Always install with:

```powershell
npm install <package> --legacy-peer-deps
# or let .npmrc handle it automatically
npx expo install <package>
```

## Architecture

- **Expo SDK 54** with **expo-router v6** (file-based routing, `"main": "expo-router/entry"`)
- **React Native new architecture** is enabled (`newArchEnabled: true` in app.json)
- All screens live in `app/`. The filename maps directly to the route (e.g. `app/index.tsx` → `/`).
- `app/_layout.tsx` is the root layout — wraps all screens in a `<Stack>` with the header hidden.

## Current screen

`app/index.tsx` — HydroTrack: a daily water intake tracker with the following systems:

**State & persistence**
- `totalMl` — today's accumulated water intake in ml (goal: 2000 ml)
- `history` — `Record<string, number>` keyed by `YYYY-MM-DD`, stored in AsyncStorage under key `'wh'`
- Data loads from AsyncStorage on mount; writes on every `handleAdd` / `handleReset` call via `persist()`

**Drink model**
- `DRINK_TYPES` — 5 drink types (water, tea, coffee, milk, soda) each with a `ratio` (water content 0.87–1.0)
- `DRINK_SIZES` — 5 sizes (150–750 ml); actual water added = `size.ml * type.ratio` (rounded)

**Reward / animation layer**
- `launchConfetti()` — spawns 40 `Animated.Value` particles on every intake, originating at ~62% screen height, clearing after 1.4 s
- `expo-haptics` — `NotificationFeedbackType.Success` fires on every add (native only; no-op on web)
- Motivational message fades in/out via `msgOpacity` (`Animated.Value`) after each add
- `progressAnim` drives both the progress bar width and its color interpolation (cyan → blue → green)

**7-day chart**
- `last7Days()` returns the past 7 calendar dates; bars are scaled relative to `Math.max(...dayValues, GOAL_ML)`
- Bar colors: default blue-grey, today = `#1A73E8`, goal-met = `#00C853`

**Design**
- Dark theme (`#1A2340` background); accent color `#45B7D1`; all styles in a single `StyleSheet.create` block named `s` at the bottom of the file
