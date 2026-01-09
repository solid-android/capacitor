# SolidOS for Android

A native Android wrapper for SolidOS using Capacitor and mashlib.js.

## Project Structure

```
solid-android/
├── www/                    # Web app (loaded in WebView)
│   ├── index.html          # Main HTML with mashlib.js
│   ├── css/app.css         # Mobile-optimized styles
│   └── js/
│       ├── app.js          # Application logic
│       └── capacitor.js    # Capacitor bridge stub
├── android/                # Native Android project
│   └── app/
│       └── src/main/
│           ├── AndroidManifest.xml
│           └── res/
├── capacitor.config.json   # Capacitor configuration
└── package.json            # npm dependencies
```

## Prerequisites

1. **Node.js** (v18+)
2. **Android Studio** with:
   - Android SDK (API 24+)
   - Build Tools
   - JDK 17+
3. **Environment Variables**:
   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/tools:$ANDROID_HOME/platform-tools
   ```

## Quick Start

### Install Dependencies
```bash
npm install
```

### Run in Browser (Development)
```bash
# Open www/index.html in a browser
# Or use a local server:
npx serve www
```

### Build for Android

1. Sync web assets to Android:
   ```bash
   npm run sync
   ```

2. Open in Android Studio:
   ```bash
   npm run android
   ```

3. Or build APK directly:
   ```bash
   npm run android:build
   ```

### Run on Device/Emulator
```bash
npm run android:run
```

## Features (MVP)

- [x] WebView wrapper with mashlib.js
- [x] Native Android navigation shell
- [x] URL bar for browsing Solid resources
- [x] Login modal (demo mode - full OIDC pending)
- [x] Bottom navigation (Home, Pod, Profile, Settings)
- [x] Dark mode support
- [x] Custom URI scheme for OIDC redirect
- [x] Material Design styling

## Configuration

### Capacitor Config (`capacitor.config.json`)
- `appId`: Android package name
- `allowNavigation`: Allowed external domains
- `androidScheme`: Use HTTPS for WebView requests

### Custom URI Scheme
The app registers `net.solidcommunity.solidos://` for handling Solid OIDC redirects.

## Next Steps (Beyond MVP)

1. **Full Solid OIDC Authentication**
   - Integrate `@inrupt/solid-client-authn-browser`
   - Or build native auth with AppAuth-Android

2. **Offline Support**
   - Cache RDF data locally
   - Service worker for offline web app

3. **Native Components**
   - Replace file picker with native intent
   - Add share functionality

4. **Performance**
   - Lazy load mashlib.js
   - Optimize CSS for mobile

## Architecture

```
┌─────────────────────────────────────┐
│         Android App (Capacitor)     │
│  ┌───────────────────────────────┐  │
│  │        WebView                │  │
│  │  ┌─────────────────────────┐  │  │
│  │  │     mashlib.js          │  │  │
│  │  │   (SolidOS Core)        │  │  │
│  │  └─────────────────────────┘  │  │
│  │  + Native Shell (HTML/CSS)   │  │
│  └───────────────────────────────┘  │
│  Capacitor Bridge                   │
└─────────────────────────────────────┘
```

## Troubleshooting

### Build fails with toolchain error
Ensure you have JDK installed (not just JRE):
```bash
sudo apt install openjdk-17-jdk
```

### Android SDK not found
Set ANDROID_HOME:
```bash
export ANDROID_HOME=$HOME/Android/Sdk
```

### mashlib.js not loading
Check network connectivity. The app loads mashlib from:
`https://solidos.github.io/mashlib/dist/mashlib.min.js`

## License

MIT

## Related Projects

- [SolidOS](https://github.com/SolidOS/solidos) - The web-based SolidOS
- [mashlib](https://github.com/SolidOS/mashlib) - Solid data browser library
- [Solid Project](https://solidproject.org) - The Solid specification
