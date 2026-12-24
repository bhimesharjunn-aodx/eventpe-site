// Eventpe /catering and /catering/<area>: menu tabs, dish picker with per-category limits, the
// "Send My Menu on WhatsApp" link and the catering quote form. No dependencies.
// Rules: "Any 1" sections swap the pick when you tap another dish; "Any 2"
// sections stop at the limit and show a hint (tap a picked dish to remove it).
// On locality pages the menu panel has data-area ("Gachibowli, Hyderabad") and
// the form an Area field, so both WhatsApp messages carry an "Area:" line.
// On occasion pages (/catering/housewarming-catering-hyderabad etc.) the panel and
// form carry data-occasion, so both messages carry an "Occasion:" line, and
// "Use this menu" buttons (data-combo) fill the picker with a sample menu.
(function () {
  'use strict';
  var cfg = {};
  try { cfg = JSON.parse(document.getElementById('ep-config').textContent); } catch (e) {}
  var $ = function (id) { return document.getElementById(id); };
  var waLink = function (text) { return 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(text); };
  var HELLO = 'Namaskaram Eventpe! ';

  // ---------- tabs ----------
  var tabs = [].slice.call(document.querySelectorAll('[data-menu-tab]'));
  function showMenu(id, focus) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-menu-tab') === id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    document.querySelectorAll('.menu-panel').forEach(function (p) { p.hidden = p.getAttribute('data-menu') !== id; });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { showMenu(t.getAttribute('data-menu-tab')); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = tabs[(i + d + tabs.length) % tabs.length];
      showMenu(n.getAttribute('data-menu-tab'), true);
    });
  });

  // ---------- picker ----------
  // picks[menuId][catId] = [dish, ...] in the order they were picked.
  var picks = {};
  var panels = [].slice.call(document.querySelectorAll('.menu-panel'));

  function menuInfo(panel) {
    return {
      id: panel.getAttribute('data-menu'),
      name: panel.getAttribute('data-menu-name'),
      tag: panel.getAttribute('data-menu-tag'),
      area: panel.getAttribute('data-area') || '',
      occasion: panel.getAttribute('data-occasion') || '',
      occasionFor: panel.getAttribute('data-occasion-for') || '',
      min: Number(panel.getAttribute('data-min')) || 0,
      total: Number(panel.getAttribute('data-total')) || 0
    };
  }
  function panelFor(id) { return document.querySelector('.menu-panel[data-menu="' + id + '"]'); }
  function count(menuId) {
    var n = 0, p = picks[menuId] || {};
    for (var k in p) n += p[k].length;
    return n;
  }
  // [{ name, limit, dishes }] for every pickable category of a menu, in page order.
  function groups(menuId) {
    var panel = panelFor(menuId);
    if (!panel) return [];
    return [].slice.call(panel.querySelectorAll('.cat[data-limit]')).map(function (c) {
      var id = c.getAttribute('data-cat');
      return { name: c.getAttribute('data-cat-name'), limit: Number(c.getAttribute('data-limit')), dishes: ((picks[menuId] || {})[id] || []).slice() };
    });
  }
  function included(menuId) {
    var panel = panelFor(menuId);
    if (!panel) return [];
    return [].slice.call(panel.querySelectorAll('.cat-included .dish span')).map(function (s) { return s.textContent; });
  }
  function guestsOf(menuId) {
    var panel = panelFor(menuId), el = panel && panel.querySelector('[data-guests]');
    var v = el ? parseInt(el.value, 10) : NaN;
    return isNaN(v) || v < 1 ? '' : String(v);
  }

  // The WhatsApp message for "Send My Menu on WhatsApp".
  function menuMessage(menuId) {
    var m = menuInfo(panelFor(menuId));
    var n = count(menuId), g = guestsOf(menuId);
    var lines = m.occasion
      ? [HELLO + 'I would like a catering quote for my ' + m.occasionFor + ' in Hyderabad, from the ' + m.name + ' (' + m.tag + ').', '', 'Occasion: ' + m.occasion]
      : [HELLO + 'I would like a catering quote' + (m.area ? ' in ' + m.area : '') + ' for the ' + m.name + ' (' + m.tag + ').', ''];
    if (m.area) lines.push('Area: ' + m.area);
    lines.push('Guests: ' + (g || 'not sure yet'));
    if (n) {
      lines.push('', 'My menu picks (' + n + ' of ' + m.total + '):');
      groups(menuId).forEach(function (gr) {
        lines.push('- ' + gr.name + ': ' + (gr.dishes.length ? gr.dishes.join(', ') : 'please suggest'));
      });
      var inc = included(menuId);
      if (inc.length) lines.push('- Included: ' + inc.join(', '));
    } else {
      lines.push('', 'I have not picked dishes yet. Please suggest a menu.');
    }
    lines.push('', 'Please share the per-plate price.');
    return lines.join('\n');
  }
  function pickedLines(menuId) {
    return groups(menuId).filter(function (g) { return g.dishes.length; }).map(function (g) { return g.name + ': ' + g.dishes.join(', '); });
  }

  function refresh(panel) {
    var m = menuInfo(panel);
    var n = count(m.id);
    panel.querySelectorAll('.cat[data-limit]').forEach(function (c) {
      var id = c.getAttribute('data-cat'), lim = Number(c.getAttribute('data-limit'));
      var chosen = (picks[m.id] || {})[id] || [];
      c.querySelectorAll('.dish').forEach(function (b) {
        var on = chosen.indexOf(b.getAttribute('data-dish')) > -1;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      c.querySelector('[data-cat-count]').textContent = chosen.length + '/' + lim;
      c.classList.toggle('is-full', chosen.length >= lim);
    });
    panel.querySelector('[data-pick-n]').textContent = n;
    panel.querySelector('[data-pick-meter]').style.width = (m.total ? Math.round((n / m.total) * 100) : 0) + '%';
    var g = guestsOf(m.id);
    var note = panel.querySelector('[data-pick-note]');
    if (m.min && g && Number(g) < m.min) note.textContent = 'This menu is for ' + m.min + ' guests or more. For a smaller group, send it anyway and we will tell you what is possible.';
    else if (n === 0) note.textContent = 'No need to pick every dish. Send what you have and we will suggest the rest.';
    else if (n < m.total) note.textContent = 'Nice! ' + (m.total - n) + ' more to pick, or send now and we will suggest the rest.';
    else note.textContent = 'Your menu is complete. Send it to Eventpe for a per-plate quote.';
    panel.querySelector('[data-pick-clear]').hidden = n === 0;
    var send = panel.querySelector('[data-pick-send]');
    if (cfg.wa && send) send.setAttribute('href', waLink(menuMessage(m.id)));
    syncForm();
  }

  function hint(cat, text) {
    var h = cat.querySelector('[data-cat-hint]');
    h.textContent = text;
    clearTimeout(h._t);
    if (text) h._t = setTimeout(function () { h.textContent = ''; }, 4000);
  }

  panels.forEach(function (panel) {
    var menuId = panel.getAttribute('data-menu');
    picks[menuId] = {};
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('.dish[data-dish]');
      if (b) {
        var cat = b.closest('.cat'), id = cat.getAttribute('data-cat'), lim = Number(cat.getAttribute('data-limit'));
        var list = picks[menuId][id] || (picks[menuId][id] = []);
        var dish = b.getAttribute('data-dish'), at = list.indexOf(dish);
        if (at > -1) { list.splice(at, 1); hint(cat, ''); }
        else if (list.length < lim) { list.push(dish); hint(cat, list.length === lim && lim > 1 ? 'Done! ' + lim + ' picked. Tap one to change it.' : ''); }
        else if (lim === 1) { var old = list[0]; list[0] = dish; hint(cat, 'Swapped ' + old + ' for ' + dish + '. Any 1 here.'); }
        else { hint(cat, 'You can pick any ' + lim + ' here. Tap a picked dish to remove it first.'); }
        refresh(panel);
        return;
      }
      if (e.target.closest('[data-pick-clear]')) {
        picks[menuId] = {};
        panel.querySelectorAll('[data-cat-hint]').forEach(function (h) { h.textContent = ''; });
        refresh(panel);
      }
    });
    var gi = panel.querySelector('[data-guests]');
    gi.addEventListener('input', function () {
      var fg = $('c-guests');
      if (fg) fg.value = guestsOf(menuId);
      refresh(panel);
    });
    // If WhatsApp is not configured, the send button falls back to the form.
    var send = panel.querySelector('[data-pick-send]');
    if (!cfg.wa && send) send.addEventListener('click', function (e) { e.preventDefault(); toQuote(menuId); });
    refresh(panel);
  });

  // ---------- sample menus ("Use this menu" on occasion pages) ----------
  // Fills the picker with a full sample menu, then scrolls to it.
  function useCombo(menuId, dishes) {
    var panel = panelFor(menuId);
    if (!panel) return;
    picks[menuId] = {};
    panel.querySelectorAll('.cat[data-limit]').forEach(function (c) {
      var id = c.getAttribute('data-cat'), lim = Number(c.getAttribute('data-limit'));
      var list = [];
      c.querySelectorAll('.dish[data-dish]').forEach(function (b) {
        var d = b.getAttribute('data-dish');
        if (dishes.indexOf(d) > -1 && list.length < lim) list.push(d);
      });
      if (list.length) picks[menuId][id] = list;
    });
    panel.querySelectorAll('[data-cat-hint]').forEach(function (h) { h.textContent = ''; });
    if (form && !$('c-menu').value) $('c-menu').value = menuId;
    refresh(panel);
    var bar = panel.querySelector('[data-pick-bar]') || panel;
    var sec = $('menus') || panel;
    sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    var note = panel.querySelector('[data-pick-note]');
    if (note) note.textContent = 'Sample menu added. Change any dish, set your guest count, then send it on WhatsApp.';
    return bar;
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-combo]');
    if (!c) return;
    e.preventDefault();
    var dishes = [];
    try { dishes = JSON.parse(c.getAttribute('data-combo')); } catch (err) {}
    useCombo(c.getAttribute('data-combo-menu'), dishes);
  });

  // ---------- catering quote form ----------
  var form = $('cater-form');
  function toQuote(menuId) {
    if (form && menuId) { $('c-menu').value = menuId; var g = guestsOf(menuId); if (g) $('c-guests').value = g; syncForm(); }
    var sec = $('quote');
    if (sec) sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    var first = $('c-name');
    if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 450);
  }
  document.addEventListener('click', function (e) {
    var q = e.target.closest && e.target.closest('[data-to-quote]');
    if (q) { e.preventDefault(); toQuote(q.getAttribute('data-to-quote')); return; }
    var ev = e.target.closest && e.target.closest('[data-cater-event]');
    if (ev && form) { e.preventDefault(); $('c-event').value = ev.getAttribute('data-cater-event'); toQuote(''); }
  });

  // Shows the picked dishes under the Menu select when the chosen menu has picks.
  function syncForm() {
    if (!form) return;
    var box = $('c-picked'), id = $('c-menu').value;
    var lines = id ? pickedLines(id) : [];
    if (!lines.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = '<p><strong>Your picks (' + count(id) + ' of ' + menuInfo(panelFor(id)).total + ') will be added:</strong></p><ul>' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
    box.hidden = false;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Expose for automated checks.
  window.EventpeCatering = { picks: picks, count: count, menuMessage: menuMessage, waLink: waLink, useCombo: useCombo };

  if (!form) return;
  // Picking dishes before choosing a menu selects that menu in the form.
  panels.forEach(function (panel) {
    panel.addEventListener('click', function (e) {
      if (e.target.closest('.dish[data-dish]') && !$('c-menu').value) { $('c-menu').value = panel.getAttribute('data-menu'); syncForm(); }
    });
  });
  $('c-menu').addEventListener('change', function () {
    var id = $('c-menu').value;
    if (panelFor(id) && !$('c-guests').value && guestsOf(id)) $('c-guests').value = guestsOf(id);
    syncForm();
  });

  function normPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    else if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    return d;
  }
  function showErr(input, errId, msg) {
    var el = $(errId);
    if (msg) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', errId); el.textContent = msg; el.hidden = false; }
    else { input.removeAttribute('aria-invalid'); el.textContent = ''; el.hidden = true; }
    return !msg;
  }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  $('c-date').min = todayStr();

  function validate() {
    var ok = true;
    var name = $('c-name'), phone = $('c-phone'), ev = $('c-event'), date = $('c-date'), guests = $('c-guests');
    ok = showErr(name, 'ce-name', name.value.trim().length < 2 ? 'Please enter your name.' : '') && ok;
    var ph = normPhone(phone.value);
    ok = showErr(phone, 'ce-phone', !ph ? 'Please enter your mobile number.' : (!/^[6-9]\d{9}$/.test(ph) ? 'Please enter a valid 10 digit Indian mobile number.' : '')) && ok;
    ok = showErr(ev, 'ce-event', !ev.value ? 'Please choose the type of function.' : '') && ok;
    ok = showErr(date, 'ce-date', date.value && date.value < todayStr() ? 'This date is in the past. Please pick an upcoming date.' : '') && ok;
    var g = guests.value.trim();
    ok = showErr(guests, 'ce-guests', g && !(/^\d+$/.test(g) && Number(g) >= 1) ? 'Please enter the number of guests, for example 100.' : '') && ok;
    return ok;
  }
  ['c-name', 'c-phone', 'c-event', 'c-date', 'c-guests'].forEach(function (id) {
    var el = $(id);
    el.addEventListener('blur', function () { if (el.getAttribute('aria-invalid')) validate(); });
    el.addEventListener('change', function () { if (el.getAttribute('aria-invalid')) validate(); });
  });

  function label(id) { var el = $(id); return el && el.value ? el.options[el.selectedIndex].text : ''; }
  function checked(name) {
    return [].slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) { return i.nextElementSibling.textContent; });
  }
  function niceDate(v) {
    if (!v) return '';
    var d = new Date(v + 'T00:00:00');
    return isNaN(d) ? v : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function collect() {
    var menuId = $('c-menu').value;
    var m = panelFor(menuId) ? menuInfo(panelFor(menuId)) : null;
    return {
      service: 'Catering',
      name: $('c-name').value.trim(),
      phone: '+91' + normPhone($('c-phone').value),
      eventType: label('c-event'),
      date: $('c-date').value,
      guests: $('c-guests').value.trim(),
      area: $('c-area') ? $('c-area').value.trim() : '',
      occasion: form.getAttribute('data-occasion') || '',
      occasionFor: form.getAttribute('data-occasion-for') || '',
      meal: label('c-meal'),
      food: checked('food').join(''),
      menu: m ? m.name + ' (' + m.tag + ')' : (menuId === 'special' ? 'Special or non-veg menu' : 'Not sure, please suggest'),
      dishes: m ? pickedLines(menuId) : [],
      dishCount: m ? count(menuId) + ' of ' + m.total : '',
      addons: checked('addons'),
      notes: $('c-notes').value.trim(),
      source: 'eventpe.in' + location.pathname + ' quote form',
      page: location.href,
      submittedAt: new Date().toISOString()
    };
  }
  function message(d) {
    var lines = [HELLO + 'I would like a catering quote' + (d.occasionFor ? ' for my ' + d.occasionFor : '') + (d.area ? ' in ' + d.area : d.occasionFor ? ' in Hyderabad' : '') + '.', '', 'Service: Catering'];
    if (d.occasion) lines.push('Occasion: ' + d.occasion);
    if (d.area) lines.push('Area: ' + d.area);
    lines.push('Name: ' + d.name, 'Phone: ' + d.phone, 'Function: ' + d.eventType);
    if (d.date) lines.push('Date: ' + niceDate(d.date));
    if (d.guests) lines.push('Guests: ' + d.guests);
    if (d.meal) lines.push('Meal: ' + d.meal);
    if (d.food) lines.push('Food: ' + d.food);
    lines.push('Menu: ' + d.menu);
    if (d.dishes.length) {
      lines.push('My dishes (' + d.dishCount + '):');
      d.dishes.forEach(function (l) { lines.push('- ' + l); });
    }
    if (d.addons.length) lines.push('Also need: ' + d.addons.join(', '));
    if (d.notes) lines.push('Notes: ' + d.notes);
    return lines.join('\n');
  }

  var result = $('cater-result');
  function render(state, msg) {
    var html = '';
    if (state === 'sent' && !msg) html = '<h3>Thank you! We have your details.</h3>';
    else {
      html += '<h3>' + (state === 'sent' ? 'Thank you! We have your details.' : 'Your catering enquiry is ready.') + '</h3>';
      if (cfg.wa) {
        html += '<p>Tap below to send it to Eventpe on WhatsApp. Your message is already typed for you.</p>';
        html += '<div class="cta-row"><a class="btn btn-wa" id="cater-wa" href="' + waLink(msg) + '" target="_blank" rel="noopener">Send on WhatsApp</a></div>';
        if (state === 'failed') html += '<p class="fine">Our form could not save a copy just now, so please send it on WhatsApp.</p>';
        html += '<details class="copy-fb"><summary>WhatsApp not opening? Copy the message</summary>';
      } else {
        html += '<p>Copy the message below and send it to Eventpe.</p><div>';
      }
      html += '<label for="c-msg" class="sr-only">Your enquiry message</label><textarea id="c-msg" readonly>' + esc(msg) + '</textarea><div class="cta-row"><button type="button" class="btn btn-primary btn-sm" id="c-copy">Copy message</button>';
      if (cfg.email) html += '<a class="btn btn-outline btn-sm" href="mailto:' + esc(cfg.email) + '?subject=' + encodeURIComponent('Catering enquiry') + '&body=' + encodeURIComponent(msg) + '">Email Eventpe</a>';
      html += '</div><p class="fine" id="c-copy-status" role="status"></p>' + (cfg.wa ? '</details>' : '</div>');
    }
    result.className = 'result' + (state === 'failed' ? ' warn' : '');
    result.innerHTML = html;
    result.hidden = false;
    result.focus();
    var btn = $('c-copy');
    if (btn) btn.addEventListener('click', function () {
      var ta = $('c-msg');
      var done = function () { $('c-copy-status').textContent = 'Copied. Paste it in your message to Eventpe.'; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
      else { ta.select(); document.execCommand('copy'); done(); }
    });
  }

  window.EventpeCatering.form = { collect: collect, message: message, validate: validate };

  var busy = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    if (!validate()) { var bad = form.querySelector('[aria-invalid="true"]'); if (bad) bad.focus(); return; }
    if ($('c-web').value) { render('sent', ''); return; } // bot trap
    var data = collect();
    var msg = message(data);
    if (cfg.wa) window.open(waLink(msg), '_blank', 'noopener');
    form.setAttribute('data-wa-url', cfg.wa ? waLink(msg) : '');
    if (!cfg.endpoint) { render('ready', msg); return; }
    busy = true;
    var btn = form.querySelector('button[type="submit"]'), old = btn.textContent;
    btn.textContent = 'Sending...'; btn.disabled = true;
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    var payload = Object.assign({}, data, { interest: 'Catering: ' + data.menu, dishes: data.dishes.join(' | '), addons: data.addons.join(', ') });
    fetch(cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); render('sent', msg); })
      .catch(function () { render('failed', msg); })
      .then(function () { clearTimeout(timer); busy = false; btn.textContent = old; btn.disabled = false; });
  });
})();
