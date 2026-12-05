"""Build the data files for the cost of living comparison tool.

Every source is free and public:
  - Zillow Home Value Index and Observed Rent Index, by city (monthly)
  - US Census Bureau, American Community Survey 5-year estimates, by place:
    population, median household income, median rent, and aggregate property
    taxes / aggregate home value (an effective property tax rate)
  - BEA Regional Price Parities, by metro area and state (everyday prices)
  - Census place-to-county file and OMB county-to-metro delineation file
  - Illinois Department of Revenue sales tax rate file, by municipality
  - Freddie Mac Primary Mortgage Market Survey (30-year fixed rate)
  - The suburb list in chrisgrano/chicagoland-news (config/regions.json)

Writes site/suburbs.json (the Chicago suburbs) and site/places.json (towns
across the US that a visitor can compare from). If a source fails, the last
good value from the published files is kept and the failure is logged.
"""
import csv, datetime, io, json, os, re, sys, traceback, urllib.request, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SITE = os.path.join(ROOT, "site")
DEBUG_FILE = os.path.join(ROOT, "debug", "build-log.txt")
LOG = []

UA = {"User-Agent": "Mozilla/5.0 (cost-of-living tool; sweethomechicagoland.com)"}
ACS_YEARS = [2024, 2023]
URLS = {
    "zhvi": "https://files.zillowstatic.com/research/public_csvs/zhvi/City_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv",
    "zori": "https://files.zillowstatic.com/research/public_csvs/zori/City_zori_uc_sfrcondomfr_sm_month.csv",
    "marpp": "https://apps.bea.gov/regional/zip/MARPP.zip",
    "sarpp": "https://apps.bea.gov/regional/zip/SARPP.zip",
    "placecounty": "https://www2.census.gov/geo/docs/reference/codes2020/national_place_by_county2020.txt",
    "cbsa": "https://www2.census.gov/programs-surveys/metro-micro/geographies/reference-files/2023/delineation-files/list1_2023.xlsx",
    "idor": "https://tax.illinois.gov/content/dam/soi/en/web/tax/research/taxrates/documents/salestaxrates/ordmache-current.txt",
    "pmms": "https://www.freddiemac.com/pmms/docs/PMMS_history.csv",
    "redfin_tracker": "https://redfin-public-data.s3.us-west-2.amazonaws.com/redfin_market_tracker/city_market_tracker.tsv000.gz",
    "redfin_cities": "https://redfin-public-data.s3.us-west-2.amazonaws.com/redfin_data_center/housing_market/monthly/all_cities.csv",
    "regions": "https://raw.githubusercontent.com/chrisgrano/chicagoland-news/main/config/regions.json",
    "redfin": "https://raw.githubusercontent.com/chrisgrano/chicagoland-news/main/data/market-stats.json",
}
# Smallest town (by population) listed as a place a visitor can compare from.
MIN_POP = 1000

