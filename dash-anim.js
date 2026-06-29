// Shared dashboard animation engine for Astrello / Care Compass pages.
// - Count-up of numeric values when they scroll into view
// - Bars + percentage tracks that grow on scroll (staggered, bottom/left origin)
// - Hover focus on chart bars (brighten hovered, dim the rest)
// - Animated conic "countdown" donuts
// Respects prefers-reduced-motion.

const REDUCE = (typeof matchMedia !== 'undefined') &&
  matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// Parse a compact numeric token like "$60.4M", "55,126", "+1,204 QoQ", "90%", "1.112".
// Returns null for anything that is not essentially "[prefix]number[suffix]".
function parseNumeric(raw) {
  const t = (raw || '').trim();
  if (!t) return null;
  const m = t.match(/^([^\d]*?)(\d[\d,]*(?:\.\d+)?)([^\d]*)$/);
  if (!m) return null;
  const pre = m[1], numStr = m[2], suf = m[3];
  if (pre.length > 6) return null;     // long prefix => it's prose, not a stat
  if (suf.length > 7) return null;     // long suffix => prose
  const value = parseFloat(numStr.replace(/,/g, ''));
  if (!isFinite(value)) return null;
  const dec = numStr.includes('.') ? (numStr.split('.')[1] || '').length : 0;
  const hasComma = numStr.includes(',');
  return { pre, suf, value, dec, hasComma, original: t };
}

function fmt(info, current) {
  let body;
  if (info.hasComma) {
    body = current.toLocaleString('en-US', {
      minimumFractionDigits: info.dec, maximumFractionDigits: info.dec
    });
  } else {
    body = current.toFixed(info.dec);
  }
  return info.pre + body + info.suf;
}

function animateCount(el) {
  const info = el._cu;
  const dur = 1100 + Math.min(Math.abs(info.value), 4000) * 0.05;
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const e = easeOutCubic(p);
    el.textContent = fmt(info, info.value * e);
    if (p < 1) requestAnimationFrame(tick);
    else el.textContent = info.original; // snap to exact original glyphs
  };
  requestAnimationFrame(tick);
}

function collectCountTargets(scopeSelectors) {
  const out = [];
  scopeSelectors.forEach((sel) => {
    document.querySelectorAll(sel).forEach((scope) => {
      scope.querySelectorAll('*').forEach((el) => {
        if (el.childElementCount !== 0) return;       // leaf only
        if (el.dataset.cuDone) return;
        const info = parseNumeric(el.textContent);
        if (!info || info.value === 0) return;
        el.dataset.cuDone = '1';
        el._cu = info;
        out.push(el);
      });
    });
  });
  return out;
}

function barHost(bar) {
  return bar.closest('.ast-tile') || bar.closest('.ast-mock-body') ||
         bar.closest('.ast-card') || bar.closest('.ast-dash') ||
         bar.closest('.ast-mock') || bar.parentElement;
}

// Some dashboards build progress fills inline without the .ast-bar-fill class
// (e.g. width:72%;height:100%;border-radius:9999px). Tag those so the same
// pipeline animates them.
function tagImplicitBars(scopeSelectors) {
  scopeSelectors.forEach((sel) => {
    document.querySelectorAll(sel).forEach((scope) => {
      scope.querySelectorAll('div').forEach((el) => {
        if (el.classList.contains('ast-bar-fill')) return;
        const s = el.getAttribute('style') || '';
        if (!/background/.test(s)) return;
        const horiz = /height:\s*100%/.test(s) &&
                      /width:\s*\d{1,2}(?:\.\d+)?%/.test(s) &&
                      /border-radius:\s*9999px/.test(s);
        // Vertical column bar: percentage height, fixed narrow width.
        const vert = /height:\s*\d{1,2}(?:\.\d+)?%/.test(s) &&
                     /width:\s*100%/.test(s) &&
                     /max-width/.test(s);
        if (horiz || vert) el.classList.add('ast-bar-fill');
      });
    });
  });
}

