# Premortem

A retail trader already has an options trade in mind. Premortem does not advise. It takes the exact structure they describe and shows what happened the last N times that same structure was entered, over Indian index options history.

Rough, clickable prototype. One static app, no backend, no auth, no database.

## Run it

```bash
./start.sh          # serves the app on http://localhost:3000
```

In a Codespace the forwarded port 3000 opens the app; make the port **Public** so it opens without a GitHub login.

## What is real

Every number the app shows is computed from NSE files, not written by hand:

- 731 NSE F&O bhavcopy sessions, 1 Jan 2024 to 18 Dec 2026 (NSE archives).
- Nifty 50 closing value per session, from NSE's ind_close_all index file.
- Weekly NIFTY expiries in that window: 158. Counted: 155 that have a usable entry snapshot and both legs.
- For each expiry: entry at the session N sessions before expiry (N = 1, 2 or 3), strike nearest the ATM plus the chosen offset, premium = that contract's settlement price on the entry session, settlement = Nifty 50 close on expiry day, charge 1.3 index points per expiry per lot.
- 90 precomputed structures: 3 entry points x 5 strike offsets x (short/long) x (CE, PE, CE+PE).

The default screen is a short at-the-money strangle, entered two sessions before expiry, one lot: 155 expiries, 97 won, 58 lost, 62.6% win rate, mean +20.8 points, median +34.4, best +365.1, worst -530.9, peak drawdown -935.5, longest losing streak 5.

## What is not computed

Anything outside the 90 precomputed structures. The app shows no number for those and says so; there is no illustrative or placeholder statistic anywhere in this build. Bank Nifty, stocks and monthly expiries are out of scope.

## Rebuild the data

```bash
python3 build/fetch.py    # downloads the NSE bhavcopy + index files into build/raw (about 800 MB, a few minutes)
python3 build/build.py    # writes app/data.json
```

`app/data.json` is committed, so the app runs without the download.

## Layout

```
app/            index.html, styles.css, app.js, data.json
build/          fetch.py (download), build.py (compute)
start.sh        python3 -m http.server 3000 --directory app
```
