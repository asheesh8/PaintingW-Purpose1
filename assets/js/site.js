/* Painting With Purpose, demo 1: menu, solid header, hero clips, project gallery, forms. No libraries. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var body = document.body;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  /* menu: full screen sheet under the header; Menu / Close */
  var menu = $('#menu'), btn = $('.menu-btn'), shut;
  function setMenu(open) {
    clearTimeout(shut);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(function () { body.classList.add('menu-open'); });
    } else {
      body.classList.remove('menu-open');
      shut = setTimeout(function () { menu.hidden = true; }, 350);
    }
  }
  btn.addEventListener('click', function () { setMenu(menu.hidden || !body.classList.contains('menu-open')); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) { setMenu(false); btn.focus(); }
  });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  /* scroll: the header turns solid once past the top; nothing else is tied to scroll */
  var ticking = false;
  /* the header goes clear (white logo and links) while a full-width photo is under it */
  var darks = $$('[data-dark]');
  function onScroll() {
    ticking = false;
    body.classList.toggle('scrolled', window.scrollY > 40);
    var h = 40, w = document.documentElement.clientWidth; /* not innerWidth, which counts a classic (Windows) scrollbar */
    body.classList.toggle('ondark', darks.some(function (el) {
      var r = el.getBoundingClientRect();
      return r.top <= 1 && r.bottom > h && r.left <= 1 && r.right >= w - 1;
    }));
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* hero clips: only present once the mp4s are dropped in; the still shows until a clip can play */
  var clips = $$('video.clip');
  if (clips.length && !still) {
    var tall = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
    var start = function (v) {
      var small = window.innerWidth < 1100;
      var src = (tall && v.dataset.srcTall) || (small && v.dataset.srcSm) || v.dataset.src || v.dataset.srcSm || v.dataset.srcTall;
      if (!src) return;
      if (!v.src) {
        v.src = src;
        v.addEventListener('playing', function () { v.classList.add('ready'); });
        /* loop by dissolving back to the still (the clip's first frame), then playing again */
        v.addEventListener('ended', function () {
          v.classList.remove('ready');
          setTimeout(function () { v.currentTime = 0; v.play().catch(function () {}); }, 900);
        });
      }
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    };
    if ('IntersectionObserver' in window) {
      var vo = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) start(e.target);
          else if (e.target.src) e.target.pause();
        });
      }, { rootMargin: '200px 0px' });
      clips.forEach(function (v) { vo.observe(v); });
    } else clips.forEach(start);
  }

  /* home hero: the walkthrough loop behind the logo; phones get the tall cut, smaller screens the 720p one */
  var loop = $('.hero-loop');
  if (loop && !still) {
    var tallScreen = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
    loop.src = tallScreen ? loop.dataset.srcTall : window.innerWidth < 1100 ? loop.dataset.srcSm : loop.dataset.src;
    loop.addEventListener('playing', function () { loop.classList.add('ready'); });
    var go = loop.play();
    if (go && go.catch) go.catch(function () {});
  }

  /* contact: a "Request a proposal" link from a service preselects it */
  var want = new URLSearchParams(location.search).get('service');
  if (want) $$('select[name="service"] option').forEach(function (o) { if (o.dataset.k === want) o.selected = true; });

  /* Work: gallery tiles and legacy project links open the same complete story. */
  var dlg = $('.job-dlg');
  if (dlg && dlg.showModal) {
    var opener, active, previousHash;
    var tiles = $$('[data-job]');
    var close = $('[data-close]', dlg);

    function openJob(tile, linked) {
      var key = tile.dataset.job;
      var article = document.getElementById('job-' + key);
      var heading = document.getElementById('title-' + key);
      if (!article || !heading) return;
      opener = tile;
      active = '#' + article.id;
      previousHash = linked ? '#project-gallery' : location.hash;
      $$('.job', dlg).forEach(function (a) { a.hidden = a !== article; });
      dlg.setAttribute('aria-labelledby', heading.id);
      if (linked) tile.scrollIntoView({ block: 'nearest' });
      else history.replaceState(null, '', active);
      if (!dlg.open) dlg.showModal();
      heading.focus({ preventScroll: true });
      dlg.scrollTop = 0;
    }

    function openFromHash() {
      var target = tiles.find(function (tile) { return location.hash === '#job-' + tile.dataset.job; });
      if (target) openJob(target, true);
      else if (dlg.open) dlg.close();
    }

    tiles.forEach(function (tile) {
      tile.addEventListener('click', function () { openJob(tile, false); });
    });
    close.addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) {
      if (e.target !== dlg) return;
      var r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
    });
    dlg.addEventListener('close', function () {
      if (location.hash === active) history.replaceState(null, '', previousHash || location.pathname + location.search);
      if (opener) opener.focus({ preventScroll: true });
      active = null;
    });
    window.addEventListener('hashchange', openFromHash);
    openFromHash();
  }

  /* About: one chapter at a time, with a keyboard and touch-friendly timeline. */
  var about = $('[data-about-timeline]');
  if (about) {
    var years = $('[role="tablist"]', about), yearTabs = $$('[role="tab"]', years);
    var chapters = $$('[data-timeline-panel]', about), hoverTimer;
    function showChapter(index, focus) {
      clearTimeout(hoverTimer);
      yearTabs.forEach(function (tab, i) {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        chapters[i].hidden = i !== index;
      });
      if (focus) yearTabs[index].focus({ preventScroll: true });
    }
    yearTabs.forEach(function (tab, i) {
      chapters[i].setAttribute('role', 'tabpanel');
      chapters[i].setAttribute('aria-labelledby', tab.id);
      chapters[i].tabIndex = 0;
      tab.addEventListener('click', function () { showChapter(i, false); });
      tab.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') hoverTimer = setTimeout(function () {
          if (!chapters.some(function (panel) { return panel.contains(document.activeElement); })) showChapter(i, false);
        }, 140);
      });
      tab.addEventListener('pointerleave', function () { clearTimeout(hoverTimer); });
      tab.addEventListener('keydown', function (e) {
        var next, count = yearTabs.length;
        if (e.key === 'ArrowRight') next = (i + 1) % count;
        else if (e.key === 'ArrowLeft') next = (i + count - 1) % count;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = count - 1;
        else return;
        e.preventDefault();
        showChapter(next, true);
      });
    });
    showChapter(0, false);
    years.hidden = false;
  }

  /* Services: interactive view of the existing service-area map, without a third-party map load. */
  var area = $('[data-service-map]');
  if (area) {
    var map = $('.sa-map', area), viewport = $('.area-viewport', area);
    var controls = $('[data-map-controls]', area), coverage = $('#service-coverage');
    var regions = $$('[data-map-region]', area);
    var minus = $('[data-map-zoom="-1"]', area), plus = $('[data-map-zoom="1"]', area);
    var start = [0, 0, 760, 755], box = start.slice(), drag;
    var places = {
      all: { box: start, copy: coverage.textContent },
      vt: { box: [220, 32, 490, 690], copy: 'Vermont: We serve the entire state, from our office in Winooski.' },
      ny: { box: [50, 55, 460, 670], copy: 'New York: We serve Clinton, Essex, Warren and Washington counties.' },
      nh: { box: [315, 185, 445, 570], copy: 'New Hampshire: We serve Grafton, Sullivan and Cheshire counties.' }
    };

    function paintMap() {
      box[0] = Math.min(Math.max(0, box[0]), start[2] - box[2]);
      box[1] = Math.min(Math.max(0, box[1]), start[3] - box[3]);
      map.setAttribute('viewBox', box.join(' '));
      var zoomed = box[2] < start[2] || box[3] < start[3];
      viewport.classList.toggle('is-zoomed', zoomed);
      minus.disabled = !zoomed;
      plus.disabled = box[2] <= 180 || box[3] <= 180;
    }

    regions.forEach(function (button) {
      button.addEventListener('click', function () {
        var selected = button.dataset.mapRegion;
        box = places[selected].box.slice();
        coverage.textContent = places[selected].copy;
        regions.forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
        paintMap();
      });
    });

    $$('[data-map-zoom]', area).forEach(function (button) {
      button.addEventListener('click', function () {
        var factor = button.dataset.mapZoom === '1' ? 0.76 : 1 / 0.76;
        var w = Math.min(start[2], box[2] * factor), h = Math.min(start[3], box[3] * factor);
        box = [box[0] + (box[2] - w) / 2, box[1] + (box[3] - h) / 2, w, h];
        paintMap();
      });
    });

    viewport.addEventListener('pointerdown', function (e) {
      if (!viewport.classList.contains('is-zoomed') || e.button !== 0 || !e.isPrimary) return;
      var matrix = map.getScreenCTM();
      if (!matrix || !matrix.a || !matrix.d) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: box[0], top: box[1], sx: matrix.a, sy: matrix.d };
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('is-dragging');
    });
    viewport.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      box[0] = drag.left - (e.clientX - drag.x) / drag.sx;
      box[1] = drag.top - (e.clientY - drag.y) / drag.sy;
      paintMap();
    });
    viewport.addEventListener('lostpointercapture', function () {
      drag = null; viewport.classList.remove('is-dragging');
    });
    viewport.addEventListener('keydown', function (e) {
      var shift = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!shift || !viewport.classList.contains('is-zoomed')) return;
      e.preventDefault();
      box[0] += shift[0] * box[2] / 10; box[1] += shift[1] * box[3] / 10;
      paintMap();
    });
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'group');
    viewport.setAttribute('aria-label', 'Service area map. Use arrow keys to move after zooming.');
    controls.hidden = false;
    paintMap();
  }

  /* where this visit came from, saved on the first page they land on (later pages only show this site as the referrer) */
  var leadSource = (function () {
    var q = new URLSearchParams(location.search), src = '';
    if (q.get('utm_source')) src = [q.get('utm_source'), q.get('utm_medium'), q.get('utm_campaign')].filter(Boolean).join(' / ');
    else if (document.referrer) { try { var r = new URL(document.referrer); if (r.origin !== location.origin) src = r.hostname; } catch (e) {} }
    try {
      var saved = sessionStorage.getItem('lead_src');
      if (saved && !src) return saved;
      if (src || !saved) sessionStorage.setItem('lead_src', src || 'direct');
    } catch (e) {}
    return src || 'direct';
  })();

  /* Validate forms, then send the estimate or prepare a career email draft. */
  var phoneOk = function (v) { var d = v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10; };
  $$('[data-form]').forEach(function (form) {
    form.dataset.loadedAt = Date.now();
    var heard = form.elements.heard, other = form.elements.heard_other;
    if (heard && other) {
      var syncReferral = function () {
        var show = heard.value === 'Other';
        var field = other.closest('[data-heard-other]');
        field.hidden = !show;
        other.disabled = !show;
        other.required = show;
        if (!show) {
          field.classList.remove('bad');
          other.removeAttribute('aria-invalid');
          var error = $('.err', field);
          if (error) error.hidden = true;
        }
      };
      heard.addEventListener('change', syncReferral);
      window.addEventListener('pageshow', syncReferral);
      syncReferral();
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.dataset.sending) return;
      var bad = $$('[required]', form).filter(function (i) {
        var ok = i.value.trim() !== '' && i.checkValidity() && (i.name !== 'phone' || !form.dataset.endpoint || phoneOk(i.value));
        var f = i.closest('.field');
        if (f) {
          f.classList.toggle('bad', !ok);
          var m = $('.err', f);
          if (!m) {
            m = document.createElement('small');
            m.className = 'err';
            m.id = 'err-' + (form.dataset.form || 'f') + '-' + i.name;
            m.setAttribute('aria-live', 'polite');
            f.appendChild(m);
            i.setAttribute('aria-describedby', m.id);
          }
          m.textContent = i.value.trim() === '' ? 'Required' : (i.type === 'email' ? 'Check this email address' : i.name === 'phone' ? 'Enter a 10-digit phone number' : 'Check this field');
          m.hidden = ok;
        }
        i.setAttribute('aria-invalid', String(!ok));
        return !ok;
      });
      if (bad.length) { bad[0].focus(); return; }
      var s = $('.submit', form), err = $('.form-err', form);
      var done = function () { $('.form-ok', form).hidden = false; if (s) s.hidden = true; track('generate_lead', { form_name: form.dataset.form || 'estimate', page_path: location.pathname }); };
      var v = function (n) { var f = form.elements[n]; return f ? f.value.trim() : ''; };
      if (form.dataset.emailTo) {
        var details = [['Name', v('name')], ['Email', v('email')], ['Phone', v('phone')], ['Town', v('town')], ['Years of experience', v('years')]]
          .filter(function (p) { return p[1]; }).map(function (p) { return p[0] + ': ' + p[1]; });
        var draft = details.concat(['', 'About my experience:', v('exp')]).join('\r\n');
        var draftLink = $('[data-career-draft]', form);
        draftLink.href = 'mailto:' + form.dataset.emailTo +
          '?subject=' + encodeURIComponent('Painting With Purpose career inquiry') + '&body=' + encodeURIComponent(draft);
        $('.form-ok', form).hidden = false;
        draftLink.click();
        return;
      }
      if (!form.dataset.endpoint) return;

      /* the portal takes one free-text message, so address, timing and referral ride along at its top */
      var referral = v('heard') === 'Other' ? 'Other: ' + v('heard_other') : v('heard');
      var extra = [['Address', v('address')], ['Timing', v('timing')], ['Heard about us', referral]]
        .filter(function (p) { return p[1]; }).map(function (p) { return p[0] + ': ' + p[1]; });
      var body = {
        org: form.dataset.org, name: v('name'), email: v('email'), phone: v('phone'), service: v('service'),
        message: extra.concat(v('msg') ? [(extra.length ? '\n' : '') + v('msg')] : []).join('\n'), town: v('town'),
        page: location.pathname,
        source: leadSource,
        consent_text: ($('.consent', form) || {}).textContent || '',
        hp_fax2: v('hp_fax2'),
        address: v('address'), timing: v('timing'), heard: referral, msg: v('msg'),
        elapsed_ms: Date.now() - (+form.dataset.loadedAt || 0),
      };
      form.dataset.sending = '1';
      if (err) err.hidden = true;
      if (s) { s.disabled = true; s.dataset.label = s.textContent; s.textContent = 'Sending…'; }
      var fail = function (msg) {
        delete form.dataset.sending;
        if (s) { s.disabled = false; s.textContent = s.dataset.label; }
        if (err) { err.textContent = (msg || 'That didn’t go through.') + ' You can also call or text 802-PAINTER.'; err.hidden = false; }
      };
      fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) { if (res.ok && res.j.ok) done(); else fail(res.j.error); })
        .catch(function () { fail('We couldn’t reach our server.'); });
    });
  });
})();

