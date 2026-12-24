// Service pages (/function-halls, /decoration, /photography, /makeup-mehendi,
// /dj-sound, /priests): occasion chips pre-fill the quote form, the form
// validates (Indian mobile) and opens a pre-filled WhatsApp message to Eventpe
// that names the exact service. No dependencies.
(function () {
  'use strict';
  var form = document.getElementById('svc-form');
  if (!form) return;
  var cfg = {};
  try { cfg = JSON.parse(document.getElementById('ep-config').textContent); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var service = form.getAttribute('data-service');
  var slug = form.getAttribute('data-slug');

  // ---------- prefill: occasion chips and ?event= / ?guests= ----------
  function setSel(el, val) {
    if (!el || !val) return false;
    for (var i = 0; i < el.options.length; i++) {
      if (el.options[i].value === val) {
        el.value = val;
        el.classList.add('just-filled');
        setTimeout(function () { el.classList.remove('just-filled'); }, 1800);
        if (el.getAttribute('aria-invalid')) validate();
        return true;
      }
    }
    return false;
  }
  function goToForm() {
    $('quote').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    var first = $('s-name');
    if (first && !first.value) setTimeout(function () { first.focus({ preventScroll: true }); }, 450);
  }
  // Highlight the chip that matches the chosen event type.
  function paintChips() {
    var v = $('s-event').value;
    [].forEach.call(document.querySelectorAll('a[data-occasion]'), function (a) {
      var on = a.getAttribute('data-occasion') === v;
      a.classList.toggle('is-picked', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  $('s-event').addEventListener('change', paintChips);
  var qs = new URLSearchParams(location.search);
  setSel($('s-event'), qs.get('event'));
  setSel($('s-guests'), qs.get('guests'));
  paintChips();
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-occasion]');
    if (!a) return;
    e.preventDefault();
    setSel($('s-event'), a.getAttribute('data-occasion'));
    paintChips();
    goToForm();
  });

  // ---------- validation ----------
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
  $('s-date').min = todayStr();
  function validate() {
    var ok = true;
    var name = $('s-name'), phone = $('s-phone'), ev = $('s-event'), guests = $('s-guests'), date = $('s-date');
    ok = showErr(name, 'se-name', name.value.trim().length < 2 ? 'Please enter your name.' : '') && ok;
    var ph = normPhone(phone.value);
    ok = showErr(phone, 'se-phone', !ph ? 'Please enter your mobile number.' : (!/^[6-9]\d{9}$/.test(ph) ? 'Please enter a valid 10 digit Indian mobile number.' : '')) && ok;
    ok = showErr(ev, 'se-event', !ev.value ? 'Please choose an option.' : '') && ok;
    ok = showErr(guests, 'se-guests', !guests.value ? 'Please choose a guest count.' : '') && ok;
    var dateOk = showErr(date, 'se-date', date.value && date.value < todayStr() ? 'This date is in the past. Please pick an upcoming date.' : '');
    if (!dateOk) $('s-more').open = true;
    return dateOk && ok;
  }
  ['s-name', 's-phone', 's-event', 's-guests', 's-date'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('blur', function () { if (el.getAttribute('aria-invalid')) validate(); });
    el.addEventListener('change', function () { if (el.getAttribute('aria-invalid')) validate(); });
  });

  // ---------- message ----------
  function label(id) { var el = $(id); return el && el.value ? el.options[el.selectedIndex].text : ''; }
  function niceDate(v) {
    if (!v) return '';
    var d = new Date(v + 'T00:00:00');
    return isNaN(d) ? v : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function collect() {
    return {
      name: $('s-name').value.trim(),
      phone: '+91' + normPhone($('s-phone').value),
      service: service,
      eventType: label('s-event'),
      guests: label('s-guests'),
      date: $('s-date').value,
      area: $('s-area').value.trim(),
      notes: $('s-notes').value.trim(),
      source: 'eventpe.in' + slug + ' quote form',
      page: location.href,
      submittedAt: new Date().toISOString()
    };
  }
  function message(d) {
    var lines = ['Namaskaram Eventpe! I would like a quote for ' + d.service + '.', '', 'Service: ' + d.service, 'Name: ' + d.name, 'Phone: ' + d.phone, 'Event: ' + d.eventType, 'Guests: ' + d.guests];
    if (d.date) lines.push('Date: ' + niceDate(d.date));
    if (d.area) lines.push('Area: ' + d.area);
    if (d.notes) lines.push('Notes: ' + d.notes);
    lines.push('', 'From: eventpe.in' + slug);
    return lines.join('\n');
  }
  function waLink(text) { return 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(text); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var result = $('svc-result');
  function render(state, msg) {
    var html = '';
    if (state === 'sent' && !msg) html = '<h3>Thank you! We have your details.</h3>';
    else {
      html += '<h3>' + (state === 'sent' ? 'Thank you! We have your details.' : 'Your ' + esc(service) + ' enquiry is ready.') + '</h3>';
      if (cfg.wa) {
        html += '<p>Tap below to send it to Eventpe on WhatsApp. Your message is already typed for you.</p>';
        html += '<div class="cta-row"><a class="btn btn-wa" id="svc-wa-send" href="' + waLink(msg) + '" target="_blank" rel="noopener">Send on WhatsApp</a></div>';
        if (state === 'failed') html += '<p class="fine">Our form could not save a copy just now, so please send it on WhatsApp.</p>';
      } else html += '<p>Copy the message below and send it to Eventpe.</p>';
      html += '<details class="copy-fb"' + (cfg.wa ? '' : ' open') + '><summary>' + (cfg.wa ? 'WhatsApp not opening? Copy the message' : 'Your message') + '</summary>';
      html += '<label for="s-msg" class="sr-only">Your enquiry message</label><textarea id="s-msg" readonly>' + esc(msg) + '</textarea><div class="cta-row"><button type="button" class="btn btn-primary btn-sm" id="s-copy">Copy message</button></div><p class="fine" id="s-copy-status" role="status"></p></details>';
    }
    result.className = 'result' + (state === 'failed' ? ' warn' : '');
    result.innerHTML = html;
    result.hidden = false;
    result.focus();
    var btn = $('s-copy');
    if (btn) btn.addEventListener('click', function () {
      var ta = $('s-msg');
      var done = function () { $('s-copy-status').textContent = 'Copied. Paste it in your message to Eventpe.'; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
    });
  }

  // Exposed for automated checks.
  window.EventpeService = { collect: collect, message: message, waLink: waLink, validate: validate, service: service };

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    if (!validate()) {
      var bad = form.querySelector('[aria-invalid="true"]');
      if (bad) bad.focus();
      return;
    }
    if ($('s-web').value) { render('sent', ''); return; } // bot trap
    var data = collect();
    var msg = message(data);
    // WhatsApp first, inside the click so pop-up blockers allow it.
    if (cfg.wa) window.open(waLink(msg), '_blank', 'noopener');
    form.setAttribute('data-wa-url', cfg.wa ? waLink(msg) : '');
    if (!cfg.endpoint) { render('ready', msg); return; }
    busy = true;
    var sb = form.querySelector('button[type="submit"]');
    sb.disabled = true;
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    fetch(cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); render('sent', msg); })
      .catch(function () { render('failed', msg); })
      .then(function () { clearTimeout(timer); busy = false; sb.disabled = false; });
  });
})();
