/* ==========================================================================
   SIEMA México · Del plano a la línea en marcha
   - Todo es mejora progresiva: sin JS (o sin CDN) la página se ve completa.
   - anime.js 3.2.2 y Lenis 1.1.20 son opcionales: cada uso va con if (window.anime / window.Lenis).
   - Un único bucle rAF escribe las variables CSS de scroll y mueve canvas, marquee y escena.
   ========================================================================== */
(() => {
  "use strict";

  /* Único lugar donde vive el número de WhatsApp (formato internacional sin +). */
  const WHATSAPP_NUMBER = "524612322115";

  const root = document.documentElement;
  root.classList.add("js-on");

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePtr = matchMedia("(pointer: fine)").matches;
  const mqDesk = matchMedia("(min-width: 1024px)");
  let vw = innerWidth, vh = innerHeight;
  let dirty = true;

  /* escribe una variable CSS solo si cambió (evita recalcular estilos en vano) */
  const cache = {};
  function setVar(name, v) {
    const r = Math.round(v * 1000) / 1000;
    if (cache[name] !== r) { cache[name] = r; root.style.setProperty(name, r); }
  }
  function setV(el, name, v) {
    const r = Math.round(v * 1000) / 1000;
    el.__c = el.__c || {};
    if (el.__c[name] !== r) { el.__c[name] = r; el.style.setProperty(name, r); }
  }

  /* ---------------- WhatsApp ---------------- */
  function openWA(msg) {
    if (!WHATSAPP_NUMBER) return;
    window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(msg), "_blank", "noopener");
  }
  if (!WHATSAPP_NUMBER) {
    $$("[data-wa], #send").forEach((el) => { el.hidden = true; });
  } else {
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-wa]");
      if (b) { e.preventDefault(); openWA(b.getAttribute("data-wa")); }
    });
  }

  /* ---------------- Utilidades de conteo ---------------- */
  function countTo(el, to, dur = 1600) {
    if (reduce) { el.textContent = to; return; }
    const o = { v: 0 };
    if (window.anime) {
      window.anime({ targets: o, v: to, duration: dur, easing: "easeOutExpo", update: () => { el.textContent = Math.round(o.v); }, complete: () => { el.textContent = to; } });
    } else {
      const t0 = performance.now();
      (function s(t) {
        const p = clamp((t - t0) / dur);
        el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(s); else el.textContent = to;
      })(t0);
    }
  }
  const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/";
  function scramble(el) {
    const final = el.textContent;
    if (reduce) return;
    const dur = 600, t0 = performance.now();
    (function s(t) {
      const p = clamp((t - t0) / dur);
      const keep = Math.floor(final.length * p);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        const ch = final[i];
        out += (i < keep || ch === " " || ch === "-") ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(s); else el.textContent = final;
    })(t0);
  }

  /* ---------------- Revelados: IO + respaldo por geometría ---------------- */
  const watchers = [];
  function fire(w) {
    if (w.done) return;
    w.done = true;
    try { w.fn(w.el); } catch (e) { /* un fallo no debe frenar a los demás */ }
    io && io.unobserve(w.el);
  }
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.target.__w) fire(e.target.__w); }), { threshold: 0.08, rootMargin: "0px 0px -6% 0px" })
    : null;
  function onEnter(el, fn) {
    const w = { el, fn, done: false };
    el.__w = w;
    watchers.push(w);
    if (io) io.observe(el);
  }
  function geoCheck() {
    for (const w of watchers) {
      if (w.done) continue;
      const r = w.el.getBoundingClientRect();
      if (r.top < vh * 0.94 && r.bottom > 0 && r.left < vw && r.right > 0) fire(w);
    }
  }
  function revealEl(el) {
    el.classList.add("is-in");
    if (el.classList.contains("gauge")) {
      const b = $("b[data-count]", el);
      if (b) countTo(b, parseFloat(b.dataset.count) || 0);
      const c = $(".g-val", el);
      if (c) c.style.setProperty("--gl", (parseFloat(c.style.getPropertyValue("--gt")) || 0.7) * 75);
    }
    const sc = $("[data-scramble]", el);
    if (sc) scramble(sc);
    if (el.classList.contains("bt")) setTimeout(() => el.classList.add("rdy"), 1100);
  }

  /* trazos dibujables: necesitan pathLength=1 para el efecto de dibujo */
  $$(".draw").forEach((el) => {
    const set = (n) => { try { n.setAttribute("pathLength", "1"); } catch (e) {} };
    if (el.tagName.toLowerCase() === "g") $$("path,line,circle,ellipse,rect,polyline,polygon", el).forEach(set); else set(el);
  });
  $$("[data-reveal]").forEach((el) => onEnter(el, revealEl));

  /* ---------------- Cargador ---------------- */
  const loader = $("#loader");
  let lenis = null;
  function bootDone() {
    if (root.classList.contains("ready")) return;
    root.classList.add("ready");
    document.body.style.overflow = "";
    if (lenis) lenis.start();
    document.dispatchEvent(new Event("loader:done"));
    dirty = true;
    setTimeout(geoCheck, 300);
  }
  function initLoader() {
    if (!loader) { bootDone(); return; }
    document.body.style.overflow = "hidden";
    const cellsBox = $(".ld__cells", loader), pct = $(".ld__pct", loader);
    const cells = [];
    for (let i = 0; i < 20; i++) { const c = document.createElement("i"); cellsBox.appendChild(c); cells.push(c); }
    const total = reduce ? 450 : 1650;
    let finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      cells.forEach((c) => c.classList.add("on"));
      pct.textContent = "100%";
      loader.classList.add("open");
      setTimeout(bootDone, reduce ? 0 : 120);
      setTimeout(() => loader.classList.add("gone"), reduce ? 300 : 760);
    }
    const t0 = performance.now();
    (function step(t) {
      if (finished) return;
      const p = clamp((t - t0) / total);
      const e = 1 - Math.pow(1 - p, 2);
      const n = Math.floor(e * 20);
      cells.forEach((c, i) => c.classList.toggle("on", i < n));
      pct.textContent = String(Math.round(e * 100)).padStart(3, "0") + "%";
      if (p < 1) requestAnimationFrame(step); else finish();
    })(t0);
    setTimeout(finish, reduce ? 800 : 2000); // respaldo si rAF se pausa
  }

  /* ---------------- Lenis (scroll suave, solo escritorio) ---------------- */
  if (window.Lenis && mqDesk.matches && finePtr && !reduce) {
    try { lenis = new window.Lenis({ lerp: 0.075, wheelMultiplier: 0.9 }); lenis.stop(); } catch (e) { lenis = null; }
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    if (id.length < 2) return;
    const t = $(id);
    if (!t) return;
    if (lenis) {
      e.preventDefault();
      lenis.scrollTo(id === "#inicio" ? 0 : t, { offset: id === "#inicio" ? 0 : -(parseFloat(getComputedStyle(root).getPropertyValue("--hdr")) || 64) });
    }
    closeMenu();
  });

  /* ---------------- Menú móvil ---------------- */
  const burger = $("#burger"), menu = $("#menu");
  function closeMenu() {
    if (!menu || menu.hidden) return;
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Abrir menú");
    menu.classList.remove("open");
    document.body.classList.remove("menu-open");
    setTimeout(() => { if (!menu.classList.contains("open")) menu.hidden = true; }, 360);
  }
  if (burger && menu) {
    burger.addEventListener("click", () => {
      const opening = burger.getAttribute("aria-expanded") !== "true";
      if (!opening) { closeMenu(); return; }
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add("open"));
      burger.setAttribute("aria-expanded", "true");
      burger.setAttribute("aria-label", "Cerrar menú");
      document.body.classList.add("menu-open");
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
  }

  /* ---------------- Hero: palabras, parallax, etiquetas del módulo ---------------- */
  const hero = $(".hero");
  $$(".hero h1 .wi").forEach((w, i) => w.style.setProperty("--k", i));
  const stack = $("#stack");
  const vis = { hero: true, scene: false };
  if (hero && io) {
    new IntersectionObserver((es) => es.forEach((e) => {
      vis.hero = e.isIntersecting;
      hero.classList.toggle("off", !e.isIntersecting);
    })).observe(hero);
  }
  if (hero && finePtr && !reduce) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      hero.style.setProperty("--mx", e.clientX - r.left + "px");
      hero.style.setProperty("--my", e.clientY - r.top + "px");
      if (stack) { stack.style.setProperty("--ry", (nx * 20).toFixed(2) + "deg"); stack.style.setProperty("--rx", (-ny * 8).toFixed(2) + "deg"); }
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { if (stack) { stack.style.setProperty("--ry", "0deg"); stack.style.setProperty("--rx", "0deg"); } });
  }
  const mlabels = $$("#mlabels li");
  let mlIdx = 0;
  if (mlabels.length && !reduce) {
    setInterval(() => {
      if (!vis.hero || document.hidden) return;
      mlabels[mlIdx].classList.remove("on");
      mlIdx = (mlIdx + 1) % mlabels.length;
      mlabels[mlIdx].classList.add("on");
    }, 1400);
  }

  /* ---------------- Canvas del hero: trazas ortogonales y paquetes ---------------- */
  const flow = (() => {
    const cv = $("#flow");
    if (!cv || reduce) return null;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, bg = null, paths = [], pk = [];
    function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function build() {
      dpr = Math.min(2, devicePixelRatio || 1);
      const r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const R = rng(7), G = 40, cols = Math.max(2, Math.floor(W / G)), rows = Math.max(2, Math.floor(H / G));
      paths = [];
      for (let n = 0; n < 16; n++) {
        let x = Math.floor(R() * cols) * G, y = Math.floor(R() * rows) * G, horiz = R() > 0.5;
        const pts = [{ x, y }];
        for (let s = 0; s < 9; s++) {
          const len = (2 + Math.floor(R() * 6)) * G * (R() > 0.5 ? 1 : -1);
          if (horiz) x = clamp(x + len, 0, cols * G); else y = clamp(y + len, 0, rows * G);
          if (x !== pts[pts.length - 1].x || y !== pts[pts.length - 1].y) pts.push({ x, y });
          horiz = !horiz;
        }
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y));
        if (pts.length > 1) paths.push({ pts, cum, total: cum[cum.length - 1] });
      }
      bg = document.createElement("canvas");
      bg.width = cv.width; bg.height = cv.height;
      const b = bg.getContext("2d");
      b.scale(dpr, dpr);
      b.strokeStyle = "rgba(10,36,99,.09)"; b.lineWidth = 1.5; b.fillStyle = "rgba(10,36,99,.16)";
      paths.forEach((p) => {
        b.beginPath(); p.pts.forEach((q, i) => (i ? b.lineTo(q.x, q.y) : b.moveTo(q.x, q.y))); b.stroke();
        p.pts.forEach((q) => b.fillRect(q.x - 2.5, q.y - 2.5, 5, 5));
      });
      const count = W < 700 ? 12 : 28, R2 = rng(21);
      pk = [];
      for (let i = 0; i < count; i++) pk.push({ p: paths[i % paths.length], d: R2() * 1000, v: 50 + R2() * 90, o: i % 14 === 0 });
    }
    function draw(dt) {
      if (!W || !paths.length) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bg, 0, 0, W, H);
      for (const k of pk) {
        k.d += k.v * dt;
        const d = k.d % k.p.total, c = k.p.cum;
        let i = 1;
        while (i < c.length - 1 && c[i] < d) i++;
        const a = k.p.pts[i - 1], b = k.p.pts[i], f = (d - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
        const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f, vert = a.x === b.x;
        const col = k.o ? "255,90,31" : "20,200,245";
        ctx.fillStyle = "rgba(" + col + ",.22)";
        vert ? ctx.fillRect(x - 4, y - 8, 8, 16) : ctx.fillRect(x - 8, y - 4, 16, 8);
        ctx.fillStyle = "rgba(" + col + ",.95)";
        vert ? ctx.fillRect(x - 1.5, y - 5, 3, 10) : ctx.fillRect(x - 5, y - 1.5, 10, 3);
      }
    }
    return { build, draw };
  })();

  /* ---------------- Marquee doble con aceleración por scroll ---------------- */
  const mqs = $$(".mq").map((m) => {
    const track = $(".mq__track", m);
    const dir = parseFloat(m.dataset.dir) || -1;
    const o = { m, track, dir, x: 0, W: 0, vis: true };
    if (reduce) { track.style.width = "auto"; track.style.flexWrap = "wrap"; return null; }
    $$("li", track).forEach((li) => { const c = li.cloneNode(true); c.setAttribute("aria-hidden", "true"); track.appendChild(c); });
    if (io) new IntersectionObserver((es) => es.forEach((e) => { o.vis = e.isIntersecting; })).observe(m);
    return o;
  }).filter(Boolean);
  function measureMq() { mqs.forEach((o) => { o.W = o.track.getBoundingClientRect().width / 2; if (o.dir > 0 && o.x === 0) o.x = -o.W; }); }
  let vel = 0;
  function stepMq(dt) {
    const boost = Math.min(vel * 0.45, 700);
    mqs.forEach((o) => {
      if (!o.vis || !o.W) return;
      o.x += o.dir * (55 + boost) * dt;
      if (o.dir < 0 && o.x <= -o.W) o.x += o.W;
      if (o.dir > 0 && o.x >= 0) o.x -= o.W;
      o.track.style.transform = "translate3d(" + o.x.toFixed(1) + "px,0,0)";
    });
  }

  /* ---------------- Sectores en rombos ---------------- */
  const rhombsBox = $("#rhombs");
  if (rhombsBox) {
    const rhs = $$(".rh", rhombsBox);
    rhs.forEach((r, i) => r.style.setProperty("--k", i));
    onEnter(rhombsBox, () => {
      rhs.forEach((r) => r.classList.add("in"));
      let li = 0;
      if (!reduce) setInterval(() => {
        if (document.hidden) return;
        rhs.forEach((r) => r.classList.remove("lit"));
        rhs[li].classList.add("lit");
        li = (li + 1) % rhs.length;
      }, 900);
    });
  }

  /* ---------------- Estación 6: contador decorativo ---------------- */
  const tick = $("#tickN");
  if (tick && !reduce) {
    let n = 480;
    setInterval(() => { if (document.hidden) return; n++; tick.textContent = String(n).padStart(4, "0"); }, 1500);
  }

  /* ---------------- Sala HMI ---------------- */
  (function initHMI() {
    const tabs = $$(".tab"), panels = $$(".panel"), scan = $(".scanbar");
    if (!tabs.length) return;
    const dCode = $("#dCode"), dTitle = $("#dTitle"), dText = $("#dText"), dTrend = $("#dTrend");
    function trendPath(code) {
      let h = 0;
      for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) % 9973;
      let d = "";
      for (let i = 0; i < 7; i++) {
        h = (h * 1103515245 + 12345) % 2147483647;
        const y = 14 + (h % 64);
        d += (i ? " L" : "M") + i * 40 + " " + y;
      }
      return d;
    }
    function show(btn) {
      if (!btn || !btn.dataset.code) return;
      const pn = btn.closest(".panel");
      $$(".fch.on", pn).forEach((b) => b.classList.remove("on"));
      btn.classList.add("on");
      dCode.textContent = btn.dataset.code;
      dTitle.textContent = btn.dataset.t;
      dText.textContent = btn.dataset.d;
      dTrend.setAttribute("d", trendPath(btn.dataset.code));
      if (!reduce && dTrend.animate) dTrend.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 900, easing: "cubic-bezier(.22,.8,.2,1)" });
    }
    $$(".fch[data-code]").forEach((b) => {
      b.addEventListener("click", () => show(b));
      b.addEventListener("mouseenter", () => show(b));
      b.addEventListener("focus", () => show(b));
    });
    function select(i, fx) {
      tabs.forEach((t, k) => { const on = k === i; t.classList.toggle("on", on); t.setAttribute("aria-selected", on ? "true" : "false"); t.tabIndex = on ? 0 : -1; });
      panels.forEach((p, k) => { p.hidden = k !== i; p.classList.toggle("on", k === i); });
      const first = $(".fch[data-code]", panels[i]);
      if (first) show(first);
      if (fx && !reduce) {
        if (scan) { scan.classList.remove("go"); void scan.offsetWidth; scan.classList.add("go"); }
        if (window.anime) {
          const els = $$(".fch", panels[i]);
          window.anime({ targets: els, opacity: [0, 1], translateY: [14, 0], delay: window.anime.stagger(40), duration: 520, easing: "easeOutQuad", complete: () => els.forEach((e) => { e.style.opacity = ""; e.style.transform = ""; }) });
        }
      }
    }
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(i, true));
      t.addEventListener("keydown", (e) => {
        let n = -1;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") n = (i + 1) % tabs.length;
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
        if (n >= 0) { e.preventDefault(); select(n, true); tabs[n].focus(); }
      });
    });
    select(0, false);
    const clock = $("#hmiClock");
    if (clock) {
      const up = () => { clock.textContent = new Date().toLocaleTimeString("es-MX", { hour12: false }); };
      up(); setInterval(() => { if (!document.hidden) up(); }, 1000);
    }
  })();

  /* ---------------- Celda segura: cinemática inversa ---------------- */
  const scene = (() => {
    const svg = $("#sceneSvg");
    if (!svg) return null;
    const L1 = 150, L2 = 130, B = { x: 330, y: 350 };
    const armL1 = $("#armL1"), armL2 = $("#armL2"), grip = $("#grip"), j2 = $("#j2"), carry = $("#carry");
    const pallet = $("#pallet"), beams = $("#beams"), boxEl = $(".sb2", svg), boxEl1 = $(".sb1", svg);
    const cyc = $("#cycles"), stEl = $("#sState"), btn = $("#intrude"), sc = $("#scene");
    const NS = "http://www.w3.org/2000/svg";
    for (let i = 0; i < 8; i++) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", 644); l.setAttribute("x2", 740);
      l.setAttribute("y1", 150 + i * 34); l.setAttribute("y2", 150 + i * 34);
      beams.appendChild(l);
    }
    function ik(x, y) {
      const dx = x - B.x, dy = y - B.y;
      const c = clamp((dx * dx + dy * dy - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
      const a2 = Math.acos(c);
      let best = null;
      [1, -1].forEach((s) => {
        const q = s * a2;
        const a1 = Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(q), L1 + L2 * Math.cos(q));
        const e = { x: B.x + L1 * Math.cos(a1), y: B.y + L1 * Math.sin(a1) };
        if (!best || e.y < best.y) best = e;
      });
      return best;
    }
    let P = { x: 300, y: 200 };
    function render() {
      const e = ik(P.x, P.y);
      armL1.setAttribute("d", "M" + B.x + " " + B.y + "L" + e.x.toFixed(1) + " " + e.y.toFixed(1));
      armL2.setAttribute("d", "M" + e.x.toFixed(1) + " " + e.y.toFixed(1) + "L" + P.x.toFixed(1) + " " + P.y.toFixed(1));
      j2.setAttribute("cx", e.x.toFixed(1)); j2.setAttribute("cy", e.y.toFixed(1));
      grip.setAttribute("d", "M" + (P.x - 14) + " " + (P.y - 6) + "H" + (P.x + 14) + "M" + (P.x - 14) + " " + (P.y - 6) + "V" + (P.y + 4) + "M" + (P.x + 14) + " " + (P.y - 6) + "V" + (P.y + 4));
      carry.setAttribute("x", (P.x - 17).toFixed(1)); carry.setAttribute("y", P.y.toFixed(1));
    }
    let n = 0, cycles = 0, seq = [], si = 0, st = 0, from = P, speed = 1, target = 1, intrude = false, stTimer = 0;
    function plan() {
      const ty = 386 - 30 * (n + 1);
      seq = [
        { to: { x: 127, y: 282 }, dur: 0.9 },
        { to: { x: 127, y: 342 }, dur: 0.45 },
        { to: { x: 127, y: 342 }, dur: 0.2, act: "grab" },
        { to: { x: 127, y: 282 }, dur: 0.45 },
        { to: { x: 525, y: ty - 70 }, dur: 1.0 },
        { to: { x: 525, y: ty }, dur: 0.45 },
        { to: { x: 525, y: ty }, dur: 0.2, act: "release" },
        { to: { x: 525, y: ty - 70 }, dur: 0.35 },
        { to: { x: 300, y: 200 }, dur: 0.8, act: "done" }
      ];
      si = 0; st = 0; from = { x: P.x, y: P.y };
    }
    function act(a) {
      if (a === "grab") { if (boxEl) boxEl.style.opacity = 0; carry.setAttribute("opacity", 1); }
      if (a === "release") {
        carry.setAttribute("opacity", 0);
        const r = document.createElementNS(NS, "rect");
        r.setAttribute("x", 508); r.setAttribute("y", 386 - 30 * (n + 1)); r.setAttribute("width", 34); r.setAttribute("height", 30);
        r.setAttribute("fill", "#E8EEF7"); r.setAttribute("stroke", "#0A2463"); r.setAttribute("stroke-width", 2);
        pallet.appendChild(r);
        n++; cycles++;
        if (cyc) cyc.textContent = cycles;
      }
      if (a === "done") {
        if (boxEl) boxEl.style.opacity = 1;
        if (n >= 4) { n = 0; while (pallet.firstChild) pallet.removeChild(pallet.firstChild); }
        plan();
      }
    }
    function step(dt) {
      target = intrude ? 0 : 1;
      speed += (target - speed) * Math.min(1, dt / 0.12);
      if (speed < 0.003) speed = 0;
      st += dt * speed;
      const s = seq[si];
      const f = clamp(st / s.dur);
      const e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
      P = { x: from.x + (s.to.x - from.x) * e, y: from.y + (s.to.y - from.y) * e };
      if (f >= 1) {
        from = { x: s.to.x, y: s.to.y };
        const a = s.act;
        si++; st = 0;
        if (a) act(a);
        if (a !== "done" && si >= seq.length) plan();
      }
      render();
    }
    function setIntrude(v) {
      intrude = v;
      sc.classList.toggle("alarm", v);
      btn.setAttribute("aria-pressed", v ? "true" : "false");
      $("span", btn).textContent = v ? "Soltar y rearmar" : "Simular intrusión";
      clearTimeout(stTimer);
      if (v) stEl.textContent = "PARO DE SEGURIDAD · cortina interrumpida";
      else { stEl.textContent = "REARME · AUTO"; stTimer = setTimeout(() => { if (!intrude) stEl.textContent = "AUTO · EN CICLO"; }, 1600); }
    }
    btn.addEventListener("click", () => setIntrude(!intrude));
    const zone = $("#opZone");
    if (zone && finePtr) {
      const g = zone.parentNode;
      g.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setIntrude(true); });
      g.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") setIntrude(false); });
    }
    if (io) new IntersectionObserver((es) => es.forEach((e) => { vis.scene = e.isIntersecting; })).observe(sc);
    plan(); render();
    return { step, render };
  })();

  /* ---------------- Tilt 3D del bento y botones magnéticos ---------------- */
  if (finePtr && !reduce) {
    $$(".bt").forEach((c) => {
      c.addEventListener("pointermove", (e) => {
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty("--rx", ((0.5 - y) * 16).toFixed(2) + "deg");
        c.style.setProperty("--ry", ((x - 0.5) * 16).toFixed(2) + "deg");
        c.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        c.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      });
      c.addEventListener("pointerleave", () => { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); });
    });
    if (mqDesk.matches) {
      $$(".mag").forEach((b) => {
        b.addEventListener("pointermove", (e) => {
          const r = b.getBoundingClientRect();
          b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px " + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + "px";
        });
        b.addEventListener("pointerleave", () => { b.style.translate = ""; });
      });
    }
  }

  /* ---------------- Formulario → WhatsApp ---------------- */
  const form = $("#form");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = (n) => (form.elements[n].value || "").trim();
      const fld = form.elements.nombre.closest(".fld"), err = $(".err", fld);
      if (!v("nombre")) {
        fld.classList.add("bad");
        err.textContent = "Escriba su nombre para que podamos atenderle.";
        form.elements.nombre.focus();
        return;
      }
      fld.classList.remove("bad"); err.textContent = "";
      let m = "Hola, soy " + v("nombre") + (v("empresa") ? " de " + v("empresa") : "") + ". Necesito: " + v("tipo") + ".";
      if (v("msg")) m += " " + v("msg");
      if (v("tel")) m += " Mi teléfono: " + v("tel");
      openWA(m);
    });
    form.elements.nombre.addEventListener("input", () => {
      const f = form.elements.nombre.closest(".fld");
      if (form.elements.nombre.value.trim()) { f.classList.remove("bad"); $(".err", f).textContent = ""; }
    });
  }

  /* ---------------- Bucle de scroll (variables CSS) ---------------- */
  const hdr = $("#hdr"), navLinks = $$(".nav a"), navSecs = navLinks.map((a) => $(a.getAttribute("href")));
  const lineSec = $("#proceso"), track = $("#track"), lineVp = $(".line__viewport"), railNodes = $$(".rail__nodes li");
  const expSec = $("#fabricacion"), expTxt = $("#expTxt");
  const hmiStage = $("#hmiStage"), stepsEl = $("#steps"), ftr = $("#footer"), goCta = $(".go__cta"), waFloat = $("#waFloat");
  const cards = $$(".dcard"), cardTop = [];
  function measureCards() { cards.forEach((c, i) => { cardTop[i] = parseFloat(getComputedStyle(c).top) || 0; }); }

  function updateScroll() {
    const y = scrollY, max = Math.max(1, root.scrollHeight - vh);
    setVar("--page-p", y / max);
    hdr && hdr.classList.toggle("scrolled", y > 8);

    if (hero && !reduce) { const r = hero.getBoundingClientRect(); setVar("--hero-p", clamp(-r.top / (r.height * 0.9))); }

    /* línea de producción: pin horizontal (≥1024) o riel vertical */
    if (lineSec && track) {
      const r = lineSec.getBoundingClientRect();
      if (mqDesk.matches && !reduce) {
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        const xmax = Math.max(0, track.scrollWidth - (lineVp ? lineVp.clientWidth : vw));
        setVar("--line-p", p);
        root.style.setProperty("--line-x", (-p * xmax).toFixed(1) + "px");
        const cur = Math.floor(p * 5 + 0.35);
        railNodes.forEach((n, i) => n.classList.toggle("on", i <= cur && p > 0.001 || i === 0));
      } else {
        const tr = track.getBoundingClientRect();
        setVar("--rail-p", clamp((vh * 0.6 - tr.top) / Math.max(1, tr.height)));
      }
    }

    /* imagen que se abre */
    if (expSec && expTxt) {
      if (reduce) { expTxt.classList.add("on", "full"); }
      else {
        const r = expSec.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        const e = smooth(clamp(p / 0.55));
        setVar("--expand-p", e);
        expTxt.classList.toggle("on", e > 0.55);
        expTxt.classList.toggle("full", e > 0.98);
      }
    }

    if (hmiStage) { const r = hmiStage.getBoundingClientRect(); setVar("--hmi-p", reduce ? 1 : clamp((vh * 0.95 - r.top) / (vh * 0.5))); }
    if (stepsEl) { const r = stepsEl.getBoundingClientRect(); setVar("--steps-p", reduce ? 1 : clamp((vh * 0.85 - r.top) / Math.max(1, r.height + vh * 0.1))); }
    if (ftr) { const r = ftr.getBoundingClientRect(); setVar("--foot-p", reduce ? 1 : clamp((vh - r.top) / (r.height * 0.9))); }

    /* mazo de tarjetas apiladas */
    if (cards.length && !reduce) {
      cards.forEach((c, i) => {
        if (i === cards.length - 1) { setV(c, "--sc", 1); return; }
        const nt = cards[i + 1].getBoundingClientRect().top;
        const p = clamp(1 - (nt - cardTop[i]) / Math.max(1, c.offsetHeight));
        setV(c, "--sc", 1 - 0.05 * p);
      });
    }

    /* navegación activa */
    let act = -1;
    navSecs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= vh * 0.4) act = i; });
    navLinks.forEach((a, i) => a.classList.toggle("on", i === act));

    /* el botón flotante no tapa el CTA final */
    if (goCta && waFloat) {
      const r = goCta.getBoundingClientRect();
      const hide = r.top < vh * 0.9 && r.bottom > 0;
      waFloat.style.opacity = hide ? "0" : "";
      waFloat.style.pointerEvents = hide ? "none" : "";
    }
    geoCheck();
  }

  function onResize() {
    vw = innerWidth; vh = innerHeight;
    flow && flow.build();
    measureMq(); measureCards();
    dirty = true;
  }
  let rz = 0;
  addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(onResize); }, { passive: true });
  addEventListener("scroll", () => { dirty = true; }, { passive: true });

  let last = performance.now(), lastY = scrollY;
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = t; return; }
    if (lenis) lenis.raf(t);
    const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    const y = scrollY, dY = Math.abs(y - lastY);
    vel = vel * 0.9 + (dY / dt) * 0.1;
    lastY = y;
    if (dY > 0 || dirty) { dirty = false; updateScroll(); }
    if (mqs.length) stepMq(dt);
    if (flow && vis.hero) flow.draw(dt);
    if (scene && vis.scene && !reduce) scene.step(dt);
  }

  /* si una foto de stock no carga, queda la composición CSS/SVG de respaldo */
  $$(".frame__img, .go__bg").forEach((img) => {
    img.addEventListener("error", () => img.remove());
    if (img.complete && img.naturalWidth === 0 && img.src) img.remove();
  });

  /* ---------------- Arranque ---------------- */
  initLoader();
  onResize();
  updateScroll();
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureMq(); dirty = true; });
  addEventListener("load", () => { measureMq(); measureCards(); dirty = true; setTimeout(geoCheck, 2000); });
  setTimeout(geoCheck, 2000);
})();