STATES = {
    "01": ("AL", "Alabama"), "02": ("AK", "Alaska"), "04": ("AZ", "Arizona"), "05": ("AR", "Arkansas"),
    "06": ("CA", "California"), "08": ("CO", "Colorado"), "09": ("CT", "Connecticut"), "10": ("DE", "Delaware"),
    "11": ("DC", "District of Columbia"), "12": ("FL", "Florida"), "13": ("GA", "Georgia"), "15": ("HI", "Hawaii"),
    "16": ("ID", "Idaho"), "17": ("IL", "Illinois"), "18": ("IN", "Indiana"), "19": ("IA", "Iowa"),
    "20": ("KS", "Kansas"), "21": ("KY", "Kentucky"), "22": ("LA", "Louisiana"), "23": ("ME", "Maine"),
    "24": ("MD", "Maryland"), "25": ("MA", "Massachusetts"), "26": ("MI", "Michigan"), "27": ("MN", "Minnesota"),
    "28": ("MS", "Mississippi"), "29": ("MO", "Missouri"), "30": ("MT", "Montana"), "31": ("NE", "Nebraska"),
    "32": ("NV", "Nevada"), "33": ("NH", "New Hampshire"), "34": ("NJ", "New Jersey"), "35": ("NM", "New Mexico"),
    "36": ("NY", "New York"), "37": ("NC", "North Carolina"), "38": ("ND", "North Dakota"), "39": ("OH", "Ohio"),
    "40": ("OK", "Oklahoma"), "41": ("OR", "Oregon"), "42": ("PA", "Pennsylvania"), "44": ("RI", "Rhode Island"),
    "45": ("SC", "South Carolina"), "46": ("SD", "South Dakota"), "47": ("TN", "Tennessee"), "48": ("TX", "Texas"),
    "49": ("UT", "Utah"), "50": ("VT", "Vermont"), "51": ("VA", "Virginia"), "53": ("WA", "Washington"),
    "54": ("WV", "West Virginia"), "55": ("WI", "Wisconsin"), "56": ("WY", "Wyoming"),
}
ABBR = {v[0]: k for k, v in STATES.items()}
STATE_BY_NAME = {v[1].lower(): v[0] for v in STATES.values()}


def log(msg):
    print(msg, flush=True)
    LOG.append(str(msg))


def fetch(url, timeout=900):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def num(v):
    if v is None:
        return None
    try:
        v = str(v).replace(",", "").replace("$", "").strip()
        if v in ("", "NA", "N/A", "(NA)", "(D)", "null", "None"):
            return None
        f = float(v)
        return None if f < 0 else f  # Census uses negative codes for missing
    except Exception:
        return None


PLACE_SUFFIX = re.compile(
    r"\s+(city and borough|consolidated government \(balance\)|metropolitan government \(balance\)|"
    r"unified government \(balance\)|metro government \(balance\)|\(balance\)|city|village|town|borough|"
    r"CDP|municipality|plantation|township|charter township|comunidad|zona urbana|urban county|corporation)$",
    re.I)


def clean_place(name):
    """'Naperville city' -> 'Naperville'."""
    n = name.strip()
    for _ in range(2):
        n = PLACE_SUFFIX.sub("", n).strip()
    return n


def key(name):
    """Loose key for matching town names across sources."""
    s = name.lower().replace("&", "and")
    s = re.sub(r"\bsaint\b", "st", s)
    s = re.sub(r"\bmt\b\.?", "mount", s)
    s = re.sub(r"\bft\b\.?", "fort", s)
    s = re.sub(r"[^a-z0-9]+", "", s)
    return s


def slug(name):
    s = name.lower().replace("&", "and")
    s = re.sub(r"\bst\.?\s", "st-", s)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


# ---------------------------------------------------------------- sources

def load_previous():
    prev = {}
    for f in ("suburbs.json", "places.json"):
        p = os.path.join(SITE, f)
        if os.path.exists(p):
            try:
                prev[f] = json.load(open(p))
            except Exception:
                pass
    return prev


def zillow(url):
    """{(key, ST): (latest value, month)} from a Zillow city CSV."""
    text = io.TextIOWrapper(io.BytesIO(fetch(url)), encoding="utf-8", newline="")
    r = csv.reader(text)
    head = next(r)
    ix = {h: i for i, h in enumerate(head)}
    months = [i for i, h in enumerate(head) if re.match(r"\d{4}-\d{2}-\d{2}$", h)]
    out = {}
    for row in r:
        try:
            name, st = row[ix["RegionName"]], row[ix["State"]]
        except Exception:
            continue
        for i in reversed(months):
            v = num(row[i]) if i < len(row) else None
            if v:
                k = (key(name), st)
                if k not in out:  # first listing is Zillow's larger SizeRank, keep it
                    out[k] = (round(v), head[i][:7])
                break
    return out


ACS_TABLES = {"B01003": "pop", "B19013": "inc", "B25064": "rent", "B25077": "value", "B25082": "aggval", "B25090": "aggtax", "B25103": "medtax"}


