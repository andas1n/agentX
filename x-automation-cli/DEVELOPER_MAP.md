# Developer Map

This file is a practical map for another LLM or developer before working on `x-automation-cli`.

It explains:
- where the installed MKT apps live on this machine
- what each major path is for
- which files are the best reverse-engineering targets
- how those installed apps relate to the rebuild in `x-automation-cli`

## Purpose

Use this file when you need parity with the original MKT behavior or UI.

The two important installed products on this machine are:
- `MKT X` - the app whose automation/runtime behavior is the main reference
- `MKT Client` - the product shell/launcher/management app that may contain surrounding product UI and account/subscription flows

## Main Installed Paths

### MKT X

- Base install: `C:\.phanmemmkt\MKT-X-`
- Main executable: `C:\.phanmemmkt\MKT-X-\MKT X.exe`
- App resources root: `C:\.phanmemmkt\MKT-X-\resources`
- Electron app root: `C:\.phanmemmkt\MKT-X-\resources\app`

### MKT Client

- Base install: `C:\Program Files\MKT Client`
- Main executable: `C:\Program Files\MKT Client\MKT Client.exe`
- App resources root: `C:\Program Files\MKT Client\resources`
- Electron app root: `C:\Program Files\MKT Client\resources\app`

## High-Level Structure

Both apps use a standard Electron packaging layout:

```text
<install root>/
  MKT X.exe or MKT Client.exe
  resources/
    app-update.yml
    app/
      package.json
      node_modules/
      out/
        main/
        preload/
        renderer/
      resources/
```

Meaning:
- executable starts Electron
- `resources/app/package.json` defines the app entrypoint
- `out/main/` contains Electron main-process code
- `out/preload/` contains preload bridge code
- `out/renderer/` contains frontend UI bundles
- `.jsc` files are compiled bytecode and contain the real app logic

## MKT X Path Map

### Base Runtime Files

Folder: `C:\.phanmemmkt\MKT-X-`

Important files:
- `MKT X.exe` - app launcher
- `chrome_100_percent.pak`, `chrome_200_percent.pak` - Chromium UI/resource packs
- `ffmpeg.dll` - media/codec support
- `icudtl.dat` - ICU locale/text data
- `locales\` - Chromium language packs
- `d3dcompiler_47.dll`, `libEGL.dll`, `libGLESv2.dll`, `vk_swiftshader.dll`, `vulkan-1.dll`, `vk_swiftshader_icd.json` - GPU/rendering stack
- `resources.pak`, `snapshot_blob.bin`, `v8_context_snapshot.bin` - Electron/Chromium runtime assets

These are mostly runtime dependencies and not the best targets for app logic.

### App Resources Root

Folder: `C:\.phanmemmkt\MKT-X-\resources`

Files:
- `app-update.yml` - updater configuration
- `app\` - unpacked Electron application

### App Root

Folder: `C:\.phanmemmkt\MKT-X-\resources\app`

Files/folders:
- `package.json` - app manifest
- `node_modules\` - packaged runtime dependencies
- `out\` - compiled app code
- `resources\` - packaged static assets
- `.gitconfig`, `.gitmodules` - likely packaging leftovers / internal metadata

`package.json` confirms:
- product name: `MKT X`
- version: `2.7.9`
- main entrypoint: `./out/main/index.js`
- important dependencies include:
  - `playwright-core`
  - `better-sqlite3`
  - `electron-store`
  - `electron-updater`
  - `typeorm`
  - `axios`
  - `openai`
  - `node-schedule`

Implication:
- this app is Electron-based
- it uses Playwright for browser automation
- it uses SQLite/TypeORM for persistence
- it likely manages background jobs and browser profiles locally

### Main Process

Folder: `C:\.phanmemmkt\MKT-X-\resources\app\out\main`

Files:
- `index.js` - small JS bootstrap that loads bytecode loader then `index.jsc`
- `index.jsc` - main compiled app logic; most important backend/runtime file
- `index-DglaOXs9.jsc` - split main-process chunk
- `check-browser-BxQDC-67.jsc` - likely browser validation/detection logic
- `chrome-profile-D6k-FzfZ.jsc` - likely profile creation/reuse/cleanup logic
- `math-BvlpHihJ.jsc` - helper chunk
- `worker-bootstrap-B9jSxyeL.js` - worker bootstrap wrapper
- `worker-bootstrap-B9jSxyeL.jsc` - compiled worker bootstrap logic
- `worker-bootstrap-B9jSxyeL.js.bak` - backup artifact
- `bytecode-loader.cjs` - enables loading `.jsc`

Best reverse-engineering targets here:
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\index.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\chrome-profile-D6k-FzfZ.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\check-browser-BxQDC-67.jsc`

