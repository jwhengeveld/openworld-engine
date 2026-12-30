# The catalogue (`aanbod.json`): approved countries, cities, games and extensions

`aanbod.json` in the repository root lists what the author of the game has approved. The game fetches that file itself and shows what is not yet on the device; choosing something downloads and checks it like any other package ([PACKAGES.md](PACKAGES.md)). Adding packages from others with `owner/name` needs no approval. Dutch: [../AANBOD.md](../AANBOD.md).

Edit the file, commit and push to `main`. No new game version or build is needed. The game asks at most once every ten minutes.

```json
{
  "formaat": 1,
  "pakketten": [
    {
      "soort": "uitbreiding",
      "id": "kabouters",
      "naam": "Kabouters",
      "beschrijving": "Iedereen is een kabouter.",
      "beschrijvingen": { "en": "Everyone is a gnome." },
      "pakket": "your-name/openworld-kabouters"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `soort` | `land`, `stad`, `spel` or `uitbreiding`. The id of a country is `land-` plus the country code ([COUNTRIES.md](COUNTRIES.md)). Unknown kinds are skipped, so older apps keep working |
| `id` | the same id as in the package's `pack.json` |
| `naam`, `beschrijving`, `beschrijvingen` | plain text, never html |
| `regio` | region, then the two-letter country code in capitals: `Utrecht, NL`, `Massachusetts, US`, or just `DK`. The game shows the country name in the player's language and, from nine cities on, groups the list by country with a search field |
| `volwassen` | `true` for 18 and over. The entry stays hidden while the child lock is on. Keep it in step with `leeftijd` in the package's `pack.json` |
| `pakket` | `owner/name` (optionally `@tag`) or the https address of a folder with `pack.json` |

The file may hold up to 400 entries and 256 kB.

## Updates are automatic

Approved packages update themselves. At most once an hour, on the start screen or in the menu, the game checks `pack.json` of every package on the device. If the version is higher, it downloads the changed files and sets them aside; they take effect the next time the game starts, so nothing changes under a running game. This works the same on the web, Android, Mac and Windows.

- What the player switched off stays off.
- If a download fails or a file does not match its checksum, the old version stays.
- On mobile data or with data saving on, only packages up to 5 MB are fetched automatically.
- A package with its own code that is not in the catalogue never updates by itself. The manage screen shows that there is a new version and the player decides.
- "Update everything" on the manage screen does it all at once.

## Sharing a city

Every city has its own address. The manage screen has "Share link" for each city, or write it yourself:

| City | Address |
|---|---|
| in the catalogue or built in | `…/spel/?stad=berlijn` |
| by someone else, not in the catalogue | `…/spel/?pakket=owner/name` |
| built in the browser | `…/spel/?plek=52.5163,13.3777&naam=Berlin` |

`…/spel/` is `https://jwhengeveld.github.io/openworld-engine/spel/`, or the address of your own site. If the city is not on the visitor's device yet, they first see what it is, who made it and how big it is, and "Download and play" starts the game there. Do not change an `id` once links are going around.

Version and size come from the package itself. Schema: [`../schema/aanbod.schema.json`](../schema/aanbod.schema.json); check with `node --test tools/test/los/aanbod.test.mjs`. Approving means you vouch for the author: package code can do everything the game can.