def acs(names):
    """ACS 5-year estimates for every place, from the Census summary file (no API key needed).

    names: {(statefp, placefp): 'Naperville city'} from the place-county file.
    Returns (year, rows) with rows like {'state','place','NAME', 'pop', 'inc', ...}."""
    for year in ACS_YEARS:
        base = "https://www2.census.gov/programs-surveys/acs/summary_file/%d/table-based-SF/data/5YRData/acsdt5y%d-%%s.dat" % (year, year)
        out = {}
        try:
            for table, field in ACS_TABLES.items():
                req = urllib.request.Request(base % table.lower(), headers=UA)
                with urllib.request.urlopen(req, timeout=900) as r:
                    text = io.TextIOWrapper(r, encoding="latin-1", newline="")
                    head = text.readline().rstrip("\r\n").split("|")
                    est = next((i for i, h in enumerate(head) if re.search(r"_E0*1$", h)), 1)
                    gi = head.index("GEO_ID") if "GEO_ID" in head else 0
                    n = 0
                    for line in text:
                        if not line.startswith("1600000US"):
                            continue
                        parts = line.rstrip("\r\n").split("|")
                        g = parts[gi][9:]
                        out.setdefault(g, {})[field] = parts[est] if est < len(parts) else ""
                        n += 1
                log("ACS %d %s: %d places (column %s)" % (year, table, n, head[est] if est < len(head) else est))
            rows = []
            for g, v in out.items():
                sf, pf = g[:2], g[2:]
                v.update({"state": sf, "place": pf, "NAME": names.get((sf, pf), "")})
                if v["NAME"]:
                    rows.append(v)
            if len(rows) < 20000:
                raise RuntimeError("only %d places" % len(rows))
            log("ACS %d: %d places" % (year, len(rows)))
            return year, rows
        except Exception as e:
            log("ACS %d failed: %s" % (year, e))
    raise RuntimeError("No ACS year available")


def rpp_tables():
    """Regional Price Parities. Returns ({cbsa: parities}, {ST: state parities}, {ST: nonmetro parities}, year).

    Parities are {'all','goods','rents','util','other'} with the US = 100."""
    lines = {"1": "all", "2": "goods", "3": "rents", "4": "util", "5": "other"}

    def read(zipurl):
        z = zipfile.ZipFile(io.BytesIO(fetch(zipurl)))
        names = [n for n in z.namelist() if n.lower().endswith(".csv") and "definition" not in n.lower()]
        out, year = {}, None
        for n in names:
            text = z.read(n).decode("latin-1")
            r = csv.reader(io.StringIO(text))
            head = [h.strip() for h in next(r)]
            ix = {h: i for i, h in enumerate(head)}
            years = [i for i, h in enumerate(head) if re.match(r"^\d{4}$", h)]
            if "GeoFIPS" not in ix or "LineCode" not in ix or not years:
                continue
            for row in r:
                if len(row) <= max(years):
                    continue
                lc = row[ix["LineCode"]].strip()
                if lc not in lines:
                    continue
                fips, name = row[ix["GeoFIPS"]].strip().strip('"').strip(), row[ix["GeoName"]].strip()
                for i in reversed(years):
                    v = num(row[i])
                    if v:
                        out.setdefault((fips, name), {})[lines[lc]] = v
                        year = max(year or 0, int(head[i]))
                        break
        return out, year

    metro, y1 = read(URLS["marpp"])
    state, y2 = read(URLS["sarpp"])
    by_cbsa, nonmetro, by_state = {}, {}, {}
    for (fips, name), v in metro.items():
        if "nonmetropolitan" in name.lower():
            st = STATE_BY_NAME.get(name.split("(")[0].strip().lower())
            if st:
                nonmetro[st] = v
        elif re.match(r"^\d{5}$", fips) and fips != "00000":
            by_cbsa[fips] = v
    for (fips, name), v in state.items():
        st = STATE_BY_NAME.get(name.strip().lower().replace(" *", ""))
        if st:
            by_state[st] = v
        if "nonmetropolitan" in name.lower():
            st = STATE_BY_NAME.get(name.split("(")[0].strip().lower())
            if st:
                nonmetro.setdefault(st, v)
    log("RPP: %d metros, %d states, %d nonmetro areas (latest year %s)" % (len(by_cbsa), len(by_state), len(nonmetro), y1 or y2))
    return by_cbsa, by_state, nonmetro, y1 or y2


