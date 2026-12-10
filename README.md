# Edge Predictions (Expo / React Native)

Football match predictions for the top leagues: result probabilities, expected goals, both teams to score,
over/under lines, likeliest scores, fair odds, and Low / Medium / High risk picks, plus a scouting report
(form, strengths, weaknesses, head to head) for every fixture.

## Run it
    npm install
    npx expo start        # scan the QR code with the Expo Go app on your phone

With no API token the app runs on simulated DEMO data. For real data:
1. Register free at https://www.football-data.org/client/register
2. Paste the token in the app's Settings tab.

## Structure
- `src/engine/` model (ratings, Dixon-Coles Poisson) and prediction/pick logic. No UI code, easy to test.
- `src/data/` football-data.org client with 3-hour cache (free plan allows 10 calls/minute), demo data, settings.
- `src/ui/` screens and components.
- `scripts/backtest.ts` simulates a league with known strengths and checks the engine (run: `npx tsx scripts/backtest.ts`).

## Known limits
- Free football-data.org gives results and fixtures only: no xG, injuries or lineups. Use the "team news" switches on a match,
  or upgrade the data source (API-Football) to feed injuries automatically.
- Replace the placeholder bundle id `com.example.edgepredictions` in app.json before publishing to the stores.
- The API token is kept in AsyncStorage (fine for a personal build; use a backend proxy before public release).

## Install on your own Android phone (APK)
    npm install -g eas-cli
    eas login
    eas build -p android --profile preview
Download the .apk from the link EAS prints and open it on your phone (allow "install unknown apps").