document.querySelectorAll('[data-detail-lens]').forEach(function (photo) {
  var image = photo.querySelector('img');
  var mouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hint = photo.querySelector('.painting-invite');
  var projectLink = photo.querySelector('.painting-project-link');
  if (hint && !mouse) hint.textContent = 'Tap to open the project, or press and hold for a close-up.';
  /* the lens shows the largest file in the srcset, so the close-up stays sharp */
  var full = (image.getAttribute('srcset') || '').split(',').map(function (c) {
    var p = c.trim().split(/\s+/);
    return { src: p[0], w: parseInt(p[1], 10) || 0 };
  }).sort(function (a, b) { return b.w - a.w; })[0];
  var zoomSrc = (full && full.src) || image.currentSrc || image.src;
  var big = new Image();
  var bigReady = false;
  big.onload = function () { bigReady = true; scheduleRender(); };
  var lens = document.createElement('span');
  lens.className = 'painting-lens';
  lens.setAttribute('aria-hidden', 'true');
  photo.appendChild(lens);
  var palette = document.createElement('span');
  palette.className = 'painting-palette';
  palette.setAttribute('aria-hidden', 'true');
  var swatches = Array.from({ length: 3 }, function () {
    var swatch = document.createElement('span');
    palette.appendChild(swatch);
    return swatch;
  });
  photo.appendChild(palette);
  var sample = document.createElement('canvas');
  sample.width = 7;
  sample.height = 7;
  var context = sample.getContext('2d', { willReadFrequently: true });
  var unavailable = false;

  function updatePalette(x, y, width, height, spread) {
    if (unavailable || !context) return;
    var radius = Math.max(3, Math.round(spread));
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, 7, 7);
    // Draw the full source at the lens scale so responsive image density
    // cannot shift the sampled crop relative to the CSS background.
    var scale = 7 / (radius * 2);
    context.drawImage(image, 3.5 - x * scale, 3.5 - y * scale, width * scale, height * scale);
    try {
      var colors = context.getImageData(0, 0, 7, 7).data;
      var center = 24 * 4;
      function distance(offset) {
        return Math.hypot(colors[offset] - colors[center],
          colors[offset + 1] - colors[center + 1], colors[offset + 2] - colors[center + 2]);
      }
      // Keep swatches near the pointed-at color when the patch crosses an edge.
      var offsets = [center];
      [[22, 23, 17, 16], [26, 25, 31, 32]].forEach(function (neighbors) {
        var match = neighbors.map(function (pixel) { return pixel * 4; }).find(function (offset) {
          return colors[offset + 3] && distance(offset) <= 36;
        });
        offsets.push(match === undefined ? center : match);
      });
      swatches.forEach(function (swatch, i) {
        var offset = offsets[i];
        var hex = '#' + Array.from(colors.slice(offset, offset + 3), function (value) {
          return value.toString(16).padStart(2, '0');
        }).join('').toUpperCase();
        swatch.style.setProperty('--sample-color', hex);
        swatch.textContent = hex;
      });
      palette.classList.add('has-colors');
    } catch (error) {
      if (error.name !== 'SecurityError') throw error;
      unavailable = true;
    }
  }

  var pointer;
  var frame = 0;

  function hide() {
    pointer = null;
    photo.classList.remove('lens-active');
  }

  function render() {
    frame = 0;
    if (!pointer || !image.naturalWidth) return;
    var bounds = image.getBoundingClientRect();
    var container = photo.getBoundingClientRect();
    var x = pointer.clientX - bounds.left;
    var y = pointer.clientY - bounds.top;
    if (x < 0 || y < 0 || x >= bounds.width || y >= bounds.height) {
      hide();
      return;
    }

    var radius = lens.offsetWidth / 2;
    var centerX = Math.max(radius, Math.min(x, bounds.width - radius));
    var centerY = Math.max(radius, Math.min(y, bounds.height - radius));
    var cover = Math.max(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
    var width = image.naturalWidth * cover;
    var height = image.naturalHeight * cover;
    var position = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
    var sourceX = centerX + (width - bounds.width) * position[0] / 100;
    var sourceY = centerY + (height - bounds.height) * position[1] / 100;
    var zoom = 2.4;

    lens.style.transform = 'translate3d(' + (bounds.left - container.left + centerX - radius) +
      'px, ' + (bounds.top - container.top + centerY - radius) + 'px, 0)';
    if (!big.src) big.src = zoomSrc;
    lens.style.backgroundImage = 'url("' + (bigReady ? zoomSrc : image.currentSrc) + '")';
    lens.style.backgroundSize = width * zoom + 'px ' + height * zoom + 'px';
    lens.style.backgroundPosition = (radius - sourceX * zoom) + 'px ' + (radius - sourceY * zoom) + 'px';
    updatePalette(sourceX, sourceY, width, height, radius / zoom * .3);
    var paletteWidth = palette.offsetWidth;
    var paletteHeight = palette.offsetHeight;
    var paletteX = Math.max(0, Math.min(centerX - paletteWidth / 2, bounds.width - paletteWidth));
    var paletteY = centerY + radius + 8;
    if (paletteY + paletteHeight > bounds.height) paletteY = centerY - radius - paletteHeight - 8;
    palette.style.transform = 'translate3d(' + (bounds.left - container.left + paletteX) +
      'px, ' + (bounds.top - container.top + Math.max(0, paletteY)) + 'px, 0)';
    photo.classList.add('lens-active');
  }

  function scheduleRender() {
    if (pointer && !frame) frame = requestAnimationFrame(render);
  }

  photo.addEventListener('pointermove', function (event) {
    if (event.pointerType !== 'mouse') return;
    if (event.target.closest('a')) {
      hide();
      return;
    }
    pointer = event;
    scheduleRender();
  });
  photo.addEventListener('pointerleave', hide);

  /* touch: press and hold for the lens, then drag it; a quick swipe still scrolls the page */
  var hold = 0, holding = false, start;
  photo.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1 || e.target.closest('a')) return;
    var t = e.touches[0];
    start = { x: t.clientX, y: t.clientY };
    clearTimeout(hold);
    hold = setTimeout(function () {
      holding = true;
      pointer = { clientX: start.x, clientY: start.y };
      scheduleRender();
    }, 220);
  }, { passive: true });
  photo.addEventListener('touchmove', function (e) {
    if (e.touches.length !== 1) { release(); return; }
    var t = e.touches[0];
    if (holding) {
      e.preventDefault();
      pointer = { clientX: t.clientX, clientY: t.clientY };
      scheduleRender();
    } else if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) {
      clearTimeout(hold);
      start = null;
    }
  }, { passive: false });
  function release() { clearTimeout(hold); holding = false; start = null; hide(); }
  photo.addEventListener('touchend', function (e) {
    var end = e.changedTouches[0];
    var open = projectLink && start && !holding && end && !e.touches.length &&
      Math.hypot(end.clientX - start.x, end.clientY - start.y) <= 10;
    var wasHolding = holding;
    release();
    // Leave normal swipe/scroll and the native project link alone.
    if (open || wasHolding) {
      if (e.cancelable) e.preventDefault();
      if (open) projectLink.click();
    }
  }, { passive: false });
  photo.addEventListener('touchcancel', release);
  photo.addEventListener('contextmenu', function (e) { if (holding) e.preventDefault(); });
  window.addEventListener('scroll', function () { if (!holding) hide(); }, { passive: true });
  image.addEventListener('load', scheduleRender);
  new ResizeObserver(scheduleRender).observe(image);
});

/* Lead and contact events for Google Tag Manager (GTM_ID in tools/build.py) and, if it is on the page, the GA4 tag (GA_ID).
   Each one is pushed to the dataLayer as { event: name, ...params } so a Tag Manager Custom Event trigger can fire on it. */
function track(name, params) {
  try { /* tracking must never get in the way of the form or a link */
    params = params || {};
    var ev = { event: name };
    for (var k in params) ev[k] = params[k];
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(ev);
    if (typeof window.gtag === 'function') window.gtag('event', name, params);
  } catch (e) {}
}
document.addEventListener('click', function (e) {
  var a = e.target && e.target.closest && e.target.closest('a[href^="tel:"], a[href^="mailto:"]');
  if (!a) return;
  var tel = a.getAttribute('href').indexOf('tel:') === 0;
  track(tel ? 'click_to_call' : 'email_click', { link_text: (a.textContent || '').trim().slice(0, 60), page_path: location.pathname });
});