def place_to_county():
    """{(statefp, placefp): countyfp5} using the first county a place lies in."""
    text = fetch(URLS["placecounty"]).decode("latin-1")
    r = csv.reader(io.StringIO(text), delimiter="|")
    head = [h.strip().upper() for h in next(r)]
    ix = {h: i for i, h in enumerate(head)}
    out, names = {}, {}
    for row in r:
        try:
            sf, pf, cf = row[ix["STATEFP"]], row[ix["PLACEFP"]], row[ix["COUNTYFP"]]
        except Exception:
            continue
        out.setdefault((sf, pf), sf + cf)
        names.setdefault((sf, pf), row[ix["PLACENAME"]])
    log("Place-county pairs: %d" % len(out))
    return out, names


def county_to_cbsa():
    """{countyfp5: (cbsa code, 'Metropolitan'|'Micropolitan', title)}"""
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(fetch(URLS["cbsa"])), read_only=True)
    ws = wb.active
    head, out = None, {}
    for row in ws.iter_rows(values_only=True):
        cells = [str(c).strip() if c is not None else "" for c in row]
        if head is None:
            if "CBSA Code" in cells:
                head = {h: i for i, h in enumerate(cells)}
            continue
        try:
            code = cells[head["CBSA Code"]]
            kind = cells[head["Metropolitan/Micropolitan Statistical Area"]]
            st, co = cells[head["FIPS State Code"]].zfill(2), cells[head["FIPS County Code"]].zfill(3)
        except Exception:
            continue
        if re.match(r"^\d{5}$", code):
            out[st + co] = (code, "Metropolitan" if "Metro" in kind else "Micropolitan", cells[head["CBSA Title"]])
    log("County-metro pairs: %d" % len(out))
    return out


def illinois_sales_tax():
    """{town key: general merchandise rate %} from IDOR's municipality file."""
    text = fetch(URLS["idor"]).decode("latin-1")
    lines = [l for l in text.splitlines() if l.strip()]
    log("IDOR sample: %r" % lines[:2])
    out = {}
    for l in lines:
        # Fixed width per IDOR's layout: id(10) name(25) county(25) flag(1) date(8) then 5-digit rates
        if len(l) < 74:
            continue
        name, county, flag = l[10:35].strip(), l[35:60].strip(), l[60:61]
        rate = l[69:74]
        if not rate.isdigit():
            continue
        r = int(rate) / 1000.0  # v99999: 06250 -> 6.250%
        if flag == "Y" or r == 0:
            r = int(l[79:84]) / 1000.0 if l[79:84].isdigit() and int(l[79:84]) else None  # low rate
        if "UNINCORP" in name.upper():
            continue
        k = key(name)
        if not r:  # rate depends on the address (business districts); note it
            out.setdefault(k, {})["_varies"] = 1
            continue
        out.setdefault(k, {})[county.title()] = round(r, 3)
    log("IDOR towns: %d" % len(out))
    return out


def redfin_ppsf():
    """{(key, ST): (median price per sq ft, period end, 'sale'|'list')} for US cities.

    First choice: Redfin's market tracker (median SOLD price per sq ft, all residential).
    Fallback: Redfin's monthly city file (median NEW LISTING price per sq ft)."""
    try:
        return redfin_tracker()
    except Exception as e:
        log("Redfin tracker failed (%s); using new-listing price per sq ft" % e)
        return redfin_list_ppsf()


