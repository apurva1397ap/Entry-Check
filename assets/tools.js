/* Entry Check: trip planner, family mode, tools, guides and updates.
   CONFIG: fill these in once your site is on GitHub. */
const CONFIG = {
  REPO: "",        // e.g. "yourname/entry-check": lets travellers send trip reports as GitHub issues
  SIGNUP_URL: "",  // optional: a free email-list signup page (e.g. Buttondown) for rule-change alerts
};

(function () {
  "use strict";
  function start() {
    const EC = window.__entryCheck;
    const { D, esc, name, nameIn, flag, label, fillSelect, addDoc, readDocs, evaluate, baseStatus, formsFor, statusText, rankOf, tone, isEasy, GROUPS, KIND_TEXT, SORTED, store } = EC;
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const TR = D.travel;
    const T = (k, fb) => (window.t ? window.t(k, fb) : fb);
    const saved = () => store.get() || {};
    const local = {
      get(k, d) { try { const v = localStorage.getItem("entrycheck." + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
      set(k, v) { try { localStorage.setItem("entrycheck." + k, JSON.stringify(v)); } catch (e) {} },
    };
    const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const parseD = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
    const fmt = (dt) => dt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const addDays = (dt, n) => new Date(dt.getTime() + n * 86400000);
    const finalStatus = (ev) => (ev.top ? ev.top.rule.result : ev.bStatus);
    const badge = (s, lbl) => `<span class="pill ${tone(s)}">${esc(statusText(s, lbl))}${typeof s === "number" ? ` · ${s}d` : ""}</span>`;
    const tool = (id, icon, title, sub, body, open) => `<details class="tool card" id="${id}" ${open ? "open" : ""}><summary><span class="ico">${icon}</span><span><strong>${title}</strong><small>${sub}</small></span></summary><div class="tool-body">${body}</div></details>`;
    const copyBtn = (target) => `<button type="button" class="ghost" data-copy="${target}">Copy text</button> <button type="button" class="ghost" data-print>Print</button>`;
    const prefillDocs = (listId) => { const s = saved(); $(`#${listId}`).innerHTML = ""; (s.docs && s.docs.length ? s.docs : [null]).forEach((d) => addDoc(listId, d)); };

    document.addEventListener("click", (e) => {
      const c = e.target.closest("[data-copy]");
      if (c) {
        const el = document.getElementById(c.dataset.copy);
        const text = el ? el.innerText : "";
        try { navigator.clipboard.writeText(text).then(() => { c.textContent = "Copied ✓"; setTimeout(() => (c.textContent = "Copy text"), 1500); }, () => {}); } catch (err) {}
      }
      if (e.target.closest("[data-print]")) { try { window.print(); } catch (err) {} }
      const a = e.target.closest("[data-arrival]");
      if (a) { e.preventDefault(); EC.switchTab("guides"); const sel = $("#arr-dest"); if (sel) { sel.value = a.dataset.arrival; window.runForm($("#arr-form")); $("#g-arrival").open = true; $("#g-arrival").scrollIntoView({ behavior: "smooth" }); } }
      const r = e.target.closest("[data-report]");
      if (r) { e.preventDefault(); EC.switchTab("updates"); const sel = $("#rep-dest"); if (sel) { sel.value = r.dataset.report; $("#rep-form").scrollIntoView({ behavior: "smooth" }); } }
    });

    // =====================================================================
    // TRANSIT
    // =====================================================================
    function holds(docs, accepts) {
      return docs.find((d) => accepts.some((a) => EC.expand(a.issuers).includes(d.country) && a.kinds.includes(d.kind)));
    }
    function transitCheck(passport, docs, hub) {
      if (!hub) return null;
      if (passport === hub) return { ok: true, text: "It's your own country." };
      const b = baseStatus(passport, hub).status;
      if (docs.some((d) => d.country === hub && d.kind !== "visa")) return { ok: true, text: `You live in ${name(hub)}, so changing planes there is fine.` };
      if (GROUPS.SCHENGEN.includes(hub)) {
        const atv = TR.transit.schengen_atv;
        if (isEasy(b)) return { ok: true, text: `Your passport can enter ${name(hub)} without a visa, so no airport transit visa is needed.` };
        const nat = atv.national[passport] || {};
        if (nat.not_needed && nat.not_needed[hub]) return { ok: true, text: `No airport transit visa needed in ${name(hub)}: ${nat.not_needed[hub]}. Stay airside and fly on outside Schengen.`, src: atv.source_url };
        const listed = atv.common_list.includes(passport) || (nat.needs || []).includes(hub);
        if (listed) {
          const ex = holds(docs, atv.exempt_with);
          if (ex) return { ok: true, text: `Normally your passport needs an Airport Transit Visa in ${name(hub)}, but your ${name(ex.country)} ${KIND_TEXT[ex.kind]} exempts you (it must be valid).`, src: atv.source_url };
          return { ok: false, text: `You likely need a Schengen Airport Transit Visa (type A) to change planes in ${name(hub)}, unless you hold a valid Schengen/EU, US, Canadian or Japanese visa or residence permit.`, src: atv.source_url };
        }
        return { ok: true, warn: true, text: `Usually no airport transit visa is needed in ${name(hub)} for your passport if you stay airside. Leaving the airport needs a Schengen visa. Confirm with your airline.` };
      }
      const hubRule = TR.transit.hubs.find((h) => h.country === hub);
      if (hubRule) {
        if (hubRule.rule === "none") return { ok: true, text: hubRule.text };
        if (hubRule.rule === "all_non_exempt") {
          if (b === "ETA" || isEasy(b)) return { ok: true, warn: true, text: `${hubRule.text} With your passport that usually means an ESTA.`, src: hubRule.source_url };
          if (docs.some((d) => d.country === hub)) return { ok: true, text: `You hold a ${name(hub)} document. Make sure it's a valid visa or green card.` };
          return { ok: false, text: hubRule.text, src: hubRule.source_url };
        }
        if (hubRule.rule === "visa_nationals") {
          if (b !== "VR" && b !== "EV") return { ok: true, warn: true, text: `Your passport doesn't need a ${name(hub)} visa to transit, but an electronic travel authorisation may be required. Check before flying.`, src: hubRule.source_url };
          const ex = hubRule.exempt_with && holds(docs, hubRule.exempt_with);
          if (ex) return { ok: true, text: `Your ${name(ex.country)} ${KIND_TEXT[ex.kind]} should exempt you from the ${name(hub)} transit visa (it must be valid).`, src: hubRule.source_url };
          if (docs.some((d) => d.country === hub)) return { ok: true, text: `You hold a ${name(hub)} document, which normally covers transit.` };
          return { ok: false, text: hubRule.text, src: hubRule.source_url };
        }
      }
      return { ok: null, text: `We don't have transit rules for ${name(hub)} yet. Ask your airline (they check the IATA Timatic database).` };
    }

    // =====================================================================
    // TRIP PLANNER + FAMILY MODE
    // =====================================================================
    const VISA_ISSUERS = ["GB", "US", "CA", "JP", "AU", "NZ", "KR", "SG", "IE", ...GROUPS.SCHENGEN];
    function legRow() {
      const div = document.createElement("div");
      div.className = "leg-row";
      div.innerHTML = `<select class="leg-dest" aria-label="Country"></select><input type="number" class="leg-nights" min="0" max="365" value="5" aria-label="Nights"><span class="muted small">nights</span><select class="leg-via" aria-label="Changing planes in"></select><button type="button" class="remove" aria-label="Remove">×</button>`;
      fillSelect($(".leg-dest", div), "Country…");
      fillSelect($(".leg-via", div), "Direct flight (no change)");
      $(".remove", div).addEventListener("click", () => div.remove());
      return div;
    }
    function renderTripPanel() {
      $("#panel-trip").innerHTML = `
        <div class="card form">
          <h2 data-i18n="trip.title">Multi-country trip planner</h2>
          <p class="muted">Add every country in order. We check each stop and each plane change, and tell you the best order to get your visas.</p>
          <form id="trip-form" autocomplete="off">
            <div class="grid two">
              <label>Flying from <select id="trip-origin" required></select></label>
              <label>Passport <select id="trip-passport" required></select></label>
            </div>
            <fieldset class="docs"><legend>Visas or residence permits you hold</legend><div id="docs-trip" class="doc-list"></div>
              <button type="button" class="link-btn" data-add-doc="docs-trip">+ Add a visa or residence permit</button></fieldset>
            <label>Start date <span class="muted">(optional)</span><input type="date" id="trip-start"></label>
            <h3 class="section">Your stops</h3>
            <div class="leg-head muted small"><span>Country</span><span>Nights</span><span></span><span>Changing planes in (optional)</span></div>
            <div id="legs"></div>
            <button type="button" class="link-btn" id="add-leg">+ Add another country</button>
            <button class="primary" type="submit">Check my whole trip</button>
          </form>
        </div>
        <div id="trip-result" aria-live="polite"></div>

        <div class="card form" id="family">
          <h2>Family mode</h2>
          <p class="muted">Different passports in one family? Add each traveller and see everyone's requirements on one page.</p>
          <form id="fam-form" autocomplete="off">
            <label>Destination <select id="fam-dest" required></select></label>
            <div id="fam-people"></div>
            <button type="button" class="link-btn" id="fam-add">+ Add a traveller</button>
            <button class="primary" type="submit">Check for everyone</button>
          </form>
          <div id="fam-result"></div>
        </div>`;
      const s = saved();
      fillSelect($("#trip-origin"), "Choose country…", s.origin);
      fillSelect($("#trip-passport"), "Choose passport…", s.passport);
      prefillDocs("docs-trip");
      $("#panel-trip [data-add-doc]").addEventListener("click", () => addDoc("docs-trip"));
      const legs = $("#legs");
      legs.appendChild(legRow()); legs.appendChild(legRow());
      $("#add-leg").addEventListener("click", () => legs.appendChild(legRow()));
      $("#trip-form").addEventListener("submit", (e) => { e.preventDefault(); runTrip(); });

      fillSelect($("#fam-dest"), "Where are you going?", s.destination);
      let famN = 0;
      const addPerson = (p) => {
        famN++;
        const id = "fam-docs-" + famN;
        const div = document.createElement("div");
        div.className = "person";
        div.innerHTML = `<div class="grid two"><label>Name <input type="text" class="p-name" placeholder="e.g. Mum" maxlength="40"></label>
          <label>Passport <select class="p-pass" required></select></label></div>
          <div id="${id}" class="doc-list"></div>
          <div class="row-btns"><button type="button" class="link-btn p-add">+ Visa or residence permit</button><button type="button" class="link-btn danger p-rm">Remove traveller</button></div>`;
        fillSelect($(".p-pass", div), "Choose passport…", p && p.passport);
        if (p && p.name) $(".p-name", div).value = p.name;
        $("#fam-people").appendChild(div);
        addDoc(id, p && p.doc);
        $(".p-add", div).addEventListener("click", () => addDoc(id));
        $(".p-rm", div).addEventListener("click", () => div.remove());
      };
      (local.get("family", []).length ? local.get("family", []) : [{ name: "Me", passport: s.passport, doc: (s.docs || [])[0] }, { name: "" }]).forEach(addPerson);
      $("#fam-add").addEventListener("click", () => addPerson());
      $("#fam-form").addEventListener("submit", (e) => { e.preventDefault(); runFamily(); });
    }

    function runTrip() {
      const origin = $("#trip-origin").value, passport = $("#trip-passport").value;
      const docs = readDocs("docs-trip");
      const startV = $("#trip-start").value;
      const legs = $$("#legs .leg-row").map((r) => ({ dest: $(".leg-dest", r).value, nights: +$(".leg-nights", r).value || 0, via: $(".leg-via", r).value })).filter((l) => l.dest);
      const out = $("#trip-result");
      if (!legs.length) { out.innerHTML = `<div class="warn">Add at least one country.</div>`; return; }
      let date = startV ? parseD(startV) : null;
      const results = legs.map((l) => {
        const ev = evaluate(passport, l.dest, docs, date ? new Date(date) : null);
        const st = finalStatus(ev);
        const r = { ...l, ev, st, from: date, transit: transitCheck(passport, docs, l.via) };
        if (date) date = addDays(date, l.nights);
        return r;
      });
      // Order tips: a visa needed for one stop may unlock another stop
      const tips = [];
      results.forEach((a) => {
        if (!(a.st === "VR" || a.st === "EV") || !VISA_ISSUERS.includes(a.dest) || docs.some((d) => d.country === a.dest)) return;
        const hypo = [...docs, { country: a.dest, kind: "visa", multi: true, used: true, expiry: null }];
        results.forEach((b) => {
          if (b === a) return;
          const ev2 = evaluate(passport, b.dest, hypo, null);
          const st2 = finalStatus(ev2);
          if (rankOf(st2) > rankOf(b.st)) {
            const needsUsed = ev2.top && ev2.top.rule.accept.some((x) => x.needs_used);
            tips.push(`You need a <strong>${esc(name(a.dest))}</strong> visa anyway. With it, <strong>${esc(name(b.dest))}</strong> becomes <strong>${esc(statusText(st2, ev2.top && ev2.top.rule.result_label))}</strong>. Ask for a <strong>multiple-entry</strong> visa${needsUsed ? `, and visit ${esc(name(a.dest))} <em>before</em> ${esc(name(b.dest))} (the visa must already be used once)` : ""}. Check the rule's conditions.`);
          }
        });
      });
      const sch = results.filter((r) => GROUPS.SCHENGEN.includes(r.dest));
      const schNights = sch.reduce((t, r) => t + r.nights, 0);
      let schHtml = "";
      if (sch.length) {
        const main = [...sch].sort((x, y) => y.nights - x.nights)[0];
        const tie = sch.filter((x) => x.nights === main.nights).length > 1;
        schHtml = `<div class="near"><strong>Schengen:</strong> ${sch.length} stop${sch.length > 1 ? "s" : ""}, ${schNights} night${schNights === 1 ? "" : "s"} in total. ${sch.some((r) => !isEasy(r.st)) ? `Apply for one Schengen visa at the embassy of <strong>${esc(name(main.dest))}</strong>${tie ? " (equal nights: apply where you enter first)" : " (where you stay longest)"}.` : ""} ${schNights > 90 ? `<strong>⚠ That's over 90 days: the Schengen limit is 90 days in any 180.</strong>` : "Use the 90/180 calculator in Tools if you've been recently."}</div>`;
      }
      let html = `<div class="card"><h3 class="section">Your trip: ${esc(name(origin))} → ${results.map((r) => esc(name(r.dest))).join(" → ")}</h3>`;
      if (tips.length) html += `<div class="because">💡 <strong>Best order tip</strong><ul>${[...new Set(tips)].map((x) => `<li>${x}</li>`).join("")}</ul></div>`;
      html += schHtml;
      html += results.map((r, i) => {
        const why = r.ev.top ? `Because of your ${esc(name(r.ev.top.match.doc.country))} ${KIND_TEXT[r.ev.top.match.doc.kind]}${r.ev.top.rule.status === "change_announced" ? " ⚠ rule change announced" : ""}.` : (r.ev.ownExact && r.ev.ownExact.kind !== "visa" ? "You live here." : "");
        const fs = formsFor(r.dest, passport, r.st, docs);
        const ag = EC.applyGuide(r.dest, r.st, r.ev.top && r.ev.top.rule);
        return `<div class="leg-card">
          <div class="leg-top"><span class="num">${i + 1}</span><strong>${flag(r.dest)} ${esc(name(r.dest))}</strong> <span class="muted small">${r.nights} night${r.nights === 1 ? "" : "s"}${r.from ? ` · from ${fmt(r.from)}` : ""}</span> ${badge(r.st, r.ev.top && r.ev.top.rule.result_label)}</div>
          ${why ? `<p class="small">${why}</p>` : ""}
          ${r.transit ? `<p class="small ${r.transit.ok === false ? "bad-t" : ""}">✈ <strong>Changing planes in ${esc(name(r.via))}:</strong> ${esc(r.transit.text)}${r.transit.src ? ` <a href="${esc(r.transit.src)}" target="_blank" rel="noopener">Source</a>` : ""}</p>` : ""}
          ${ag.route && ag.route.apply_url && !isEasy(r.st) ? `<p class="small">Apply: <a href="${esc(ag.route.apply_url)}" target="_blank" rel="noopener">${esc(ag.route.name || "official website")}</a></p>` : ""}
          ${fs.length ? `<p class="small">Before landing: ${fs.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a>`).join(", ")}</p>` : ""}
          <button type="button" class="link-btn" data-open-check="${r.dest}">Full details, steps and documents →</button>
        </div>`;
      }).join("");
      html += `<button type="button" class="ghost" id="trip-budget">🧮 Make a budget for this trip</button>`;
      html += `<p class="muted small">Some countries check the visa for your <em>next</em> country before letting you board, so carry every visa and onward ticket for the whole trip.</p></div>`;
      out.innerHTML = html;
      $("#trip-budget").addEventListener("click", () => {
        EC.switchTab("tools");
        $("#b-stops").innerHTML = "";
        results.forEach((r) => budgetStop({ c: r.dest, n: r.nights }));
        $("#t-budget").open = true; $("#t-budget").scrollIntoView({ behavior: "smooth" });
      });
      $$("[data-open-check]", out).forEach((b) => b.addEventListener("click", () => {
        $("#origin").value = origin; $("#passport").value = passport; $("#destination").value = b.dataset.openCheck;
        $("#docs-check").innerHTML = ""; (docs.length ? docs : [null]).forEach((d) => addDoc("docs-check", d));
        EC.switchTab("check"); EC.renderCheck(origin || passport, passport, b.dataset.openCheck, docs, null);
      }));
      store.set({ ...saved(), origin, passport, docs });
      out.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function runFamily() {
      const dest = $("#fam-dest").value;
      const people = $$("#fam-people .person").map((p) => ({ name: $(".p-name", p).value.trim(), passport: $(".p-pass", p).value, docs: readDocs($(".doc-list", p).id) })).filter((p) => p.passport);
      local.set("family", people.map((p) => ({ name: p.name, passport: p.passport, doc: p.docs[0] })));
      const rows = people.map((p, i) => {
        const ev = evaluate(p.passport, dest, p.docs, null);
        const st = p.passport === dest ? "SELF" : (ev.ownExact && ev.ownExact.kind !== "visa" ? "SELF" : finalStatus(ev));
        const ag = EC.applyGuide(dest, st, ev.top && ev.top.rule);
        const why = st === "SELF" ? (p.passport === dest ? "Citizen" : "Lives there") : ev.top ? `Thanks to ${name(ev.top.match.doc.country)} ${KIND_TEXT[ev.top.match.doc.kind]}` : "Passport alone";
        return `<tr><td data-l="Traveller"><strong>${esc(p.name || "Traveller " + (i + 1))}</strong><br><span class="small muted">${flag(p.passport)} ${esc(name(p.passport))}</span></td>
          <td data-l="Needs">${st === "SELF" ? `<span class="pill v-good">No visa needed</span>` : badge(st, ev.top && ev.top.rule.result_label)}</td>
          <td data-l="Why" class="small">${esc(why)}</td>
          <td data-l="Apply" class="small">${!isEasy(st) && st !== "SELF" && ag.route && ag.route.apply_url ? `<a href="${esc(ag.route.apply_url)}" target="_blank" rel="noopener">Official site ↗</a>` : "—"}</td></tr>`;
      }).join("");
      $("#fam-result").innerHTML = `<div class="scroll"><table class="tbl stack"><thead><tr><th>Traveller</th><th>Needs</th><th>Why</th><th>Apply</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="muted small">Children usually need their own visa and passport. A child with a British or EU passport follows that passport's rules even if parents need visas.</p>`;
    }

    // =====================================================================
    // TOOLS
    // =====================================================================
    function renderToolsPanel() {
      const schOpts = GROUPS.SCHENGEN.filter((c) => TR.funds[c]).sort((a, b) => name(a).localeCompare(name(b))).map((c) => `<option value="${c}">${flag(c)} ${esc(name(c))}</option>`).join("");
      const ready = TR.readiness.map((q, i) => `<fieldset class="q"><legend>${i + 1}. ${esc(q.q)}</legend>
        <label><input type="radio" name="rq-${q.id}" value="yes"> Yes</label><label><input type="radio" name="rq-${q.id}" value="no"> No</label><label><input type="radio" name="rq-${q.id}" value="unsure"> Not sure / N/A</label></fieldset>`).join("");
      $("#panel-tools").innerHTML = `<h2 class="page-title" data-i18n="tools.title">Travel tools</h2>` +
        tool("t-budget", "🧮", "Trip budget calculator", "Add up flights, stays, food, transport, visas and more, for any trip", `
          <form id="bud-form" autocomplete="off">
            <div class="grid three">
              <label>Currency <select id="b-cur"><option>GBP</option><option>INR</option><option>EUR</option><option>USD</option><option>AED</option><option>CAD</option><option>AUD</option><option>SGD</option></select></label>
              <label>Travellers <input type="number" id="b-ppl" min="1" max="20" value="2"></label>
              <label>Rooms <input type="number" id="b-rooms" min="1" max="10" value="1"></label>
            </div>
            <h4 class="sub">Stops</h4>
            <div class="bud-head muted small"><span>Country</span><span>Nights</span><span>Hotel / night (per room)</span><span>Food / person / day</span><span>Local transport / day</span><span>Activities (total)</span><span></span></div>
            <div id="b-stops"></div>
            <button type="button" class="link-btn" id="b-addstop">+ Add a stop</button>
            <h4 class="sub">Whole-trip costs</h4>
            <div class="grid three">
              <label>Flights & trains (total) <input type="number" id="b-flights" min="0" value="0"></label>
              <label>Visas & e-forms (total) <input type="number" id="b-visa" min="0" value="0"></label>
              <label>Travel insurance (total) <input type="number" id="b-ins" min="0" value="0"></label>
              <label>eSIM / phone (total) <input type="number" id="b-sim" min="0" value="0"></label>
              <label>Airport transfers (total) <input type="number" id="b-transfer" min="0" value="0"></label>
              <label>Shopping & gifts (total) <input type="number" id="b-shop" min="0" value="0"></label>
              <label>Other (total) <input type="number" id="b-other" min="0" value="0"></label>
              <label>Safety buffer % <input type="number" id="b-buf" min="0" max="100" value="10"></label>
              <label>Optional: 1 <span id="b-cur-l">GBP</span> = ? in <select id="b-cur2"><option value="">no conversion</option><option>INR</option><option>GBP</option><option>EUR</option><option>USD</option><option>AED</option></select><input type="number" id="b-rate" min="0" step="any" placeholder="enter today's rate"></label>
            </div>
            <button class="primary" type="submit">Calculate my budget</button>
          </form><div id="bud-result"></div>
          <p class="muted small">Enter your own prices (from booking sites, airline quotes, etc.). Everything is saved only on this device.</p>`, true) +
        tool("t-ready", "🧭", "Visa readiness self-check", "Find the weak spots in your application before you apply", `
          <form id="ready-form">${ready}<button class="primary" type="submit">See my result</button></form><div id="ready-result"></div>
          <p class="muted small">This is a self-check based on common refusal reasons, not a prediction. Only the embassy decides.</p>`) +
        tool("t-money", "💷", "How much money should I show?", "Schengen daily amounts by country, or a budget estimate for anywhere", `
          <form id="money-form" class="grid two">
            <label>Destination <select id="m-dest"><option value="">Other country (budget estimate)</option>${schOpts}</select></label>
            <label>Days <input type="number" id="m-days" min="1" max="365" value="10"></label>
            <label id="m-opt-wrap" class="hidden">Accommodation <select id="m-opt"></select></label>
            <label>Travellers <input type="number" id="m-people" min="1" max="10" value="1"></label>
            <div class="budget hidden-sch"><label>Hotel per night (£) <input type="number" id="m-hotel" min="0" value="70"></label>
              <label>Daily spending per person (£) <input type="number" id="m-daily" min="0" value="50"></label>
              <label>Flights total (£) <input type="number" id="m-flights" min="0" value="600"></label></div>
            <button class="primary" type="submit">Calculate</button>
          </form><div id="money-result"></div>`) +
        tool("t-letter", "✉️", "Cover letter & itinerary generator", "Ready-to-print cover letter and day-by-day itinerary for your visa file", `
          <form id="letter-form" autocomplete="off">
            <div class="grid two">
              <label>Full name (as in passport) <input id="l-name" maxlength="80"></label>
              <label>Passport number <span class="muted">(stays on your device)</span><input id="l-pp" maxlength="20"></label>
              <label>Nationality <select id="l-nat"></select></label>
              <label>Country you live in <select id="l-res"></select></label>
              <label>Your address <input id="l-addr" maxlength="160"></label>
              <label>Email and phone <input id="l-contact" maxlength="100"></label>
              <label>Job title <input id="l-job" maxlength="60"></label>
              <label>Employer / business / university <input id="l-emp" maxlength="80"></label>
              <label>Destination <select id="l-dest"></select></label>
              <label>Purpose <select id="l-purpose"><option>tourism</option><option>visiting family</option><option>visiting friends</option><option>business meetings</option><option>attending a wedding</option></select></label>
              <label>Who pays <select id="l-pay"><option value="me">I pay for the trip myself</option><option value="sponsor">A sponsor pays (family member / employer)</option></select></label>
              <label>Sponsor name & relationship <span class="muted">(if any)</span><input id="l-sponsor" maxlength="80"></label>
              <label>Start date <input type="date" id="l-start"></label>
              <label>Previous travel <span class="muted">(optional)</span><input id="l-prev" maxlength="160" placeholder="e.g. Dubai 2024, Singapore 2025"></label>
            </div>
            <h4 class="sub">Itinerary: cities in order</h4>
            <div id="l-cities"></div><button type="button" class="link-btn" id="l-addcity">+ Add a city</button>
            <button class="primary" type="submit">Create my letter and itinerary</button>
          </form><div id="letter-result"></div>`) +
        tool("t-schengen", "📅", "Schengen 90/180-day calculator", "See how many days you have left in the Schengen area", `
          <p class="small">Add your Schengen trips from the last 180 days, then the trip you're planning.</p>
          <form id="sch-form"><div id="sch-trips"></div><button type="button" class="link-btn" id="sch-add">+ Add a past trip</button>
          <h4 class="sub">Planned trip</h4><div class="grid two"><label>Entry <input type="date" id="sch-in" required></label><label>Exit <input type="date" id="sch-out" required></label></div>
          <button class="primary" type="submit">Check my days</button></form><div id="sch-result"></div>`) +
        tool("t-expiry", "⏰", "Passport & visa expiry reminders", "Get a calendar reminder before your documents run out", `
          <form id="exp-form"><div id="exp-list"></div><button type="button" class="link-btn" id="exp-add">+ Add a document</button>
          <button class="primary" type="submit">Check and create reminders</button></form><div id="exp-result"></div>
          <p class="muted small">Saved only on this device. Reminders go into your own calendar.</p>`) +
        tool("t-wait", "⌛", "Appointment & processing times", "Official tools that show current waits", `
          <ul class="links">${TR.wait_times.map((w) => `<li>${w.country === "SCHENGEN" ? "🇪🇺" : flag(w.country)} <a href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.name)}</a></li>`).join("")}</ul>
          <p class="muted small">We link to official tools instead of guessing, because waiting times change every week.</p>`);
      wireBudget(); wireReadiness(); wireMoney(); wireLetter(); wireSchengen(); wireExpiry();
    }

    let budgetStop;
    function wireBudget() {
      budgetStop = (v) => {
        const d = document.createElement("div"); d.className = "bud-row";
        const f = (cl, lbl, val) => `<label class="bf"><span class="m-lbl">${lbl}</span><input type="number" class="${cl}" min="0" value="${val}" aria-label="${lbl}"></label>`;
        d.innerHTML = `<select class="bs-c" aria-label="Country"></select>${f("bs-n", "Nights", 4)}${f("bs-h", "Hotel / night", 80)}${f("bs-f", "Food / person / day", 30)}${f("bs-t", "Transport / day", 15)}${f("bs-a", "Activities", 100)}<button type="button" class="remove" aria-label="Remove">×</button>`;
        fillSelect($(".bs-c", d), "Country…", v && v.c);
        if (v) { [["bs-n", "n"], ["bs-h", "h"], ["bs-f", "f"], ["bs-t", "t"], ["bs-a", "a"]].forEach(([cl, k]) => { if (v[k] != null) $("." + cl, d).value = v[k]; }); }
        $(".remove", d).addEventListener("click", () => d.remove());
        $("#b-stops").appendChild(d);
      };
      const ids = ["b-cur", "b-ppl", "b-rooms", "b-flights", "b-visa", "b-ins", "b-sim", "b-transfer", "b-shop", "b-other", "b-buf", "b-cur2", "b-rate"];
      const prev = local.get("budget", null);
      if (prev) { ids.forEach((k) => { if (prev[k] != null) $("#" + k).value = prev[k]; }); (prev.stops || []).forEach(budgetStop); }
      if (!$("#b-stops").children.length) { const s0 = saved(); budgetStop({ c: s0.destination }); }
      const curLabel = () => ($("#b-cur-l").textContent = $("#b-cur").value);
      $("#b-cur").addEventListener("change", curLabel); curLabel();
      $("#b-addstop").addEventListener("click", () => budgetStop());
      $("#bud-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const num = (id) => Math.max(0, +$("#" + id).value || 0);
        const cur = $("#b-cur").value, ppl = Math.max(1, num("b-ppl")), rooms = Math.max(1, num("b-rooms"));
        const stops = $$("#b-stops .bud-row").map((r) => ({ c: $(".bs-c", r).value, n: +$(".bs-n", r).value || 0, h: +$(".bs-h", r).value || 0, f: +$(".bs-f", r).value || 0, t: +$(".bs-t", r).value || 0, a: +$(".bs-a", r).value || 0 }));
        local.set("budget", { ...Object.fromEntries(ids.map((k) => [k, $("#" + k).value])), stops });
        const money = (n, c = cur) => { try { return new Intl.NumberFormat(c === "INR" ? "en-IN" : "en-GB", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n); } catch (er) { return `${c} ${Math.round(n)}`; } };
        const per = stops.map((s1) => ({ ...s1, stay: s1.h * s1.n * rooms, food: s1.f * s1.n * ppl, transport: s1.t * s1.n, acts: s1.a }));
        const cat = {
          "Accommodation": per.reduce((t, x) => t + x.stay, 0), "Food & drink": per.reduce((t, x) => t + x.food, 0),
          "Local transport": per.reduce((t, x) => t + x.transport, 0), "Activities": per.reduce((t, x) => t + x.acts, 0),
          "Flights & trains": num("b-flights"), "Visas & e-forms": num("b-visa"), "Travel insurance": num("b-ins"),
          "eSIM / phone": num("b-sim"), "Airport transfers": num("b-transfer"), "Shopping & gifts": num("b-shop"), "Other": num("b-other"),
        };
        const sub = Object.values(cat).reduce((t, x) => t + x, 0);
        const buf = sub * num("b-buf") / 100, total = sub + buf;
        const nights = stops.reduce((t, x) => t + x.n, 0), days = nights + 1;
        const rate = num("b-rate"), cur2 = $("#b-cur2").value;
        const conv = rate && cur2 && cur2 !== cur ? ` <span class="muted">≈ ${money(total * rate, cur2)}</span>` : "";
        const max = Math.max(...Object.values(cat), 1);
        $("#bud-result").innerHTML = `<div class="printable" id="bud-print"><div class="verdict v-ok"><div class="route">${ppl} traveller${ppl > 1 ? "s" : ""} · ${nights} nights · ${stops.filter((x) => x.c).map((x) => flag(x.c)).join(" ")}</div>
          <h2>${money(total)}${conv}</h2>
          <p class="small">${money(total / ppl)} per person · about ${money(total / days)} per day for the group · includes a ${num("b-buf")}% buffer (${money(buf)})</p></div>
          <h4 class="sub">By category</h4>
          <div class="bars">${Object.entries(cat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar-row"><span>${esc(k)}</span><div class="bar"><span style="width:${(v / max) * 100}%"></span></div><strong>${money(v)}</strong></div>`).join("")}</div>
          ${per.length ? `<h4 class="sub">By stop</h4><div class="scroll"><table class="tbl stack"><thead><tr><th>Stop</th><th>Nights</th><th>Stay</th><th>Food</th><th>Transport</th><th>Activities</th><th>Total</th></tr></thead><tbody>
            ${per.map((x) => `<tr><td data-l="Stop">${x.c ? `${flag(x.c)} ${esc(name(x.c))}` : "—"}</td><td data-l="Nights">${x.n}</td><td data-l="Stay">${money(x.stay)}</td><td data-l="Food">${money(x.food)}</td><td data-l="Transport">${money(x.transport)}</td><td data-l="Activities">${money(x.acts)}</td><td data-l="Total"><strong>${money(x.stay + x.food + x.transport + x.acts)}</strong></td></tr>`).join("")}</tbody></table></div>` : ""}
          <p>${copyBtn("bud-print")}</p></div>
          <p class="small">Applying for a visa? Your bank statements should comfortably cover this total. For Schengen trips, also check the official daily amounts in <a href="#tools" data-open-tool="t-money">How much money should I show?</a></p>`;
        const lnk = $("[data-open-tool]", $("#bud-result"));
        if (lnk) lnk.addEventListener("click", (ev) => { ev.preventDefault(); $("#t-money").open = true; $("#t-money").scrollIntoView({ behavior: "smooth" }); });
      });
    }

    function wireReadiness() {
      const form = $("#ready-form");
      const calc = (scroll) => {
        let got = 0, total = 0, answered = 0; const fixes = [];
        TR.readiness.forEach((q) => {
          const v = ($(`input[name="rq-${q.id}"]:checked`, form) || {}).value;
          if (!v) return;
          answered++;
          if (v === "unsure") { if (["funds", "job", "ties", "consistent"].includes(q.id)) fixes.push(q.fix); return; }
          total += q.w; if (v === "yes") got += q.w; else fixes.push(q.fix);
        });
        const out = $("#ready-result");
        if (!answered) { out.innerHTML = `<div class="warn">Tick an answer for each question to see your result.</div>`; return; }
        const left = TR.readiness.length - answered;
        if (!total) {
          out.innerHTML = `<div class="verdict v-mid"><h2>Not enough Yes/No answers yet</h2><p class="small">You answered "Not sure" to everything so far. Check these first:</p><ul class="checklist">${fixes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`;
        } else {
          const pct = Math.round((got / total) * 100);
          const band = pct >= 85 ? ["Strong file", "v-good"] : pct >= 60 ? ["Some gaps to fix", "v-mid"] : ["Needs work before applying", "v-bad"];
          out.innerHTML = `<div class="verdict ${band[1]}"><h2>${band[0]}</h2><div class="meter"><span style="width:${pct}%"></span></div>
            <p class="small">${pct}% of the points you answered${left ? ` · ${left} question${left > 1 ? "s" : ""} still unanswered` : ""}</p>
            ${fixes.length ? `<h4 class="sub">Fix these first</h4><ul class="checklist">${fixes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : `<p>Nice. Follow the official checklist for where you apply, and submit early.</p>`}</div>`;
        }
        if (scroll) out.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
      form.addEventListener("change", () => calc(false));
      form.addEventListener("submit", (e) => { e.preventDefault(); calc(true); });
    }

    function wireMoney() {
      const sync = () => {
        const f = TR.funds[$("#m-dest").value];
        const opt = $("#m-opt-wrap");
        $("#money-form .budget").classList.toggle("hidden", !!f);
        if (f && f.options) { opt.classList.remove("hidden"); $("#m-opt").innerHTML = f.options.map((o, i) => `<option value="${i}">${esc(o.label)}</option>`).join(""); }
        else opt.classList.add("hidden");
      };
      $("#m-dest").addEventListener("change", sync); sync();
      const money = (n, c) => { try { return new Intl.NumberFormat("en-GB", { style: "currency", currency: c, maximumFractionDigits: 2 }).format(n); } catch (e) { return `${c} ${n}`; } };
      $("#money-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const c = $("#m-dest").value, days = Math.max(1, +$("#m-days").value || 1), ppl = Math.max(1, +$("#m-people").value || 1);
        const f = TR.funds[c]; let html;
        if (f) {
          if (f.text) html = `<div class="near"><strong>${flag(c)} ${esc(name(c))}:</strong> ${esc(f.text)}</div>`;
          else {
            const per = f.options ? f.options[+$("#m-opt").value || 0].per_day : f.per_day;
            let amt = per * days + (f.fixed || 0); if (f.min) amt = Math.max(amt, f.min);
            html = `<div class="verdict v-ok"><div class="route">${flag(c)} ${esc(name(c))} · ${days} days · ${ppl} traveller${ppl > 1 ? "s" : ""}</div>
              <h2>${money(amt * ppl, f.cur)}</h2><p class="small">Official reference: ${money(per, f.cur)} per person per day${f.fixed ? ` + ${money(f.fixed, f.cur)}` : ""}${f.min ? `, minimum ${money(f.min, f.cur)}` : ""}. ${esc(f.note || "")}</p>
              <p class="small">This is the minimum border guards look for. For a visa, show a comfortable amount <em>above</em> this, plus your flights and hotel costs, in steady bank statements.</p>
              <div class="src">Source: <a href="${esc(TR.funds._source.url)}" target="_blank" rel="noopener">${esc(TR.funds._source.name)}</a></div></div>`;
          }
        } else {
          const hotel = +$("#m-hotel").value || 0, daily = +$("#m-daily").value || 0, flights = +$("#m-flights").value || 0;
          const cost = hotel * days + daily * days * ppl + flights;
          html = `<div class="verdict v-ok"><h2>About ${money(cost * 1.25, "GBP")}</h2><p class="small">Trip cost ≈ ${money(cost, "GBP")} (hotel ${money(hotel * days, "GBP")} + spending ${money(daily * days * ppl, "GBP")} + flights ${money(flights, "GBP")}), plus a 25% buffer.</p>
            <p class="small">Most non-Schengen countries don't publish a fixed amount. Show enough to clearly cover the trip, in steady statements for the last 3–6 months.</p></div>`;
        }
        $("#money-result").innerHTML = html;
      });
    }

    function wireLetter() {
      const s = saved();
      fillSelect($("#l-nat"), "Choose…", s.passport); fillSelect($("#l-res"), "Choose…", s.origin); fillSelect($("#l-dest"), "Choose…", s.destination);
      const cityRow = () => { const d = document.createElement("div"); d.className = "city-row"; d.innerHTML = `<input class="c-city" placeholder="City" maxlength="40"><input type="number" class="c-n" min="1" value="3" aria-label="Nights"><span class="muted small">nights</span><input class="c-hotel" placeholder="Hotel / address" maxlength="80"><button type="button" class="remove">×</button>`; $(".remove", d).addEventListener("click", () => d.remove()); $("#l-cities").appendChild(d); };
      cityRow(); cityRow();
      $("#l-addcity").addEventListener("click", cityRow);
      const saveKeys = ["l-name", "l-addr", "l-contact", "l-job", "l-emp", "l-prev"];
      const prev = local.get("letter", {}); saveKeys.forEach((k) => { if (prev[k]) $("#" + k).value = prev[k]; });
      $("#letter-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const v = (id) => $("#" + id).value.trim();
        local.set("letter", Object.fromEntries(saveKeys.map((k) => [k, v(k)])));
        const cities = $$("#l-cities .city-row").map((r) => ({ city: $(".c-city", r).value.trim(), n: +$(".c-n", r).value || 0, hotel: $(".c-hotel", r).value.trim() })).filter((c) => c.city);
        const nights = cities.reduce((t, c) => t + c.n, 0);
        const start = v("l-start") ? parseD(v("l-start")) : null;
        const end = start ? addDays(start, nights) : null;
        const dest = $("#l-dest").value, nat = $("#l-nat").value, res = $("#l-res").value;
        const nm = v("l-name") || "[Your full name]";
        const dates = start ? `from ${fmt(start)} to ${fmt(end)} (${nights} nights)` : `for ${nights || "[number of]"} nights`;
        const pay = $("#l-pay").value === "me" ? "I will pay for the whole trip myself. My bank statements for the last six months are enclosed." : `The trip is sponsored by ${v("l-sponsor") || "[sponsor name and relationship]"}. Their sponsorship letter, ID and bank statements are enclosed, along with my own statements.`;
        const purp = $("#l-purpose").value;
        const purposeTxt = {
          "tourism": `The purpose of my visit is tourism. I wish to experience the culture, history and landmarks of ${dest ? nameIn(dest) : "[country]"}${cities.length ? `, visiting ${cities.map((c) => c.city).join(", ")}` : ""}, in accordance with the itinerary enclosed.`,
          "visiting family": `The purpose of my visit is to spend time with members of my family who live in ${dest ? nameIn(dest) : "[country]"}. Their letter of invitation and proof of their status are enclosed.`,
          "visiting friends": `The purpose of my visit is to visit friends who live in ${dest ? nameIn(dest) : "[country]"}. Their letter of invitation and proof of their status are enclosed.`,
          "business meetings": `The purpose of my visit is to attend business meetings on behalf of my employer. The letter from my employer and the invitation from the host company are enclosed. I will not undertake any paid work during my stay.`,
          "attending a wedding": `The purpose of my visit is to attend a family wedding. The invitation card and a letter from my host are enclosed.`,
        }[purp];
        const res2 = res && res !== nat ? ` and lawfully resident in ${nameIn(res)}` : "";
        const blocks = [
          [esc(nm), esc(v("l-addr") || "[Your address]"), esc(v("l-contact") || "[Email · phone]")].join("<br>"),
          esc(fmt(new Date())),
          `The Visa Officer<br>${dest ? `Embassy / Consulate of ${esc(name(dest))}` : "[Embassy or consulate]"}`,
          `<strong>Subject: Application for a short-stay visa: ${esc(nm)}${v("l-pp") ? `, passport number ${esc(v("l-pp"))}` : ""}</strong>`,
          "Dear Sir or Madam,",
          esc(`I am writing to respectfully apply for a short-stay visa to visit ${dest ? nameIn(dest) : "[country]"} ${dates}.`),
          esc(purposeTxt),
          esc(`I am a national of ${nat ? name(nat) : "[nationality]"}${res2}. I am employed as ${v("l-job") ? (/^[aeiou]/i.test(v("l-job")) ? "an " : "a ") + v("l-job") : "[job title]"} with ${v("l-emp") || "[employer]"}, and my employer has approved my leave for the period of travel, as confirmed in the enclosed letter.`),
          esc($("#l-pay").value === "me" ? "I will fund the entire trip myself. My bank statements for the past six months, which demonstrate sufficient funds for the visit, are enclosed." : `The visit will be sponsored by ${v("l-sponsor") || "[sponsor name and relationship]"}, whose letter of sponsorship, identity documents and bank statements are enclosed together with my own statements.`),
          v("l-prev") ? esc(`I have travelled internationally before and have always complied with the conditions of my visas and returned on time, including visits to ${v("l-prev")}.`) : "",
          esc(`I have strong commitments that require my return${res ? ` to ${nameIn(res)}` : ""}, including my employment and family responsibilities. I will leave ${dest ? nameIn(dest) : "the country"}${end ? ` on ${fmt(end)}` : " at the end of my visit"}, as shown in my return flight booking, and I will fully respect the conditions of the visa.`),
          `Please find enclosed:<ol class="encl">${["Passport and copies of previous visas", "Completed application form and photographs", "Bank statements (last six months)", "Employer's letter confirming approved leave", "Return flight and accommodation bookings", "Travel medical insurance", ...(res && res !== nat ? ["Residence permit"] : [])].map((e) => `<li>${esc(e)}</li>`).join("")}</ol>`,
          "I would be grateful for your favourable consideration of my application. Please do not hesitate to contact me should you require any further information.",
          "Yours faithfully,",
          `<br>______________________<br>${esc(nm)}`,
        ].filter(Boolean);
        let rows = "", d = start, day = 1;
        cities.forEach((c) => { for (let i = 0; i < c.n; i++) { rows += `<tr><td>Day ${day}</td><td>${d ? fmt(d) : "—"}</td><td>${esc(c.city)}</td><td>${esc(c.hotel || "—")}</td></tr>`; day++; if (d) d = addDays(d, 1); } });
        if (d) rows += `<tr><td>Day ${day}</td><td>${fmt(d)}</td><td colspan="2">Return flight home</td></tr>`;
        $("#letter-result").innerHTML = `<div class="printable"><h4 class="sub">Cover letter</h4><div class="letter" id="letter-text">${blocks.map((b2) => `<p>${b2}</p>`).join("")}</div>
          <p>${copyBtn("letter-text")}</p>
          <h4 class="sub">Day-by-day itinerary</h4><div id="itin-text" class="scroll"><table class="tbl"><thead><tr><th>Day</th><th>Date</th><th>City</th><th>Stay</th></tr></thead><tbody>${rows || `<tr><td colspan="4">Add cities above.</td></tr>`}</tbody></table></div>
          <p>${copyBtn("itin-text")}</p></div>
          <p class="muted small">Edit anything that isn't true for you. Every statement must match your documents.</p>`;
      });
    }

    function wireSchengen() {
      const trip = () => { const d = document.createElement("div"); d.className = "grid two sch-trip"; d.innerHTML = `<label>Entered <input type="date" class="s-in"></label><label>Left <input type="date" class="s-out"></label>`; $("#sch-trips").appendChild(d); };
      trip(); $("#sch-add").addEventListener("click", trip);
      $("#sch-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const days = new Set();
        const addRange = (a, b) => { for (let d = parseD(a); d <= parseD(b); d = addDays(d, 1)) days.add(d.getTime()); };
        $$("#sch-trips .sch-trip").forEach((r) => { const a = $(".s-in", r).value, b = $(".s-out", r).value; if (a && b && a <= b) addRange(a, b); });
        const pin = $("#sch-in").value, pout = $("#sch-out").value;
        if (!pin || !pout || pin > pout) { $("#sch-result").innerHTML = `<div class="warn">Enter a valid planned entry and exit date.</div>`; return; }
        const count = (d) => { let n = 0; for (let i = 0; i < 180; i++) if (days.has(addDays(d, -i).getTime())) n++; return n; };
        const all = new Set(days); let firstOver = null;
        for (let d = parseD(pin); d <= parseD(pout); d = addDays(d, 1)) { all.add(d.getTime()); }
        const cnt2 = (d) => { let n = 0; for (let i = 0; i < 180; i++) if (all.has(addDays(d, -i).getTime())) n++; return n; };
        for (let d = parseD(pin); d <= parseD(pout); d = addDays(d, 1)) { if (cnt2(d) > 90) { firstOver = d; break; } }
        let maxStay = 0; const tmp = new Set(days);
        for (let d = parseD(pin); maxStay < 90; d = addDays(d, 1)) { tmp.add(d.getTime()); let n = 0; for (let i = 0; i < 180; i++) if (tmp.has(addDays(d, -i).getTime())) n++; if (n > 90) break; maxStay++; }
        const used = count(addDays(parseD(pin), -1));
        $("#sch-result").innerHTML = firstOver
          ? `<div class="verdict v-bad"><h2>Too long by your plan</h2><p>On ${fmt(firstOver)} you'd pass 90 days in the last 180. Leave by ${fmt(addDays(firstOver, -1))} at the latest.</p><p class="small">Starting ${fmt(parseD(pin))}, you can stay up to <strong>${maxStay} days</strong>.</p></div>`
          : `<div class="verdict v-good"><h2>You're within the limit</h2><p class="small">Days used in the 180 days before your entry: <strong>${used}</strong>. Starting ${fmt(parseD(pin))}, you could stay up to <strong>${maxStay} days</strong> in a row.</p></div>`;
      });
    }

    function wireExpiry() {
      const row = (v) => { const d = document.createElement("div"); d.className = "exp-row"; d.innerHTML = `<select class="e-type"><option>Passport</option><option>Residence permit / BRP / eVisa</option><option>Visa</option><option>Other document</option></select><input class="e-label" placeholder="Whose? e.g. Mum's passport" maxlength="40"><input type="date" class="e-date"><button type="button" class="remove">×</button>`; if (v) { $(".e-type", d).value = v.type; $(".e-label", d).value = v.label || ""; $(".e-date", d).value = v.date || ""; } $(".remove", d).addEventListener("click", () => d.remove()); $("#exp-list").appendChild(d); };
      const savedE = local.get("expiry", []); (savedE.length ? savedE : [null]).forEach(row);
      $("#exp-add").addEventListener("click", () => row());
      $("#exp-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const items = $$("#exp-list .exp-row").map((r) => ({ type: $(".e-type", r).value, label: $(".e-label", r).value.trim(), date: $(".e-date", r).value })).filter((x) => x.date);
        local.set("expiry", items);
        const now = parseD(todayStr());
        const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
        const cards = items.map((x) => {
          const exp = parseD(x.date), months = (exp - now) / (86400000 * 30.44);
          const lead = x.type === "Passport" ? 9 : 3;
          let remind = addDays(exp, -Math.round(lead * 30.44));
          if (remind < now) remind = now;
          const title = `Renew ${x.label || x.type} (expires ${fmt(exp)})`;
          const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${ymd(remind)}/${ymd(addDays(remind, 1))}&details=${encodeURIComponent("Reminder from Entry Check. Many countries need 6+ months of passport validity.")}`;
          const st = months < 0 ? ["Expired", "v-bad"] : months < 6 ? ["Under 6 months left: many countries will refuse entry", "v-bad"] : months < 9 ? ["Renew soon", "v-mid"] : ["OK for now", "v-good"];
          return { x, exp, remind, title, gcal, st, months };
        });
        const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Entry Check//EN", ...cards.flatMap((c, i) => ["BEGIN:VEVENT", `UID:entrycheck-${i}-${ymd(c.exp)}`, `DTSTAMP:${ymd(now)}T000000Z`, `DTSTART;VALUE=DATE:${ymd(c.remind)}`, `SUMMARY:${c.title}`, "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
        const icsUrl = "data:text/calendar;charset=utf-8," + encodeURIComponent(ics);
        $("#exp-result").innerHTML = cards.map((c) => `<div class="alt"><div class="alt-head"><span>${esc(c.x.label || c.x.type)}: expires ${fmt(c.exp)}</span><span class="pill ${c.st[1]}">${esc(c.st[0])}</span></div>
          <p class="small">${c.months >= 0 ? `${Math.floor(c.months)} months left. ` : ""}${c.remind.getTime() === now.getTime() ? "Start renewing now." : `Suggested reminder: ${fmt(c.remind)}.`} <a href="${esc(c.gcal)}" target="_blank" rel="noopener">Add to Google Calendar</a></p></div>`).join("") +
          (cards.length ? `<p class="small"><a href="${icsUrl}" download="entry-check-reminders.ics">Download all reminders (.ics, for Apple/Outlook calendars)</a></p>` : "");
      });
    }

    // =====================================================================
    // GUIDES
    // =====================================================================
    function infoFor(c) { return TR.info[c] || (GROUPS.SCHENGEN.includes(c) ? TR.info.SCHENGEN : null); }
    function cashFor(c) { if (TR.cash[c]) return TR.cash[c]; if (GROUPS.EU.includes(c)) return TR.cash.EU; return null; }
    function embassyFor(p) {
      const e = TR.embassy[p];
      if (e) return `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.name)}</a> · <a href="${esc(e.guide)}" target="_blank" rel="noopener">What to do if you lose your passport</a>`;
      return `Look up the embassy of ${esc(name(p))} in your destination: <a href="https://en.wikipedia.org/w/index.php?search=${encodeURIComponent("List of diplomatic missions of " + name(p))}" target="_blank" rel="noopener">list of ${esc(name(p))} embassies</a>.`;
    }
    function renderGuidesPanel() {
      const s = saved();
      $("#panel-guides").innerHTML = `<h2 class="page-title" data-i18n="guides.title">Guides</h2>` +
        tool("g-arrival", "🧳", "Arrival-day checklist", "Forms, plugs, emergency numbers, cash rules and your embassy on one printable page", `
          <form id="arr-form" class="grid two"><label>Destination <select id="arr-dest" required></select></label><label>Your passport <select id="arr-pass" required></select></label>
          <label>Flying from <select id="arr-origin"></select></label><div></div><button class="primary" type="submit">Make my checklist</button></form><div id="arr-result"></div>`, true) +
        tool("g-family", "👨‍👩‍👧", "Inviting family or friends to visit you", "Any country you live in, any visitor's passport: visa steps, documents and an invitation letter", familyGuide()) +
        tool("g-students", "🎓", "International students abroad", "Where your student visa can take you, and what to watch out for", studentsGuide()) +
        tool("g-lost", "🆘", "Lost passport abroad & embassy finder", "What to do, step by step, and who to call", `
          <ol class="steps"><li>Report the loss to the local police and get a written report.</li><li>Contact your country's embassy or consulate (links below). Tell them your travel dates.</li><li>Apply for an emergency travel document (often called an Emergency Certificate).</li><li>If you live abroad (e.g. UK residents), also report your lost residence card or update your eVisa account after you return.</li><li>Tell your airline and travel insurer.</li></ol>
          <label>Your passport <select id="lost-pass"></select></label><div id="lost-result" class="near"></div>
          <p class="muted small">Tip: keep photos of your passport, visas and residence card in a secure cloud folder, and carry 2 spare passport photos.</p>`) +
        tool("g-cash", "💵", "Cash & currency rules", "How much cash you can carry before you must declare it", `
          <div class="scroll"><table class="tbl stack"><thead><tr><th>Where</th><th>Rule</th></tr></thead><tbody>
          ${[["GB", "🇬🇧 United Kingdom"], ["IN", "🇮🇳 India"], ["EU", "🇪🇺 European Union"], ["US", "🇺🇸 United States"]].map(([k, l]) => `<tr><td data-l="Where">${l}</td><td data-l="Rule">${esc(TR.cash[k].text)} <a href="${esc(TR.cash[k].url)}" target="_blank" rel="noopener">Official source</a></td></tr>`).join("")}
          </tbody></table></div><p class="small">${esc(TR.cash.default)}</p>
          <p class="muted small">Declaring cash is not a tax: it's a legal record. Not declaring can mean your cash is seized.</p>`);
      fillSelect($("#arr-dest"), "Where are you going?", s.destination); fillSelect($("#arr-pass"), "Choose passport…", s.passport); fillSelect($("#arr-origin"), "Choose country…", s.origin);
      fillSelect($("#lost-pass"), "Choose passport…", s.passport);
      const lost = () => { const p = $("#lost-pass").value; $("#lost-result").innerHTML = p ? embassyFor(p) : "Choose your passport to see your embassy links."; };
      $("#lost-pass").addEventListener("change", lost); lost();
      $("#arr-form").addEventListener("submit", (e) => { e.preventDefault(); arrival(); });
      wireFamily(); wireStudents();
    }

    function arrival() {
      const dest = $("#arr-dest").value, p = $("#arr-pass").value, origin = $("#arr-origin").value;
      const docs = saved().docs || [];
      const ev = evaluate(p, dest, docs, null);
      const st = p === dest ? "SELF" : finalStatus(ev);
      const fs = formsFor(dest, p, st, docs);
      const inf = infoFor(dest), cash = cashFor(dest), out = origin ? cashFor(origin) : null;
      const items = [
        `<strong>Entry:</strong> ${badge(st, ev.top && ev.top.rule.result_label)} ${ev.top ? `(with your ${esc(name(ev.top.match.doc.country))} ${KIND_TEXT[ev.top.match.doc.kind]}: carry it!)` : ""}`,
        ...fs.map((f) => `<strong>${esc(f.name)}</strong>${f.required ? " (required)" : ""}: ${esc(f.when)}. <a href="${esc(f.url)}" target="_blank" rel="noopener">Official site</a>`),
        "Passport valid 6+ months, printed visa/eVisa, return ticket, hotel booking and insurance in your hand luggage",
        inf ? `<strong>Plug type:</strong> ${esc(inf[0])}. Pack an adapter` : "Check the plug type and pack an adapter",
        inf ? `<strong>Emergency number:</strong> ${esc(inf[1])}` : "Save the local emergency number",
        cash ? `<strong>Cash into ${esc(name(dest))}:</strong> ${esc(cash.text)}` : `<strong>Cash:</strong> ${esc(TR.cash.default)}`,
        out && origin !== dest ? `<strong>Cash leaving ${esc(name(origin))}:</strong> ${esc(out.text)}` : null,
        "Mobile data: buy an eSIM or local SIM before you land, or check your roaming plan",
        "Card + some local cash; tell your bank you're travelling",
        `<strong>Your embassy if things go wrong:</strong> ${embassyFor(p)}`,
      ].filter(Boolean);
      $("#arr-result").innerHTML = `<div class="printable card"><h3 class="section">${flag(dest)} Arrival checklist: ${esc(name(dest))}</h3><ul class="checklist">${items.map((i) => `<li>${i}</li>`).join("")}</ul>
        <p>${copyBtn("arr-result")}</p><p class="muted small">Plug types and emergency numbers are general information. Confirm locally.</p></div>`;
    }

    // Country-specific notes for hosts. Only facts we have checked; everything else uses the general guide.
    const HOST_NOTES = {
      GB: { visa: "UK Standard Visitor visa: £135 for up to 6 months. Frequent visitors can get 2, 5 or 10-year visas (£506 / £903 / £1,128), still up to 6 months per visit. Apply online, then attend a visa centre; earliest 3 months before travel.",
        host: ["Copy of your passport and proof of UK status (eVisa share code, BRP or ILR proof)", "Proof of address: tenancy agreement or council tax bill"],
        link: ["Official supporting documents guide (GOV.UK)", "https://www.gov.uk/government/publications/visitor-visa-guide-to-supporting-documents"] },
      US: { visa: "The US says a letter of invitation or Affidavit of Support is not needed for a visitor visa. Applicants must show their own ties to home. A letter from you can still help explain the visit.",
        link: ["US visitor visa (official)", "https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html"] },
      CA: { visa: "A letter of invitation from you is commonly included with a Canada visitor visa application. Say who you are, your status in Canada, and the visit plan.",
        link: ["Canada visitor visa (official)", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html"] },
      FR: { visa: "If your visitor stays at your home, France usually asks for an 'attestation d'accueil' (hosting certificate) that you request from your local town hall (mairie) before they apply." },
      DE: { visa: "Germany may ask for a formal obligation letter ('Verpflichtungserklärung') from you, issued by your local foreigners' authority, if you are paying for the visit." },
    };

    // ---------- Formal letters ----------
    const RELS = [
      ["wife", "Wife", "she"], ["husband", "Husband", "he"], ["parents", "Parents", "they"], ["mother", "Mother", "she"], ["father", "Father", "he"],
      ["son", "Son", "he"], ["daughter", "Daughter", "she"], ["children", "Children", "they"], ["mother-in-law", "Mother-in-law", "she"],
      ["father-in-law", "Father-in-law", "he"], ["parents-in-law", "Parents-in-law", "they"], ["sister", "Sister", "she"], ["brother", "Brother", "he"],
      ["sister-in-law", "Sister-in-law", "she"], ["brother-in-law", "Brother-in-law", "he"], ["grandmother", "Grandmother", "she"],
      ["grandfather", "Grandfather", "he"], ["grandparents", "Grandparents", "they"], ["granddaughter", "Granddaughter", "she"], ["grandson", "Grandson", "he"],
      ["fiancée", "Fiancée", "she"], ["fiancé", "Fiancé", "he"], ["partner", "Partner", "they"], ["aunt", "Aunt", "she"], ["uncle", "Uncle", "he"],
      ["niece", "Niece", "she"], ["nephew", "Nephew", "he"], ["cousin", "Cousin", "they"], ["friend", "Friend", "they"], ["friends", "Friends", "they"],
      ["relatives", "Relatives", "they"],
    ].map(([v, label, pr]) => ({ v, label, pr, plural: ["parents", "children", "parents-in-law", "grandparents", "friends", "relatives"].includes(v) }));
    const PRON = { she: { sub: "she", obj: "her", poss: "her", be: "is", have: "has" }, he: { sub: "he", obj: "him", poss: "his", be: "is", have: "has" }, they: { sub: "they", obj: "them", poss: "their", be: "are", have: "have" } };
    const PURPOSES = [
      { v: "family", label: "Family visit / reunion", fields: ["last", "places"] },
      { v: "wedding", label: "Attending a wedding", fields: ["event", "edate"] },
      { v: "baby", label: "Support after a new baby", fields: ["edate"] },
      { v: "graduation", label: "Graduation ceremony", fields: ["event", "edate"] },
      { v: "festival", label: "Festival or religious celebration", fields: ["event", "edate"] },
      { v: "holiday", label: "Holiday and sightseeing together", fields: ["places", "last"] },
      { v: "milestone", label: "Birthday, anniversary or family milestone", fields: ["event", "edate"] },
      { v: "other", label: "Other (describe)", fields: ["other"] },
    ];
    const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    function officerFor(host) {
      if (host === "GB") return ["The Entry Clearance Officer", "UK Visas and Immigration"];
      if (host === "US") return ["The Consular Officer", "Visa Section, Embassy of the United States of America"];
      if (host === "CA") return ["The Visa Officer", "Immigration, Refugees and Citizenship Canada"];
      if (host === "AU") return ["The Case Officer", "Department of Home Affairs, Australia"];
      if (host === "NZ") return ["The Immigration Officer", "Immigration New Zealand"];
      if (GROUPS.SCHENGEN.includes(host)) return ["The Visa Section", `Embassy / Consulate General of ${nameIn(host)}`];
      return ["The Visa Officer", `Embassy / Consulate of ${nameIn(host)}`];
    }
    function buildInvitation({ host, guest, v, rel, purpose }) {
      const P = PRON[rel.pr], H = nameIn(host), G = nameIn(guest);
      const names = v("i-guests") || "[visitor's full name]";
      const relTxt = `my ${rel.v}`;
      const from = v("i-from") ? fmt(parseD(v("i-from"))) : "[arrival date]", to = v("i-to") ? fmt(parseD(v("i-to"))) : "[departure date]";
      const days = v("i-from") && v("i-to") ? Math.round((parseD(v("i-to")) - parseD(v("i-from"))) / 86400000) + 1 : null;
      const ev = v("i-event"), edate = v("i-edate") ? fmt(parseD(v("i-edate"))) : "", last = v("i-last"), places = v("i-places");
      const statusTxt = { citizen: `a citizen of ${H}`, pr: `a permanent resident of ${H}`, work: `lawfully resident in ${H} on a work visa`, spouse: `lawfully resident in ${H} on a spouse/partner visa`, student: `lawfully resident in ${H} as a student`, other: `lawfully resident in ${H}` }[v("i-status")];
      const valid = v("i-valid") && v("i-status") !== "citizen" ? `, with permission to remain valid until ${fmt(parseD(v("i-valid")))}` : "";
      const natTxt = rel.plural ? `nationals of ${G}` : `a national of ${G}`;
      const pp = v("i-pp") ? ` (passport ${rel.plural ? "numbers" : "number"} ${v("i-pp")})` : "";
      const purposePara = {
        family: `The purpose of this visit is purely familial. ${last ? `We have not seen each other in person since ${last}, and` : "Living in different countries means we are able to meet only rarely, and"} this visit will allow us to spend valuable time together as a family. We intend to spend most of the visit at my home${places ? `, with short trips to ${places}` : ", with occasional day trips to places of interest"}.`,
        wedding: `The principal purpose of this visit is to attend ${ev || "[the wedding]"}${edate ? `, which will take place on ${edate}` : ""}. As ${relTxt}, ${P.poss} presence at this important family occasion is deeply significant to us, and the travel dates have been planned around the ceremony.`,
        baby: `My family and I are expecting the arrival of a baby${edate ? ` on or around ${edate}` : ""}. In keeping with our family tradition, I have invited ${relTxt} to be with us during this time and to offer support in the first weeks after the birth. ${cap(P.poss)} stay will be strictly limited to the period stated above.`,
        graduation: `${ev ? cap(ev) : "My graduation ceremony"} will take place${edate ? ` on ${edate}` : " during this period"}. ${cap(relTxt)} ${P.have} supported me throughout my studies, and it would mean a great deal to me for ${P.obj} to attend this milestone in person.`,
        festival: `We wish to celebrate ${ev || "[the festival]"} together as a family${edate ? ` on ${edate}` : ""}. Festivals are an important part of our family and cultural life, and this visit will allow us to observe the occasion together for the first time since I moved to ${H}.`,
        holiday: `I would like to welcome ${relTxt} to ${H} and show ${P.obj} the country where I now live. ${last ? `We last met in person in ${last}. ` : ""}We plan to spend part of the visit at my home and to travel together to ${places || "[places of interest]"}.`,
        milestone: `The purpose of this visit is to celebrate ${ev || "[the occasion]"}${edate ? ` on ${edate}` : ""} together as a family. It is an occasion of great personal importance to us, and ${P.poss} presence would make it complete.`,
        other: v("i-other") || "[Describe the purpose of the visit clearly and specifically.]",
      }[purpose.v];
      const job = v("i-job"), emp = v("i-emp");
      const hostPara = `I am ${statusTxt}${valid}${v("i-since") ? `, and I have lived in ${H} since ${v("i-since")}` : ""}. ${job ? `I am employed as ${/^[aeiou]/i.test(job) ? "an" : "a"} ${job}${emp ? ` with ${emp}` : ""}` : "[Describe your occupation]"}, and I am in a stable position to host ${relTxt} during this visit.`;
      const pay = v("i-pay");
      const fundPara = pay === "host"
        ? `I undertake to bear all expenses of the visit, including return airfare, accommodation, meals, local travel and travel medical insurance. ${cap(P.sub)} will stay with me at my home throughout the visit, where suitable accommodation is available. Evidence of my income and savings is enclosed.`
        : pay === "guest"
          ? `${cap(relTxt)} will meet the costs of ${P.poss} travel from ${P.poss} own funds, as shown in the financial documents submitted with ${P.poss} application. I will provide accommodation at my home free of charge and will support ${P.obj} throughout the visit as required.`
          : `${cap(relTxt)} and I will share the costs of this visit. ${cap(P.sub)} will cover ${P.poss} airfare, and I will provide accommodation at my home, meals and local travel. Evidence of my financial means is enclosed.`;
      const ties = v("i-ties") || `${P.poss} home and family responsibilities`;
      const returnPara = `I can confirm that ${relTxt} ${P.be} visiting solely for the purpose stated above. ${cap(P.sub)} will not undertake any employment or seek recourse to public funds, will comply fully with the conditions of ${P.poss} visa, and will return to ${G} on or before ${to}, where ${P.sub} ${P.have} firm commitments, including ${ties}.`;
      const encl = ["A copy of my passport", `Proof of my status in ${H}`, "Proof of my address", ...(pay !== "guest" ? ["My recent bank statements and payslips"] : []), ...(rel.v === "friend" || rel.v === "friends" ? [] : ["Evidence of our relationship"]), ...(purpose.v === "wedding" || purpose.v === "graduation" ? ["Evidence of the event (e.g. invitation card or university letter)"] : [])];
      const [o1, o2] = officerFor(host);
      const contact = [v("i-phone"), v("i-email")].filter(Boolean).join(" · ");
      const blocks = [
        [esc(v("i-host") || "[Your full name]"), esc(v("i-addr") || `[Your address in ${H}]`), contact ? esc(contact) : "[Phone · email]"].join("<br>"),
        esc(fmt(new Date())),
        [esc(o1), esc(o2)].join("<br>"),
        `<strong>Subject: Letter of invitation${pay !== "guest" ? " and undertaking of financial support" : ""}: ${esc(names)}${esc(pp)}</strong>`,
        "Dear Sir or Madam,",
        esc(`I, ${v("i-host") || "[your full name]"}, respectfully write to extend a formal invitation to ${relTxt}, ${names}, ${natTxt}${pp}, to visit me in ${H} from ${from} to ${to}${days ? `, a period of ${days} days` : ""}.`),
        esc(purposePara), esc(hostPara), esc(fundPara), esc(returnPara),
        `Please find enclosed the following supporting documents:<ol class="encl">${encl.map((e) => `<li>${esc(e)}</li>`).join("")}</ol>`,
        esc(`I respectfully request that you give favourable consideration to this application. Should you require any further information, please do not hesitate to contact me${contact ? ` on ${contact}` : ""}.`),
        "Yours faithfully,",
        `<br>______________________<br>${esc(v("i-host") || "[Your full name]")}`,
      ];
      return blocks.map((b) => `<p>${b}</p>`).join("");
    }

    function familyGuide() {
      return `<p>Live abroad and want family or friends to visit? Choose where you live and your visitor's passport. We'll show whether they need a visa, how to apply, what documents <em>both of you</em> need, and write the invitation letter.</p>
        <form id="fam-guide" class="grid two" autocomplete="off">
          <label>Country you live in (the host) <select id="fg-host" required></select></label>
          <label>Visitor's passport <select id="fg-guest" required></select></label>
          <button class="primary" type="submit">Show me the steps</button></form>
        <div id="fg-result"></div>`;
    }
    function wireFamily() {
      const s = saved();
      const homeGuess = (s.docs || []).find((d) => d.kind !== "visa");
      fillSelect($("#fg-host"), "Choose country…", (homeGuess && homeGuess.country) || s.origin);
      fillSelect($("#fg-guest"), "Choose passport…", s.passport);
      $("#fam-guide").addEventListener("submit", (e) => {
        e.preventDefault();
        const host = $("#fg-host").value, guest = $("#fg-guest").value;
        const out = $("#fg-result");
        if (host === guest) { out.innerHTML = `<div class="verdict v-good"><h2>No visa needed</h2><p>Your visitor is a citizen of ${esc(name(host))}.</p></div>`; return; }
        const ev = evaluate(guest, host, [], null);
        const st = finalStatus(ev);
        const n = HOST_NOTES[host] || (GROUPS.SCHENGEN.includes(host) ? { visa: "Schengen country: your visitor applies at the embassy or visa centre of " + name(host) + " in the country where they live. If they'll visit several Schengen countries, they apply to the one where they'll stay longest." } : null);
        const fs = formsFor(host, guest, st, []);
        const hostDocs = [
          "Invitation letter (create it below), signed",
          `Copy of your passport and proof of your status in ${name(host)} (citizenship, residence permit or visa)`,
          "Proof of your address (rental agreement, utility or council bill)",
          "If you're paying: your recent bank statements and payslips",
          "Proof of relationship (e.g. birth or marriage certificate) for family visits",
          ...((n && n.host) || []),
        ];
        out.innerHTML = `<div class="verdict ${tone(st)}"><div class="route">${flag(guest)} ${esc(name(guest))} passport → ${flag(host)} ${esc(name(host))}</div>
            <h2>${esc(statusText(st))}</h2>${typeof st === "number" ? `<div class="stay">Up to ${st} days</div>` : ""}
            ${n && n.visa && !isEasy(st) ? `<p>${esc(n.visa)}</p>` : ""}
            ${n && n.link && !isEasy(st) ? `<p class="small"><a href="${esc(n.link[1])}" target="_blank" rel="noopener">${esc(n.link[0])}</a></p>` : ""}
            ${!ev.correction && !ev.top ? `<p class="muted small">Based on general data. Confirm on the official immigration website of ${esc(name(host))}.</p>` : ""}</div>
          ${isEasy(st) && fs.length ? `<div class="near"><strong>No visa, but before travelling:</strong> ${fs.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.name)}</a>`).join(", ")}</div>` : ""}
          <div class="card apply-card">${EC.renderApply(host, st, null, [], guest)}</div>
          <div class="card"><h4 class="sub">What you (the host) should give them</h4><ul class="checklist">${hostDocs.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
            <p class="muted small">If your visitor lives in a different country from their passport, they usually apply where they live.</p></div>
          <div class="card"><h4 class="sub">Formal invitation letter</h4>
          <p class="small muted">Fill in what's true for you. Optional fields make the letter stronger. Everything stays on your device.</p>
          <form id="inv-form" autocomplete="off">
            <div class="grid two">
              <label>Your full name <input id="i-host" maxlength="60"></label>
              <label>Your address in ${esc(name(host))} <input id="i-addr" maxlength="160"></label>
              <label>Your phone <input id="i-phone" maxlength="30"></label><label>Your email <input id="i-email" maxlength="60"></label>
              <label>Your status in ${esc(name(host))} <select id="i-status"><option value="citizen">Citizen</option><option value="pr">Permanent resident (e.g. ILR, PR, Green Card)</option><option value="work">Work visa / permit</option><option value="spouse">Spouse / partner visa</option><option value="student">Student visa</option><option value="other">Other lawful residence</option></select></label>
              <label>Status valid until <span class="muted">(optional)</span><input type="date" id="i-valid"></label>
              <label>Living in ${esc(name(host))} since (year) <span class="muted">(optional)</span><input id="i-since" maxlength="4" inputmode="numeric"></label>
              <label>Your job title <input id="i-job" maxlength="60"></label>
              <label>Employer / university <input id="i-emp" maxlength="80"></label>
              <label>Relationship to you <select id="i-rel">${RELS.map((r) => `<option value="${r.v}">${esc(r.label)}</option>`).join("")}</select></label>
              <label>Visitor's full name(s) <input id="i-guests" maxlength="120" placeholder="e.g. Mrs Asha Patel"></label>
              <label>Their passport number(s) <span class="muted">(optional)</span><input id="i-pp" maxlength="60"></label>
              <label>Purpose of the visit <select id="i-purpose">${PURPOSES.map((x) => `<option value="${x.v}">${esc(x.label)}</option>`).join("")}</select></label>
              <label id="i-event-wrap">Event name <span class="muted">(e.g. "my brother's wedding", "Diwali")</span><input id="i-event" maxlength="80"></label>
              <label id="i-edate-wrap">Event date <input type="date" id="i-edate"></label>
              <label id="i-last-wrap">Last time you met in person <span class="muted">(optional, e.g. "2023")</span><input id="i-last" maxlength="30"></label>
              <label id="i-places-wrap">Places you plan to visit together <span class="muted">(optional)</span><input id="i-places" maxlength="100"></label>
              <label id="i-other-wrap" class="hidden">Describe the purpose <input id="i-other" maxlength="200"></label>
              <label>Arrival date <input type="date" id="i-from"></label><label>Departure date <input type="date" id="i-to"></label>
              <label>Who pays <select id="i-pay"><option value="host">I will pay for everything</option><option value="guest">They pay; I provide accommodation</option><option value="shared">We share the costs</option></select></label>
              <label>Their commitments at home <span class="muted">(why they'll return)</span><input id="i-ties" maxlength="160" placeholder="e.g. their own home, his pension, the family business"></label>
            </div>
            <button class="primary" type="submit">Create my formal letter</button></form><div id="inv-result"></div></div>`;
        const syncPurpose = () => {
          const pv = $("#i-purpose").value, P = PURPOSES.find((x) => x.v === pv);
          ["event", "edate", "last", "places", "other"].forEach((k) => $(`#i-${k}-wrap`).classList.toggle("hidden", !P.fields.includes(k)));
        };
        $("#i-purpose").addEventListener("change", syncPurpose); syncPurpose();
        const keep = ["i-host", "i-addr", "i-phone", "i-email", "i-since", "i-job", "i-emp", "i-status"];
        const prevInv = local.get("invite", {}); keep.forEach((k) => { if (prevInv[k]) $("#" + k).value = prevInv[k]; });
        $("#inv-form").addEventListener("submit", (ev2) => {
          ev2.preventDefault();
          const v = (id) => $("#" + id).value.trim();
          local.set("invite", Object.fromEntries(keep.map((k) => [k, v(k)])));
          const letter = buildInvitation({ host, guest, v, rel: RELS.find((r) => r.v === v("i-rel")), purpose: PURPOSES.find((x) => x.v === v("i-purpose")) });
          $("#inv-result").innerHTML = `<div class="printable"><div class="letter" id="inv-text">${letter}</div><p>${copyBtn("inv-text")}</p></div>
            <p class="muted small">Read it carefully and remove anything that isn't true: officers compare the letter with every other document. Sign it by hand.${HOST_NOTES[host] && (host === "FR" || host === "DE") ? " See the note above about the official form this country may also ask for." : ""}</p>`;
          $("#inv-result").scrollIntoView({ behavior: "smooth", block: "start" });
        });
        out.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    function studentsGuide() {
      return `<p>A student visa or permit, and a post-study work visa, is usually treated as a <strong>residence permit</strong> in the country where you study. In some countries (like the UK, US, Canada, Australia or a Schengen country) that can unlock easier entry elsewhere.</p>
        <div class="grid two"><label>Country where you study <select id="stu-country"></select></label><label>Your passport <select id="stu-pass"></select></label></div>
        <button type="button" class="primary" id="stu-go">See everywhere my student visa takes me</button>
        <h4 class="sub">Watch out for</h4><ul class="checklist">
          <li>Many rules need your permit to be valid for the <strong>whole trip</strong>, and some (like the UAE) for <strong>6 months after arrival</strong>. Check your end date.</li>
          <li>Near the end of your course your permit may be too short. Check before booking.</li>
          <li>Make sure you can <strong>come back</strong>: carry your passport and residence card, or be ready to prove your digital status (e.g. a UK eVisa share code).</li>
          <li>Check your university's attendance and travel rules before travelling in term time.</li>
          <li>Changing planes? Use the Trip planner to check transit rules.</li></ul>
        <p class="muted small">Family coming to your graduation? Use "Inviting family or friends to visit you" above.</p>`;
    }
    function wireStudents() {
      const s = saved();
      const res = (s.docs || []).find((d) => d.kind !== "visa");
      fillSelect($("#stu-country"), "Choose country…", (res && res.country) || "GB");
      fillSelect($("#stu-pass"), "Choose passport…", s.passport);
      $("#stu-go").addEventListener("click", () => {
        const c = $("#stu-country").value, pp = $("#stu-pass").value;
        if (!c) { $("#stu-country").focus(); return; }
        EC.switchTab("explore");
        if (pp) $("#passport-x").value = pp;
        $("#docs-explore").innerHTML = ""; addDoc("docs-explore", { country: c, kind: "residence" });
        if (pp) window.runForm($("#explore-form")); else $("#passport-x").focus();
      });
    }

    // =====================================================================
    // UPDATES: rule changes, follow, traveller reports
    // =====================================================================
    function renderUpdatesPanel() {
      const s = saved();
      const follow = local.get("follow", []);
      const changes = [...(D.changes.changes || [])].sort((a, b) => b.date.localeCompare(a.date));
      const reps = [...(D.reports.reports || [])].sort((a, b) => b.date.localeCompare(a.date));
      const ag = (D.agent && D.agent.runs) || [];
      const last = ag[0];
      const recentAuto = ag.flatMap((r) => (r.updated || []).map((u) => ({ ...u, run: r.run }))).slice(0, 5);
      const agentCard = `<div class="card agent-card"><div class="agent-top"><span class="agent-dot ${last ? "on" : ""}"></span><h3 class="section">Daily update agent</h3></div>
          <p class="small">Every morning our agent re-reads ${last ? `the ${last.pages} official government page${last.pages === 1 ? "" : "s"}` : "the official government pages"} behind the verified rules. When a page changes, AI reads the change, and only edits backed by an exact quote from the official page, and confirmed by a second fact-check, are applied. Big changes, like a visa route ending, are checked by a person first.</p>
          ${last ? `<div class="agent-stats"><div><b>${esc(fmt(parseD(last.run.slice(0, 10))))}</b><span>last run</span></div><div><b>${last.pages}</b><span>official pages read</span></div><div><b>${ag.reduce((n, r) => n + (r.updated || []).length, 0)}</b><span>auto-updates (last ${ag.length} runs)</span></div><div><b>${ag.reduce((n, r) => n + (r.links_fixed || []).length, 0)}</b><span>moved links fixed</span></div></div>` : `<p class="small muted">The agent starts once the site is on GitHub. Its daily results will appear here.</p>`}
          ${recentAuto.length ? `<h4 class="sub">Recent automatic updates</h4>` + recentAuto.map((u) => `<div class="alt"><div class="alt-head"><span>${esc(u.title || "Rule update")}</span><span class="muted small">${esc(fmt(parseD(u.run.slice(0, 10))))}</span></div><p class="small">${u.edits.map((e) => `${esc(e.field)} → ${esc(Array.isArray(e.value) ? e.value.join("; ") : String(e.value))}`).join(" · ")} <a href="${esc(u.url)}" target="_blank" rel="noopener">Official page</a></p></div>`).join("") : ""}
        </div>`;
      $("#panel-updates").innerHTML = `<h2 class="page-title" data-i18n="updates.title">Rule changes & traveller reports</h2>
        ${agentCard}
        <div class="card"><h3 class="section">Follow countries</h3>
          <p class="small">Follow the countries you care about. We'll highlight their changes when you come back to this site. <a href="feed.xml">RSS feed</a> for news readers.</p>
          <div class="grid two"><label>Add a country <select id="fol-sel"></select></label><div class="chips" id="fol-chips"></div></div>
          ${CONFIG.SIGNUP_URL ? `<a class="apply-btn" href="${esc(CONFIG.SIGNUP_URL)}" target="_blank" rel="noopener">Get email alerts when rules change <span>free ↗</span></a>` : ""}
        </div>
        <div class="card"><h3 class="section">Recent rule changes</h3>
          ${changes.map((c) => `<div class="alt ${c.countries.some((x) => follow.includes(x)) ? "followed" : ""}"><div class="alt-head"><span>${c.countries.map(flag).join(" ")} ${esc(c.title)}${c.auto ? ' <span class="auto-tag">auto</span>' : ""}</span><span class="muted small">${esc(fmt(parseD(c.date)))}</span></div><p class="small">${esc(c.detail)} <a href="${esc(c.url)}" target="_blank" rel="noopener">Source</a></p></div>`).join("") || "<p>No changes logged yet.</p>"}
        </div>
        <div class="card"><h3 class="section">Traveller reports</h3>
          ${reps.length ? reps.map((r) => `<div class="alt"><div class="alt-head"><span>${flag(r.passport)} → ${flag(r.destination)} ${esc(name(r.destination))} ${r.outcome === "ok" ? "✓" : "⚠"}</span><span class="muted small">${esc(fmt(parseD(r.date)))}</span></div><p class="small">${r.doc ? `Used: ${esc(r.doc)}. ` : ""}${esc(r.note || "")}</p></div>`).join("")
            : `<p class="small">No reports yet. Be the first: your trip helps the next traveller.</p>`}
          <h4 class="sub">I just travelled: share what happened</h4>
          <form id="rep-form" class="grid two" autocomplete="off">
            <label>Passport <select id="rep-pass" required></select></label><label>Destination <select id="rep-dest" required></select></label>
            <label>Document you used to qualify <input id="rep-doc" maxlength="80" placeholder="e.g. UK BRP (Skilled Worker)"></label><label>Date you arrived <input type="date" id="rep-date" required></label>
            <label>What happened <select id="rep-out"><option value="ok">Entered without problems</option><option value="problem">Had problems</option></select></label>
            <label>Documents that worked / tips <input id="rep-note" maxlength="240" placeholder="e.g. Officer asked for hotel booking and return ticket"></label>
            <button class="primary" type="submit">Send my report</button></form><div id="rep-result"></div>
          <p class="muted small">Don't include names, passport numbers or anything personal. Reports are checked before they appear.</p></div>`;
      fillSelect($("#fol-sel"), "Choose…"); fillSelect($("#rep-pass"), "Choose…", s.passport); fillSelect($("#rep-dest"), "Choose…", s.destination);
      const chips = () => { const f = local.get("follow", []); $("#fol-chips").innerHTML = f.map((c) => `<button type="button" class="chip" data-unfollow="${c}">${flag(c)} ${esc(name(c))} ×</button>`).join("") || `<span class="muted small">Not following any countries yet.</span>`;
        $$("[data-unfollow]").forEach((b) => b.addEventListener("click", () => { local.set("follow", local.get("follow", []).filter((x) => x !== b.dataset.unfollow)); chips(); })); };
      chips();
      $("#fol-sel").addEventListener("change", (e) => { const v = e.target.value; if (!v) return; const f = local.get("follow", []); if (!f.includes(v)) f.push(v); local.set("follow", f); e.target.value = ""; chips(); });
      $("#rep-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const r = { passport: $("#rep-pass").value, destination: $("#rep-dest").value, doc: $("#rep-doc").value.trim(), date: $("#rep-date").value, outcome: $("#rep-out").value, note: $("#rep-note").value.trim() };
        const body = "```json\n" + JSON.stringify(r, null, 1) + "\n```\n\nSubmitted from the website. Please check before adding to data/reports.json.";
        const title = `Traveller report: ${name(r.passport)} → ${name(r.destination)}`;
        if (CONFIG.REPO) {
          const url = `https://github.com/${CONFIG.REPO}/issues/new?labels=traveller-report&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
          $("#rep-result").innerHTML = `<div class="because">Thanks! <a href="${esc(url)}" target="_blank" rel="noopener">Click here to send your report</a> (opens GitHub; a free account is needed).</div>`;
        } else {
          $("#rep-result").innerHTML = `<div class="near" id="rep-text">${esc(title)}<br>${esc(JSON.stringify(r))}</div><p>${copyBtn("rep-text")}</p><p class="muted small">Reporting isn't switched on yet on this site. Copy this and send it to the site owner.</p>`;
        }
      });
    }

    function followedBanner() {
      const follow = local.get("follow", []);
      const last = local.get("lastVisit", null);
      const fresh = (D.changes.changes || []).filter((c) => c.countries.some((x) => follow.includes(x)) && (!last || c.date > last));
      if (fresh.length) $("#followed-banner").innerHTML = `<div class="because">🔔 ${fresh.length} rule change${fresh.length > 1 ? "s" : ""} for countries you follow since your last visit. <a href="#updates">See updates</a></div>`;
      local.set("lastVisit", todayStr());
    }

    // ---------------------------------------------------------------------
    function renderAll() {
      renderTripPanel(); renderToolsPanel(); renderGuidesPanel(); renderUpdatesPanel();
      if (window.applyI18n) window.applyI18n();
    }
    renderAll(); followedBanner();
    document.addEventListener("entrycheck:lang", () => { if (window.applyI18n) window.applyI18n(); });
  }
  if (window.__entryCheck) start(); else document.addEventListener("entrycheck:ready", start, { once: true });
})();
