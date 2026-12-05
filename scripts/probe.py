"""Download each source and save a short sample, so parsers can be written against the real formats."""
import io, os, urllib.request, zipfile, traceback

SOURCES = {
    "zhvi": "https://files.zillowstatic.com/research/public_csvs/zhvi/City_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv",
    "zori": "https://files.zillowstatic.com/research/public_csvs/zori/City_zori_uc_sfrcondomfr_sm_month.csv",
    "acs": "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-b25077.dat",
    "sarpp": "https://apps.bea.gov/regional/zip/SARPP.zip",
    "marpp": "https://apps.bea.gov/regional/zip/MARPP.zip",
    "placecounty": "https://www2.census.gov/geo/docs/reference/codes2020/national_place_by_county2020.txt",
    "cbsa": "https://www2.census.gov/programs-surveys/metro-micro/geographies/reference-files/2023/delineation-files/list1_2023.xlsx",
    "idor": "https://tax.illinois.gov/content/dam/soi/en/web/tax/research/taxrates/documents/salestaxrates/ordmache-current.txt",
    "pmms": "https://www.freddiemac.com/pmms/docs/PMMS_history.csv",
}
out = []
for k, u in SOURCES.items():
    out.append("=" * 20 + " " + k + " " + u)
    try:
        req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 (cost-of-living; sweethomechicagoland.com)"})
        b = urllib.request.urlopen(req, timeout=600).read()
        out.append("bytes: %d" % len(b))
        if u.endswith(".zip"):
            z = zipfile.ZipFile(io.BytesIO(b))
            for n in z.namelist():
                out.append("  zip member: %s" % n)
            for n in z.namelist():
                if n.lower().endswith(".csv"):
                    t = z.read(n).decode("latin-1")
                    out.append("---- %s" % n)
                    lines = t.splitlines()
                    out += lines[:12]
                    out += [l for l in lines if "Chicago" in l or "Austin" in l][:12]
                    out += [l for l in lines if "Nonmetropolitan" in l][:6]
        elif u.endswith(".xlsx"):
            import openpyxl
            wb = openpyxl.load_workbook(io.BytesIO(b), read_only=True)
            ws = wb.active
            for i, row in enumerate(ws.iter_rows(values_only=True)):
                if i < 8 or (row and any(isinstance(c, str) and "Chicago" in c for c in row) and i < 2000):
                    out.append(repr(row))
                if i > 2000:
                    break
        else:
            t = b.decode("latin-1")
            lines = t.splitlines()
            out.append("lines: %d" % len(lines))
            out += [l[:400] for l in lines[:6]]
            out += [l[:400] for l in lines if "Naperville" in l or "NAPERVILLE" in l][:6]
    except Exception:
        out.append(traceback.format_exc())
os.makedirs("debug", exist_ok=True)
open("debug/probe.txt", "w").write("\n".join(out))