def redfin_tracker():
    import gzip
    req = urllib.request.Request(URLS["redfin_tracker"], headers=UA)
    resp = urllib.request.urlopen(req, timeout=1500)
    text = io.TextIOWrapper(gzip.GzipFile(fileobj=resp), encoding="utf-8", newline="")
    head = [h.strip().strip('"').lower() for h in text.readline().rstrip("\n").split("\t")]
    ix = {h: i for i, h in enumerate(head)}
    need = ["period_end", "city", "state_code", "property_type", "median_ppsf"]
    if any(n not in ix for n in need):
        raise RuntimeError("tracker columns: %s" % head[:30])
    sa, sold = ix.get("is_seasonally_adjusted"), ix.get("homes_sold")
    out = {}
    for line in text:
        r = [x.strip('"') for x in line.rstrip("\n").split("\t")]
        if len(r) < len(head):
            continue
        if r[ix["property_type"]].lower() != "all residential":
            continue
        if sa is not None and r[sa].lower() in ("true", "t"):
            continue
        v = num(r[ix["median_ppsf"]])
        n = num(r[sold]) if sold is not None else None
        if not v or (n is not None and n < 5):
            continue
        k, end = (key(r[ix["city"]]), r[ix["state_code"]]), r[ix["period_end"]]
        if k not in out or out[k][1] < end:
            out[k] = (round(v), end, "sale")
    if len(out) < 1000:
        raise RuntimeError("only %d towns" % len(out))
    log("Redfin sold price per sq ft: %d towns (Naperville %s)" % (len(out), out.get(("naperville", "IL"))))
    return out


def redfin_list_ppsf():
    req = urllib.request.Request(URLS["redfin_cities"], headers=UA)
    resp = urllib.request.urlopen(req, timeout=1500)
    text = io.TextIOWrapper(resp, encoding="utf-8", newline="")
    csv.field_size_limit(10**8)
    r = csv.reader(text)
    head = [h.strip().upper() for h in next(r)]
    ix = {h: i for i, h in enumerate(head)}
    pi = next((i for h, i in ix.items() if "PER SQ" in h and "MOM" not in h and "YOY" not in h), None)
    ni, ei, si = ix.get("REGION NAME"), ix.get("PERIOD END"), ix.get("IS SEASONALLY ADJUSTED")
    if pi is None or ni is None:
        raise RuntimeError("Redfin file has no price-per-sq-ft column")
    out = {}
    for row in r:
        if len(row) <= max(pi, ni, ei or 0):
            continue
        if si is not None and row[si].strip().lower() in ("true", "t", "1"):
            continue
        m = re.match(r"^(.*),\s*([A-Z]{2})$", row[ni].strip())
        v = num(row[pi])
        if not m or not v:
            continue
        k, end = (key(m.group(1)), m.group(2)), row[ei].strip()
        if k not in out or out[k][1] < end:
            out[k] = (round(v), end, "list")
    log("Redfin new-listing price per sq ft: %d towns (Naperville %s)" % (len(out), out.get(("naperville", "IL"))))
    return out


def mortgage_rate():
    text = fetch(URLS["pmms"]).decode("utf-8-sig")
    r = csv.reader(io.StringIO(text))
    head = [h.strip().lower() for h in next(r)]
    ci = head.index("pmms30")
    last = None
    for row in r:
        if len(row) > ci and num(row[ci]):
            last = (row[0], num(row[ci]))
    log("Mortgage rate: %s" % (last,))
    return {"rate": last[1], "week": last[0]}


# ---------------------------------------------------------------- build

def nonhousing(p):
    """Everyday prices excluding rent: goods, utilities and other services."""
    if not p:
        return None
    g, u, o = p.get("goods"), p.get("util"), p.get("other")
    if g and o:
        return round(0.40 * g + 0.08 * (u or 100) + 0.52 * o, 1)
    return p.get("all")