These likely control:
- Electron startup
- browser launch config
- worker execution
- profile persistence
- IPC registration
- license/session/startup behavior
- automation orchestration

### Preload Process

Folder: `C:\.phanmemmkt\MKT-X-\resources\app\out\preload`

Files:
- `index.js` - preload bootstrap
- `index.jsc` - actual compiled preload bridge
- `bytecode-loader.cjs` - loader

Function:
- secure bridge between renderer and Electron main process
- likely exposes IPC methods used by the UI

This matters if recreating the same UI/main-process contract.

### Renderer Process

Folder: `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer`

Files:
- `index.html` - renderer shell
- `assets\` - frontend bundle, styles, fonts, images, translations

### Important Renderer Assets

Folder: `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets`

Important files:
- `index-T4d_WiFt.js` - main React renderer bundle for MKT X UI
- `index-DaR9ko5N.css` - main stylesheet
- `translation-B_H2Yg_F.js` - important readable English translation dictionary
- `translation-D1XXLe95.js`, `translation-Mz7DvgQC.js` - other translation bundles
- `browser-ponyfill-DSA5jZWP.js` - browser compatibility polyfill
- `GoogleSans-Bold-Crm1lV1p.woff2`, `GoogleSans-Medium-B9LVIAFm.woff2`, `GoogleSans-Regular-V1K1gFW0.woff2` - bundled fonts
- branding images such as:
  - `logo-mkt-aT9aqdEx.png`
  - `logo-login-ChVfihb8.png`
  - `login-bg-ChFiwf-1.jpg`
  - `banner-load-CEG3rP_Y.png`

Best reverse-engineering targets here:
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\index-T4d_WiFt.js`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\translation-B_H2Yg_F.js`

These are the best places to recover:
- screen layout
- feature names
- form labels
- config meanings
- module names
- action names
- UX flow wording

### Static App Assets

Folder: `C:\.phanmemmkt\MKT-X-\resources\app\resources`

Files:
- `icon.png` - app icon
- `banner-load.png` - loading asset
- `splash.html` - startup splash screen

Use these if recreating packaging/splash behavior.

## MKT Client Path Map

### Base Runtime Files

Folder: `C:\Program Files\MKT Client`

Important files:
- `MKT Client.exe` - launcher
- `Uninstall MKT Client.exe` - uninstaller
- same Electron runtime packs and DLLs as MKT X

### App Resources Root

Folder: `C:\Program Files\MKT Client\resources`

Files:
- `app-update.yml` - updater config
- `app\` - unpacked Electron application
- `elevate.exe` - privilege elevation helper

### App Root

Folder: `C:\Program Files\MKT Client\resources\app`

Files/folders:
- `package.json` - app manifest
- `node_modules\`
- `out\`
- `resources\`
- `.claude\` - tooling/internal folder
- `.gitmodules`

`package.json` confirms:
- product name: `MKT Client`
- version: `5.4.5`
- main entrypoint: `./out/main/index.js`
- dependencies include:
  - `socket.io`, `socket.io-client`
  - `better-sqlite3`
  - `typeorm`
  - `electron-updater`
  - `sudo-prompt`
  - `unzipper`

Implication:
- this looks more like a launcher/management/product shell than the raw automation app

### Main Process

Folder: `C:\Program Files\MKT Client\resources\app\out\main`

Files:
- `index.js` - bootstrap
- `index.jsc` - main compiled logic
- `SyncLogRepository-D6GmktiC.jsc` - likely log sync/storage logic
- `worker-D6Z-btvh.js` - worker wrapper
- `worker-D6Z-btvh.jsc` - compiled worker logic
- `bytecode-loader.cjs` - loader

### Preload Process

Folder: `C:\Program Files\MKT Client\resources\app\out\preload`

Files:
- `index.js`
- `index.jsc`
- `bytecode-loader.cjs`

### Renderer Process

Folder: `C:\Program Files\MKT Client\resources\app\out\renderer`

Files:
- `index.html`
- `assets\`

### Important Renderer Assets

Folder: `C:\Program Files\MKT Client\resources\app\out\renderer\assets`

Important files:
- `index-JhryOQvM.js` - main MKT Client renderer bundle
- `index-nkglcd9E.css` - stylesheet
- `translation-C9t-bUZB.js`, `translation-Ygsmw_KC.js` - translations
- multiple branding and product images

Best reverse-engineering target here:
- `C:\Program Files\MKT Client\resources\app\out\renderer\assets\index-JhryOQvM.js`

Use this primarily for:
- launcher/product shell behavior
- account/product management UI
- possible subscription/account flows

### Static Assets

Folder: `C:\Program Files\MKT Client\resources\app\resources`

Files:
- `icon.ico`
- `icon.icns`
- `icon.png`
- template icons

Used for desktop branding/packaging.

## What The Key File Types Mean

### `.exe`
- packaged Windows app launcher

### `.js`
- often small bootstrap wrappers in this app
- usually just load `bytecode-loader.cjs` and then `.jsc`

### `.jsc`
- compiled bytecode files
- these likely contain the real implementation logic
- important for runtime parity, automation parity, IPC, licensing, startup behavior, and browser/profile handling

### `translation-*.js`
- readable translation dictionaries
- very useful for understanding feature labels and config semantics
- best quick source for decoding UI meaning without fully decompiling logic

### `index-*.js` in renderer assets
- bundled frontend application code
- best source for screen composition, React components, UI structure, action names, field labels, and menu flows

## Most Important Reverse-Engineering Targets

### For runtime / login / browser / profile parity
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\index.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\chrome-profile-D6k-FzfZ.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\check-browser-BxQDC-67.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\worker-bootstrap-B9jSxyeL.jsc`

