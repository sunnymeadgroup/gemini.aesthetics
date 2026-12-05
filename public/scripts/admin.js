
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var saved = null; try { saved = JSON.parse(localStorage.getItem('gemini-staff') || 'null'); } catch (e) {}
  var who = saved ? saved.who : null, pin = saved ? saved.pin : '', me = null, cfg = null;
  var day = null, view = null, counts = {}, countsFor = null, cancelId = null;

  function api(path, opts) {
    opts = opts || {};
    return fetch(path, { method: opts.method || 'GET', body: opts.body, headers: { 'content-type': 'application/json', 'x-staff': who || '', 'x-pin': pin } }).then(function (r) { return r.json(); });
  }
  function fmtTime(t) { var h = +t.slice(0, 2); return ((h + 11) % 12 + 1) + ':' + t.slice(3) + (h >= 12 ? 'pm' : 'am'); }
  function fmtDate(d, long) { return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short' }); }
  function pName(id) { var p = cfg.practitioners.find(function (x) { return x.id === id; }); return p ? p.name : id; }
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  // ----- login -----
  function renderWho() {
    var people = cfg.practitioners.concat([{ id: 'shop', name: 'Clinic', role: 'Shop login, sees everyone' }]);
    $('who').innerHTML = people.map(function (p) {
      return '<button type="button" data-id="' + p.id + '" class="' + (who === p.id ? 'on' : '') + '"><span class="av">' + p.name[0] + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '</small></span></button>';
    }).join('');
    $('loginBtn').disabled = !who;
  }
  $('who').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; who = b.dataset.id; renderWho(); $('pin').focus(); };
  $('loginForm').onsubmit = function (e) {
    e.preventDefault(); pin = $('pin').value;
    api('/api/admin/me').then(function (r) {
      if (r.error) { $('loginErr').textContent = r.error; return; }
      try { localStorage.setItem('gemini-staff', JSON.stringify({ who: who, pin: pin })); } catch (e) {}
      start(r);
    });
  };
  $('logout').onclick = function () { try { localStorage.removeItem('gemini-staff'); } catch (e) {} location.reload(); };

  function start(r) {
    me = r;
    $('loginView').style.display = 'none'; $('appView').style.display = ''; $('logout').style.display = '';
    $('hello').textContent = r.owner ? 'Clinic diary' : 'Hi ' + r.name;
    $('profileTab').textContent = r.owner ? 'Profiles' : 'My profile';
    $('demoNote').innerHTML = r.payments === 'demo' ? '<p class="demo-note">Demo mode: payments are pretend until Stripe is connected.</p>' : '';
    day = cfg.today; view = cfg.today.slice(0, 7);
    loadDay(); loadUpcoming();
  }

  // ----- calendar -----
  function renderCal() {
    var y = +view.slice(0, 4), m = +view.slice(5, 7);
    $('calTitle').textContent = MONTHS[m - 1] + ' ' + y;
    var html = ['M','T','W','T','F','S','S'].map(function (d) { return '<span>' + d + '</span>'; }).join('');
    var first = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate();
    for (var i = 0; i < first; i++) html += '<i></i>';
    for (var d = 1; d <= days; d++) {
      var date = view + '-' + String(d).padStart(2, '0');
      var closed = !cfg.hours[new Date(y, m - 1, d).getDay()];
      var n = counts[date] || 0;
      var cls = [date === day ? 'on' : '', date === cfg.today ? 'today' : '', closed ? 'closed' : ''].join(' ');
      html += '<button class="' + cls + '" data-date="' + date + '">' + d + (n ? '<span class="n">' + n + '</span>' : '') + '</button>';
    }
    $('cal').innerHTML = html;
  }
  function loadCal() {
    if (countsFor === view) return renderCal();
    api('/api/admin/month?month=' + view).then(function (r) { counts = r.counts || {}; countsFor = view; renderCal(); });
  }
  $('cal').onclick = function (e) { var b = e.target.closest('button[data-date]'); if (!b) return; day = b.dataset.date; loadDay(); if (innerWidth < 860) $('dayTitle').scrollIntoView({ behavior: 'smooth' }); };
  function shiftMonth(n) { var y = +view.slice(0, 4), m = +view.slice(5, 7) - 1 + n; var d = new Date(y, m, 1); view = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); loadCal(); }
  $('prevM').onclick = function () { shiftMonth(-1); };
  $('nextM').onclick = function () { shiftMonth(1); };
  $('goToday').onclick = function () { day = cfg.today; view = day.slice(0, 7); loadDay(); };

  // ----- day -----
  function apptHtml(b, withDate) {
    var when = '<div class="t">' + (withDate ? esc(fmtDate(b.date)) + '<br>' : '') + fmtTime(b.time) + (b.end ? '<small>to ' + fmtTime(b.end) + '</small>' : '<small>' + b.mins + ' mins</small>') + '</div>';
    if (b.status === 'blocked') {
      return '<div class="appt blocked">' + when + '<div><b>' + esc(b.treatment) + '</b><span class="meta">Not bookable</span></div><div class="acts"><button class="link" data-remove="' + b.id + '">Unblock</button></div></div>';
    }
    var paid = b.status === 'cancelled'
      ? '<span class="tag grey">Cancelled' + (b.refunded ? ', deposit refunded' : '') + '</span>' + (b.cancel_reason ? '<div class="meta">Reason: ' + esc(b.cancel_reason) + '</div>' : '')
      : '<span class="tag">' + esc(b.deposit) + ' deposit paid' + (b.paid_demo ? ' (demo)' : '') + '</span>';
    var acts = b.status === 'confirmed'
      ? '<a class="btn small ghost" href="tel:' + esc(b.phone) + '">Call</a><button class="link red" data-cancel="' + b.id + '" data-label="' + esc(b.name + ', ' + b.treatment + ' at ' + fmtTime(b.time)) + '">Cancel</button>'
      : '<button class="link" data-remove="' + b.id + '">Remove</button>';
    return '<div class="appt ' + b.status + '">' + when + '<div><b>' + esc(b.name) + '</b><div>' + esc(b.treatment) + (me.owner && withDate ? ' with ' + esc(pName(b.staff)) : '') + '</div>' +
      '<div class="meta"><a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a> &middot; <a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a></div>' +
      (b.notes ? '<div class="meta">Notes: ' + esc(b.notes) + '</div>' : '') + paid + '</div><div class="acts">' + acts + '</div></div>';
  }
  function loadDay() {
    $('dayTitle').textContent = day === cfg.today ? 'Today, ' + fmtDate(day) : fmtDate(day, true);
    view = day.slice(0, 7); loadCal();
    api('/api/admin/day?date=' + day).then(function (r) {
      if (r.error) return $('logout').click();
      $('blockBtn').style.display = r.open && day >= cfg.today ? '' : 'none';
      if (!r.open) { $('day').innerHTML = '<p class="empty">The clinic is closed this day.</p>'; return; }
      $('day').innerHTML = r.practitioners.map(function (p) {
        var list = r.bookings.filter(function (b) { return b.staff === p.id; });
        var live = list.filter(function (b) { return b.status === 'confirmed'; }).length;
        return '<div class="person">' + (me.owner ? '<h3><span class="av">' + p.name[0] + '</span>' + esc(p.name) + ' <small class="muted" style="font-family:var(--sans);font-size:.85rem">' + live + ' booked</small></h3>' : '') +
          (list.length ? list.map(function (b) { return apptHtml(b); }).join('') : '<p class="empty">Nothing booked. Open ' + fmtTime(r.open.open) + ' to ' + fmtTime(r.open.close) + '.</p>') + '</div>';
      }).join('');
    });
  }
  function loadUpcoming() {
    api('/api/admin/upcoming').then(function (r) {
      var list = r.bookings || [];
      $('sub').textContent = list.length ? list.length + ' upcoming booking' + (list.length === 1 ? '' : 's') + '. Next: ' + fmtDate(list[0].date) + ' at ' + fmtTime(list[0].time) + '.' : 'No upcoming bookings yet.';
      var last = '', html = '';
      list.forEach(function (b) {
        if (b.date !== last) { html += '<h3 class="up-day">' + (b.date === cfg.today ? 'Today' : fmtDate(b.date, true)) + '</h3>'; last = b.date; }
        html += apptHtml(Object.assign({}, b, { end: null }), false).replace('<div>' + esc(b.treatment) + '</div>', '<div>' + esc(b.treatment) + (me.owner ? ' with ' + esc(pName(b.staff)) : '') + '</div>');
      });
      $('upcoming').innerHTML = html || '<p class="empty">Nothing booked yet.</p>';
    });
  }
  document.querySelectorAll('.tabs button').forEach(function (t) {
    t.onclick = function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.toggle('on', x === t); });
      $('tab-diary').style.display = t.dataset.tab === 'diary' ? '' : 'none';
      $('tab-upcoming').style.display = t.dataset.tab === 'upcoming' ? '' : 'none';
      $('tab-profile').style.display = t.dataset.tab === 'profile' ? '' : 'none';
      $('tab-stats').style.display = t.dataset.tab === 'stats' ? '' : 'none';
      if (t.dataset.tab === 'stats') loadStats();
      if (t.dataset.tab === 'upcoming') loadUpcoming();
      if (t.dataset.tab === 'profile') { loadProfile(); loadInsta(); }
    };
  });

  // ----- actions -----
  function onAct(e) {
    var c = e.target.closest('[data-cancel]'), r = e.target.closest('[data-remove]');
    if (c) {
      cancelId = c.dataset.cancel; $('cancelText').textContent = c.dataset.label; $('cancelReason').value = ''; $('cancelRefund').checked = true; $('cancelErr').textContent = '';
      $('cancelDlg').showModal();
    }
    if (r) api('/api/admin/remove', { method: 'POST', body: JSON.stringify({ id: r.dataset.remove }) }).then(refresh);
  }
  $('day').onclick = onAct; $('upcoming').onclick = onAct;
  function refresh() { countsFor = null; loadDay(); loadUpcoming(); }

  $('cancelForm').onsubmit = function (e) {
    if (e.submitter && e.submitter.value === 'no') return;
    e.preventDefault();
    $('cancelGo').disabled = true;
    api('/api/admin/cancel', { method: 'POST', body: JSON.stringify({ id: cancelId, reason: $('cancelReason').value, refund: $('cancelRefund').checked }) }).then(function (r) {
      $('cancelGo').disabled = false;
      if (r.error) { $('cancelErr').textContent = r.error; return; }
      if (r.note) alert(r.note);
      $('cancelDlg').close(); refresh();
    });
  };

  $('blockBtn').onclick = function () {
    var h = cfg.hours[new Date(day + 'T12:00:00').getDay()];
    $('blockDay').textContent = fmtDate(day, true);
    $('blockWhoWrap').style.display = me.owner ? '' : 'none';
    $('blockWho').innerHTML = cfg.practitioners.map(function (p) { return '<option value="' + p.id + '"' + (p.id === me.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('');
    var opts = '', s = +h.open.slice(0, 2) * 60 + +h.open.slice(3), end = +h.close.slice(0, 2) * 60 + +h.close.slice(3);
    for (; s < end; s += 15) { var t = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); opts += '<option value="' + t + '">' + fmtTime(t) + '</option>'; }
    $('blockStart').innerHTML = opts; $('blockAll').checked = false; $('blockTimes').style.display = ''; $('blockReason').value = ''; $('blockErr').textContent = '';
    $('blockDlg').showModal();
  };
  $('blockAll').onchange = function () { $('blockTimes').style.display = this.checked ? 'none' : ''; };
  $('blockForm').onsubmit = function (e) {
    if (e.submitter && e.submitter.value === 'no') return;
    e.preventDefault();
    api('/api/admin/block', { method: 'POST', body: JSON.stringify({ staff: $('blockWho').value, date: day, allDay: $('blockAll').checked, time: $('blockStart').value, mins: $('blockLen').value, reason: $('blockReason').value }) })
      .then(function (r) { if (r.error) { $('blockErr').textContent = r.error; return; } $('blockDlg').close(); refresh(); });
  };

  // ----- stats -----
  var period = 'week';
  function isoD(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function range(p) {
    var t = new Date(cfg.today + 'T12:00:00'), y = t.getFullYear(), m = t.getMonth();
    if (p === 'week') { var s = new Date(t); s.setDate(t.getDate() - ((t.getDay() + 6) % 7)); var e = new Date(s); e.setDate(s.getDate() + 6); return [isoD(s), isoD(e)]; }
    if (p === 'month') return [isoD(new Date(y, m, 1)), isoD(new Date(y, m + 1, 0))];
    if (p === 'last') return [isoD(new Date(y, m - 1, 1)), isoD(new Date(y, m, 0))];
    if (p === '3m') return [isoD(new Date(y, m - 2, 1)), isoD(new Date(y, m + 1, 0))];
    return [y + '-01-01', y + '-12-31'];
  }
  function summary(list, today, now) {
    var live = list.filter(function (b) { return b.status === 'confirmed'; });
    var cancelled = list.filter(function (b) { return b.status === 'cancelled'; });
    var done = live.filter(function (b) { return b.date < today || (b.date === today && b.time <= now); });
    var deposits = list.filter(function (b) { return !b.refunded; }).reduce(function (a, b) { return a + b.deposit; }, 0);
    var clients = {}; live.forEach(function (b) { var k = (b.email || '').toLowerCase(); clients[k] = (clients[k] || 0) + 1; });
    var total = live.length + cancelled.length;
    return { count: live.length, done: done.length, upcoming: live.length - done.length, deposits: deposits, cancelled: cancelled.length,
      rate: total ? Math.round(cancelled.length / total * 100) : 0, clients: Object.keys(clients).length,
      repeat: Object.keys(clients).filter(function (k) { return clients[k] > 1; }).length };
  }
  function pounds(p) { return '£' + (p / 100).toLocaleString('en-GB', { maximumFractionDigits: 0 }); }
  function bars(title, rows) {
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r[1]; })));
    return '<div class="scard"><h3>' + title + '</h3>' + (rows.length ? rows.map(function (r) {
      return '<div class="brow" title="' + esc(r[0]) + ': ' + r[1] + '"><span class="bl">' + esc(r[0]) + '</span><span class="bt"><span class="bf" style="width:' + (r[1] / max * 100) + '%"></span></span><span class="bn">' + r[1] + '</span></div>';
    }).join('') : '<p class="muted" style="margin:0">Nothing yet.</p>') + '</div>';
  }
  function loadStats() {
    var r0 = range(period);
    $('statsRange').textContent = fmtDate(r0[0], true) + ' to ' + fmtDate(r0[1], true);
    $('statsBody').innerHTML = '<p class="muted">Loading</p>';
    api('/api/admin/stats?from=' + r0[0] + '&to=' + r0[1]).then(function (r) {
      if (r.error) { $('statsBody').textContent = r.error; return; }
      var s = summary(r.bookings, r.today, r.now), live = r.bookings.filter(function (b) { return b.status === 'confirmed'; });
      var html = '<div class="tiles">' +
        '<div class="tile"><span>Appointments</span><b>' + s.count + '</b><small>' + s.done + ' done, ' + s.upcoming + ' to come</small></div>' +
        '<div class="tile"><span>Deposits taken</span><b>' + pounds(s.deposits) + '</b><small>After refunds</small></div>' +
        '<div class="tile"><span>Cancellations</span><b>' + s.cancelled + '</b><small>' + s.rate + '% of bookings</small></div>' +
        '<div class="tile"><span>Clients</span><b>' + s.clients + '</b><small>' + s.repeat + ' booked more than once</small></div></div>';
      if (me.owner) {
        html += '<div class="scard" style="margin-bottom:14px"><h3>By practitioner</h3><div style="overflow-x:auto"><table class="stable"><thead><tr><th>Name</th><th>Appointments</th><th>Done</th><th>Deposits</th><th>Cancelled</th><th>Clients</th></tr></thead><tbody>' +
          cfg.practitioners.map(function (p) {
            var x = summary(r.bookings.filter(function (b) { return b.staff === p.id; }), r.today, r.now);
            return '<tr><td>' + esc(p.name) + '</td><td>' + x.count + '</td><td>' + x.done + '</td><td>' + pounds(x.deposits) + '</td><td>' + x.cancelled + ' (' + x.rate + '%)</td><td>' + x.clients + '</td></tr>';
          }).join('') +
          '<tr class="total"><td>Whole clinic</td><td>' + s.count + '</td><td>' + s.done + '</td><td>' + pounds(s.deposits) + '</td><td>' + s.cancelled + ' (' + s.rate + '%)</td><td>' + s.clients + '</td></tr></tbody></table></div></div>';
      }
      var days = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d, i) { return [d, live.filter(function (b) { return new Date(b.date + 'T12:00:00').getDay() === i + 2; }).length]; });
      var hrs = live.map(function (b) { return +b.time.slice(0, 2); }), times = [];
      if (hrs.length) for (var h = Math.min.apply(null, hrs); h <= Math.max.apply(null, hrs); h++) times.push([fmtTime(String(h).padStart(2, '0') + ':00').replace(':00', ''), hrs.filter(function (x) { return x === h; }).length]);
      var tr = {}; live.forEach(function (b) { tr[b.treatment] = (tr[b.treatment] || 0) + 1; });
      var treats = Object.keys(tr).map(function (k) { return [k, tr[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
      html += '<div class="sgrid">' + bars('Busiest days', days) + bars('Busiest times', times) + bars('Most booked', treats) + '</div>';
      $('statsBody').innerHTML = html;
    });
  }
  $('periods').onclick = function (e) {
    var b = e.target.closest('button'); if (!b) return;
    period = b.dataset.p;
    document.querySelectorAll('#periods button').forEach(function (x) { x.classList.toggle('on', x === b); });
    loadStats();
  };

  // ----- profile -----
  function profTarget() { return me.owner ? $('profWho').value : me.id; }
  function profMsg(text, good) { $('profMsg').textContent = text; $('profMsg').classList.toggle('ok', !!good); }
  function loadProfile() {
    if (me.owner && !$('profWho').options.length) {
      $('profWhoWrap').style.display = '';
      $('profWho').innerHTML = cfg.practitioners.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');
    }
    return fetch('/api/profiles').then(function (r) { return r.json(); }).then(function (r) {
      var p = r.practitioners.find(function (x) { return x.id === profTarget(); });
      $('profBio').value = p.bio || '';
      $('profPhoto').innerHTML = p.photo ? '<img src="' + p.photo + '" alt="">' : esc(p.name[0]);
    });
  }
  $('profWho').onchange = function () { profMsg(''); loadProfile(); };
  function loadInsta() {
    if (!me.owner) return;
    $('instaBox').style.display = '';
    api('/api/admin/instagram-settings').then(function (r) { $('instaPosts').value = (r.posts || []).join('\n'); $('instaFeed').value = r.feed || ''; });
  }
  $('instaSave').onclick = function () {
    api('/api/admin/instagram', { method: 'POST', body: JSON.stringify({ posts: $('instaPosts').value, feed: $('instaFeed').value }) }).then(function (r) {
      $('instaMsg').classList.toggle('ok', !r.error);
      $('instaMsg').textContent = r.error || (r.feed ? 'Saved. Her latest posts now show automatically.' : r.posts.length ? 'Saved ' + r.posts.length + ' post' + (r.posts.length === 1 ? '' : 's') + '. They are now on the website.' : 'Saved. No posts, so the website shows a link to Instagram instead.');
      if (!r.error) $('instaPosts').value = r.posts.join('\n');
    });
  };
  $('profForm').onsubmit = function (e) {
    e.preventDefault();
    api('/api/admin/profile', { method: 'POST', body: JSON.stringify({ staff: profTarget(), bio: $('profBio').value }) })
      .then(function (r) { profMsg(r.error || 'Saved. It is now showing on the website.', !r.error); });
  };
  // Shrink and square the photo on the phone before uploading
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var size = 640, s = Math.min(img.width, img.height), c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        c.toBlob(function (b) { b ? resolve(b) : reject(); }, 'image/jpeg', 0.85);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }
  $('profFile').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    profMsg('Uploading photo');
    shrink(f).then(function (blob) {
      return fetch('/api/admin/photo?staff=' + profTarget(), { method: 'POST', body: blob, headers: { 'content-type': 'image/jpeg', 'x-staff': who, 'x-pin': pin } }).then(function (r) { return r.json(); });
    }).then(function (r) {
      if (r.error) throw new Error(r.error);
      return loadProfile().then(function () { profMsg('Photo saved. It is now showing on the website.', true); });
    }).catch(function (err) { profMsg((err && err.message) || 'Could not use that photo. Please try another.'); });
    e.target.value = '';
  };

  // Stay in sync with new bookings
  setInterval(function () { if (me && !document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (me && !document.hidden) refresh(); });

  // ----- install as app -----
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { $('installBtn').textContent = 'You have the app'; $('installBtn').disabled = true; }
  $('installBtn').onclick = function () {
    if (deferred) { deferred.prompt(); deferred = null; return; }
    $('installHelp').innerHTML = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'On iPhone: open this page in Safari, tap the Share button, then tap <b>Add to Home Screen</b>.'
      : 'Open your browser menu (the three dots) and tap <b>Install app</b> or <b>Add to Home screen</b>.';
    $('installHelp').classList.add('show');
  };

  fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) {
    cfg = c; renderWho();
    if (saved) api('/api/admin/me').then(function (r) { if (!r.error) start(r); });
  });
})();
