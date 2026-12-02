# Get your Focus Flight log into Terra Incognita (with Claude Code)

This copies your flights out of the Focus Flight app on your Mac into one file, `focus-flight-log.json`, that you import on the Terra Incognita **Flights** page. Nothing in Focus Flight is changed.

## What you need

- A **Mac** with the **Focus Flight** app installed. If you mostly use it on your iPhone, install the Mac app from the App Store, sign in with the same Apple ID, open it, and leave it open for a minute so your flights sync from iCloud.
- **Claude Code** (https://claude.com/claude-code), in Terminal or in VS Code.

## Give Claude Code permission to read Focus Flight's data

macOS protects each app's data, so the app you run Claude Code in needs **Full Disk Access** for a moment:

1. Open **System Settings → Privacy & Security → Full Disk Access**.
2. Switch on **Terminal** (or **Visual Studio Code** if you run Claude Code there). If it isn't listed, click **+** and add it from Applications.
3. **Quit and reopen** Terminal / VS Code so the permission takes effect.
4. When you're done, come back here and **switch it off** again.

## Run it

Start Claude Code in any folder, paste everything in the box below, and approve the commands it asks to run.

---

```text
Please export my Focus Flight flight log for Terra Incognita. Work read-only: never modify, move or delete anything in Focus Flight's folders.

1. Check this file exists:
   ~/Library/Group Containers/group.net.cementpla.FocusFlights/FocusFlights.sqlite
   If you get "Operation not permitted", stop and tell me to give Full Disk Access to the app I'm running you in (System Settings > Privacy & Security > Full Disk Access), then quit and reopen it.
   If the file doesn't exist, tell me to install and open the Focus Flight Mac app, signed in to the same Apple ID, and let it sync.

2. Make a new temporary folder and copy FocusFlights.sqlite plus any FocusFlights.sqlite-wal and FocusFlights.sqlite-shm files into it.
   Merge the copy into one file:  sqlite3 <tmp>/FocusFlights.sqlite ".backup <tmp>/merged.sqlite"

3. Save this Python script as <tmp>/ff_export.py (standard library only) and run:  python3 <tmp>/ff_export.py <tmp>/merged.sqlite ~/Desktop/focus-flight-log.json

import json, sqlite3, sys
db, out = sys.argv[1], sys.argv[2]
c = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
ap = {pk: [iata or "", city or "", round(lat, 4), round(lon, 4), icao or iata or f"X{pk}"] for pk, iata, icao, city, lat, lon in
      c.execute("select Z_PK, ZIATA_CODE, ZICAO_CODE, ZMUNICIPALITY, ZLATITUDE_DEG, ZLONGITUDE_DEG from ZAIRPORTENTITY")}
rows = c.execute("""select o.ZSTATUS, o.ZFROM, o.ZTO, o.ZDEPARTUREDATE, o.ZARRIVALDATE, c.ZNAME from ZORDER o
                    left join ZCATEGORY c on c.Z_PK = o.ZCATEGORY order by o.ZDEPARTUREDATE""").fetchall()
E = 978307200  # Core Data dates count from 2001-01-01
fl = [[ap[f][4], ap[t][4], round(d + E), round(a + E), cat or ""] for s, f, t, d, a, cat in rows if s == 3 and a and f in ap and t in ap]
used = {x for r in fl for x in r[:2]}
data = {"v": 1, "src": "Focus Flight", "cancelled": sum(1 for r in rows if r[0] == 4),
        "ap": {v[4]: v[:4] for v in ap.values() if v[4] in used}, "fl": fl}
open(out, "w").write(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
hours = sum(f[3] - f[2] for f in fl) / 3600
print(f"{len(fl)} flights, {len(data['ap'])} airports, {hours:.0f} focus hours -> {out}")

4. Tell me how many flights it found, then delete the temporary folder.
   Remind me to: open the Terra Incognita site, click "Flights" in the top bar, click "Choose file", and pick focus-flight-log.json from my Desktop.
   Also remind me to switch Full Disk Access back off.
```

---

## Then

1. Open Terra Incognita: https://ssohamsud.github.io/terra-incognita/
2. Click **Flights** (top bar, next to Mode) → **Choose file** → pick **focus-flight-log.json** from your Desktop.
3. Switch **Full Disk Access** back off for Terminal / VS Code.

The file holds only your flights (airports, times and focus category). It's read in your browser and saved to your Terra Incognita account.