### For IPC / renderer-main bridge parity
- `C:\.phanmemmkt\MKT-X-\resources\app\out\preload\index.jsc`

### For MKT X UI / screen / feature mapping
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\index-T4d_WiFt.js`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\translation-B_H2Yg_F.js`

### For MKT Client shell / product UI
- `C:\Program Files\MKT Client\resources\app\out\renderer\assets\index-JhryOQvM.js`

## How This Relates To `x-automation-cli`

Current rebuild location:
- `C:\Users\Administrator\agentX\x-automation-cli`

Important rebuild files:
- `x-automation-cli/src/browser/manager.ts` - browser launch/runtime config
- `x-automation-cli/src/modules/login.ts` - login flow and auth restore
- `x-automation-cli/src/modules/common.ts` - authenticated API request path
- `x-automation-cli/src/captcha/` - captcha logic
- `x-automation-cli/src/proxy/` - proxy handling
- `x-automation-cli/src/queue/worker.ts` - job execution
- `x-automation-cli/src/modules/scan.ts` - scan behavior
- `x-automation-cli/src/modules/interaction.ts` - interaction behavior
- `x-automation-cli/src/modules/community.ts` - community behavior

If another LLM is trying to close parity gaps, it should compare:
- MKT X main-process logic vs `src/browser`, `src/modules/login.ts`, `src/modules/common.ts`, `src/queue`
- MKT X translation + renderer bundle vs current UI/feature model in `README.md`, `HANDOFF.md`, and config/job payload types

## Recommended Workflow For Another LLM

1. Read:
   - `x-automation-cli/HANDOFF.md`
   - this file: `x-automation-cli/DEVELOPER_MAP.md`
2. Use `CODEX_BRIEF.md` as the normalized extracted source of truth if available
3. Use these files as direct evidence:
   - `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\translation-B_H2Yg_F.js`
   - `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\index-T4d_WiFt.js`
   - `C:\Program Files\MKT Client\resources\app\out\renderer\assets\index-JhryOQvM.js`
4. Treat `.jsc` files as likely runtime truth for:
   - login
   - profile handling
   - browser launch behavior
   - worker execution
   - licensing/startup checks
5. Compare recovered behavior against `x-automation-cli` before changing code

## Practical Notes

- `index.jsc` files are binary/compiled and not directly readable as plain source via basic file reads
- renderer bundles and translation bundles are readable and are the easiest path for UI and config recovery
- named main chunks like `chrome-profile-*.jsc` and `check-browser-*.jsc` strongly indicate where browser/runtime behavior lives
- for login/runtime parity, another LLM should not assume selectors are the only problem; browser fingerprint, profile state, cookies, headers, and request flow matter too

## Quick Reference

### Best file for MKT X UI meaning
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\translation-B_H2Yg_F.js`

### Best file for MKT X frontend structure
- `C:\.phanmemmkt\MKT-X-\resources\app\out\renderer\assets\index-T4d_WiFt.js`

### Best files for MKT X runtime behavior
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\index.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\chrome-profile-D6k-FzfZ.jsc`
- `C:\.phanmemmkt\MKT-X-\resources\app\out\main\check-browser-BxQDC-67.jsc`

### Best file for MKT Client product shell
- `C:\Program Files\MKT Client\resources\app\out\renderer\assets\index-JhryOQvM.js`