function prepareBars() {
  const bars = Array.from(document.querySelectorAll('.ast-bar-fill'));
  bars.forEach((bar) => {
    // Orientation from inline geometry: a horizontal track fill has a width
    // percentage below 100% (e.g. 72%); everything else is a vertical column.
    const w = (bar.style.width || '').trim();
    const horizontal = /%$/.test(w) && w !== '100%';
    const vertical = !horizontal;
    bar._vertical = vertical;
    // Fix latent layout bug: percentage-height bars sit in auto-height flex
    // columns and resolve to 0px. Stretch the wrapper, then resolve the bar's
    // percentage height to explicit pixels so it renders reliably.
    if (vertical && /%$/.test(bar.style.height || '')) {
      const p = bar.parentElement;
      const pIsColumn = p && getComputedStyle(p).flexDirection === 'column';
      if (pIsColumn) {
        p.style.height = '100%';
        p.style.alignSelf = 'stretch';
        p.style.justifyContent = 'flex-end';
      }
      const basis = p ? p.getBoundingClientRect().height : 0;
      const pct = parseFloat(bar.style.height);
      if (basis > 4 && isFinite(pct)) bar.style.height = (basis * pct / 100) + 'px';
    }
    // Chart group = nearest container so bars stagger and the hover-focus
    // effect dims peers in the same chart.
    const group = barHost(bar);
    const groupBars = Array.from(group ? group.querySelectorAll('.ast-bar-fill') : [bar]);
    bar._group = groupBars;
    bar._idx = Math.max(0, groupBars.indexOf(bar));
    bar.style.animation = 'none';
    bar.style.cursor = 'pointer';
    if (!REDUCE) {
      bar.style.transition = 'transform .85s cubic-bezier(.16,1,.3,1), filter .25s ease, box-shadow .25s ease';
      bar.style.transformOrigin = vertical ? 'bottom center' : 'left center';
      bar.style.transform = vertical ? 'scaleY(0)' : 'scaleX(0)';
    }
    bar.addEventListener('mouseenter', () => {
      groupBars.forEach((s) => {
        if (s === bar) { s.style.filter = 'brightness(1.22)'; s.style.boxShadow = '0 0 14px rgba(201,164,92,0.45)'; }
        else { s.style.filter = 'brightness(0.5) saturate(0.7)'; }
      });
    });
    bar.addEventListener('mouseleave', () => {
      groupBars.forEach((s) => { s.style.filter = ''; s.style.boxShadow = ''; });
    });
  });
  return bars;
}

const BAR_TRANS = 'transform .85s cubic-bezier(.16,1,.3,1), filter .25s ease, box-shadow .25s ease';

function collapseBar(bar) {
  if (REDUCE) return;
  bar.style.transition = 'none';
  bar.style.transform = bar._vertical ? 'scaleY(0)' : 'scaleX(0)';
}

function growBar(bar) {
  if (REDUCE) { bar.style.transform = ''; return; }
  bar.style.transition = BAR_TRANS;
  bar.style.transitionDelay = (bar._idx * 85) + 'ms';
  requestAnimationFrame(() => {
    bar.style.transform = bar._vertical ? 'scaleY(1)' : 'scaleX(1)';
  });
}

// Conic countdown donuts: any element whose inline background is a conic-gradient
// with a single percentage stop gets swept from 0 to that value.
function prepareDonuts() {
  const donuts = [];
  document.querySelectorAll('[style*="conic-gradient"]').forEach((el) => {
    const bg = el.style.background || '';
    const m = bg.match(/conic-gradient\(([^)]*?)(\d+(?:\.\d+)?)%/);
    if (!m) return;
    el._donutFull = bg;
    el._donutTarget = parseFloat(m[2]);
    if (!REDUCE) el.style.background = bg.replace(m[2] + '%', '0%');
    donuts.push(el);
  });
  return donuts;
}

function sweepDonut(el) {
  if (REDUCE) { el.style.background = el._donutFull; return; }
  const target = el._donutTarget;
  const dur = 1200;
  const start = performance.now();
  const base = el._donutFull;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const v = (target * easeOutCubic(p)).toFixed(1);
    el.style.background = base.replace(/(\d+(?:\.\d+)?)%/, v + '%');
    if (p < 1) requestAnimationFrame(tick);
    else el.style.background = base;
  };
  requestAnimationFrame(tick);
}

// Line charts: <path data-line-draw> strokes draw on with stroke-dashoffset,
// their sibling <path data-area-grow> / <circle data-line-dot> fade in.
function prepareLines() {
  const paths = Array.from(document.querySelectorAll('path[data-line-draw]'));
  paths.forEach((p) => {
    let len = 0;
    try { len = p.getTotalLength(); } catch (e) { len = 0; }
    p._lineDraw = true;
    p._len = len;
    const svg = p.closest('svg');
    p._extras = svg ? Array.from(svg.querySelectorAll('[data-area-grow],[data-line-dot]')) : [];
    if (!REDUCE && len > 0) {
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      p.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(.16,1,.3,1)';
      p._extras.forEach((e) => { e.style.transition = 'opacity .7s ease .5s'; });
    }
  });
  return paths;
}

function collapseLine(p) {
  if (REDUCE) return;
  p.style.transition = 'none';
  if (p._len) p.style.strokeDashoffset = p._len;
  p._extras.forEach((e) => { e.style.transition = 'none'; e.style.opacity = '0'; });
}

function drawLine(p) {
  if (REDUCE) { p.style.strokeDashoffset = 0; p._extras.forEach((e) => { e.style.opacity = '1'; }); return; }
  p.style.transition = 'stroke-dashoffset 1.5s cubic-bezier(.16,1,.3,1)';
  p._extras.forEach((e) => { e.style.transition = 'opacity .7s ease .5s'; });
  requestAnimationFrame(() => {
    p.style.strokeDashoffset = 0;
    p._extras.forEach((e) => { e.style.opacity = '1'; });
  });
}

