(function () {
  'use strict';
  var C = window.BUGLAW_CONFIG || {};
  var media = C.media || { type: 'placeholder' };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var scrolly = document.getElementById('scrolly');
  // Preview helper: index.html?only=case shows just the form (used for screenshots and quick checks).
  if (/[?&]only=case\b/.test(location.search)) scrolly.style.display = 'none';
  var stage = scrolly.querySelector('.stage');
  var canvas = document.getElementById('media-canvas');
  var ctx = canvas.getContext('2d');
  var video = document.getElementById('media-video');
  var hint = document.getElementById('scroll-hint');
  var captionEls = stage.querySelectorAll('.caption');
  var caseSection = document.getElementById('case');
  var bookEl = document.getElementById('book');
  var sealedEl = document.getElementById('sealed');

  /* ---------- captions ---------- */
  (C.captions || []).forEach(function (c, i) {
    var el = stage.querySelector('.caption[data-index="' + i + '"]');
    if (el && c.text) el.textContent = c.text;
  });

  /* ---------- scroll progress (0..1 across the animation section) ---------- */
  function progress() {
    var rect = scrolly.getBoundingClientRect();
    var total = scrolly.offsetHeight - window.innerHeight;
    if (total <= 0) return 1;
    return Math.min(1, Math.max(0, -rect.top / total));
  }

  /* ---------- camera: full frame at the start, closer on the book at the end ----------
     Numbers are measured on the 1280x720 frames (last frame = the open book). */
  var IMG_W = 1280, IMG_H = 720;
  var PAGES = { x0: 392, x1: 902, y0: 372, y1: 566 };                    // the two blank pages
  var FOCUS = { x0: 300, x1: 985, y0: 50, y1: 640, cx: 642, cy: 355 };    // face + book
  var T = { frameEnd: 0.85, zoom0: 0.70, zoom1: 0.88, form0: 0.86, form1: 0.93 };

  function clamp01(x) { return Math.min(1, Math.max(0, x)); }
  function ease(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function clampCenter(s, cx, cy, vw, vh) {
    var hw = vw / (2 * s), hh = vh / (2 * s);
    cx = hw * 2 >= IMG_W ? IMG_W / 2 : Math.min(IMG_W - hw, Math.max(hw, cx));
    cy = hh * 2 >= IMG_H ? IMG_H / 2 : Math.min(IMG_H - hh, Math.max(hh, cy));
    return { s: s, ox: vw / 2 - cx * s, oy: vh / 2 - cy * s, cx: cx, cy: cy };
  }
  function pagesOk(v, vw, vh) {
    var l = v.ox + PAGES.x0 * v.s, r = v.ox + PAGES.x1 * v.s;
    var t = v.oy + PAGES.y0 * v.s, b = v.oy + (PAGES.y1 + 70) * v.s;
    return (r - l) >= 440 && l >= 0 && r <= vw && t >= 56 && b <= vh;
  }
  // Where the camera ends: (1) closer on face + book (wide screens), or (2) pulled back so the
  // whole book fits (tall screens such as tablets). Phones fit neither; the form then goes below.
  var endCache = null;
  function endView() {
    var vw = stage.clientWidth || 1, vh = stage.clientHeight || 1;
    if (endCache && endCache.vw === vw && endCache.vh === vh) return endCache;
    var sCover = Math.max(vw / IMG_W, vh / IMG_H);
    var s1 = Math.max(sCover, Math.min(vw / (FOCUS.x1 - FOCUS.x0), vh / (FOCUS.y1 - FOCUS.y0)));
    var v1 = clampCenter(s1, FOCUS.cx, FOCUS.cy, vw, vh);
    var s2 = Math.min(vw / 680, vh / 700);
    var v2 = clampCenter(s2, 645, FOCUS.cy, vw, vh);
    var pick = pagesOk(v1, vw, vh) ? v1 : (pagesOk(v2, vw, vh) ? v2 : v1);
    endCache = { vw: vw, vh: vh, sCover: sCover, v: pick, fits: pagesOk(pick, vw, vh) };
    return endCache;
  }

  function view(p) {
    var vw = stage.clientWidth || 1, vh = stage.clientHeight || 1;
    var e = endView();
    var t = ease((p - T.zoom0) / (T.zoom1 - T.zoom0));
    return clampCenter(lerp(e.sCover, e.v.s, t), lerp(IMG_W / 2, e.v.cx, t), lerp(IMG_H / 2, e.v.cy, t), vw, vh);
  }

  /* ---------- media: placeholder | video | frames ---------- */
  var frames = [], frameCount = 0;

  function sizeCanvas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(stage.clientWidth * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
  }

  function drawFrame(img, v) {
    var k = canvas.width / (stage.clientWidth || 1);
    var sc = v.s * IMG_W / (img.naturalWidth || IMG_W);
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    var x = v.ox * k, y = v.oy * k, w = img.naturalWidth * sc * k, h = img.naturalHeight * sc * k;
    ctx.drawImage(img, x, y, w, h);
    if (y > 0.5 || y + h < canvas.height - 0.5) {      // letterbox: fade the picture's edges into black
      var f = h * 0.14, g1 = ctx.createLinearGradient(0, y, 0, y + f), g2 = ctx.createLinearGradient(0, y + h - f, 0, y + h);
      g1.addColorStop(0, '#050505'); g1.addColorStop(1, 'rgba(5,5,5,0)');
      g2.addColorStop(0, 'rgba(5,5,5,0)'); g2.addColorStop(1, '#050505');
      ctx.fillStyle = g1; ctx.fillRect(0, y, canvas.width, f);
      ctx.fillStyle = g2; ctx.fillRect(0, y + h - f, canvas.width, f);
    }
  }

  function drawPlaceholder(p) {
    var cw = canvas.width, ch = canvas.height;
    var g = ctx.createRadialGradient(cw / 2, ch * 0.55, 10, cw / 2, ch * 0.55, Math.max(cw, ch) * 0.7);
    g.addColorStop(0, 'rgb(' + Math.round(34 + p * 20) + ',' + Math.round(34 + p * 20) + ',' + Math.round(34 + p * 20) + ')');
    g.addColorStop(1, '#050505');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, ch);
  }

  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }

  function setupFrames() {
    var f = media.frames || {};
    frameCount = f.count || 0;
    for (var i = 1; i <= frameCount; i++) {
      var img = new Image();
      img.decoding = 'async';
      img.src = f.path + pad(i, f.pad || 4) + (f.ext || '.webp');
      frames.push(img);
    }
    if (frames[0]) frames[0].onload = function () { render(); };
  }

  function setupVideo() {
    video.src = media.video;
    video.style.display = 'block';
    canvas.style.display = 'none';
    video.addEventListener('loadedmetadata', function () { render(); });
  }

  var mode = media.type;
  if (mode === 'frames' && media.frames && media.frames.count > 0) setupFrames();
  else if (mode === 'video' && media.video) setupVideo();
  else { mode = 'placeholder'; document.body.classList.add('is-placeholder'); }

  /* ---------- the form on the book's pages (wide screens) or below it (phones) ---------- */
  var slot = null, inBook = false;
  function pagesFit() {
    if (mode !== 'frames' || /[?&]only=case\b/.test(location.search)) return false;
    return endView().fits;
  }
  function placeForm() {
    var want = pagesFit();
    if (want === inBook) return;
    inBook = want;
    document.body.classList.toggle('in-book', inBook);
    if (inBook) {
      if (!slot) { slot = document.createElement('div'); slot.className = 'book-slot'; stage.appendChild(slot); }
      slot.appendChild(bookEl);
      stage.appendChild(sealedEl);
    } else {
      caseSection.appendChild(bookEl);
      caseSection.appendChild(sealedEl);
    }
  }

  /* ---------- events for the view tracker (GoatCounter) ---------- */
  var tracked = {};
  function track(name) {
    if (tracked[name] || !(window.goatcounter && window.goatcounter.count)) return; // not loaded yet: try again on the next call
    tracked[name] = true;
    try { window.goatcounter.count({ path: name, title: name, event: true }); } catch (e) {}
  }

  /* ---------- render loop ---------- */
  var ticking = false;
  function render() {
    ticking = false;
    var p = reduceMotion ? 1 : progress();

    if (mode === 'frames') {
      var v = view(p);
      var idx = Math.min(frameCount - 1, Math.round(clamp01(p / T.frameEnd) * (frameCount - 1)));
      for (var k = idx; k >= 0; k--) {
        if (frames[k] && frames[k].complete && frames[k].naturalWidth) { drawFrame(frames[k], v); break; }
      }
      if (inBook) {
        var a = ease((p - T.form0) / (T.form1 - T.form0));
        slot.style.left = (v.ox + PAGES.x0 * v.s) + 'px';
        slot.style.top = (v.oy + PAGES.y0 * v.s) + 'px';
        slot.style.width = ((PAGES.x1 - PAGES.x0) * v.s) + 'px';
        slot.style.height = ((PAGES.y1 - PAGES.y0) * v.s) + 'px';
        slot.style.setProperty('--k', v.s.toFixed(3));
        slot.style.opacity = a;
        slot.style.visibility = a > 0.02 ? 'visible' : 'hidden';
        slot.style.pointerEvents = a > 0.6 ? 'auto' : 'none';
      }
    } else if (mode === 'video') {
      if (video.duration) {
        var tt = p * (video.duration - 0.05);
        if (Math.abs(video.currentTime - tt) > 0.02) video.currentTime = tt;
      }
    } else {
      drawPlaceholder(p);
    }

    (C.captions || []).forEach(function (c, i) {
      var el = captionEls[i];
      if (el) el.classList.toggle('on', p >= c.from && p <= c.to);
    });
    if (hint) hint.style.opacity = p > 0.03 ? '0' : '1';
    if (p >= 0.95) track('buglaw-book-reached');
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(render); } }

  sizeCanvas();
  placeForm();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { endCache = null; sizeCanvas(); placeForm(); render(); });
  render();

  /* ---------- three stops: back view -> facing with the book -> open book with the form ----------
     One scroll (wheel, swipe or key) moves to the next stop; the page never rests between them. */
  var STOPS = [0, 0.38, 1];
  var anim = null, queued = 0, lastWheel = 0, lastAbs = 0, lastDir = 0, peak = 0, armed = false;
  function range() { var top = scrolly.offsetTop; return { top: top, total: Math.max(1, scrolly.offsetHeight - window.innerHeight) }; }
  function yFor(i) { var r = range(); return r.top + STOPS[i] * r.total; }
  function inZone() { var r = range(), y = window.scrollY; return y >= r.top - 2 && y <= r.top + r.total + 2; }
  function nearest() {
    var r = range(), p = (window.scrollY - r.top) / r.total, best = 0;
    for (var i = 1; i < STOPS.length; i++) if (Math.abs(STOPS[i] - p) < Math.abs(STOPS[best] - p)) best = i;
    return best;
  }
  function goTo(i) {
    var from = window.scrollY, to = yFor(i), t0 = performance.now(), dur = reduceMotion ? 0 : 750;
    if (anim) cancelAnimationFrame(anim);
    (function step(now) {
      var k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      window.scrollTo(0, from + (to - from) * e);
      if (k < 1) { anim = requestAnimationFrame(step); return; }
      anim = null;
      if (queued) { var q = queued; queued = 0; intent(q); }   // a push that came during the jump
    })(t0);
  }
  // dir: +1 down, -1 up. Returns true if the stops handled it (the page shouldn't scroll on its own).
  function intent(dir) {
    if (!inZone() || /[?&]only=case\b/.test(location.search)) return false;
    if (anim) { queued = dir; return true; }
    var i = nearest();
    if (dir > 0 && i === STOPS.length - 1) return false;        // last stop: let the page scroll on
    if (dir < 0 && i === 0) return false;
    goTo(i + dir);
    return true;
  }
  // A wheel or trackpad gesture sends many events plus a glide. Only a *new* push counts as a step:
  // after a pause, when the scroll speeds up again (a fresh swipe during the glide), or a direction change.
  window.addEventListener('wheel', function (e) {
    if (!e.deltaY || !inZone()) return;
    var now = performance.now(), gap = now - lastWheel, abs = Math.abs(e.deltaY), dir = e.deltaY > 0 ? 1 : -1;
    // a speed-up counts only after the current swipe has slowed to under half its peak
    var fresh = gap > 180 || dir !== lastDir || (armed && abs >= 6 && abs > lastAbs * 1.8);
    if (fresh) { peak = abs; armed = false; }
    else { peak = Math.max(peak, abs); if (abs <= peak * 0.5) armed = true; }
    lastWheel = now; lastAbs = abs; lastDir = dir;
    var i = nearest();
    var edge = (dir > 0 && i === STOPS.length - 1) || (dir < 0 && i === 0);
    if (edge && !anim && fresh) return;                     // past the first/last stop: normal scroll
    e.preventDefault();
    if (fresh) intent(dir);
  }, { passive: false });
  var touchY = null, touchUsed = false;
  window.addEventListener('touchstart', function (e) { touchY = e.touches[0].clientY; touchUsed = false; }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (touchY === null || !inZone()) return;
    var dy = touchY - e.touches[0].clientY, dir = dy > 0 ? 1 : -1, i = nearest();
    if ((dir > 0 && i === STOPS.length - 1 && !anim) || (dir < 0 && i === 0 && !anim)) return;
    if (e.target.closest && e.target.closest('input, button')) return;
    e.preventDefault();
    if (!touchUsed && Math.abs(dy) > 24) { touchUsed = true; intent(dir); }
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    var down = ['ArrowDown', 'PageDown', ' ', 'Spacebar'].indexOf(e.key) >= 0, up = ['ArrowUp', 'PageUp'].indexOf(e.key) >= 0;
    if ((down || up) && intent(down ? 1 : -1)) e.preventDefault();
  });
  // Scrollbar drags or anything else that leaves the page between stops: settle on the nearest one.
  var settleTimer = null;
  window.addEventListener('scroll', function () {
    if (anim) return;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (anim || !inZone()) return;
      var i = nearest(), d = Math.abs(window.scrollY - yFor(i));
      var r = range();
      if (d > 4 && window.scrollY < r.top + r.total - 2) goTo(i);
    }, 160);
  }, { passive: true });

  var tgDirect = document.getElementById('tg-direct');
  if (tgDirect) tgDirect.addEventListener('click', function () { track('buglaw-telegram-click'); });

  /* ---------- optional pictures for the book and the sealed book ---------- */
  var book = document.getElementById('book');
  var sealedBook = document.getElementById('sealed-book');
  if (C.bookImage) { book.classList.add('has-image'); book.style.backgroundImage = 'url("' + C.bookImage + '")'; }
  if (C.sealedImage) { sealedBook.classList.add('has-image'); sealedBook.style.backgroundImage = 'url("' + C.sealedImage + '")'; }

  /* ---------- the form ---------- */
  var errorEl = document.getElementById('form-error');
  var sealed = document.getElementById('sealed');
  var demoNote = document.getElementById('demo-note');
  var tgNote = document.getElementById('tg-note');

  function valid() {
    var ok = true, first = null;
    Array.prototype.forEach.call(book.querySelectorAll('input'), function (el) {
      var bad = el.required && !el.value.trim();
      el.classList.toggle('bad', bad);
      if (bad && !first) first = el;
      if (bad) ok = false;
    });
    if (first) first.focus();
    return ok;
  }

  function data() {
    var d = {};
    Array.prototype.forEach.call(book.querySelectorAll('input'), function (el) { d[el.name] = el.value.trim(); });
    return d;
  }

  function caseText(d) {
    return 'Platform: ' + (d.platform || '-') + '\nProgram: ' + (d.program || '-') + '\nReport: ' + (d.report || '-') +
      '\nWhat they decided: ' + (d.decision || '-') + '\nWhat I think is fair: ' + (d.fair || '-') + '\nHow to reach me: ' + d.contact;
  }

  function send(d) {
    var form = C.form || {};
    if (form.endpoint) {
      return fetch(form.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(d)
      }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return 'sent'; });
    }
    var body = caseText(d);
    if (form.telegram) {
      // Opens the visitor's Telegram on a chat with BugLaw, the case already typed in; they press Send.
      var url = 'https://t.me/' + form.telegram.replace(/^@/, '') + '?text=' + encodeURIComponent('New BugLaw case\n\n' + body);
      var win = window.open(url, '_blank', 'noopener');
      if (!win) window.location.href = url;
      return Promise.resolve('telegram');
    }
    if (form.email) {
      window.location.href = 'mailto:' + form.email + '?subject=' + encodeURIComponent('New case: ' + d.program) +
        '&body=' + encodeURIComponent(body);
      return Promise.resolve('mail');
    }
    return Promise.resolve('demo');
  }

  book.addEventListener('submit', function (e) {
    e.preventDefault();
    errorEl.textContent = '';
    if (!valid()) { errorEl.textContent = 'Add how to reach you, so we can answer.'; return; }
    var btn = book.querySelector('.seal');
    btn.disabled = true;
    send(data()).then(function (how) {
      if (how !== 'demo') track('buglaw-case-sent');
      book.classList.add('closing');
      setTimeout(function () {
        book.hidden = true;
        sealed.hidden = false;
        demoNote.hidden = how !== 'demo';
        tgNote.hidden = how !== 'telegram';
        if (!inBook) sealed.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }, reduceMotion ? 0 : 1300);
    }).catch(function () {
      btn.disabled = false;
      track('buglaw-case-failed');
      var tg = (C.form || {}).telegram;
      if (tg) {
        var link = 'https://t.me/' + tg.replace(/^@/, '') + '?text=' + encodeURIComponent('New BugLaw case\n\n' + caseText(data()));
        errorEl.innerHTML = 'The case could not be sent. <a href="' + link + '" target="_blank" rel="noopener">Send it on Telegram</a> instead.';
      } else {
        errorEl.textContent = 'The case could not be sent. Try again, or write to us directly.';
      }
    });
  });
})();
