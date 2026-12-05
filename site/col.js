/* Sweet Home Chicagoland \u2014 Cost of Living comparison
 * Compares a visitor's current town with a Chicago suburb.
 * Embed:  <div id="shcl-col"></div>
 *         <script src="https://chrisgrano.github.io/cost-of-living/col.js" defer></script>
 */
(function () {
  "use strict";
  var SCRIPT = document.currentScript || [].slice.call(document.scripts).filter(function (s) { return /col\.js/.test(s.src); })[0];
  var BASE = SCRIPT ? SCRIPT.src.replace(/col\.js.*$/, "") : "https://chrisgrano.github.io/cost-of-living/";
  // Where "Explore <town>" goes. {slug} and {name} are filled in.
  var TOWN_URL = (SCRIPT && SCRIPT.getAttribute("data-town-url")) || "/suburbs-guide#town={slug}";
  var CONTACT_URL = (SCRIPT && SCRIPT.getAttribute("data-contact-url")) || "/suburb-quiz";
  var STORE = "shcl-col-v1";
  // Zapier workflow "shcl-cost-of-living-lead": creates the Lofty lead (assigned to Sarah) with the comparison as a note.
  var LEAD_URL = (SCRIPT && SCRIPT.getAttribute("data-lead-url")) || "https://hooks.zapier.com/hooks/catch/3367665/Cof7zK4KvvZjYG8Nv/";
  var lastResult = null, leadSent = false;

  var CSS = "\
.shcl-col{--navy:#13233F;--blue:#254F81;--sky:#41B6E6;--red:#C8102E;--bg:#F6F8FB;--line:#E3E8F0;--muted:#5B6B82;\
font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;color:var(--navy);max-width:1080px;margin:0 auto;padding:8px 16px 40px;box-sizing:border-box}\
.shcl-col *{box-sizing:border-box}\
.shcl-col h2,.shcl-col h3{font-family:'Bricolage Grotesque',Inter,sans-serif;font-weight:800;margin:0;letter-spacing:-.01em}\
.shcl-col .c-form{background:#fff;border:1px solid var(--line);border-radius:18px;padding:22px;box-shadow:0 8px 30px rgba(19,35,63,.06)}\
.shcl-col .c-row{display:grid;grid-template-columns:1fr 1fr;gap:16px}\
.shcl-col .c-row3{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:16px;margin-top:16px}.shcl-col .c-row4{display:grid;grid-template-columns:1.1fr 1fr 1fr .8fr;gap:16px;margin-top:16px}\
.shcl-col label.c-l{display:block;font-size:13px;font-weight:700;color:var(--muted);margin:0 0 6px;text-transform:uppercase;letter-spacing:.04em}\
.shcl-col input,.shcl-col select{width:100%;height:48px;border:1.5px solid var(--line);border-radius:12px;padding:0 14px;font:500 16px Inter,system-ui,sans-serif;color:var(--navy);background:#fff;outline:none;transition:border-color .15s}\
.shcl-col input:focus,.shcl-col select:focus{border-color:var(--blue)}\
.shcl-col .c-ac{position:relative}\
.shcl-col .c-list{position:absolute;z-index:20;left:0;right:0;top:52px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 30px rgba(19,35,63,.14);max-height:300px;overflow:auto;scrollbar-width:none;display:none}\
.shcl-col .c-list::-webkit-scrollbar{display:none}\
.shcl-col .c-list div{padding:11px 14px;cursor:pointer;font-size:15px}\
.shcl-col .c-list div small{color:var(--muted);margin-left:6px}\
.shcl-col .c-list div.on,.shcl-col .c-list div:hover{background:var(--bg)}\
.shcl-col .c-seg{display:flex;background:var(--bg);border-radius:12px;padding:4px;height:48px}\
.shcl-col .c-seg button{flex:1;border:0;background:transparent;border-radius:9px;font:700 14px Inter,system-ui,sans-serif;color:var(--muted);cursor:pointer}\
.shcl-col .c-seg button.on{background:#fff;color:var(--navy);box-shadow:0 1px 4px rgba(19,35,63,.12)}\
.shcl-col .c-more{margin-top:14px;font-size:14px}\
.shcl-col .c-more summary{cursor:pointer;color:var(--blue);font-weight:700;list-style:none}\
.shcl-col .c-more summary::-webkit-details-marker{display:none}\
.shcl-col .c-more .c-row3{margin-top:12px}\
.shcl-col .c-hint{font-size:12px;color:var(--muted);margin-top:5px}\
.shcl-col .c-out{margin-top:26px}\
.shcl-col .c-head{background:var(--navy);color:#fff;border-radius:18px;padding:26px 26px 24px;position:relative;overflow:hidden}\
.shcl-col .c-head:after{content:'';position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:rgba(65,182,230,.18)}\
.shcl-col .c-head .c-k{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#9FD8F0;font-weight:700}\
.shcl-col .c-head h2{font-size:clamp(26px,4vw,40px);color:#fff;margin:8px 0 6px;line-height:1.1}\
.shcl-col .c-head h2 b{color:#fff;background:linear-gradient(transparent 62%,rgba(200,16,46,.75) 62%)}\
.shcl-col .c-head p{margin:0;color:#D5DEEA;font-size:15px}\
.shcl-col table{width:100%;border-collapse:separate;border-spacing:0;margin-top:16px;background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;font-size:15px}\
.shcl-col th,.shcl-col td{padding:13px 16px;text-align:right;border-bottom:1px solid var(--line)}\
.shcl-col th:first-child,.shcl-col td:first-child{text-align:left}\
.shcl-col thead th{background:var(--bg);font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}\
.shcl-col thead th.c-there{color:var(--navy)}\
.shcl-col tbody tr:last-child td{border-bottom:0}\
.shcl-col td .c-sub{display:block;font-size:12px;color:var(--muted);font-weight:400;margin-top:2px}\
.shcl-col td.c-d{font-weight:700;white-space:nowrap}\
.shcl-col .up{color:var(--red)}.shcl-col .dn{color:#1B8A5A}\
.shcl-col tr.c-tot td{background:var(--bg);font-weight:800;font-size:16px}\
.shcl-col .c-facts{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:16px}\
.shcl-col .c-fact{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}\
.shcl-col .c-fact .c-k{font-size:12px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.04em}\
.shcl-col .c-fact .c-v{font-family:'Bricolage Grotesque',Inter,sans-serif;font-weight:800;font-size:22px;margin-top:4px}\
.shcl-col .c-fact .c-s{font-size:12px;color:var(--muted);margin-top:2px}\
.shcl-col .c-cta{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}\
.shcl-col .c-btn{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 22px;border-radius:12px;font:700 15px Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}\
.shcl-col .c-btn.p{background:var(--red);color:#fff}.shcl-col .c-btn.s{background:#fff;color:var(--navy);border:1.5px solid var(--line)}\
.shcl-col .c-notes{margin-top:18px;font-size:12.5px;color:var(--muted);line-height:1.55}\
.shcl-col .c-notes summary{cursor:pointer;font-weight:700;color:var(--blue);font-size:13px}\
.shcl-col .c-empty{margin-top:22px;text-align:center;color:var(--muted);font-size:15px;padding:26px;border:1.5px dashed var(--line);border-radius:18px}\
.shcl-col .c-bar{height:8px;border-radius:6px;background:var(--line);margin-top:6px;overflow:hidden}\
.shcl-col .c-bar i{display:block;height:100%;border-radius:6px;background:var(--sky)}\
.shcl-col .c-lead{margin-top:18px;background:linear-gradient(135deg,#EAF6FC,#F6F8FB);border:1px solid #CFE9F6;border-radius:18px;padding:22px}.shcl-col .c-lead h3{font-size:22px;margin:0 0 4px}.shcl-col .c-lead p{margin:0 0 14px;color:var(--muted);font-size:14.5px}.shcl-col .c-lead form{display:grid;grid-template-columns:1fr 1.3fr 1fr auto;gap:10px}.shcl-col .c-lead .c-btn{border:0}.shcl-col .c-lead .c-fine{font-size:11.5px;color:var(--muted);margin-top:10px}.shcl-col .c-lead .c-ok{font-size:16px;font-weight:700;color:var(--navy)}.shcl-col .c-lead .c-err{color:var(--red);font-size:13px;margin-top:8px}.shcl-col .c-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}@media(max-width:720px){.shcl-col .c-lead form{grid-template-columns:1fr}.shcl-col .c-row,.shcl-col .c-row3,.shcl-col .c-row4{grid-template-columns:1fr}.shcl-col .c-facts{grid-template-columns:1fr 1fr}\
.shcl-col th,.shcl-col td{padding:11px 8px;font-size:14px}.shcl-col thead th{font-size:10.5px;letter-spacing:.02em}.shcl-col td .c-sub{display:none}.shcl-col table{table-layout:fixed}.shcl-col th:first-child,.shcl-col td:first-child{width:30%}.shcl-col .c-btn{flex:1 1 100%}.shcl-col .c-dl{display:none}.shcl-col .c-head{padding:22px 18px}.shcl-col .c-form{padding:16px}}";

  var root, data, places = null, placesLoading = null;
  var state = { from: null, to: null, income: 120000, joint: true, own: true, down: 20, sqft: 2500, spend: null, myPrice: null, theirPrice: null, myRent: null, theirRent: null };

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function $(sel) { return root.querySelector(sel); }
  function money(v) { return (v < 0 ? "-$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US"); }
  function k$(v) { return v >= 1e6 ? "$" + (v / 1e6).toFixed(2).replace(/0$/, "") + "M" : "$" + Math.round(v / 1000) + "K"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function getJSON(url) { return fetch(url, { cache: "default" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function norm(s) { return s.toLowerCase().replace(/\bsaint\b/g, "st").replace(/\bmt\b/g, "mount").replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim(); }

  function loadPlaces() {
    if (places) return Promise.resolve(places);
    if (!placesLoading) placesLoading = getJSON(BASE + "places.json").then(function (d) {
      var c = d.cols; places = d.rows.map(function (r) { var o = {}; for (var i = 0; i < c.length; i++) o[c[i]] = r[i]; o.q = norm(o.n); return o; });
      return places;
    });
    return placesLoading;
  }

  // ------------------------------------------------------------- math
  function incomeTax(st, income, joint) {
    var t = data.taxes.income[st];
    if (!t || t.t === "none") return 0;
    var br = joint ? t.j : t.s, std = t.std ? t.std[joint ? 1 : 0] : 0, ex = t.ex ? t.ex[joint ? 1 : 0] : 0;
    var x = Math.max(0, income - std - ex), tax = 0;
    for (var i = 0; i < br.length; i++) {
      var lo = br[i][0], hi = i + 1 < br.length ? br[i + 1][0] : Infinity;
      if (x > lo) tax += (Math.min(x, hi) - lo) * br[i][1] / 100;
    }
    return tax;
  }
  function payment(price, downPct) {
    var r = (data.meta.mortgage && data.meta.mortgage.rate || 6.5) / 1200, n = 360, loan = price * (1 - downPct / 100);
    return loan * r / (1 - Math.pow(1 + r, -n));
  }
  function priceFor(p) { return p.ppsf ? p.ppsf * state.sqft : p.hv; }
  function priceNote(p, override) {
    if (override) return k$(override) + " home";
    return p.ppsf ? k$(p.ppsf * state.sqft) + " (" + state.sqft.toLocaleString() + " sq ft \u00d7 $" + p.ppsf + ")" : k$(p.hv) + " typical home";
  }
  function group(g) { return data.groups[g] || [null, 100, 100, 100]; }

  function compute() {
    var a = state.from, b = state.to;
    if (!a || !b) return null;
    var defSpend = Math.round(state.income * 0.33 / 12 / 50) * 50;
    var spend = state.spend || defSpend;
    var ga = group(a.g), gb = group(b.g);
    var ratio = gb[1] && ga[1] ? gb[1] / ga[1] : 1;
    var rows = [], A = {}, B = {};
    if (state.own) {
      var pa = state.myPrice || priceFor(a), pb = state.theirPrice || priceFor(b);
      A.house = payment(pa, state.down); B.house = payment(pb, state.down);
      A.ptax = pa * (a.tax || 1.1) / 1200; B.ptax = pb * (b.tax || 2) / 1200;
      rows.push(["Mortgage payment", A.house, B.house, priceNote(a, state.myPrice) + ", " + state.down + "% down, " + data.meta.mortgage.rate + "% 30-yr", priceNote(b, state.theirPrice)]);
      rows.push(["Property taxes", A.ptax, B.ptax, (a.tax || 0).toFixed(2) + "% effective rate", (b.tax || 0).toFixed(2) + "% effective rate"]);
    } else {
      A.house = state.myRent || a.rent; B.house = state.theirRent || b.rent;
      A.ptax = 0; B.ptax = 0;
      rows.push(["Rent", A.house, B.house, a.rz ? "Typical rent (Zillow)" : "Estimated rent", b.rz ? "Typical rent (Zillow)" : "Estimated rent"]);
    }
    A.itax = incomeTax(a.st, state.income, state.joint) / 12; B.itax = incomeTax("IL", state.income, state.joint) / 12;
    rows.push(["State income tax", A.itax, B.itax, a.st === "IL" ? "Illinois 4.95% flat" : (data.taxes.income[a.st] && data.taxes.income[a.st].t === "none" ? "No state income tax" : a.st + " brackets"), "Illinois 4.95% flat"]);
    A.every = spend; B.every = spend * ratio;
    var pct = Math.round((ratio - 1) * 100);
    rows.push(["Everyday costs", A.every, B.every, "Groceries, gas, utilities, services, fun", pct === 0 ? "About the same prices" : "Prices " + Math.abs(pct) + "% " + (pct > 0 ? "higher" : "lower")]);
    var ta = A.house + A.ptax + A.itax + A.every, tb = B.house + B.ptax + B.itax + B.every;
    return { rows: rows, ta: ta, tb: tb, ga: ga, gb: gb, a: a, b: b };
  }

  // ------------------------------------------------------------- render
  function render() {
    var out = $(".c-out");
    var r = compute();
    save();
    if (!r) {
      out.innerHTML = '<div class="c-empty">Pick where you live now and the suburb you\'re curious about, and we\'ll show you what a month of life would cost in each.</div>';
      return;
    }
    var a = r.a, b = r.b, diff = r.tb - r.ta, more = diff > 0;
    lastResult = r;
    var same = Math.abs(diff) < 25;
    var head = same
      ? "Life in " + esc(b.n) + " would cost <b>about the same</b> as " + esc(a.n)
      : "Life in " + esc(b.n) + " would cost about <b>" + money(Math.abs(diff)) + " " + (more ? "more" : "less") + "</b> a month";
    var sub = same ? "Your monthly costs would come out nearly even." :
      "That's about " + money(Math.abs(diff) * 12) + " a year " + (more ? "more" : "less") + " than " + esc(a.n) + ", " + a.st + ", for the same lifestyle.";
    var trs = r.rows.map(function (x) {
      var d = x[2] - x[1], cls = Math.abs(d) < 1 ? "" : d > 0 ? "up" : "dn";
      return "<tr><td><b>" + x[0] + "</b></td><td>" + money(x[1]) + '<span class="c-sub">' + esc(x[3]) + "</span></td><td>" + money(x[2]) + '<span class="c-sub">' + esc(x[4]) + '</span></td><td class="c-d ' + cls + '">' + (Math.abs(d) < 1 ? "\u2014" : (d > 0 ? "+" : "\u2212") + money(Math.abs(d)).slice(0)) + "</td></tr>";
    }).join("");
    var dt = r.tb - r.ta;
    trs += '<tr class="c-tot"><td>Total per month</td><td>' + money(r.ta) + "</td><td>" + money(r.tb) + '</td><td class="c-d ' + (Math.abs(dt) < 1 ? "" : dt > 0 ? "up" : "dn") + '">' + (dt > 0 ? "+" : "\u2212") + money(Math.abs(dt)) + "</td></tr>";
    var sales = Array.isArray(b.sales) ? b.sales[0] + "\u2013" + b.sales[b.sales.length - 1] + "%" : b.sales ? b.sales + "%" : "\u2014";
    var aSales = data.taxes.sales[a.st];
    var facts = [
      b.ppsf && a.ppsf ? ["Price per sq ft", "$" + b.ppsf, "vs $" + a.ppsf + " in " + esc(a.n)] : ["Typical home", k$(b.hv), "vs " + k$(a.hv) + " in " + esc(a.n)],
      ["Typical rent", b.rent ? money(b.rent) : "\u2014", a.rent ? "vs " + money(a.rent) + " now" : ""],
      ["Property tax rate", (b.tax || 0).toFixed(2) + "%", "vs " + (a.tax || 0).toFixed(2) + "% now"],
      ["Sales tax", sales, (b.sv ? "Varies by location. " : "") + (a.st === "IL" ? "" : "vs ~" + aSales + "% avg in " + a.st)]
    ];
    if (b.redfin && !(b.ppsf && a.ppsf)) facts[0][2] = "Recent median sale " + k$(b.redfin);
    var url = TOWN_URL.replace("{slug}", b.slug).replace("{name}", encodeURIComponent(b.n));
    out.innerHTML =
      '<div class="c-head"><div class="c-k">' + esc(a.n) + ", " + a.st + " &rarr; " + esc(b.n) + ", IL</div><h2>" + head + "</h2><p>" + sub + "</p></div>" +
      '<table><thead><tr><th>Monthly</th><th>' + esc(a.n) + '</th><th class="c-there">' + esc(b.n) + "</th><th>Diff<span class='c-dl'>erence</span></th></tr></thead><tbody>" + trs + "</tbody></table>" +
      '<div class="c-facts">' + facts.map(function (f) { return '<div class="c-fact"><div class="c-k">' + f[0] + '</div><div class="c-v">' + f[1] + '</div><div class="c-s">' + f[2] + "</div></div>"; }).join("") + "</div>" +
      leadCard(b) +
      '<div class="c-cta"><a class="c-btn p" href="' + esc(url) + '">Explore ' + esc(b.n) + '</a><a class="c-btn s" href="' + esc(CONTACT_URL) + '">Find towns that fit your budget</a></div>' +
      '<details class="c-notes"><summary>How we estimate this</summary><p>These are estimates to help you compare, not a quote. ' +
      "Home prices use each town's median " + (data.meta.ppsf_kind === "list" ? "listing" : "sale") + " price per square foot from Redfin (all home types) times the home size you pick, so both towns are priced for the same size house; where Redfin has too few sales we use Zillow's typical home value. Rents are Zillow's typical rents (" + (data.meta.zillow_month || "latest") + ")" + (a.hvz && b.hvz && a.rz && b.rz ? "" : "; where Zillow doesn't cover a town we estimate from Census figures") + ". " +
      "Property tax rates are each town's effective rate (taxes paid \u00f7 home values) from the Census American Community Survey " + (data.meta.acs_year - 4) + "\u2013" + data.meta.acs_year + "; your actual bill depends on the home, township and exemptions. " +
      "Mortgage payments use Freddie Mac's latest 30-year rate (" + data.meta.mortgage.rate + "%) and leave out homeowners insurance, HOA dues and PMI. " +
      "State income tax uses " + new Date().getFullYear() + " brackets with the standard deduction and personal exemptions (Tax Foundation); local income taxes aren't included, and federal taxes are the same in both places. " +
      "Everyday costs scale what you spend now by the BEA's Regional Price Parities for " + esc(r.ga[0] || a.st) + " and " + esc(r.gb[0] || "Chicago") + " (" + (data.meta.rpp_year || "") + "). " +
      "Sales tax: Illinois Department of Revenue; other states show the state + average local rate. Data updated " + data.meta.updated + ".</p></details>";
  }

  function leadCard(b) {
    if (leadSent) return '<div class="c-lead"><div class="c-ok">Thanks! We\'ll send your ' + esc(b.n) + ' comparison, plus a few homes there in your range.</div>' +
      '<p style="margin:8px 0 0">Can\'t wait? <a href="https://shcl-calendar.onrender.com/go/homes/' + esc(b.slug) + '" style="color:#254F81;font-weight:700">Browse ' + esc(b.n) + ' homes now</a></p></div>';
    return '<div class="c-lead"><h3>Get this comparison in your inbox</h3>' +
      '<p>We\'ll email you these numbers, plus homes in ' + esc(b.n) + ' that fit your budget. Local help, no pressure.</p>' +
      '<form class="c-leadf" novalidate>' +
      '<input name="firstName" placeholder="First name" autocomplete="given-name" aria-label="First name" required>' +
      '<input name="email" type="email" placeholder="Email" autocomplete="email" aria-label="Email" required>' +
      '<input name="phone" type="tel" placeholder="Phone (optional)" autocomplete="tel" aria-label="Phone (optional)">' +
      '<button class="c-btn p" type="submit">Send it to me</button>' +
      '<div class="c-hp" aria-hidden="true"><input name="company" tabindex="-1" autocomplete="off"></div>' +
      '</form><div class="c-err" role="alert"></div>' +
      '<div class="c-fine">By sending, you agree that Sweet Home Chicagoland may email you about this comparison and homes in the Chicago suburbs, and call or text if you share a phone number. Unsubscribe anytime.</div></div>';
  }

  function sendLead(form) {
    var r = lastResult, err = form.parentNode.querySelector(".c-err");
    var f = form.elements, first = f.firstName.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim();
    if (!first) { err.textContent = "Please add your first name."; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Please enter a valid email."; return; }
    if (!r) return;
    var btn = form.querySelector("button"); btn.disabled = true; btn.textContent = "Sending\u2026"; err.textContent = "";
    var lines = r.rows.map(function (x) { return x[0] + ": " + money(x[1]) + " vs " + money(x[2]); }).join("\n");
    var diff = r.tb - r.ta;
    var payload = {
      firstName: first, email: email, phone: phone, hp: f.company.value,
      fromTown: r.a.n, fromState: r.a.st, toTown: r.b.n, toSlug: r.b.slug,
      housing: state.own ? "Own" : "Rent", sqft: state.own ? String(state.sqft) : "", income: Math.round(state.income),
      household: state.joint ? "Married" : "Single", totalNow: Math.round(r.ta), totalThere: Math.round(r.tb), diff: Math.round(diff),
      headline: Math.abs(diff) < 25 ? "Life in " + r.b.n + " would cost about the same as " + r.a.n + ", " + r.a.st : "Life in " + r.b.n + " would cost about " + money(Math.abs(diff)) + " " + (diff >= 0 ? "more" : "less") + " a month than " + r.a.n + ", " + r.a.st,
      lines: lines,
      shareUrl: location.origin + location.pathname + "#from=" + encodeURIComponent(r.a.n + ", " + r.a.st) + "&to=" + r.b.slug,
      page: location.href
    };
    // text/plain avoids a CORS preflight; Zapier still parses the JSON body.
    fetch(LEAD_URL, { method: "POST", body: JSON.stringify(payload) })
      .then(function (res) { if (!res.ok) throw new Error(res.status); leadSent = true; render(); })
      .catch(function () { btn.disabled = false; btn.textContent = "Send it to me"; err.textContent = "Something went wrong. Please try again in a moment."; });
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ from: state.from && [state.from.n, state.from.st], to: state.to && state.to.slug, income: state.income, joint: state.joint, own: state.own, down: state.down, spend: state.spend, sqft: state.sqft }));
      if (state.from && state.to) history.replaceState(null, "", "#from=" + encodeURIComponent(state.from.n + ", " + state.from.st) + "&to=" + state.to.slug);
    } catch (e) {}
  }

  function setFrom(p) { state.from = p; state.myPrice = null; state.myRent = null; $(".c-from").value = p ? p.n + ", " + p.st : ""; syncAdvanced(); render(); }
  function setTo(slug) {
    state.to = data.suburbs.filter(function (s) { return s.slug === slug; })[0] || null;
    state.theirPrice = null; state.theirRent = null;
    if (state.to) $(".c-to").value = state.to.slug;
    syncAdvanced(); render();
  }
  function syncAdvanced() {
    var a = state.from, b = state.to;
    $(".c-myprice").placeholder = a ? Math.round(priceFor(a) || 0).toLocaleString() : "Your home value";
    $(".c-theirprice").placeholder = b ? Math.round(priceFor(b) || 0).toLocaleString() : "Home price there";
    $(".c-myrent").placeholder = a && a.rent ? Math.round(a.rent).toLocaleString() : "Your rent";
    $(".c-spend").placeholder = (Math.round(state.income * 0.33 / 12 / 50) * 50).toLocaleString();
    root.querySelectorAll(".c-own").forEach(function (e) { e.style.display = state.own ? "" : "none"; });
    root.querySelectorAll(".c-rentf").forEach(function (e) { e.style.display = state.own ? "none" : ""; });
  }

  function parseMoney(v) { var n = parseFloat(String(v).replace(/[^0-9.]/g, "")); return isFinite(n) && n > 0 ? n : null; }

  function build() {
    var regions = {};
    data.suburbs.forEach(function (s) { (regions[s.region] = regions[s.region] || []).push(s); });
    var opts = '<option value="">Choose a suburb\u2026</option>' + Object.keys(regions).map(function (r) {
      return '<optgroup label="' + esc(r) + '">' + regions[r].slice().sort(function (x, y) { return x.n < y.n ? -1 : 1; }).map(function (s) { return '<option value="' + s.slug + '">' + esc(s.n) + "</option>"; }).join("") + "</optgroup>";
    }).join("");
    root.innerHTML =
      '<div class="c-form">' +
      '<div class="c-row">' +
      '<div><label class="c-l">Where do you live now?</label><div class="c-ac"><input class="c-from" type="text" autocomplete="off" placeholder="Type your city or town" aria-label="Your current city"><div class="c-list" role="listbox"></div></div></div>' +
      '<div><label class="c-l">Which suburb are you considering?</label><select class="c-to" aria-label="Chicago suburb">' + opts + "</select></div>" +
      "</div>" +
      '<div class="c-row4">' +
      '<div><label class="c-l">Household income</label><input class="c-inc" inputmode="numeric" value="' + state.income.toLocaleString() + '" aria-label="Household income per year"></div>' +
      '<div><label class="c-l">Household</label><div class="c-seg c-hh"><button type="button" data-v="0">Single</button><button type="button" data-v="1">Married</button></div></div>' +
      '<div><label class="c-l">Housing</label><div class="c-seg c-own-t"><button type="button" data-v="1">Own</button><button type="button" data-v="0">Rent</button></div></div>' +
      '<div class="c-own"><label class="c-l">Home size (sq ft)</label><input class="c-sqft" inputmode="numeric" value="' + state.sqft.toLocaleString() + '"></div>' +
      "</div>" +
      '<details class="c-more"><summary>Fine-tune the numbers +</summary><div class="c-row3">' +
      '<div class="c-own"><label class="c-l">Your home value</label><input class="c-myprice" inputmode="numeric"></div>' +
      '<div class="c-own"><label class="c-l">Price you\'d buy there</label><input class="c-theirprice" inputmode="numeric"></div>' +
      '<div class="c-own"><label class="c-l">Down payment %</label><input class="c-down" inputmode="numeric" value="' + state.down + '"></div>' +
      '<div class="c-rentf"><label class="c-l">Your rent now</label><input class="c-myrent" inputmode="numeric"></div>' +
      '<div class="c-rentf"><label class="c-l">Rent you\'d pay there</label><input class="c-theirrent" inputmode="numeric"></div>' +
      '<div><label class="c-l">Everyday spending / mo</label><input class="c-spend" inputmode="numeric"><div class="c-hint">Groceries, gas, utilities, eating out, everything but housing.</div></div>' +
      "</div></details></div>" +
      '<div class="c-out"></div>';

    // Autocomplete
    var inp = $(".c-from"), list = $(".c-list"), hits = [], on = -1;
    function show() {
      var q = norm(inp.value);
      if (q.length < 2) { list.style.display = "none"; return; }
      loadPlaces().then(function (P) {
        var parts = q.split(" "), stq = null;
        var m = inp.value.match(/,\s*([a-z]{2})\s*$/i);
        if (m) { stq = m[1].toUpperCase(); q = norm(inp.value.replace(/,\s*[a-z]{2}\s*$/i, "")); }
        hits = [];
        for (var i = 0; i < P.length && hits.length < 8; i++) if (P[i].q.indexOf(q) === 0 && (!stq || P[i].st === stq)) hits.push(P[i]);
        for (i = 0; i < P.length && hits.length < 8; i++) if (P[i].q.indexOf(q) > 0 && (!stq || P[i].st === stq) && hits.indexOf(P[i]) < 0) hits.push(P[i]);
        on = hits.length ? 0 : -1;
        list.innerHTML = hits.length ? hits.map(function (p, i) { return '<div data-i="' + i + '" class="' + (i === on ? "on" : "") + '">' + esc(p.n) + "<small>" + p.st + "</small></div>"; }).join("") : '<div style="cursor:default;color:#5B6B82">No match yet \u2014 try the nearest larger town</div>';
        list.style.display = "block";
      });
    }
    inp.addEventListener("focus", function () { loadPlaces(); if (inp.value) show(); });
    inp.addEventListener("input", show);
    inp.addEventListener("keydown", function (e) {
      if (list.style.display !== "block" || !hits.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); on = (on + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length; [].forEach.call(list.children, function (c, i) { c.className = i === on ? "on" : ""; }); }
      if (e.key === "Enter") { e.preventDefault(); list.style.display = "none"; setFrom(hits[on]); inp.blur(); }
    });
    list.addEventListener("mousedown", function (e) { var d = e.target.closest("[data-i]"); if (d) { e.preventDefault(); list.style.display = "none"; setFrom(hits[+d.getAttribute("data-i")]); inp.blur(); } });
    inp.addEventListener("blur", function () { setTimeout(function () { list.style.display = "none"; }, 150); });

    $(".c-to").addEventListener("change", function (e) { setTo(e.target.value); });
    $(".c-inc").addEventListener("input", function (e) { state.income = parseMoney(e.target.value) || 0; syncAdvanced(); render(); });
    $(".c-inc").addEventListener("blur", function (e) { if (state.income) e.target.value = Math.round(state.income).toLocaleString(); });
    function seg(sel, key) {
      var s = $(sel);
      function paint() { [].forEach.call(s.children, function (b) { b.className = (+b.getAttribute("data-v") === (state[key] ? 1 : 0)) ? "on" : ""; }); }
      s.addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; state[key] = b.getAttribute("data-v") === "1"; paint(); syncAdvanced(); render(); });
      paint();
    }
    seg(".c-hh", "joint"); seg(".c-own-t", "own");
    [["c-myprice", "myPrice"], ["c-theirprice", "theirPrice"], ["c-myrent", "myRent"], ["c-theirrent", "theirRent"], ["c-spend", "spend"]].forEach(function (p) {
      $("." + p[0]).addEventListener("input", function (e) { state[p[1]] = parseMoney(e.target.value); render(); });
    });
    $(".c-sqft").addEventListener("input", function (e) { var v = parseMoney(e.target.value); state.sqft = v && v >= 400 ? Math.round(v) : 2500; render(); });
    $(".c-down").addEventListener("input", function (e) { var v = parseFloat(e.target.value); state.down = isFinite(v) ? Math.min(100, Math.max(0, v)) : 20; render(); });
    root.addEventListener("submit", function (e) { if (e.target.classList.contains("c-leadf")) { e.preventDefault(); sendLead(e.target); } });
    syncAdvanced();
  }

  function restore() {
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch (e) {}
    var h = {};
    (location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) { var p = kv.split("="); if (p[1]) h[p[0]] = decodeURIComponent(p[1]); });
    ["income", "down", "spend", "sqft"].forEach(function (k) { if (saved[k]) state[k] = saved[k]; });
    if (typeof saved.joint === "boolean") state.joint = saved.joint;
    if (typeof saved.own === "boolean") state.own = saved.own;
    var to = h.to || saved.to, from = h.from ? h.from.split(/,\s*/) : saved.from;
    if (from && from[0]) loadPlaces().then(function (P) {
      var q = norm(from[0]), st = (from[1] || "").toUpperCase();
      var p = P.filter(function (x) { return x.q === q && (!st || x.st === st); })[0];
      if (p) setFrom(p);
    });
    if (to) setTo(to);
  }

  function start() {
    root = document.getElementById("shcl-col");
    if (!root) { root = el("div", { id: "shcl-col" }); (SCRIPT && SCRIPT.parentNode ? SCRIPT.parentNode.insertBefore(root, SCRIPT) : document.body.appendChild(root)); }
    root.className = "shcl-col";
    if (!document.getElementById("shcl-col-css")) document.head.appendChild(el("style", { id: "shcl-col-css" }, CSS));
    root.innerHTML = '<div class="c-empty">Loading cost of living data\u2026</div>';
    getJSON(BASE + "suburbs.json").then(function (d) {
      data = d; build(); restore(); render();
      var ac = root.querySelector(".c-inc"); if (ac) ac.value = Math.round(state.income).toLocaleString();
      var sq = root.querySelector(".c-sqft"); if (sq) sq.value = state.sqft.toLocaleString();
    }).catch(function () { root.innerHTML = '<div class="c-empty">The cost of living tool couldn\'t load right now. Please refresh in a minute.</div>'; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
