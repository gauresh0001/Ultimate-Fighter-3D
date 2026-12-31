<div align="center">

<img src="public/icons/icon-512.png" alt="Ultimate Fighter 3D Official Icon" width="160" />

# ULTIMATE FIGHTER 3D

**A Tekken-inspired 3D martial arts fighting game built for permanent landscape play — featuring a playable WebGL/WebSocket edition and a complete native Android (Kotlin + Jetpack Compose + Google Filament) project.**

*DEVELOPED BY **GAURESH GAMES***

![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Android%20(API%2026%2B)-0f172a?style=flat-square&logo=android&logoColor=3DDC84)
![React](https://img.shields.io/badge/Web-React%2019%20%2B%20Three.js-0f172a?style=flat-square&logo=react&logoColor=61DAFB)
![Kotlin](https://img.shields.io/badge/Android-Kotlin%20%2B%20Compose%20%2B%20Filament-0f172a?style=flat-square&logo=kotlin&logoColor=7F52FF)
![Orientation](https://img.shields.io/badge/Orientation-Landscape%20Locked-b91c1c?style=flat-square)
[![Build Android APK](https://github.com/gauresh0001/Ultimate-Fighter-3D/actions/workflows/build-android-apk.yml/badge.svg)](https://github.com/gauresh0001/Ultimate-Fighter-3D/actions/workflows/build-android-apk.yml)

</div>

---

## ✨ Highlights

- **Cinematic Studio Startup** — Two-stage intro (`GAURESH GAMES PRESENTS` → animated `ULTIMATE FIGHTER 3D` logo reveal) with a Skip option and permanent `DEVELOPED BY GAURESH GAMES` branding across non-combat screens.
- **Permanent Landscape Design** — Enforced at the Android manifest & Activity level (`android:screenOrientation="landscape"`) and tailored for widescreen mobile and desktop play.
- **4 Original Fighters** — Distinct visual silhouettes, fighting styles, frame data, movement speeds, and stat profiles.
- **2 Dynamic 3D Arenas** — Fight across a skyline helipad rooftop (**Night City**) or a dusk stone courtyard (**Martial Arts Temple**).
- **Multiple Game Modes** — Practice Mode (dummy & unlimited health options), VS Computer (`Easy` / `Medium` / `Hard`), Local 2-Player, and Room-Based Multiplayer.
- **Low-End Device Optimization** — Auto-detected quality presets (`Low` / `Medium` / `High`), DPR scaling, cached procedural PBR textures, pooled particles & decals, shader tiering, and background tab pause.
- **Official Launcher Icons Included** — Complete adaptive (`anydpi-v26`) and legacy icons across `mdpi`–`xxxhdpi` densities, Play Store 512px artwork, web favicons, and a downloadable ZIP pack.
- **Cloud APK Builds** — Ready-to-run GitHub Actions workflow compiles `app-debug.apk` automatically in the cloud with zero local Android Studio setup required.

---

## 🥊 Fighter Roster

| Fighter | Archetype | Style | ATK | SPD | DEF | Passive Mitigation |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **BLAZE** | Balanced Martial Artist | Dragon Karate | 78 | 76 | 74 | 5% |
| **SHADOW** | Stealth Shinobi | Night Fang Ninjutsu | 72 | 95 | 60 | 0% |
| **TITAN** | Heavyweight Brawler | Iron Forged Boxing | 96 | 52 | 92 | 14% |
| **NOVA** | Aerial Kickboxer | Tempest Taekwondo | 80 | 88 | 70 | 4% |

---

## 🏟️ Arenas

| Arena | Setting | Lighting Profile |
| :--- | :--- | :--- |
| **Night City** | Helipad Skyline Rooftop | Cool urban night HDRI, crisp rim lighting, reflective concrete |
| **Martial Arts Temple** | Dusk Stone Courtyard | Warm golden-hour HDRI, stone courtyard depth, ambient bounce |

---

## ⚔️ Combat & Damage Table

| Move | Base Damage | Energy Gain | Cost | Range | Knockback |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Punch** | 5 | +10 | 0 | 1.75 | 2.0 |
| **Heavy Punch** | 10 | +16 | 0 | 2.05 | 4.8 |
| **Kick** | 8 | +14 | 0 | 2.25 | 3.4 |
| **Heavy Kick** | 12 | +20 | 0 | 2.45 | 6.2 |
| **Jump Attack** | 9 | +14 | 0 | 2.10 | 4.2 |
| **Special** | 20 | — | 50 | 3.10 | 8.2 |

> **Blocking** mitigates **70%** of incoming damage (`0.3×` factor).

---

## 🎮 Controls

| Action | Player 1 (Keyboard) | Local Player 2 (Keyboard) | Touch / Mobile |
| :--- | :--- | :--- | :--- |
| Move Left / Right | `A` / `D` *(or `←` / `→` in solo modes)* | `←` / `→` | On-screen D-Pad |
| Jump | `W` or `Space` *(or `↑` in solo modes)* | `↑` | Jump button |
| Block | `S` *(or `↓` in solo modes)* | `↓` | Block button |
| Punch | `J` | `1` / `Numpad 1` | Punch button |
| Heavy Punch | `K` | `2` / `Numpad 2` | Heavy Punch button |
| Kick | `U` | `3` / `Numpad 3` | Kick button |
| Heavy Kick | `I` | `4` / `Numpad 4` | Heavy Kick button |
| Special | `L` | `5` / `Numpad 5` | Special button |
| Pause / Resume | `Esc` | — | Pause icon |

---

## 🚀 Quick Start (Web App & Multiplayer Server)

### Prerequisites
- **Node.js** 18+ and `npm`

### Run Locally
```bash
# 1. Clone the repository
git clone https://github.com/gauresh0001/Ultimate-Fighter-3D.git
cd Ultimate-Fighter-3D

# 2. Install dependencies
npm install

# 3. Optional: configure environment variables
cp .env.example .env

# 4. Start Express + WebSocket + Vite dev server on http://localhost:3000
npm run dev
```

### Build & Type-Check
```bash
npm run lint    # TypeScript check (tsc --noEmit)
npm run build   # Production Vite build
```

---

## 🤖 Build the Android APK

The complete Gradle-ready native Android project lives in [`android/`](./android) and uses **Kotlin**, **Jetpack Compose**, and **Google Filament 1.52.0**.

### Option 1 — Automatic Cloud Build (GitHub Actions)
1. Push this repository to [`gauresh0001/Ultimate-Fighter-3D`](https://github.com/gauresh0001/Ultimate-Fighter-3D).
2. Open the [**Actions** tab](https://github.com/gauresh0001/Ultimate-Fighter-3D/actions) and run **Build Android APK** *(also triggers automatically on pushes to `android/**` on `main`/`master`)*.
3. Download the compiled **`UltimateFighter3D-debug-apk`** artifact (`app-debug.apk`).

### Option 2 — Local Build (Android Studio)
1. Open the `android/` directory in **Android Studio Iguana+** (JDK 17, Android SDK 34).
2. Let Gradle sync Compose BOM `2024.06.00` and Filament `1.52.0`.
3. Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Locate your APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## 🎨 Advanced 3D Graphics Pipeline

Both the Three.js web renderer (`src/graphics/`) and the Google Filament Android renderer (`android/.../FilamentAdvancedRenderer.kt`) share the same visual architecture:

- **HDRI Image-Based Lighting** (PMREM environment maps / Filament IBL)
- **Soft Directional Shadows** (PCF soft shadows with tier controls)
- **Ambient Occlusion** (contact darkness & SSAO)
- **Procedural PBR & Noise Maps** (Sobel normals, fBm surface detail, cached per tier)
- **Tripo GLB/glTF Model Loader** (local `.glb` fighter import support)
- **Post-Processing** (ACES filmic tone mapping, arena color grading, quarter/half-res bloom)
- **Instanced & Pooled Effects** (pooled decals and GPU-instanced hit sparks for smooth mobile FPS)

---

## 📁 Repository Structure

```text
.
├── .github/workflows/
│   └── build-android-apk.yml          # Cloud CI workflow compiling app-debug.apk
├── android/                           # Complete native Kotlin + Compose + Filament project
│   ├── app/
│   │   ├── build.gradle.kts           # Compose BOM, core-ktx, Filament + gltfio dependencies
│   │   ├── proguard-rules.pro         # Filament JNI keep rules
│   │   └── src/main/
│   │       ├── AndroidManifest.xml    # Permanent landscape lock, LAN perms, adaptive icons
│   │       ├── ic_launcher-playstore.png
│   │       ├── java/com/ultimatefighter3d/
│   │       │   ├── MainActivity.kt
│   │       │   ├── game/CombatSystem.kt
│   │       │   ├── graphics/FilamentAdvancedRenderer.kt
│   │       │   ├── network/{LanHostServer,LanGuestClient}.kt
│   │       │   └── ui/{StartupSequence,UltimateFighterApp}.kt
│   │       └── res/                   # Adaptive XMLs, mipmap-mdpi..xxxhdpi icons, theme, strings
│   ├── build.gradle.kts
│   ├── gradle.properties
│   ├── settings.gradle.kts
│   └── README.md
├── public/
│   ├── android-icon-pack/             # Downloadable launcher icon ZIP bundle
│   ├── android-res/                   # Optimized Android icon assets (8-bit PNG + XML)
│   ├── icons/                         # Web favicons & PWA icons
│   └── manifest.webmanifest           # Web App Manifest
├── src/
│   ├── android/                       # Android blueprint metadata
│   ├── audio/                         # Sound effects & music controller
│   ├── components/                    # Menus, StartupSequence, HUD, Settings, AndroidSourceScreen
│   ├── controls/                      # Touch & input handlers
│   ├── game/                          # CombatEngine, fighter roster, frame data, types
│   ├── graphics/                      # Three.js PBR, HDRI, post-processing, decals, rigs, arenas
│   ├── network/                       # WebSocket room multiplayer client
│   ├── storage/                       # Local settings & auto-detected quality presets
│   └── App.tsx                        # Main landscape application shell
├── server.ts                          # Express + WebSocket multiplayer server (port 3000)
├── index.html                         # Metadata, favicons, manifest, OG tags
└── package.json                       # Scripts & dependencies
```

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons |
| **Web 3D Engine** | Three.js, procedural PBR shaders, PMREM HDRI, EffectComposer |
| **Multiplayer Server** | Node.js, Express, `ws` WebSocket room relay |
| **Android Native** | Kotlin 1.9.24, Jetpack Compose (BOM `2024.06.00`), Material 3 |
| **Android 3D Engine** | Google Filament `1.52.0` (`filament-android`, `filament-utils-android`, `gltfio-android`) |
| **Android LAN Sync** | Kotlin TCP `ServerSocket`/`Socket` + UDP broadcast discovery |
| **CI/CD** | GitHub Actions, Temurin JDK 17, Gradle 8.7 |

---

<div align="center">

**ULTIMATE FIGHTER 3D**

*Created & Developed by **GAURESH GAMES***

</div>