def main():
    prev = load_previous()
    prev_sub = prev.get("suburbs.json") or {}
    errors = []

    def safe(name, fn, default):
        try:
            return fn()
        except Exception as e:
            errors.append(name)
            log("FAILED %s: %s" % (name, e))
            LOG.append(traceback.format_exc())
            return default

    p2c, names = place_to_county()  # required
    year, places = acs(names)  # required
    zhvi = safe("zhvi", lambda: zillow(URLS["zhvi"]), {})
    zori = safe("zori", lambda: zillow(URLS["zori"]), {})
    ppsf = safe("redfin_cities", redfin_ppsf, {})
    log("Zillow: %d home value towns, %d rent towns" % (len(zhvi), len(zori)))
    by_cbsa, by_state, nonmetro, rpp_year = safe("rpp", rpp_tables, ({}, {}, {}, None))
    c2m = safe("cbsa", county_to_cbsa, {})
    il_tax = safe("idor", illinois_sales_tax, {})
    mort = safe("pmms", mortgage_rate, prev_sub.get("mortgage"))
    regions = json.loads(fetch(URLS["regions"]))
    redfin = safe("redfin", lambda: json.loads(fetch(URLS["redfin"])).get("towns", {}), {})

    # Price parity groups shared by many places, stored once
    groups, group_ix = [], {}

    def group_for(st, statefp, placefp):
        county = p2c.get((statefp, placefp))
        m = c2m.get(county) if county else None
        label, par = None, None
        if m and m[1] == "Metropolitan" and m[0] in by_cbsa:
            label, par = m[2], by_cbsa[m[0]]
        elif st in nonmetro:
            label, par = "Non-metro " + STATES[statefp][1], nonmetro[st]
        elif st in by_state:
            label, par = STATES[statefp][1], by_state[st]
        if not par:
            return None
        if label not in group_ix:
            group_ix[label] = len(groups)
            groups.append([label, nonhousing(par), par.get("util"), par.get("all")])
        return group_ix[label]

    # Census median rent lags market rents by years. Where Zillow has no rent index
    # for a town, scale its Census rent by the state's typical Zillow/Census ratio.
    ratios = {}
    for p in places:
        st = STATES.get(p.get("state"), (None,))[0]
        z = zori.get((key(clean_place(p["NAME"])), st)) if st else None
        c = num(p.get("rent"))
        if z and c:
            ratios.setdefault(st, []).append(z[0] / c)
    rent_ratio = {st: sorted(v)[len(v) // 2] for st, v in ratios.items() if len(v) >= 5}
    log("Rent scale by state (Zillow/Census): IL %.2f, TX %.2f" % (rent_ratio.get("IL", 0), rent_ratio.get("TX", 0)))

    rows, il_rows = [], {}
    for p in places:
        statefp, placefp = p.get("state"), p.get("place")
        if statefp not in STATES:
            continue
        st = STATES[statefp][0]
        name = clean_place(p["NAME"])
        pop = num(p.get("pop")) or 0
        aggtax, aggval = num(p.get("aggtax")), num(p.get("aggval"))
        taxrate = round(100 * aggtax / aggval, 3) if aggtax and aggval else None
        if taxrate is None:
            mt, mv = num(p.get("medtax")), num(p.get("value"))
            taxrate = round(100 * mt / mv, 3) if mt and mv and mt < 10000 else None
        k = (key(name), st)
        hv = zhvi.get(k, (None, None))[0] or num(p.get("value"))
        rent = zori.get(k, (None, None))[0]
        if not rent and num(p.get("rent")):
            rent = num(p.get("rent")) * rent_ratio.get(st, 1.0)
        g = group_for(st, statefp, placefp)
        rec = {
            "n": name, "st": st, "pop": int(pop),
            "hv": int(hv) if hv else None, "hvz": 1 if k in zhvi else 0,
            "ppsf": ppsf.get(k, (None,))[0],
            "rent": int(rent) if rent else None, "rz": 1 if k in zori else 0,
            "tax": taxrate, "inc": int(num(p.get("inc")) or 0) or None, "g": g,
        }
        if st == "IL":
            il_rows[key(name)] = rec
        if pop >= MIN_POP and hv and g is not None:
            rows.append(rec)
    rows.sort(key=lambda r: -r["pop"])
    log("Places kept: %d (of %d)" % (len(rows), len(places)))

    # Chicago suburbs
    aliases = regions.get("aliases", {})
    chosen = json.load(open(os.path.join(ROOT, "config", "suburbs.json")))["towns"]
    region_of = {t: r["name"] for r in regions["regions"] for t in r["towns"]}
    log("Not in regions.json (left out): %s" % [t for t in chosen if t not in region_of])
    chi = next((g for g in groups if g[0].startswith("Chicago-Naperville")), None)
    suburbs, missing = [], []
    for reg in regions["regions"]:
        for town in reg["towns"]:
            if town not in chosen:
                continue
            cands = [town] + aliases.get(town, [])
            rec = next((il_rows[key(c)] for c in cands if key(c) in il_rows), None)
            if not rec:
                missing.append(town)
                continue
            rates = next((il_tax[key(c)] for c in cands if key(c) in il_tax), {})
            rf = redfin.get(slug(town)) or {}
            vals = sorted(set(v for c, v in rates.items() if c != "_varies"))
            suburbs.append({
                "n": town, "slug": slug(town), "region": reg["name"], "pop": rec["pop"],
                "hv": rec["hv"], "hvz": rec["hvz"], "ppsf": rec["ppsf"], "rent": rec["rent"], "rz": rec["rz"],
                "tax": rec["tax"], "inc": rec["inc"], "g": rec["g"],
                "sales": vals[0] if len(vals) == 1 else (vals or None),
                "redfin": rf.get("median_sale_price"),
                "sv": 1 if rates.get("_varies") else 0,
            })
    log("Suburbs: %d matched, missing: %s" % (len(suburbs), missing))
    if len(suburbs) < 0.9 * len(chosen) or len(rows) < 5000:
        raise RuntimeError("Too few towns matched; keeping the last published files.")

    taxes = json.load(open(os.path.join(ROOT, "config", "state-taxes.json")))
    today = datetime.date.today().isoformat()
    meta = {
        "updated": today, "acs_year": year, "rpp_year": rpp_year,
        "zillow_month": max([v[1] for v in zhvi.values()] or [None]),
        "mortgage": mort, "failed_sources": errors,
        "ppsf_kind": next((v[2] for v in ppsf.values()), None),
    }
    os.makedirs(SITE, exist_ok=True)
    with open(os.path.join(SITE, "suburbs.json"), "w") as f:
        json.dump({"meta": meta, "groups": groups, "suburbs": suburbs, "taxes": {"income": taxes["income"], "sales": taxes["sales"]}},
                  f, separators=(",", ":"))
    cols = ["n", "st", "pop", "hv", "hvz", "ppsf", "rent", "rz", "tax", "inc", "g"]
    with open(os.path.join(SITE, "places.json"), "w") as f:
        json.dump({"cols": cols, "rows": [[r[c] for c in cols] for r in rows]}, f, separators=(",", ":"))
    log("Wrote site files. Chicago metro group: %s" % (chi,))
    log("Sample suburbs: %s" % json.dumps(suburbs[:3]))
    log("Naperville: %s" % json.dumps([s for s in suburbs if s["n"] == "Naperville"]))
    log("Sample places: %s" % json.dumps(rows[:3]))


if __name__ == "__main__":
    ok = True
    try:
        main()
    except BaseException:
        ok = False
        LOG.append(traceback.format_exc())
    os.makedirs(os.path.dirname(DEBUG_FILE), exist_ok=True)
    with open(DEBUG_FILE, "w") as f:
        f.write("\n".join(LOG))
    sys.exit(0 if ok else 1)
