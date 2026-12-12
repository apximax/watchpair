# watchpair

A desktop app (Electron) for watching together. Two peers join a session by a code, and one streams a screen or window, plus system audio, to the other over WebRTC P2P. There is no server of our own.

- What we build and in what order: [PLAN.md](PLAN.md). Work is tracked as GitHub issues and milestones (M0–M5, Post-MVP).
- Modules, stack and key decisions: [ARCHITECTURE.md](ARCHITECTURE.md). Read it before changing module boundaries.

## Commands

| Command                           | What it does                                              |
| --------------------------------- | --------------------------------------------------------- |
| `npm install`                     | Install dependencies (npm only, no pnpm or yarn)          |
| `npm run dev`                     | Run the app with hot reload (electron-vite)               |
| `npm run build`                   | Type-check, then build to `out/`                          |
| `npm start`                       | Run the built app from `out/`                             |
| `npm run lint`                    | ESLint                                                    |
| `npm run format` / `format:check` | Prettier write / check                                    |
| `npm run typecheck`               | `tsc` for node (main, preload, shared) and web (renderer) |
| `npm test`                        | Vitest, `src/**/*.test.ts`                                |

Before a PR, run all of: lint, format:check, typecheck, test, build.

## Layout

```
src/main/            Electron main process: windows, capture sources, permissions
src/preload/         Typed contextBridge API → window.watchpair (sandboxed)
src/shared/          Types and pure helpers shared by main, preload and renderer
src/renderer/src/
  signaling/         Signaling interface + nostr / mqtt / manual
  session/           Session code, 2-peer limit, roles, connection state, reconnect
  media/             Capture, audio checks, encoder settings, stats
  ui/                React screens and components
```

## Conventions

- TypeScript strict. Keep pure logic in plain functions with Vitest tests next to them (`foo.ts` + `foo.test.ts`).
- Security:
  - Every `BrowserWindow` uses `contextIsolation: true`, `nodeIntegration: false` and `sandbox: true`.
  - The renderer reaches the main process only through the typed preload API (`src/shared/api.ts`). Never expose `ipcRenderer` itself.
  - Keep the CSP in `src/renderer/index.html` strict. Widen `connect-src` only for what signaling actually needs.
- Nothing outside `signaling/` imports Trystero or any signaling backend.
- Git:
  - One issue per branch and PR: `feat/<N>-slug` or `fix/<N>-slug`.
  - Conventional Commits.
  - PR bodies say `Closes #N`.
- Code, comments, commits, PRs and issues are in English.

## Notes

- macOS permissions in dev: Screen Recording and System Audio Recording are granted to the terminal or IDE that runs `npm run dev`, not to "watchpair".
- ESLint 10 is used without `eslint-plugin-react`, which does not support ESLint 10 yet. Hooks are covered by `eslint-plugin-react-hooks`.
- Electron 45 no longer downloads its binary on install, and electron-vite needs it there. `postinstall` runs `install-electron` to fetch it.
- TypeScript is pinned to 6.0.x because typescript-eslint supports only `<6.1`.
