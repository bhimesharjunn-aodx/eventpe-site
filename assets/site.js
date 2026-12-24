// Eventpe site script (every page): mobile menu drawer, smart sticky bar,
// prefill, package tabs + guest selector, "Plan my event" form. No dependencies.
(function () {
  'use strict';
  var cfg = {};
  try { cfg = JSON.parse(document.getElementById('ep-config').textContent); } catch (e) {}

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var desk = window.matchMedia ? matchMedia('(min-width: 900px)') : { matches: false };
  var menuOpen = false;

  // ---------- smart sticky bar (mobile) ----------
  // Hidden while the hero CTAs are on screen, shown once they scroll away,
  // hidden again while the enquiry form (or anything below it) is in view.
  var bar = document.querySelector('[data-mbar]');
  var heroCta = document.querySelector('[data-hero-cta]');
  var stops = [].slice.call(document.querySelectorAll('[data-bar-stop]'));
  var past = !heroCta, atForm = false;
  function paintBar() {
    if (!bar) return;
    var on = past && !atForm && !menuOpen;
    bar.classList.toggle('is-on', on);
    bar.setAttribute('aria-hidden', on ? 'false' : 'true');
    if ('inert' in bar) bar.inert = !on;
    document.body.classList.toggle('mbar-on', on);
  }
  function headH() { var h = document.querySelector('.site-head'); return h ? h.offsetHeight : 64; }
  function measure() {
    var vh = window.innerHeight;
    if (heroCta) past = heroCta.getBoundingClientRect().bottom < headH();
    else past = window.scrollY > 240;
    atForm = stops.some(function (el) { return el.getBoundingClientRect().top < vh * 0.9; });
    paintBar();
  }
  if (bar) {
    if ('IntersectionObserver' in window) {
      if (heroCta) new IntersectionObserver(function (es) {
        var e = es[es.length - 1];
        past = !e.isIntersecting && e.boundingClientRect.top < 0;
        paintBar();
      }, { rootMargin: '-' + headH() + 'px 0px 0px 0px' }).observe(heroCta);
      else window.addEventListener('scroll', function () { var p = window.scrollY > 240; if (p !== past) { past = p; paintBar(); } }, { passive: true });
      var seen = {};
      stops.forEach(function (el, i) {
        new IntersectionObserver(function (es) {
          var e = es[es.length - 1];
          // In view, or already scrolled past it (footer): keep the bar away.
          seen[i] = e.isIntersecting || e.boundingClientRect.top < 0;
          atForm = Object.keys(seen).some(function (k) { return seen[k]; });
          paintBar();
        }, { rootMargin: '0px 0px -10% 0px' }).observe(el);
      });
    } else {
      var ticking = false;
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () { ticking = false; measure(); });
      }, { passive: true });
    }
    measure();
  }

  // ---------- mobile menu drawer ----------
  var menuBtn = document.querySelector('[data-menu-btn]');
  var drawer = document.querySelector('[data-drawer]');
  var scrim = document.querySelector('[data-drawer-scrim]');
  var closeTimer;
  function focusables() {
    return [menuBtn].concat([].slice.call(drawer.querySelectorAll('a[href], button:not([disabled])')));
  }
  function setMenu(open, returnFocus) {
    if (!menuBtn || !drawer || open === menuOpen) return;
    menuOpen = open;
    clearTimeout(closeTimer);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var lbl = menuBtn.querySelector('[data-menu-label]');
    if (lbl) lbl.textContent = open ? 'Close' : 'Menu';
    document.body.classList.toggle('menu-open', open);
    if (open) {
      drawer.hidden = false; if (scrim) scrim.hidden = false;
      void drawer.offsetHeight; // start the slide-down transition from the closed state
      drawer.classList.add('is-open'); if (scrim) scrim.classList.add('is-open');
      var first = drawer.querySelector('a[href]');
      if (first) first.focus({ preventScroll: true });
    } else {
      drawer.classList.remove('is-open'); if (scrim) scrim.classList.remove('is-open');
      closeTimer = setTimeout(function () { if (!menuOpen) { drawer.hidden = true; if (scrim) scrim.hidden = true; } }, reduce ? 0 : 240);
      if (returnFocus) menuBtn.focus();
    }
    paintBar();
  }
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', function () { setMenu(!menuOpen, true); });
    if (scrim) scrim.addEventListener('click', function () { setMenu(false, true); });
    drawer.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false, false); });
    document.addEventListener('keydown', function (e) {
      if (!menuOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); setMenu(false, true); return; }
      if (e.key === 'Tab') { // keep focus inside the button + drawer while open
        var f = focusables(), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    var onDesk = function () { if (desk.matches) setMenu(false, false); };
    if (desk.addEventListener) desk.addEventListener('change', onDesk);
  }

  // ---------- package tabs (mobile: one package at a time) ----------
  var pkTabs = [].slice.call(document.querySelectorAll('[data-pk-tab]'));
  function showPkg(id, focus) {
    pkTabs.forEach(function (t) {
      var on = t.getAttribute('data-pk-tab') === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    document.querySelectorAll('.pkg[data-pkg]').forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-pkg') === id); });
  }
  function pkRoles() { // tabpanel roles only while the tabs are shown (mobile)
    document.querySelectorAll('.pkg[data-pkg]').forEach(function (c) {
      if (desk.matches) { c.removeAttribute('role'); c.setAttribute('aria-labelledby', 'pkh-' + c.getAttribute('data-pkg')); }
      else { c.setAttribute('role', 'tabpanel'); c.setAttribute('aria-labelledby', 'pktab-' + c.getAttribute('data-pkg')); }
    });
  }
  if (pkTabs.length) {
    pkRoles();
    if (desk.addEventListener) desk.addEventListener('change', pkRoles);
    pkTabs.forEach(function (t, i) {
      t.addEventListener('click', function () { showPkg(t.getAttribute('data-pk-tab')); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? pkTabs.length - 1 : null;
        if (n === null) return;
        e.preventDefault();
        showPkg(pkTabs[(n + pkTabs.length) % pkTabs.length].getAttribute('data-pk-tab'), true);
      });
    });
  }

  var form = document.getElementById('plan-form');
  var $ = function (id) { return document.getElementById(id); };

  // ---------- prefill from query string or data-prefill ----------
  function applyPrefill(qs) {
    if (!form || !qs) return false;
    var p = new URLSearchParams(qs);
    var did = false;
    function setSel(el, val) {
      if (!el || !val) return;
      for (var i = 0; i < el.options.length; i++) {
        if (el.options[i].value === val) {
          el.value = val; did = true;
          el.classList.add('just-filled');
          setTimeout(function () { el.classList.remove('just-filled'); }, 1800);
          return;
        }
      }
    }
    setSel($('f-event'), p.get('event'));
    setSel($('f-guests'), p.get('guests'));
    // Older link ids still work (e.g. ?service=caterers from v1 links).
    var legacy = { caterers: 'catering', decorators: 'decoration', 'photo-video': 'photography', 'function-hall': 'function-halls', priest: 'priests' };
    var svc = p.get('service');
    if (p.get('package')) setSel($('f-interest'), 'package:' + p.get('package'));
    if (svc) setSel($('f-interest'), 'service:' + (legacy[svc] || svc));
    if (p.get('addon')) setSel($('f-interest'), 'addon:' + p.get('addon'));
    return did;
  }
  function goToForm() {
    var sec = $('plan');
    if (!sec) { location.href = '/#plan'; return; }
    sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    var first = $('f-name');
    if (first && !first.value) setTimeout(function () { first.focus({ preventScroll: true }); }, 450);
  }
  if (location.search) applyPrefill(location.search);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-prefill]');
    if (!a || !form) return;
    e.preventDefault();
    applyPrefill(a.getAttribute('data-prefill'));
    goToForm();
  });

  // ---------- package guest-count selector ----------
  var bandLabels = { '50-100': '50 to 100 guests', '100-250': '100 to 250 guests', '250-500': '250 to 500 guests' };
  function setBand(band) {
    document.querySelectorAll('.pkg').forEach(function (card) {
      var prices = {};
      try { prices = JSON.parse(card.getAttribute('data-prices')); } catch (e) {}
      var priceEl = card.querySelector('[data-price]');
      if (priceEl && prices[band]) priceEl.textContent = prices[band];
      var lbl = card.querySelector('[data-band-label]');
      if (lbl) lbl.textContent = bandLabels[band] || band;
      var cta = card.querySelector('[data-pkg-cta]');
      if (cta) {
        var q = 'package=' + card.getAttribute('data-pkg') + '&guests=' + band;
        cta.setAttribute('data-prefill', q);
        cta.setAttribute('href', '?' + q + '#plan');
      }
      var wa = card.querySelector('[data-pkg-wa]');
      if (wa) {
        var links = {};
        try { links = JSON.parse(card.getAttribute('data-wa')); } catch (e) {}
        if (links[band]) wa.setAttribute('href', links[band]);
      }
    });
  }
  document.querySelectorAll('input[name="band"]').forEach(function (r) {
    r.addEventListener('change', function () { if (r.checked) setBand(r.value); });
  });

  // ---------- form ----------
  if (!form) return;

  function normPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    else if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }
  function showErr(input, errId, msg) {
    var el = $(errId);
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', errId);
      el.textContent = msg; el.hidden = false;
    } else {
      input.removeAttribute('aria-invalid');
      el.textContent = ''; el.hidden = true;
    }
    return !msg;
  }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  var dateIn = $('f-date');
  if (dateIn) dateIn.min = todayStr();

  function validate() {
    var ok = true;
    var name = $('f-name'), phone = $('f-phone'), ev = $('f-event'), date = $('f-date');
    ok = showErr(name, 'e-name', name.value.trim().length < 2 ? 'Please enter your name.' : '') && ok;
    var ph = normPhone(phone.value);
    ok = showErr(phone, 'e-phone', !ph ? 'Please enter your mobile number.' : (!/^[6-9]\d{9}$/.test(ph) ? 'Please enter a valid 10 digit Indian mobile number.' : '')) && ok;
    ok = showErr(ev, 'e-event', !ev.value ? 'Please choose the type of event.' : '') && ok;
    var dateOk = showErr(date, 'e-date', date.value && date.value < todayStr() ? 'This date is in the past. Please pick an upcoming date.' : '');
    if (!dateOk && $('f-more')) $('f-more').open = true; // the date lives in the optional section
    ok = dateOk && ok;
    return ok;
  }
  ['f-name', 'f-phone', 'f-event', 'f-date'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('blur', function () { if (el.getAttribute('aria-invalid')) validate(); });
    el.addEventListener('change', function () { if (el.getAttribute('aria-invalid')) validate(); });
  });

  function label(sel) {
    var el = $(sel);
    return el && el.value ? el.options[el.selectedIndex].text : '';
  }
  function niceDate(v) {
    if (!v) return '';
    var d = new Date(v + 'T00:00:00');
    return isNaN(d) ? v : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function collect() {
    return {
      name: $('f-name').value.trim(),
      phone: '+91' + normPhone($('f-phone').value),
      eventType: label('f-event'),
      date: $('f-date').value,
      guests: label('f-guests'),
      interest: $('f-interest').value ? label('f-interest') : 'Not sure, please suggest',
      budget: $('f-budget').value.trim(),
      notes: $('f-notes').value.trim(),
      source: 'eventpe.in plan-my-event form',
      page: location.href,
      submittedAt: new Date().toISOString()
    };
  }
  function message(d) {
    var lines = ['Namaskaram Eventpe! I would like to plan an event.', '', 'Name: ' + d.name, 'Phone: ' + d.phone, 'Event: ' + d.eventType];
    if (d.date) lines.push('Date: ' + niceDate(d.date));
    if (d.guests) lines.push('Guests: ' + d.guests);
    lines.push('Interested in: ' + d.interest);
    if (d.budget) lines.push('Budget: ' + d.budget);
    if (d.notes) lines.push('Notes: ' + d.notes);
    return lines.join('\n');
  }
  function waLink(text) { return 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(text); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var result = $('plan-result');
  // state: 'ready' (WhatsApp opened / ready), 'sent' (endpoint accepted), 'failed' (endpoint error)
  function render(state, msg) {
    var html = '';
    if (state === 'sent' && !msg) {
      html = '<h3>Thank you! We have your details.</h3>';
    } else {
      if (cfg.wa) {
        html += '<h3>' + (state === 'sent' ? 'Thank you! We have your details.' : 'Your enquiry is ready.') + '</h3>';
        html += '<p>Tap below to send it to Eventpe on WhatsApp. Your message is already typed for you.</p>';
        html += '<div class="cta-row"><a class="btn btn-wa" id="wa-send" href="' + waLink(msg) + '" target="_blank" rel="noopener">Send on WhatsApp</a></div>';
        if (state === 'failed') html += '<p class="fine">Our form could not save a copy just now, so please send it on WhatsApp.</p>';
        html += '<details class="copy-fb"><summary>WhatsApp not opening? Copy the message</summary>';
      } else {
        html += '<h3>' + (state === 'failed' ? 'We could not send the form just now.' : (state === 'sent' ? 'Thank you! We have your details.' : 'Your enquiry message is ready.')) + '</h3>';
        html += cfg.email ? '<p>Copy the message below and send it to Eventpe by email.</p>' : '<p>Copy the message below and keep it handy.</p>';
        html += '<div>';
      }
      html += '<label for="f-msg" class="sr-only">Your enquiry message</label><textarea id="f-msg" readonly>' + esc(msg) + '</textarea><div class="cta-row"><button type="button" class="btn btn-primary btn-sm" id="copy-msg">Copy message</button>';
      if (cfg.email) html += '<a class="btn btn-outline btn-sm" href="mailto:' + esc(cfg.email) + '?subject=' + encodeURIComponent('Event enquiry') + '&body=' + encodeURIComponent(msg) + '">Email Eventpe</a>';
      html += '</div><p class="fine" id="copy-status" role="status"></p>' + (cfg.wa ? '</details>' : '</div>');
    }
    result.className = 'result' + (state === 'failed' ? ' warn' : '');
    result.innerHTML = html;
    result.hidden = false;
    result.focus();
    var copyBtn = $('copy-msg');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var ta = $('f-msg');
      var done = function () { $('copy-status').textContent = 'Copied. Paste it in your message to Eventpe.'; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
    });
  }

  // Exposed for automated checks: build the WhatsApp URL for the current form values.
  window.EventpeForm = { collect: collect, message: message, waLink: waLink, validate: validate };

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    if (!validate()) {
      var bad = form.querySelector('[aria-invalid="true"]');
      if (bad) bad.focus();
      return;
    }
    if ($('f-web').value) { render('sent', ''); return; } // bot trap

    var data = collect();
    var msg = message(data);

    // 1. WhatsApp first, inside the click so pop-up blockers allow it.
    if (cfg.wa) window.open(waLink(msg), '_blank', 'noopener');
    form.setAttribute('data-wa-url', cfg.wa ? waLink(msg) : '');

    if (!cfg.endpoint) { render('ready', msg); return; }

    // 2. Optional endpoint: also POST a copy. text/plain avoids a CORS preflight; the body is JSON.
    busy = true;
    var btn = form.querySelector('button[type="submit"]');
    var old = btn.textContent;
    btn.textContent = 'Sending...';
    btn.disabled = true;
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    fetch(cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); render('sent', msg); })
      .catch(function () { render('failed', msg); })
      .then(function () { clearTimeout(timer); busy = false; btn.textContent = old; btn.disabled = false; });
  });
})();