// Generic stagger-in for list/card groups inside dashboards: the leaf-most
// flex-column / grid containers with >=3 children get their children faded +
// lifted in, one after another.
function isListContainer(el) {
  const s = el.getAttribute('style') || '';
  if (/display:\s*grid/.test(s)) return true;
  if (/display:\s*flex/.test(s) && /flex-direction:\s*column/.test(s)) return true;
  return false;
}

function prepareStagger(scopeSelectors) {
  const candidates = new Set();
  scopeSelectors.forEach((sel) => {
    document.querySelectorAll(sel).forEach((scope) => {
      scope.querySelectorAll('div').forEach((el) => {
        if (el.closest('[data-gpt-chat]')) return; // handled by the scripted chat sequence
        const kids = Array.from(el.children).filter((c) => c.tagName === 'DIV' || c.tagName === 'SPAN');
        if (kids.length >= 3 && isListContainer(el)) candidates.add(el);
      });
    });
  });
  // Keep only leaf-most groups (no candidate descendant) to avoid nested double-animation.
  const groups = [];
  candidates.forEach((c) => {
    let hasInner = false;
    candidates.forEach((o) => { if (o !== c && c.contains(o)) hasInner = true; });
    if (hasInner) return;
    const items = Array.from(c.children);
    c._stagger = items;
    if (!REDUCE) {
      items.forEach((it) => {
        it.style.transition = 'opacity .5s ease, transform .55s cubic-bezier(.16,1,.3,1)';
        it.style.opacity = '0';
        it.style.transform = 'translateY(10px)';
      });
    }
    groups.push(c);
  });
  return groups;
}

function hideStagger(c) {
  if (REDUCE) return;
  c._stagger.forEach((it) => { it.style.transition = 'none'; it.style.opacity = '0'; it.style.transform = 'translateY(10px)'; });
}

function revealStagger(c) {
  if (REDUCE) { c._stagger.forEach((it) => { it.style.opacity = ''; it.style.transform = ''; }); return; }
  c._stagger.forEach((it, i) => {
    it.style.transition = 'opacity .5s ease, transform .55s cubic-bezier(.16,1,.3,1)';
    it.style.transitionDelay = (i * 65) + 'ms';
    requestAnimationFrame(() => { it.style.opacity = '1'; it.style.transform = 'none'; });
  });
}

export function initDashAnim(opts) {
  opts = opts || {};
  const scopes = opts.countScopes || ['.ast-mock'];

  const countEls = collectCountTargets(scopes);
  tagImplicitBars(scopes);
  const bars = prepareBars();
  const donuts = prepareDonuts();
  const lines = prepareLines();
  const staggerGroups = prepareStagger(scopes);

  // Build animation "units": each knows what to observe, how to play, and how
  // to reset, plus which tour dash (if any) it lives in.
  const units = [];
  countEls.forEach((el) => {
    units.push({ target: el, dash: el.closest('.ast-dash'), play: () => animateCount(el), reset: () => {} });
  });
  const barGroups = new Map();
  bars.forEach((bar) => {
    const host = barHost(bar);
    if (!barGroups.has(host)) barGroups.set(host, []);
    barGroups.get(host).push(bar);
  });
  barGroups.forEach((groupBars, host) => {
    if (!host) return;
    units.push({
      target: host, dash: host.closest('.ast-dash'),
      play: () => groupBars.forEach((b) => growBar(b)),
      reset: () => groupBars.forEach((b) => collapseBar(b))
    });
  });
  donuts.forEach((d) => {
    units.push({ target: d, dash: d.closest('.ast-dash'), play: () => sweepDonut(d), reset: () => { if (!REDUCE) d.style.background = d._donutFull.replace(/(\d+(?:\.\d+)?)%/, '0%'); } });
  });
  lines.forEach((p) => {
    units.push({ target: p, dash: p.closest('.ast-dash'), play: () => drawLine(p), reset: () => collapseLine(p) });
  });
  staggerGroups.forEach((c) => {
    units.push({ target: c, dash: c.closest('.ast-dash'), play: () => revealStagger(c), reset: () => hideStagger(c) });
  });

  if (!('IntersectionObserver' in window)) {
    units.forEach((u) => u.play());
    return;
  }

  const obs = new IntersectionObserver((entries, observer) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const u = en.target._unit;
      if (u) u.play();
      observer.unobserve(en.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

  units.forEach((u) => { u.target._unit = u; obs.observe(u.target); });

  // Replay hook for the pinned tour: when a dash becomes active, reset its
  // units and play them again so each panel animates as you scroll to it.
  window.__dashReplay = (dashEl) => {
    if (!dashEl) return;
    const list = units.filter((u) => u.dash === dashEl);
    list.forEach((u) => u.reset());
    requestAnimationFrame(() => requestAnimationFrame(() => list.forEach((u) => u.play())));
  };
}
