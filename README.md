# PayZeus — Digital Wallet (Web + Mobile)

A full digital-wallet platform for Pakistan: free transfers, virtual and physical debit cards, bill payments, mobile top-ups, a USD account for freelancers, business accounts and an admin console.

Developed by **Grouper Logic** — grouperlogic.com · +92 333 6004072

```
payzeus/
├── server/   Node.js + Express + PostgreSQL API (double-entry ledger)
├── web/      React (Vite) website + customer web app + admin console
└── mobile/   Expo (React Native, SDK 58) app for Android & iOS
```

---

## Features

**Customers (web + mobile)**
- Sign up with mobile number + OTP, 4-digit passcode, personal or business account
- KYC: CNIC/NICOP number + CNIC photos + selfie (overseas numbers supported)
- PKR and USD wallets, each with its own IBAN
- Send money free to any PayZeus user (by number or **QR scan**) or to any bank/wallet (IBFT/Raast-style title fetch)
- Request money: pay, decline or cancel requests
- Cards: free virtual card, order physical debit card, activate, show number/CVV (passcode-protected), freeze, block, toggles for online/international/ATM/contactless, daily limit, card PIN
- Bill payments (electricity, gas, internet, water, postpaid, government) with fetch-bill and duplicate-payment protection
- Mobile top-up with automatic network detection (Jazz, Zong, Ufone, Telenor, Onic)
- USD account: receive from Upwork/Fiverr/Payoneer etc., convert USD⇄PKR at a live admin-set rate
- Transaction history with search, filters, receipts and CSV statement download
- Insights: income vs spending, spending by category; business accounts see top payers
- Notifications, saved beneficiaries, change passcode
- **Mobile only:** Fingerprint/Face ID unlock and payment approval, QR scanner, pull to refresh

**Admin console (web, `/admin`)**
- Dashboard: customers, pending KYC, deposits, 30-day volume, system accounts, **ledger-balanced check**
- Customers: search, view KYC images, approve/reject KYC, freeze/unfreeze, audited balance adjustments
- All transactions with search and filters
- Rates, fees and limits: USD/PKR rate + spread, transfer/card/ATM/international fees, daily limits
- Audit log of every admin action

**Security built in**
- Bcrypt-hashed passcodes and OTPs; 15-minute lockout after 5 wrong passcodes
- Passcode required for every money movement
- Card numbers and CVVs encrypted at rest (AES-256-GCM)
- JWT sessions, Helmet headers, rate limits on login/OTP/API
- Double-entry ledger: every movement posts balanced entries, row-locked to prevent double-spend; overdrafts rejected at the database transaction level
- Daily outgoing limits per account type
- Mobile: token in Keychain/Keystore (SecureStore), app lock on every launch

---

## 1. Run the API

Requires Node 20+ and PostgreSQL 14+.

```bash
cd server
cp .env.example .env          # set DATABASE_URL, JWT_SECRET, CARD_ENCRYPTION_KEY
createdb payzeus
npm install
npm run seed                  # creates tables + demo users
npm start                     # http://localhost:4000/api
npm test                      # 39 end-to-end checks (API must be running)
```

Demo logins (passcode):

| Role | Mobile | Passcode |
|---|---|---|
| Personal | 03001234567 | 1111 |
| Business | 03111234567 | 2222 |
| Admin | 03000000000 | 1234 |

In `DEMO_MODE=true` the API returns OTP codes in its responses, auto-approves KYC (`AUTO_KYC=true`), and enables the **Add money**, **incoming USD** and **test card payment** simulators. Set `AUTO_KYC=false` to review KYC manually in the admin console.

## 2. Run the web app

```bash
cd web
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :4000)
npm run build                 # production build in dist/
```

For production set `VITE_API_URL=https://api.yourdomain.pk/api` before building, and serve `dist/` with any static host (Nginx, Hostinger, Vercel, Netlify). Route all paths to `index.html`.

## 3. Run the mobile app

```bash
cd mobile
npm install
# point the app at your API (use your computer's LAN IP on a real phone, not localhost)
EXPO_PUBLIC_API_URL=http://192.168.1.10:4000/api npx expo start
```

Scan the QR code with **Expo Go** (Android/iOS). For store builds use EAS:

```bash
npm i -g eas-cli
eas build -p android     # .aab for Google Play
eas build -p ios         # for the App Store
```

The app ID is `pk.payzeus.app` (change in `app.json`). Fingerprint/Face ID and the camera need a real device.

---

## Going live: what demo mode simulates

These parts are **simulated** so the full product works end to end today. Each lives in one clearly marked place in `server/src/routes/` and is replaced by a provider integration:

| Simulated | Replace with |
|---|---|
| OTP returned in API response | SMS gateway (e.g. local aggregator, Twilio) in `routes/auth.js` |
| Auto KYC approval | NADRA Verisys + liveness/face-match provider; store images in S3/R2, not the DB |
| Bank title fetch and outgoing IBFT | 1LINK IBFT / Raast via your partner bank's API (`routes/wallet.js`) |
| "Add money" | Inbound webhook from partner bank when money arrives at a customer IBAN |
| Card issuing and "test card payment" | Card issuer-processor (PAN issuance + real-time authorisation webhook) |
| Bill fetch/pay and top-ups | Bill aggregator / telco APIs (`routes/services.js`) |
| Incoming USD | Partner bank's home-remittance / foreign-currency account feed |

**Regulatory note:** holding customer money in Pakistan requires an **EMI licence from the State Bank of Pakistan** (or operating under a licensed bank/EMI partner), plus AML/CFT controls such as transaction monitoring and sanctions screening. Plan for this before launch. This codebase gives you the product and the ledger; the licence and partner integrations are separate business steps.

---

## API overview

`/api/auth/*` otp/request, register, login, reset-pin, me, change-pin, kyc, notifications
`/api/transactions` list, `:id`, `export.csv` · `/api/insights`
`/api/transfers/*` lookup, p2p, bank/title-fetch, bank · `/api/banks` · `/api/beneficiaries`
`/api/requests` create, list, `:id/pay`, `:id/decline`, `:id/cancel`
`/api/cards` list, virtual, physical, `:id` (controls), `:id/reveal`, `:id/pin`, `:id/activate`
`/api/billers`, `/api/bills/fetch`, `/api/bills/pay` · `/api/operators`, `/api/topups`
`/api/fx/rates`, `/api/fx/convert`, `/api/usd/sources` · `/api/public/fx`
`/api/admin/*` stats, users, users/:id, users/:id/adjust, transactions, settings, audit

All amounts are stored in minor units (paisa/cents) as BIGINT.
