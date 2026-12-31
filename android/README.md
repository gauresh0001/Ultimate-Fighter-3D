# Ultimate Fighter 3D — Native Android Project

Developed by **GAURESH GAMES**

This directory contains the complete, Gradle-ready native Android (Kotlin + Jetpack Compose + Google Filament) project, including all official adaptive launcher icons (`mdpi`–`xxxhdpi`), permanent landscape configuration, LAN Wi-Fi multiplayer sockets, combat logic, and cinematic startup sequence.

## How to Build the Installable APK

### Option 1: GitHub Actions (No Local Android Studio Required)
1. Push/sync this repository to GitHub.
2. Open the **Actions** tab on GitHub and run **Build Android APK** (it also runs automatically on every push to `main`).
3. Download the compiled `UltimateFighter3D-debug-apk` artifact (`app-debug.apk`).

### Option 2: Android Studio (Local Build)
1. Open the `android/` folder in **Android Studio Iguana+** (JDK 17, Android SDK 34).
2. Let Gradle sync dependencies (`Filament 1.52.0`, `Jetpack Compose BOM 2024.06.00`).
3. Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Find the APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Project Structure
- `app/src/main/AndroidManifest.xml` — Permanent landscape lock, LAN permissions, adaptive icon references
- `app/src/main/java/com/ultimatefighter3d/MainActivity.kt` — Fullscreen landscape Activity
- `app/src/main/java/com/ultimatefighter3d/ui/StartupSequence.kt` — `GAURESH GAMES PRESENTS` → `ULTIMATE FIGHTER 3D` intro + footer credit
- `app/src/main/java/com/ultimatefighter3d/ui/UltimateFighterApp.kt` — Compose UI shell (Menu, Roster, Arena, LAN Multiplayer, Settings, Exit)
- `app/src/main/java/com/ultimatefighter3d/game/CombatSystem.kt` — Damage & hit-range logic
- `app/src/main/java/com/ultimatefighter3d/graphics/FilamentAdvancedRenderer.kt` — Filament PCF/SSAO/Bloom/ACES/GLB renderer config
- `app/src/main/java/com/ultimatefighter3d/network/` — Local Wi-Fi TCP/UDP host & guest classes
- `app/src/main/res/` — Official adaptive + legacy launcher icons for all 5 Android densities, strings, colors, and themes
