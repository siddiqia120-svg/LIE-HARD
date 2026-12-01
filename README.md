# LIE HARD — Office Edition (Hybrid Multiplayer + APK Ready)

Mobile-first multiplayer bluffing game inspired by **LIE HARD (Round 1: Catch Me If You Can)**.

## Game Flow
1. **Host Room:** Host room banata hai (4-digit code + QR code milta hai). Sab colleagues apne phone se join karte hain.
2. **Write Statements:** Host samait har player apni secret **Statement** likhta hai aur **TRUTH** ya **LIE** select karke lock karta hai.
3. **Random Turn Twist:** Host **Pick Random Player** dabata hai — kisi ko (host ko bhi) nahi pata hota ke kis ki baari aayegi.
4. **Grilling & Voting:** Selected player sab ko convince karta hai ke baat **TRUTH** hai. Baaki sab sawal-jawab karke **TRUTH / LIE** vote lock karte hain.
5. **Reveal & Scoring:**
   - Majority galat vote kare (bewakoof ban jaye) → **Speaker jeet gaya (+20 pts), baaki sab haar gaye!**
   - Majority sahi pakad le → **Speaker haar gaya, sahi voters ko +10 pts!**
   - Exact tie → **+5 pts** speaker aur sahi voters dono ko.

---

## 1. Cloud Mode (Firebase — Sab Phones Internet Se Connect Honge)
1. [Firebase Console](https://console.firebase.google.com/) par free project banayein.
2. **Build → Realtime Database → Create Database** (Test mode mein start karein).
3. **Project Settings → General → Your apps → Web app (`</>`)** se `firebaseConfig` copy karein.
4. Do raste hain config lagane ke:
   - **Direct App ke andar:** App khol kar top-right par **"Setup Cloud"** button dabakar config paste kar dein.
   - **Build mein bake karne ke liye (APK / Hosting ke liye):** `.env.example` ko `.env` mein copy karke `VITE_FIREBASE_*` values bharein aur `npm run build` chalayein.
5. **Browser + APK dono sath chalenge:** Web version ko Vercel / Netlify / Firebase Hosting par deploy karein (iPhone & browser users ke liye) aur Android users ko APK de dein — dono same Firebase rooms mein join honge!

---

## 2. Instant Office Wi-Fi Mode (Bina Firebase ke Abhi Chalayein)
Same office Wi-Fi par laptop se chalane ke liye:
```bash
npm run office
```
Terminal mein aapko ek `http://192.168.x.x:3000` link milega — sab apne phone ke browser mein khol kar ya QR scan karke khel sakte hain.

---

## 3. Android `.apk` File Kaise Banayein?
Is project mein Capacitor `android/` folder aur GitHub Actions workflow already maujood hai:

### Option A: Cloud mein Free `.apk` (Android Studio install kiye bina)
1. Is folder ko GitHub repository mein push karein (`.env` agar use karein toh GitHub Secrets ya `.env` build ke waqt set karein, ya app ke andar "Setup Cloud" use karein).
2. GitHub repo ke **Actions** tab mein **"Build Android APK"** workflow automatically chalega.
3. Complete hone par **Artifacts → `lie-hard-office-apk`** se `app-debug.apk` download kar lein!

### Option B: Apne PC par (Android Studio / Java JDK + Android SDK ke sath)
```bash
npm run cap:sync
cd android
./gradlew assembleDebug
```
APK file yahan banegi: `android/app/build/outputs/apk/debug/app-debug.apk`
