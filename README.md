# Cost of living comparison

Powers the Cost of Living page at sweethomechicagoland.com/cost-of-living. A visitor picks the town they
live in now (anywhere in the US) and a Chicago suburb, and sees a side-by-side monthly budget:
mortgage or rent, property taxes, state income tax and everyday costs.

## What's here

| Path | What it is |
| --- | --- |
| `site/col.js` | The tool itself. The page loads it from GitHub Pages. |
| `site/suburbs.json`, `site/places.json` | The data, rebuilt by the workflow. Don't edit by hand. |
| `scripts/build.py` | Downloads the public data and writes the two JSON files. |
| `config/suburbs.json` | The suburbs a visitor can pick. Add or remove names here. |
| `config/state-taxes.json` | State income tax brackets and sales tax rates. Update once a year (Tax Foundation publishes new tables each January). |
| `debug/build-log.txt` | What the last build did, and any source that failed. |
| `.github/workflows/update.yml` | Rebuilds weekly (Tuesdays) and publishes to GitHub Pages. Also runs on every push. |

## The embed

Paste this into the Custom Code block on the Lofty page:

```html
<div id="shcl-col"></div>
<script src="https://chrisgrano.github.io/cost-of-living/col.js" defer></script>
```

Optional attributes on the script tag: `data-town-url` (where "Explore <town>" goes; `{slug}` and
`{name}` are filled in) and `data-contact-url` (the second button).

Pages can link straight to a comparison: `/cost-of-living#from=Austin,%20TX&to=naperville`.

## Data sources (all free and public)

- Zillow Home Value Index and Observed Rent Index, by city
- US Census Bureau, American Community Survey 5-year: population, income, rent, effective property tax rate
- BEA Regional Price Parities, by metro area (everyday prices)
- Illinois Department of Revenue sales tax rates, by municipality
- Freddie Mac 30-year fixed mortgage rate
- Tax Foundation state income and sales tax tables
- Suburb list: `config/regions.json` in chrisgrano/chicagoland-news; recent sale prices from its Redfin data
