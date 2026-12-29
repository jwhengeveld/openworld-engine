# The catalogue (`aanbod.json`): approved cities, games and extensions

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
| `soort` | `stad`, `spel` or `uitbreiding`. Unknown kinds are skipped, so older apps keep working |
| `id` | the same id as in the package's `pack.json` |
| `naam`, `regio`, `beschrijving`, `beschrijvingen` | plain text, never html |
| `pakket` | `owner/name` (optionally `@tag`) or the https address of a folder with `pack.json` |

Version and size come from the package itself. Schema: [`../schema/aanbod.schema.json`](../schema/aanbod.schema.json); check with `node --test tools/test/los/aanbod.test.mjs`. Approving means you vouch for the author: package code can do everything the game can.
