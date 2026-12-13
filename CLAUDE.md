# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dev Toolbox is a Tauri 2 desktop app: a React 19 + TypeScript + Vite frontend (`src/`) with a Rust backend (`src-tauri/`). It bundles many developer tools (Jenkins, Docker logs, formatters, Nginx Studio, Port Inspector, fake data, a Python Notebook, Jira worklog, and others) into one sidebar-driven window. Windows is the primary platform. Linux is supported through a `.deb` build. Many UI strings, error messages and code comments are in Vietnamese, so match the surrounding language when editing.

## Commands

```powershell
npm run dev          # tauri dev (runs Vite on fixed port 1420 via dev:fe, plus the Rust app)
npm run dev:fe       # frontend only in a browser; invoke() calls will fail outside Tauri
npm run build:fe     # tsc type-check + vite build -> dist/  (use this as the frontend "lint")
npm run build        # full tauri build (installers)
npm run build:safe   # tauri build with CARGO_BUILD_JOBS=1 (low-memory machines)
npm run rebuild      # kill cargo/rustc, cargo clean, build:safe

cargo check --manifest-path src-tauri/Cargo.toml
cargo test  --manifest-path src-tauri/Cargo.toml --lib                       # all Rust unit tests
cargo test  --manifest-path src-tauri/Cargo.toml --lib nginx::parser::tests  # one module
cargo test  --manifest-path src-tauri/Cargo.toml --offline --lib port_inspector::tests -- --test-threads=1
```

There are no frontend tests and no ESLint/Prettier config. Rust tests exist only in `compare.rs`, `nginx/parser.rs`, `nginx/validator.rs` and `port_inspector/mod.rs` (under `src-tauri/src/features/`). The Port Inspector SSH tests are `#[ignore]`d and need the Docker fixture in `scripts/port-inspector-test` (see `PORT-INSPECTOR.md`).

Linux `.deb`: `powershell -ExecutionPolicy Bypass -File scripts/build-deb.ps1` builds inside Docker and writes `artifacts/dev-toolbox_0.1.0_amd64.deb`. `src-tauri/tauri.linux.conf.json` is merged automatically on Linux and maps resources from `src-tauri/.linux-resources/` (prepared by the Dockerfile). See `BUILD-LINUX.md`.

`nginx::parser::tests::detects_missing_semicolon` currently fails: the parser reports no issue for `listen 443` without a semicolon.

Formatting: `.editorconfig` asks for tabs everywhere, but the Rust sources use 4 spaces (rustfmt default). Keep spaces in `.rs` files.

## Architecture

Both sides are grouped by feature: `src/features/<tool>/` holds a tool's component, CSS, types and service, and `src-tauri/src/features/<tool>` (a file, or a folder when it has several files) holds its commands. Inside a feature import with `./`; outside it use `@/` (declared in both `tsconfig.json` and `vite.config.ts`).

### Adding a tool

1. Create the component in `src/features/<tool>/`.
2. Add one `tool(id, label, icon, lazy(...))` entry to a group in `src/app/toolRegistry.tsx`. Menu order, icons and the `AppTab` type all come from there. Replace the `placeholder(...)` entry if the tool already has one; those are the tools not implemented yet. Ids are saved in users' favorites, so don't rename them.
3. Backend: write a `pub` `#[tauri::command]` in `src-tauri/src/features/`, declare the module in `features/mod.rs`, and register it in the single `tauri::generate_handler![...]` list in `src-tauri/src/lib.rs`. Unregistered commands fail at runtime, not at compile time. A module must not share a name with a crate (`cron_builder`, not `cron`), because `lib.rs` glob-imports `features::*`.

Vault has `component: null` in the registry: `App.tsx` renders it because its credentials and search are shared with the sidebar. `Sidebar.tsx` owns favorites, collapsed groups and the collapsed state, saved in `localStorage` under `dev-toolbox:*` through `usePersistentState`.

Every tool is lazy-loaded. Heavy dependencies are split into their own chunks in `vite.config.ts` (monaco, quill, calendar, tauri); monaco and quill are also excluded from `optimizeDeps`. Keep new heavy editor libraries on that pattern.

### Frontend ↔ backend

- The frontend calls Rust with `invoke("command_name", { camelCaseArgs })` from `@tauri-apps/api/core`. Tauri converts camelCase JS args to snake_case Rust params. Some tools wrap their calls in a `*.service.ts` file in their feature folder, and others call `invoke` directly in the component.
- Commands return `Result<T, String>`. Errors are user-facing strings, usually in Vietnamese.
- Streaming output uses `app.emit(event, payload)` with `listen()` in the UI. Only two events exist: `jenkins-log` and `cell-output` (Notebook). Docker logs are a one-shot request/response.
- UI primitives are shadcn/ui components in `src/components/ui/` (Tailwind v4 via `@tailwindcss/vite`, `components.json`). `cn()` lives in `src/lib/utils.ts`.

### Rust backend layout

- `lib.rs` is wiring only: plugin setup and handler registration. `state.rs` holds the shared `AppState { db: Mutex<rusqlite::Connection> }` and `init_db`, which creates the SQLite tables in `<app_data_dir>/toolbox.db`. Schema changes belong there.
- `features/database/`: `sql_server.rs` is a stub that always returns an error, and the only UI using this module is the Fake Data Generator.
- Vault passwords, the Jira token and the SMTP password go through `keyring`; SQLite keeps only non-secret fields. Exception: `JenkinsController.tsx` stores the Jenkins API token in plain text in `localStorage` (`jk_token`). Port Inspector never stores passwords or passphrases. It keeps trusted SSH fingerprints in `inspector-known-hosts.json` and generated keys in `inspector-keys/`, both in the app data dir.
- Platform-specific code uses `#[cfg(target_os = "windows")]` with a non-Windows fallback. Some features (for example launch-at-login through the registry, or `launch_items` through `cmd /C start`) are Windows-only. Port Inspector shells out to the embedded scripts `port_inspector_windows.ps1` and `port_inspector_linux.sh`, and uses `ss` over SSH for remote hosts.

### Bundled runtimes (resources)

`tauri.conf.json` bundles `python-dist/` (an embedded Python 3.12 with IPython, used by the Notebook), `python/notebook_sidecar.py`, and `binaries/nginx-windows/` (`nginx-linux` in the `.deb`). The writable copy of nginx lives in `<app_data_dir>/nginx-runtime`, because the install dir may be read-only. At runtime they are found through `app.path().resource_dir()`. `notebook.rs` starts the bundled Python as a sidecar kernel (`python.exe` on Windows, `bin/python3` on Linux). `src-tauri/python-dist` is listed in `.gitignore` but its files are already committed, so don't regenerate or delete it by accident.
