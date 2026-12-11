/* Entry Check: visa rules that count the visas and residence permits you already hold.
   Change the site name here and in index.html's <title>. */
const SITE_NAME = "Entry Check";

(async function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // Some viewers (sandboxed previews, in-app browsers) block real form submission, which stops the
  // "submit" event from ever firing. Run every form through our own handler instead.
  window.runForm = function (form) {
    if (!form) return;
    // Searchable country boxes hide the real <select>, so check those ourselves first.
    const missing = [...form.querySelectorAll("select.cb-native[required]")].find((x) => !x.value);
    if (missing && missing._cb) { missing._cb.flagMissing(); return; }
    if (form.checkValidity && !form.checkValidity()) { try { form.reportValidity(); } catch (e) {} return; }
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("form button");
    if (!b || (b.getAttribute("type") || "submit").toLowerCase() !== "submit") return;
    e.preventDefault(); window.runForm(b.form);
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !e.target.matches || !e.target.matches("form input:not([type=checkbox]):not([type=radio])")) return;
    e.preventDefault(); window.runForm(e.target.form);
  }, true);

  // ---------- Data ----------
  async function loadData() {
    if (window.__DATA__) return window.__DATA__;
    const get = (f) => fetch(f, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
    const [base, rules, forms, apply, travel, changes, reports] = await Promise.all(
      ["base", "rules", "forms", "apply", "travel", "changes", "reports"].map((n) => get(`data/${n}.json`)));
    const agent = await get("data/agent_log.json").catch(() => ({ runs: [] }));
    const vac = await get("data/vac.json").catch(() => ({ providers: {}, centres: {} }));
    return { base, rules, forms, apply, travel, changes, reports, agent, vac };
  }
  let D;
  try { D = await loadData(); } catch (e) {
    document.querySelector("main").insertAdjacentHTML("afterbegin", '<div class="warn">Could not load the visa data. Please refresh the page.</div>');
    return;
  }
  $("#site-name").textContent = SITE_NAME;
  const CODES = D.base.codes;
  const IDX = Object.fromEntries(CODES.map((c, i) => [c, i]));
  const GROUPS = D.rules.groups;

  // ---------- Country names & flags ----------
  let dn = null;
  try { dn = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
  const NAME_FIX = { XK: "Kosovo", PS: "Palestine", TW: "Taiwan", MK: "North Macedonia", CZ: "Czechia", TR: "Türkiye" };
  const name = (c) => NAME_FIX[c] || (dn && dn.of(c)) || c;
  const flag = (c) => /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : "";
  const label = (c) => `${flag(c)} ${name(c)}`;
  const THE = ["GB", "US", "AE", "NL", "PH", "CZ", "BS", "GM", "CD", "CG", "DO", "MV", "CF", "KM", "SC", "MH", "SB", "VA"];
  const nameIn = (c) => (THE.includes(c) ? "the " : "") + name(c);
  const SORTED = [...CODES].sort((a, b) => name(a).localeCompare(name(b)));
  const GROUP_LABEL = { SCHENGEN: "a Schengen country", EU: "an EU country", GCC: "a Gulf (GCC) country" };

  function fillSelect(sel, placeholder, preselect) {
    sel.innerHTML = `<option value="">${placeholder}</option>` + SORTED.map((c) => `<option value="${c}">${label(c)}</option>`).join("");
    if (preselect) sel.value = preselect;
    enhanceSelect(sel);
  }

  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function countUp(els) {
    els.forEach((el) => {
      const m = el.textContent.match(/^(\+?)(\d+)$/); if (!m || REDUCED) return;
      const target = +m[2], t0 = performance.now(), dur = 900;
      const step = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = m[1] + Math.round(target * e); if (k < 1) requestAnimationFrame(step); };
      el.textContent = m[1] + "0"; requestAnimationFrame(step);
    });
  }
  if (REDUCED) { const hs = document.getElementById("hero-svg"); if (hs && hs.pauseAnimations) hs.pauseAnimations(); }

  // ---------- Type-to-search country boxes ----------
  const ALIASES = { GB: "uk britain england scotland wales great britain united kingdom", US: "usa america united states", AE: "uae dubai abu dhabi emirates",
    KR: "korea south korea", KP: "north korea", CZ: "czech republic", NL: "holland", TR: "turkey türkiye", RU: "russia", CN: "china prc",
    HK: "hong kong", TW: "taiwan", IN: "bharat hindustan", SA: "ksa saudi", CI: "ivory coast", MM: "burma", CD: "congo drc", CG: "congo",
    VA: "vatican", VN: "vietnam", LA: "laos", IR: "iran", SY: "syria", BO: "bolivia", VE: "venezuela", TZ: "tanzania", MK: "macedonia", SZ: "swaziland eswatini",
    DE: "germany deutschland", ES: "spain espana", CH: "switzerland swiss", NZ: "new zealand", LK: "sri lanka ceylon", QA: "qatar doha", TH: "thailand bangkok" };
  const norm = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function enhanceSelect(sel) {
    if (sel._cb) { sel._cb.sync(); return; }
    const proto = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    const wrap = document.createElement("div"); wrap.className = "cb";
    sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
    sel.classList.add("cb-native"); sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
    const uid = "cb" + Math.random().toString(36).slice(2, 8);
    const input = document.createElement("input");
    Object.assign(input, { type: "text", className: "cb-input", autocomplete: "off", spellcheck: false });
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list"); input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-controls", uid);
    const lbl = sel.getAttribute("aria-label"); if (lbl) input.setAttribute("aria-label", lbl);
    const list = document.createElement("ul"); list.className = "cb-list"; list.id = uid; list.setAttribute("role", "listbox"); list.hidden = true;
    wrap.append(input, list);
    let items = [], active = -1;
    const opts = () => [...sel.options];
    function render(q) {
      const nq = norm(q.trim());
      const all = opts();
      const scored = all.map((o) => {
        if (!o.value) return null;
        const nm = norm(o.textContent.replace(/^[^A-Za-z\u00C0-\u024F]+/, ""));
        const extra = norm(ALIASES[o.value] || "") + " " + o.value.toLowerCase();
        if (!nq) return [o, 2];
        if (extra.split(" ").includes(nq) || nm === nq) return [o, -1];
        if (nm.startsWith(nq)) return [o, 0];
        if (nm.split(/[\s-]+/).some((w) => w.startsWith(nq)) || extra.split(" ").some((w) => w.startsWith(nq))) return [o, 1];
        if (nm.includes(nq) || extra.includes(nq)) return [o, 2];
        return null;
      }).filter(Boolean).sort((a, b) => a[1] - b[1]);
      const first = all[0] && !all[0].value ? all[0] : null;
      items = (first && !nq && sel.value ? [first] : []).concat(scored.map((x) => x[0]));
      active = items.length ? (nq ? 0 : Math.max(0, items.findIndex((o) => o.value === sel.value))) : -1;
      list.innerHTML = items.length ? items.map((o, i) => `<li role="option" data-i="${i}" class="${i === active ? "on" : ""} ${o.value === sel.value && o.value ? "sel" : ""} ${!o.value ? "clear" : ""}">${o.value ? o.textContent : "Clear selection"}</li>`).join("")
        : `<li class="none">No country matches "${q.replace(/[<>&"]/g, "")}"</li>`;
      const on = list.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function open() { render(""); list.hidden = false; wrap.classList.add("open"); input.setAttribute("aria-expanded", "true"); setTimeout(() => input.select(), 0); }
    function close() { list.hidden = true; wrap.classList.remove("open"); input.setAttribute("aria-expanded", "false"); sync(); }
    function choose(i) {
      const o = items[i]; if (!o) return;
      proto.set.call(sel, o.value);
      if (o.value) wrap.classList.remove("cb-missing");
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      close();
    }
    function sync() {
      const o = sel.options[sel.selectedIndex];
      input.value = o && o.value ? o.textContent : "";
      input.placeholder = (sel.options[0] && !sel.options[0].value) ? sel.options[0].textContent : "Type to search…";
      wrap.classList.toggle("has-value", !!(o && o.value));
    }
    input.addEventListener("focus", open);
    input.addEventListener("click", () => { if (list.hidden) open(); });
    input.addEventListener("input", () => { if (list.hidden) { list.hidden = false; wrap.classList.add("open"); } render(input.value); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (list.hidden) open();
        active = Math.max(0, Math.min(items.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
        [...list.children].forEach((li, i) => li.classList.toggle("on", i === active));
        const on = list.children[active]; if (on) on.scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!list.hidden && active >= 0) choose(active); }
      else if (e.key === "Escape") { close(); input.blur(); }
      else if (e.key === "Tab" && !list.hidden && input.value.trim() && active >= 0) { choose(active); }
    });
    input.addEventListener("blur", () => setTimeout(() => { if (!wrap.contains(document.activeElement)) close(); }, 120));
    list.addEventListener("mousedown", (e) => e.preventDefault());
    list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) choose(+li.dataset.i); });
    Object.defineProperty(sel, "value", { configurable: true, get() { return proto.get.call(sel); }, set(v) { proto.set.call(sel, v); sync(); } });
    new MutationObserver(sync).observe(sel, { childList: true });
    sel.addEventListener("focus", () => input.focus());
    sel.addEventListener("change", sync);
    sel._cb = { sync, flagMissing() { input.focus(); wrap.classList.add("cb-missing"); wrap.scrollIntoView({ behavior: "smooth", block: "center" }); } };
    sync();
  }

  // ---------- Status model ----------
  const RANK = { SELF: 9, VF: 6, VOA: 5, ETA: 4, EV: 3, VR: 1, NA: 0 };
  const rankOf = (s) => (typeof s === "number" ? 6 : RANK[s] ?? 1);
  const T = (k, fb) => (window.t ? window.t(k, fb) : fb);
  function statusText(s, ruleLabel) {
    if (ruleLabel) return ruleLabel;
    if (typeof s === "number") return T("st.VF", "Visa-free");
    const en = { SELF: "No visa needed (your own country)", VF: "Visa-free", VOA: "Visa on arrival", ETA: "Travel authorisation (ETA) needed",
      EV: "eVisa needed (apply online)", VR: "Visa required before travel", NA: "Entry not currently permitted" };
    return T("st." + s, en[s] || en.VR);
  }
  const tone = (s) => { const r = rankOf(s); return r >= 6 ? "v-good" : r >= 4 ? "v-ok" : r === 3 ? "v-mid" : "v-bad"; };
  const isEasy = (s) => rankOf(s) >= 4;

  const expand = (list) => list.flatMap((x) => GROUPS[x] || [x]);
  const issuerText = (list) => list.map((x) => GROUP_LABEL[x] || name(x)).join(", ").replace(/, ([^,]*)$/, " or $1");
  const KIND_TEXT = { visa: "visa", residence: "residence permit", pr: "permanent residence" };

  // ---------- Base lookup (with hand-checked corrections) ----------
  function baseStatus(passport, dest) {
    const row = D.base.m[passport];
    let v = row ? row[IDX[dest]] : null;
    if (v == null) v = "VR";
    let correction = null;
    for (const c of D.rules.base_corrections || []) {
      if (c.destination !== dest) continue;
      const pOk = c.passports === "ANY" || c.passports.includes(passport);
      if (!pOk) continue;
      if (c.when_days != null && v !== c.when_days) continue;
      v = c.set; correction = c;
    }
    return { status: v, correction };
  }

  // ---------- Rule matching ----------
  function monthsBetween(a, b) { return (b - a) / (1000 * 60 * 60 * 24 * 30.44); }

  function matchRule(rule, passport, docs, travelDate) {
    const best = { ok: false, conditional: [], doc: null, reasonsNo: [], near: [] };
    for (const acc of rule.accept) {
      const issuers = expand(acc.issuers);
      for (const d of docs) {
        if (!issuers.includes(d.country)) continue;
        if (!acc.kinds.includes(d.kind)) {
          const ok = rule.accept.filter((a) => expand(a.issuers).includes(d.country)).flatMap((a) => a.kinds.map((k) =>
            k === "visa" ? `a ${[a.needs_multi && "multiple-entry", ""].filter(Boolean).join(" ")} ${name(d.country)} visa${a.needs_used ? " you've already used" : ""}`.replace(/\s+/g, " ")
              : `${name(d.country)} ${KIND_TEXT[k]}${k === "pr" ? ({ GB: " (ILR)", US: " (Green Card)" }[d.country] || "") : ""}`));
          best.near.push(`your ${name(d.country)} ${KIND_TEXT[d.kind]} doesn't count for this. What would count: ${[...new Set(ok)].join(", or ")}.`);
          continue;
        }
        const missing = [];
        if (acc.needs_multi && d.kind === "visa" && !d.multi) missing.push("your visa is multiple-entry");
        if (acc.needs_used && d.kind === "visa" && !d.used) missing.push("you have already used the visa at least once");
        const minM = acc.min_validity_months ?? rule.min_validity_months;
        if (d.expiry) {
          const exp = new Date(d.expiry), from = travelDate || new Date();
          if (exp < from) { best.reasonsNo.push(`Your ${name(d.country)} ${KIND_TEXT[d.kind]} will have expired by your travel date.`); continue; }
          if (minM && monthsBetween(from, exp) < minM) { best.reasonsNo.push(`Your ${name(d.country)} ${KIND_TEXT[d.kind]} needs at least ${minM} months' validity from arrival.`); continue; }
        } else if (minM) {
          missing.push(`your document is valid for at least ${minM} months from arrival`);
        }
        const cand = { ok: true, conditional: missing, doc: d, note: acc.note };
        if (!best.ok || cand.conditional.length < best.conditional.length) Object.assign(best, cand);
      }
    }
    return best;
  }

  function evaluate(passport, dest, docs, travelDate) {
    const { status: bStatus, correction } = baseStatus(passport, dest);
    const options = [], nearMiss = [];
    const ownExact = docs.find((d) => d.country === dest);
    for (const r of D.rules.rules) {
      if (r.destination !== dest) continue;
      const pOk = r.passports === "ANY" ? rankOf(bStatus) < rankOf(r.result) : r.passports.includes(passport);
      if (!pOk) continue;
      const m = matchRule(r, passport, docs, travelDate);
      if (m.ok) options.push({ rule: r, match: m });
      else if (m.reasonsNo.length) options.push({ rule: r, match: m, failed: true });
      else if (m.near.length) nearMiss.push({ rule: r, text: [...new Set(m.near)][0] });
    }
    const good = options.filter((o) => !o.failed).sort((a, b) => rankOf(b.rule.result) - rankOf(a.rule.result) || a.match.conditional.length - b.match.conditional.length);
    const failed = options.filter((o) => o.failed);
    const better = (o) => rankOf(o.rule.result) > rankOf(bStatus) ||
      (rankOf(o.rule.result) === rankOf(bStatus) && typeof bStatus === "number" && (o.rule.days || 0) > bStatus);
    const top = good[0] && (better(good[0]) || rankOf(good[0].rule.result) >= rankOf(bStatus)) ? good[0] : null;
    const unlocked = !!top && better(top);
    return { bStatus, correction, top, unlocked, others: good.filter((o) => o !== top), failed, ownExact, nearMiss: top ? [] : nearMiss };
  }

  function formsFor(dest, passport, finalStatus, docs) {
    return (D.forms.forms || []).filter((f) => {
      const dests = expand(f.destinations);
      if (!dests.includes(dest)) return false;
      if (passport === dest) return false;
      if (f.applies === "visa_exempt") {
        if (!(typeof finalStatus === "number" || finalStatus === "VF" || finalStatus === "ETA")) return false;
        if (f.id === "gb-eta" && docs.some((d) => d.country === "GB")) return false;
      }
      return true;
    });
  }


  // ---------- How to apply ----------
  function applyGuide(dest, status, rule) {
    const A = D.apply || { countries: {}, generic: {} };
    const key = typeof status === "number" ? "VF" : status;
    const inSch = GROUPS.SCHENGEN.includes(dest);
    let routes = [...(A.countries[dest] || []), ...(inSch ? A.countries.SCHENGEN || [] : [])];
    let route = routes.find((r) => r.for.includes(key)) || null;
    if (route && inSch && !route.steps && A.countries.SCHENGEN) {
      const sc = A.countries.SCHENGEN[0];
      route = { ...route, steps: sc.steps, documents: sc.documents, where: sc.where, fee: sc.fee };
    }
    if (rule && rule.apply_url) {
      route = { ...(route || {}), name: (route && route.name) || statusText(rule.result, rule.result_label), apply_url: rule.apply_url, verified: rule.verified };
    }
    const g = A.generic[key] || A.generic.VR || { steps: [], documents: [] };
    return { key, route, steps: (route && route.steps) || g.steps, documents: (route && route.documents) || g.documents };
  }

  // Where to hand in documents and give fingerprints (VFS Global, TLScontact, BLS...).
  function vacBox(dest, residence) {
    const V = D.vac || { providers: {}, centres: {} };
    const byDest = V.centres[dest] || {};
    const c = byDest[residence] || byDest["*"];
    const where = residence ? ` in ${esc(nameIn(residence))}` : "";
    if (!c) {
      const sch = GROUPS.SCHENGEN.includes(dest);
      return `<div class="vac"><div class="vac-top"><span class="vac-ico">🏢</span><div><strong>Your appointment${where}</strong>
        <p class="small">Most embassies don't take visa applications at the front desk. You book an appointment at their official <b>visa application centre</b>, often run by a company like VFS Global, TLScontact or BLS International, to hand in documents and give fingerprints.${sch ? " Each Schengen country picks its own company, and it can differ from country to country." : ""}</p>
        <p class="small">We haven't verified which company ${esc(name(dest))} uses${where} yet. Open the <b>${esc(name(dest))} embassy or consulate website for where you live</b> and use only the booking link it gives.</p></div></div>
        <p class="vac-warn small">⚠ Only book through the link on the official embassy website. The only charges are the visa fee and the centre's own service fee. Never pay an agent or a website selling "guaranteed slots".</p></div>`;
    }
    const pv = c.provider ? V.providers[c.provider] : null;
    const host = (u) => u.replace(/^https?:\/\//, "").split("/")[0];
    return `<div class="vac"><div class="vac-top"><span class="vac-ico">🏢</span><div>
        <strong>Your appointment${where}${pv ? `: ${esc(pv.name)}` : ""}</strong>
        <p class="small">${pv ? `${esc(name(dest))} uses <b>${esc(pv.name)}</b> as its official visa application centre${where}. That's where you hand in your documents and give fingerprints and a photo. ` : ""}<b>Where:</b> ${esc(c.cities)}.</p>
        ${c.note ? `<p class="small">${esc(c.note)}</p>` : ""}</div></div>
      <div class="vac-links">${c.book_url ? `<a class="ghost" href="${esc(c.book_url)}" target="_blank" rel="noopener">Book / find your centre ↗</a>` : ""}<a class="link-btn" href="${esc(c.source_url)}" target="_blank" rel="noopener">Official embassy page (${esc(host(c.source_url))})</a></div>
      <p class="vac-warn small">⚠ Book only through the official links. The only charges are the visa fee and the centre's own service fee. Never pay an agent or a website selling "guaranteed slots". · Checked ${fmtDate(c.verified)}</p></div>`;
  }

  function renderApply(dest, status, top, docs, residence) {
    const rule = top ? top.rule : null;
    const ag = applyGuide(dest, status, rule);
    const holdDoc = top ? top.match.doc : null;
    const extraDocs = holdDoc ? [`Your ${name(holdDoc.country)} ${KIND_TEXT[holdDoc.kind]} (original, plus a copy). It's what makes you eligible.`] : [];
    const dedupe = (list) => holdDoc ? list.filter((d) => !/^Any document that makes you eligible/.test(d)) : list;
    if (ag.key === "VF") {
      return `<section class="apply"><h3 class="section">No visa to apply for. Here's what to carry</h3>
        <ul class="checklist">${[...extraDocs, ...dedupe(ag.documents)].map((d) => `<li>${esc(d)}</li>`).join("")}</ul></section>`;
    }
    const r = ag.route;
    const host = (u) => u.replace(/^https?:\/\//, "").split("/")[0];
    const head = r ? esc(r.name) : `${esc(statusText(ag.key))} for ${esc(nameIn(dest))}`;
    let html = `<section class="apply"><h3 class="section">${T("ui.howApply", "How to apply")}: ${head}</h3>`;
    if (r && r.where) html += `<div class="near"><strong>Where you apply:</strong> ${esc(r.where)}</div>`;
    if (r && r.apply_url) {
      html += `<a class="apply-btn" href="${esc(r.apply_url)}" target="_blank" rel="noopener">${T("ui.official", "Go to the official website")} <span>${esc(host(r.apply_url))} ↗</span></a>`;
      const meta = [r.fee && `Fee: ${esc(r.fee)}`, r.processing && `Processing: ${esc(r.processing)}`, r.when && esc(r.when),
        r.info_url && r.info_url !== r.apply_url && `<a href="${esc(r.info_url)}" target="_blank" rel="noopener">Official guidance</a>`,
        r.checklist_url && `<a href="${esc(r.checklist_url)}" target="_blank" rel="noopener">Official document checklist</a>`,
        r.verified && `Link checked ${fmtDate(r.verified)}`].filter(Boolean);
      html += `<p class="muted small">${meta.join(" · ")}</p>`;
      if (r.note) html += `<p class="small">${esc(r.note)}</p>`;
    } else {
      const q = encodeURIComponent(`Visa policy of ${name(dest)}`);
      html += `<div class="warn">We haven't verified the official application website for ${esc(name(dest))} yet. Look for the <strong>embassy or consulate of ${esc(name(dest))} in the country where you live</strong>, or an address ending in a government domain (like .gov or .gouv). Wikipedia's <a href="https://en.wikipedia.org/w/index.php?search=${q}" target="_blank" rel="noopener">Visa policy of ${esc(name(dest))}</a> page usually links to it.</div>`;
    }
    if (ag.key === "VR") html += vacBox(dest, residence);
    if (ag.steps.length) html += `<h4 class="sub">${T("ui.steps", "Step by step")}</h4><ol class="steps">${ag.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`;
    html += `<h4 class="sub">${T("ui.docs", "Documents you'll need")}</h4><ul class="checklist">${[...extraDocs, ...dedupe(ag.documents)].map((d) => `<li>${esc(d)}</li>`).join("")}</ul>`;
    html += `<p class="muted small">Requirements can differ by embassy. Always follow the official checklist for where you apply. Never pay a website that isn't the government's own (or its official visa centre) for a free form.</p></section>`;
    return html;
  }

  // ---------- Document rows ----------
  function addDoc(listId, data) {
    const list = document.getElementById(listId);
    const row = $("#doc-row").content.firstElementChild.cloneNode(true);
    fillSelect($(".doc-country", row), "Issued by…", data?.country);
    if (data) { $(".doc-kind", row).value = data.kind; $(".doc-multi", row).checked = !!data.multi; $(".doc-used", row).checked = !!data.used; $(".doc-expiry", row).value = data.expiry || ""; }
    const sync = () => { const v = $(".doc-kind", row).value === "visa"; $$(".doc-multi,.doc-used", row).forEach((x) => (x.closest("label").style.visibility = v ? "visible" : "hidden")); };
    $(".doc-kind", row).addEventListener("change", sync); sync();
    $(".remove", row).addEventListener("click", () => row.remove());
    list.appendChild(row);
  }
  function readDocs(listId) {
    return $$(`#${listId} .doc-row`).map((r) => ({
      country: $(".doc-country", r).value, kind: $(".doc-kind", r).value,
      multi: $(".doc-multi", r).checked, used: $(".doc-used", r).checked, expiry: $(".doc-expiry", r).value || null,
    })).filter((d) => d.country);
  }
  $$("[data-add-doc]").forEach((b) => b.addEventListener("click", () => addDoc(b.dataset.addDoc)));

  // ---------- Remember the traveller (this browser only) ----------
  const store = {
    get() { try { return JSON.parse(localStorage.getItem("entrycheck") || "null"); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem("entrycheck", JSON.stringify(v)); } catch (e) {} },
  };
  const saved = store.get() || {};

  fillSelect($("#origin"), "Choose country…", saved.origin);
  fillSelect($("#passport"), "Choose passport…", saved.passport);
  fillSelect($("#destination"), "Where are you going?", saved.destination);
  fillSelect($("#passport-x"), "Choose passport…", saved.passport);
  (saved.docs || []).forEach((d) => { addDoc("docs-check", d); addDoc("docs-explore", d); });
  if (!(saved.docs || []).length) { addDoc("docs-check"); addDoc("docs-explore"); }

  // ---------- Rendering ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtDate = (s) => { try { return new Date(s + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return s; } };
  const srcLine = (o) => `<div class="src">Source: <a href="${esc(o.source_url)}" target="_blank" rel="noopener">${esc(o.source_name)}</a> · verified ${fmtDate(o.verified)}${o.checked && o.checked > o.verified ? ` · official page re-checked ${fmtDate(o.checked)}` : ""}${o.auto_updated ? ` · <span class="auto-tag">auto-updated ${fmtDate(o.auto_updated)}</span>` : ""}</div>`;
  function docPhrase(d) { return `your ${name(d.country)} ${KIND_TEXT[d.kind]}`; }

  function renderCheck(origin, passport, dest, docs, travelDate) {
    const out = $("#result");
    const route = `${label(origin)} → ${label(dest)} · ${flag(passport)} ${name(passport)} passport`;
    if (passport === dest) {
      out.innerHTML = `<div class="verdict v-good"><div class="route">${route}</div><h2>No visa needed</h2><p>You're a citizen of ${esc(name(dest))}.</p></div>`;
      return;
    }
    const ev = evaluate(passport, dest, docs, travelDate);
    let html = "";

    if (ev.ownExact && ev.ownExact.kind !== "visa") {
      html += `<div class="verdict v-good"><div class="route">${route}</div><h2>You live there</h2>
        <p>You hold a ${esc(name(dest))} ${KIND_TEXT[ev.ownExact.kind]}. Travel with it and your passport. Make sure it is still valid on your return date.</p></div>`;
      out.innerHTML = html; return;
    }

    if (ev.top) {
      const r = ev.top.rule, m = ev.top.match;
      html += `<div class="verdict ${tone(r.result)}">
        <div class="route">${route}</div>
        <span class="badge b-verified">✓ Verified rule</span>
        <h2>${esc(statusText(r.result, r.result_label))}</h2>
        <div class="stay">${esc(r.stay)}</div>
        <div class="because">Because of ${esc(docPhrase(m.doc))}${m.note ? ` (${esc(m.note)})` : ""}. Your passport alone would get: ${esc(statusText(ev.bStatus))}${typeof ev.bStatus === "number" ? ` (${ev.bStatus} days)` : ""}.</div>
        ${r.status === "change_announced" ? `<div class="warn"><strong>⚠ Rule change announced.</strong> ${esc(r.status_note)}</div>` : ""}
        ${m.conditional.length ? `<div class="warn">This works only if ${m.conditional.map(esc).join(" and ")}.</div>` : ""}
        <h3 class="section">${T("ui.checklist", "Checklist")}</h3>
        <ul class="checklist">${r.conditions.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
        ${r.apply_url ? `<p>Apply only on the official site: <a href="${esc(r.apply_url)}" target="_blank" rel="noopener">${esc(r.apply_url.replace(/^https?:\/\//, ""))}</a></p>` : ""}
        ${srcLine(r)}
      </div>`;
    } else {
      const s = ev.bStatus;
      html += `<div class="verdict ${tone(s)}">
        <div class="route">${route}</div>
        <span class="badge ${ev.correction ? "b-verified" : "b-general"}">${ev.correction ? "✓ Verified correction" : "General data, please confirm"}</span>
        <h2>${esc(statusText(s))}</h2>
        ${typeof s === "number" ? `<div class="stay">Up to ${s} days</div>` : ""}
        ${ev.correction ? `<p>${esc(ev.correction.note)}</p>${srcLine(ev.correction)}` :
          `<p class="muted">From the open global dataset (${esc(D.base.source.split("(")[0].trim())}). We haven't hand-checked this route yet, so confirm with the destination's official embassy or immigration website before booking.</p>`}
        ${ev.nearMiss.map((n) => `<div class="near"><strong>Close, but not quite.</strong> ${esc(name(dest))} offers ${esc(statusText(n.rule.result, n.rule.result_label).toLowerCase())} for ${esc(n.rule.stay.charAt(0).toLowerCase() + n.rule.stay.slice(1))} to some visa holders, but ${esc(n.text)} <a href="${esc(n.rule.source_url)}" target="_blank" rel="noopener">Official source</a></div>`).join("")}
        ${docs.length && !ev.failed.length && !ev.nearMiss.length ? `<p class="muted small">We don't have a verified rule where your other visas or permits help for ${esc(name(dest))} yet.</p>` : ""}
      </div>`;
    }

    ev.failed.forEach((o) => {
      html += `<div class="alt"><div class="alt-head"><span>Not available: ${esc(statusText(o.rule.result, o.rule.result_label))}</span><span class="badge b-warn">Check dates</span></div>
        <p>${o.match.reasonsNo.map(esc).join(" ")}</p>${srcLine(o.rule)}</div>`;
    });
    if (ev.others.length) {
      html += `<h3 class="section">Other options</h3>` + ev.others.map((o) => `<div class="alt"><div class="alt-head"><span>${esc(statusText(o.rule.result, o.rule.result_label))}: ${esc(o.rule.stay)}</span><span class="badge b-verified">✓ Verified</span></div>
        <p>With ${esc(docPhrase(o.match.doc))}.${o.rule.status === "change_announced" ? ` <strong>⚠ ${esc(o.rule.status_note)}</strong>` : ""}</p>${srcLine(o.rule)}</div>`).join("");
    }

    const final = ev.top ? ev.top.rule.result : ev.bStatus;
    const resDoc = (docs || []).find((d) => d && (d.kind === "residence" || d.kind === "pr") && d.country !== dest);
    const residence = resDoc ? resDoc.country : (origin || passport);
    if (final !== "NA") html += `<div class="card apply-card">${renderApply(dest, final, ev.top, docs, residence)}</div>`;
    const fs = formsFor(dest, passport, final, docs);
    if (fs.length) {
      html += `<h3 class="section">${T("ui.forms", "Forms to fill in before you land")}</h3><div class="forms">` + fs.map((f) => `
        <div class="form-item"><strong>${esc(f.name)}${f.required ? '<span class="req">REQUIRED</span>' : '<span class="opt">RECOMMENDED</span>'}</strong>
        <span class="muted small">${esc(f.when)} · ${esc(f.cost)}</span>
        ${f.note ? `<div class="small">${esc(f.note)}</div>` : ""}
        <div class="small"><a href="${esc(f.url)}" target="_blank" rel="noopener">Official site: ${esc(f.url.replace(/^https?:\/\//, "").split("/")[0])}</a> · checked ${fmtDate(f.verified)}</div></div>`).join("") + `</div>
        <p class="muted small">Only use the official sites above. Many look-alike sites charge extra fees for free forms.</p>`;
    }
    const reps = (D.reports.reports || []).filter((r) => r.destination === dest && r.passport === passport).slice(0, 5);
    if (reps.length) {
      html += `<h3 class="section">Recent traveller reports</h3>` + reps.map((r) => `<div class="alt"><div class="alt-head"><span>${r.outcome === "ok" ? "✓ Entered without problems" : "⚠ Had problems"}</span><span class="muted small">${esc(fmtDate(r.date))}</span></div>
        <p class="small">${r.doc ? `Used: ${esc(r.doc)}. ` : ""}${esc(r.note || "")}</p></div>`).join("");
    }
    html += `<div class="quick-links"><a href="#guides" data-arrival="${dest}">🧳 Arrival-day checklist for ${esc(name(dest))}</a><a href="#trip">🗺 Plan a multi-country trip</a><a href="#updates" data-report="${dest}">✍ Report your trip</a></div>`;
    html += `<p class="muted small">Always carry a passport valid for at least 6 months, a return or onward ticket and proof of where you'll stay. Airlines can refuse boarding if documents are missing.</p>`;
    out.innerHTML = html;
    out.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderExplore(passport, docs) {
    const out = $("#explore-result");
    const rows = SORTED.filter((c) => c !== passport).map((dest) => {
      const ev = evaluate(passport, dest, docs, null);
      const s = ev.top ? ev.top.rule.result : ev.bStatus;
      return { dest, s, days: ev.top ? ev.top.rule.days : (typeof s === "number" ? s : null), unlocked: ev.unlocked, base: ev.bStatus, rule: ev.top?.rule, own: ev.ownExact && ev.ownExact.kind !== "visa" };
    });
    const easyBase = rows.filter((r) => isEasy(r.base)).length;
    const easyNow = rows.filter((r) => isEasy(r.s) || r.own).length;
    const unlockedCount = rows.filter((r) => r.unlocked).length;
    const G = [
      { t: "Visa-free", c: "var(--good)", f: (r) => rankOf(r.s) >= 6 || r.own },
      { t: "Visa on arrival", c: "var(--good)", f: (r) => r.s === "VOA" && !r.own },
      { t: "Quick online authorisation (ETA/TAC)", c: "var(--ok)", f: (r) => r.s === "ETA" && !r.own },
      { t: "eVisa (apply online)", c: "var(--mid)", f: (r) => r.s === "EV" && !r.own },
      { t: "Visa required", c: "var(--bad)", f: (r) => (r.s === "VR" || r.s === "NA") && !r.own },
    ];
    let html = `<div class="summary">
      <div class="stat"><b>${easyBase}</b>easy countries with your passport alone</div>
      <div class="stat plus"><b>+${unlockedCount}</b>better options unlocked by your visas and permits</div>
      <div class="stat"><b>${easyNow}</b>easy countries in total</div></div>
      <p class="muted small">"Easy" means visa-free, visa on arrival or a quick online authorisation. Green chips are unlocked by your documents (verified rules). Tap a country to see the details.</p>`;
    for (const g of G) {
      const list = rows.filter(g.f);
      if (!list.length) continue;
      list.sort((a, b) => (b.unlocked - a.unlocked) || name(a.dest).localeCompare(name(b.dest)));
      html += `<div class="group" style="--c:${g.c}"><h3><span class="dot"></span>${g.t} <span class="muted small">(${list.length})</span></h3><div class="chips">` +
        list.map((r) => `<button class="chip ${r.unlocked ? "unlocked" : ""}" data-go="${r.dest}">${flag(r.dest)} ${esc(name(r.dest))}${r.days && !r.own ? ` <small>${r.days}d</small>` : ""}${r.unlocked ? " <small>✓ unlocked</small>" : ""}</button>`).join("") + `</div></div>`;
    }
    out.innerHTML = html;
    countUp($$(".stat b", out));
    out.scrollIntoView({ behavior: "smooth", block: "start" });
    $$("[data-go]", out).forEach((b) => b.addEventListener("click", () => {
      $("#passport").value = passport; $("#destination").value = b.dataset.go;
      $("#docs-check").innerHTML = ""; (docs.length ? docs : [null]).forEach((d) => addDoc("docs-check", d));
      switchTab("check");
      renderCheck($("#origin").value || passport, passport, b.dataset.go, docs, null);
    }));
  }

  // ---------- Events ----------
  const TABS = ["check", "explore", "trip", "tools", "guides", "updates"];
  let currentTab = null;
  function switchTab(t, fromHash, animate) {
    if (!TABS.includes(t)) t = "check";
    const changed = currentTab !== t;
    const apply = () => {
      $$(".tab").forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle("active", on); b.setAttribute("aria-selected", on); });
      TABS.forEach((x) => $("#panel-" + x).classList.toggle("hidden", x !== t));
      $("#hero").classList.toggle("hidden", t !== "check");
      $("#hero-features").classList.toggle("hidden", t !== "check");
      TABS.forEach((x) => document.body.classList.toggle("tab-" + x, x === t));
      if (changed && currentTab !== null) window.scrollTo({ top: 0, behavior: "instant" });
      const panel = $("#panel-" + t);
      if (changed && currentTab !== null && (!animate || !document.startViewTransition)) { panel.classList.remove("panel-enter"); void panel.offsetWidth; panel.classList.add("panel-enter"); }
      currentTab = t;
    };
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animate && changed && currentTab !== null && document.startViewTransition && !reduce) { try { document.startViewTransition(apply); } catch (e) { apply(); } }
    else apply();
    if (!fromHash && location.hash !== "#" + t) { try { history.replaceState(null, "", "#" + t); } catch (e) {} }
    document.dispatchEvent(new CustomEvent("entrycheck:tab", { detail: t }));
    // Carry the traveller's passport and documents across to the other tab
    if (t === "explore" && $("#passport").value && !$("#passport-x").value) {
      $("#passport-x").value = $("#passport").value;
      const docs = readDocs("docs-check");
      if (docs.length && !readDocs("docs-explore").length) { $("#docs-explore").innerHTML = ""; docs.forEach((d) => addDoc("docs-explore", d)); }
    }
  }
  $$(".tab").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab, false, true)));
  document.addEventListener("entrycheck:lang", () => { if ($("#result").innerHTML.trim()) window.runForm($("#check-form")); });
  window.addEventListener("hashchange", () => switchTab(location.hash.slice(1), true));

  $("#check-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const origin = $("#origin").value, passport = $("#passport").value, dest = $("#destination").value;
    const td = $("#travel-date").value ? new Date($("#travel-date").value + "T00:00:00") : null;
    const docs = readDocs("docs-check");
    store.set({ origin, passport, destination: dest, docs });
    renderCheck(origin, passport, dest, docs, td);
  });
  $("#explore-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const passport = $("#passport-x").value, docs = readDocs("docs-explore");
    store.set({ ...(store.get() || {}), passport, docs });
    renderExplore(passport, docs);
  });

  $("#data-dates").textContent = `General data fetched ${fmtDate(D.base.fetched)}` + (D.agent && D.agent.last_run ? ` · Update agent last ran ${fmtDate(D.agent.last_run.slice(0, 10))}` : "");
  window.__entryCheck = { D, evaluate, baseStatus, formsFor, applyGuide, renderApply, name, flag, label, fillSelect, addDoc, readDocs,
    esc, fmtDate, statusText, nameIn, rankOf, tone, isEasy, expand, GROUPS, KIND_TEXT, SORTED, store, switchTab, renderCheck };
  document.dispatchEvent(new CustomEvent("entrycheck:ready"));
  switchTab(location.hash.slice(1) || "check", true);
})();
