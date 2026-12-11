# Football AI

Personal football prediction app (Expo / React Native, Android).

## Run
- `npm install && npx expo start`, scan with Expo Go. Or push to `main`: GitHub Actions builds an APK (Actions tab, newest run, Artifacts: `edge-predictions-apk`).

## Data
- Without a token the app shows simulated demo data.
- Get a free token at https://www.football-data.org/client/register and paste it in Settings. It stays on the phone.
- Free plan: about 12 competitions, 10 requests/minute, delayed scores. No African or Asian leagues, no injuries or xG.

## Screens
Home, Daily, Top Picks, Leagues, Results (tracked + 30-day replay), Match Details, Prediction Builder, Add Match Data (type numbers from any website), Live, Settings.

## Tests
`npx tsx scripts/enginetest.ts`

Estimates, not guarantees. For information and entertainment only.
