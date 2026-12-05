
    // Header goes solid after scrolling
    var hd = document.querySelector('header');
    function onScroll() { hd.classList.toggle('solid', window.scrollY > 40); }
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

    // Reveal on scroll
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.12 });
    document.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });

    // Treatment tabs
    document.querySelectorAll('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.remove('on'); });
        document.querySelectorAll('.menu').forEach(function (m) { m.classList.toggle('on', m.dataset.menu === b.dataset.tab); m.classList.add('in'); });
        b.classList.add('on');
      });
    });

    // ================= BOOKING =================
    // Treatments, practitioners and opening hours come from src/config.js via /api/config.
    var cfg = null;
    var state = { treat: '', who: 'any', date: null, time: '', note: '' };
    var steps = document.querySelectorAll('.bk-step');
    var sideItems = document.querySelectorAll('#steps li');
    var $ = function (id) { return document.getElementById(id); };
    var whoChoices = $('whoChoices');

    function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function fromIso(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    function fmtDate(d) { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
    function fmtTime(t) { var h = +t.slice(0, 2), m = t.slice(3); return ((h + 11) % 12 + 1) + ':' + m + (h >= 12 ? 'pm' : 'am'); }
    function treatInfo() { return cfg && cfg.treatments.find(function (t) { return t.name === state.treat; }); }
    function whoName() { if (state.who === 'any') return 'Any practitioner'; var p = cfg && cfg.practitioners.find(function (x) { return x.id === state.who; }); return p ? p.name : state.who; }

    function showStep(n) {
      steps.forEach(function (s) { s.classList.toggle('on', +s.dataset.step === n); });
      sideItems.forEach(function (li, i) { li.classList.toggle('on', i + 1 === n); li.classList.toggle('done', i + 1 < n); });
      if (n === 5) sideItems.forEach(function (li) { li.classList.add('done'); li.classList.remove('on'); });
      if (n === 2) renderWho();
      if (n === 3) { renderCal(); renderSlots(); }
      if (n === 4) { var t = treatInfo(); $('payBtn').textContent = 'Pay ' + (t ? t.deposit : '') + ' deposit'; $('bkErr').textContent = ''; }
    }
    function updateSummary() {
      var t = treatInfo();
      $('s-treat').textContent = state.treat || 'Not chosen yet';
      $('s-who').textContent = whoName();
      $('s-when').textContent = state.date ? fmtDate(state.date) + (state.time ? ', ' + fmtTime(state.time) : '') : 'Not chosen yet';
      $('s-dep').textContent = t ? t.deposit + ' (comes off your treatment)' : 'Not chosen yet';
    }
    function pickIn(container, btn) {
      container.querySelectorAll('.choice').forEach(function (c) { c.classList.remove('on'); });
      if (btn) btn.classList.add('on');
    }
    function setTreat(name) {
      if (state.treat !== name) { state.time = ''; $('next3').disabled = true; }
      state.treat = name;
      var t = treatInfo();
      if (state.who !== 'any' && t && t.who.indexOf(state.who) < 0) state.who = 'any';
      updateSummary();
    }

    // Step 1: "Book" on any treatment in the list picks it and opens the calendar below
    function solo() { return cfg && cfg.practitioners.length === 1; }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-pick]'); if (!a) return;
      e.preventDefault();
      var v = a.dataset.pick;
      if (!cfg || !cfg.treatments.some(function (t) { return t.name === v; })) return;
      setTreat(v);
      document.querySelectorAll('.menu article').forEach(function (art) { art.classList.toggle('picked', !!art.querySelector('[data-pick="' + v + '"]')); });
      sideItems[0].classList.add('done');
      showStep(solo() ? 3 : 2);
      $('book').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // Step 2: only practitioners who do the chosen treatment can be picked
    function renderWho() {
      var t = treatInfo();
      whoChoices.querySelectorAll('.choice').forEach(function (c) {
        var id = c.dataset.v === 'Any practitioner' ? 'any' : c.dataset.v.toLowerCase();
        var ok = id === 'any' || !t || t.who.indexOf(id) >= 0;
        c.disabled = !ok;
        var off = c.querySelector('small.off');
        if (!ok && !off) { off = document.createElement('small'); off.className = 'off'; off.textContent = 'Does not offer this treatment'; c.querySelector('.who > div:last-child').appendChild(off); }
        if (ok && off) off.remove();
        c.classList.toggle('on', id === state.who);
      });
    }
    whoChoices.addEventListener('click', function (e) {
      var b = e.target.closest('.choice'); if (!b || b.disabled) return;
      var id = b.dataset.v === 'Any practitioner' ? 'any' : b.dataset.v.toLowerCase();
      if (id !== state.who) { state.time = ''; $('next3').disabled = true; }
      state.who = id; pickIn(whoChoices, b); updateSummary();
    });
    $('next2').addEventListener('click', function () { showStep(3); });

    // Step 3: calendar + live free times
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var view = new Date(today.getFullYear(), today.getMonth(), 1);
    var calEl = $('cal'), slotsEl = $('slots');
    function lastDay() { var d = new Date(today); d.setDate(d.getDate() + (cfg ? cfg.daysAhead : 60)); return d; }
    function renderCal() {
      $('calTitle').textContent = view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      var html = ['M','T','W','T','F','S','S'].map(function (d) { return '<span>' + d + '</span>'; }).join('');
      var first = (view.getDay() + 6) % 7;
      for (var i = 0; i < first; i++) html += '<i></i>';
      var days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (var d = 1; d <= days; d++) {
        var dt = new Date(view.getFullYear(), view.getMonth(), d);
        var closed = !cfg || !cfg.hours[dt.getDay()] || dt < today || dt > lastDay();
        var on = state.date && dt.getTime() === state.date.getTime();
        html += '<button data-d="' + d + '"' + (closed ? ' disabled' : '') + (on ? ' class="on"' : '') + '>' + d + '</button>';
      }
      calEl.innerHTML = html;
      $('prevM').disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
      $('nextM').disabled = new Date(view.getFullYear(), view.getMonth() + 1, 1) > lastDay();
    }
    var slotReq = 0;
    function renderSlots() {
      if (!state.date) { slotsEl.innerHTML = '<div class="lbl">Times</div><div class="empty">Choose a date first.</div>'; return; }
      var mine = ++slotReq;
      slotsEl.innerHTML = '<div class="lbl">' + fmtDate(state.date) + '</div><div class="empty">Finding free times</div>';
      fetch('/api/slots?treatment=' + encodeURIComponent(state.treat) + '&who=' + state.who + '&date=' + iso(state.date))
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (mine !== slotReq) return;
          var list = r.slots || [];
          if (state.time && list.indexOf(state.time) < 0) { state.time = ''; $('next3').disabled = true; updateSummary(); }
          slotsEl.innerHTML = '<div class="lbl">' + fmtDate(state.date) + '</div>' + (list.length
            ? list.map(function (t) { return '<button data-t="' + t + '"' + (t === state.time ? ' class="on"' : '') + '>' + fmtTime(t) + '</button>'; }).join('')
            : '<div class="empty">No free times this day. Try another date' + (state.who !== 'any' ? ' or any practitioner' : '') + '.</div>');
        })
        .catch(function () { slotsEl.innerHTML = '<div class="lbl">Times</div><div class="empty">Could not load times. Please try again.</div>'; });
    }
    calEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
      state.date = new Date(view.getFullYear(), view.getMonth(), +b.dataset.d); state.time = '';
      $('next3').disabled = true; renderCal(); renderSlots(); updateSummary();
    });
    slotsEl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-t]'); if (!b) return;
      state.time = b.dataset.t; pickIn(slotsEl, null);
      slotsEl.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
      updateSummary(); $('next3').disabled = false;
    });
    $('prevM').addEventListener('click', function () { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderCal(); });
    $('nextM').addEventListener('click', function () { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderCal(); });
    $('next3').addEventListener('click', function () { showStep(4); });

    document.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { showStep(+b.dataset.back); }); });

    // Step 4: hold the slot and go to payment
    $('bkForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, err = $('bkErr');
      if (f.name.value.trim().length < 2) { err.textContent = 'Please enter your name.'; return; }
      if (f.phone.value.replace(/\D/g, '').length < 10) { err.textContent = 'Please enter your mobile number.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) { err.textContent = 'Please enter your email.'; return; }
      if (!f.agree.checked) { err.textContent = 'Please tick the box to confirm.'; return; }
      var btn = $('payBtn'); btn.disabled = true; btn.textContent = 'Taking you to payment';
      fetch('/api/checkout', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ treatment: state.treat, who: state.who, date: iso(state.date), time: state.time,
          name: f.name.value, phone: f.phone.value, email: f.email.value, notes: f.notes.value })
      }).then(function (r) { return r.json(); }).then(function (r) {
        if (r.url) { location.href = r.url; return; }
        err.textContent = r.error || 'Something went wrong. Please try again.';
        btn.disabled = false; showStep(4);
        if (/gone/.test(r.error || '')) setTimeout(function () { showStep(3); }, 1600);
      }).catch(function () { err.textContent = 'Connection problem. Please try again.'; btn.disabled = false; showStep(4); });
    });

    // Back from payment: confirm the booking, or let them try again if they cancelled.
    function handleReturn() {
      var q = new URLSearchParams(location.search);
      var id = q.get('b'), token = q.get('t');
      if (!id || !token) return;
      history.replaceState(null, '', location.pathname + '#book');
      if (q.get('cancelled')) {
        fetch('/api/release', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id, token: token }) });
        var stepEl = document.querySelector('[data-step="1"]');
        var n = document.createElement('p'); n.className = 'notice'; n.textContent = 'Payment cancelled, so nothing was booked. You can start again whenever you are ready.';
        stepEl.insertBefore(n, stepEl.firstChild);
        return;
      }
      var tries = 0;
      (function check() {
        fetch('/api/confirm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id, token: token }) })
          .then(function (r) { return r.json(); }).then(function (r) {
            var b = r.booking;
            if (b && b.status === 'confirmed') {
              state.treat = b.treatment; state.date = fromIso(b.date); state.time = b.time;
              $('s-treat').textContent = b.treatment; $('s-who').textContent = b.staff;
              $('s-when').textContent = fmtDate(state.date) + ', ' + fmtTime(b.time); $('s-dep').textContent = b.deposit + ' paid';
              $('doneText').textContent = b.treatment + ' with ' + b.staff + ' on ' + fmtDate(state.date) + ' at ' + fmtTime(b.time) + '. ' + b.deposit + ' deposit paid' + (b.demo ? ' (demo payment, no money taken)' : '') + '.';
              showStep(5); document.getElementById('book').scrollIntoView({ behavior: 'smooth' });
            } else if (tries++ < 5) setTimeout(check, 1500);
            else { $('doneText').textContent = 'We could not confirm your payment yet. Please message us on WhatsApp and we will sort it.'; $('doneTick').textContent = '!'; showStep(5); }
          });
      })();
    }

    // Instagram posts (official Instagram embeds)
    fetch('/api/instagram').then(function (r) { return r.json(); }).then(function (r) {
      var grid = $('instaGrid');
      if (r.mode === 'auto') {
        grid.classList.add('auto');
        grid.innerHTML = r.items.map(function (p) {
          var cap = p.caption.replace(/[<>&"]/g, '');
          return '<a class="insta-tile" href="' + p.url + '" target="_blank" rel="noopener" aria-label="' + (cap || 'Instagram post') + '">' +
            '<img src="' + p.image + '" alt="' + cap + '" loading="lazy">' + (p.video ? '<span class="play">&#9654;</span>' : '') +
            (cap ? '<span class="cap">' + cap + '</span>' : '') + '</a>';
        }).join('');
        return;
      }
      if (!r.posts || !r.posts.length) {
        grid.innerHTML = '<div class="insta-empty">See our latest treatments and results on <a href="https://www.instagram.com/gemini__aesthetics/" target="_blank" rel="noopener">Instagram</a>.</div>';
        return;
      }
      grid.innerHTML = r.posts.map(function (u) {
        return '<blockquote class="instagram-media" data-instgrm-permalink="' + u + '?utm_source=ig_embed" data-instgrm-version="14"><a href="' + u + '" target="_blank" rel="noopener">View this post on Instagram</a></blockquote>';
      }).join('');
      var sc = document.createElement('script'); sc.async = true; sc.src = 'https://www.instagram.com/embed.js';
      document.body.appendChild(sc);
    }).catch(function () {});

    // Staff photos and descriptions (edited by each person in the clinic login)
    fetch('/api/profiles').then(function (r) { return r.json(); }).then(function (r) {
      r.practitioners.forEach(function (p) {
        var card = document.querySelector('.team [data-staff="' + p.id + '"]');
        if (card) {
          if (p.photo) card.querySelector('.av').innerHTML = '<img src="' + p.photo + '" alt="' + p.name + '">';
          if (p.bio) card.querySelector('p').textContent = p.bio;
        }
        // Only Lucy: her description becomes the main About text, and the small card is hidden
        if (r.practitioners.length === 1) {
          var team = document.querySelector('.team'); if (team) team.style.display = 'none';
          var intro = $('aboutIntro');
          if (p.bio && intro) {
            var paras = p.bio.split(/\n+/).map(function (t) { return t.trim(); }).filter(Boolean);
            var frag = document.createDocumentFragment();
            paras.forEach(function (t) { var el = document.createElement('p'); el.textContent = t; frag.appendChild(el); });
            intro.replaceWith(frag);
            // Hide the quote if her description already says it
            var q = document.querySelector('.about .quote'), norm = function (t) { return t.toLowerCase().replace(/[^a-z]/g, ''); };
            if (q && norm(p.bio).indexOf(norm(q.textContent).slice(0, 40)) >= 0) q.style.display = 'none';
          }
        }
        var choice = document.querySelector('#whoChoices [data-v="' + p.name + '"] .av');
        if (choice && p.photo) choice.innerHTML = '<img src="' + p.photo + '" alt="">';
        if (p.id === 'lucy' && p.photo) {
          document.querySelectorAll('.h-photo img, .about .photo img').forEach(function (img) { img.src = p.photo; img.alt = 'Lucy, Gemini Aesthetics'; img.style.display = ''; });
        }
      });
    }).catch(function () {});

    // Installable app
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
    var deferredInstall = null;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) { var ap = document.querySelector('.app-promo'); if (ap) ap.remove(); }
    else $('appBtn').addEventListener('click', function () {
      if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
      $('appHelp').innerHTML = /iphone|ipad|ipod/i.test(navigator.userAgent)
        ? 'On iPhone: open this page in Safari, tap the Share button, then tap <b>Add to Home Screen</b>.'
        : 'Open your browser menu (the three dots) and tap <b>Install app</b> or <b>Add to Home screen</b>.';
      $('appHelp').classList.add('show');
    });

    fetch('/api/config').then(function (r) { return r.json(); }).then(function (c) {
      cfg = c;
      // Only one practitioner: skip the "who" step and renumber the steps
      if (solo()) {
        state.who = c.practitioners[0].id;
        sideItems[1].style.display = 'none';
        sideItems[2].querySelector('i').textContent = '2'; sideItems[3].querySelector('i').textContent = '3';
        document.querySelector('[data-step="3"] [data-back]').dataset.back = '1';
        sideItems[0].querySelector('i').textContent = '1';
        var team = document.querySelector('.team'); if (team) team.classList.add('solo');
        $('s-who').parentNode.style.display = '';
      }
      // Prices on the treatment menu
      document.querySelectorAll('.menu article').forEach(function (a) {
        var link = a.querySelector('[data-pick]'); if (!link) return;
        var t = c.treatments.find(function (x) { return x.name === link.dataset.pick; });
        var price = c.prices[link.dataset.pick];
        if (!price && !t) return;
        var el = document.createElement('span'); el.className = 'price';
        el.innerHTML = (price || '') + (t ? '<em class="mins">' + t.mins + ' mins</em>' : '');
        a.querySelector('div').appendChild(el);
      });
      renderCal(); updateSummary(); handleReturn();
    });
  