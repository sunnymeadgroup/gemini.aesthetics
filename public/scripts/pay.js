
    var q = new URLSearchParams(location.search), id = q.get('b'), token = q.get('t');
    var back = '/?b=' + encodeURIComponent(id) + '&t=' + encodeURIComponent(token);
    document.getElementById('cancel').href = back + '&cancelled=1#book';
    function fmtTime(t) { var h = +t.slice(0, 2); return ((h + 11) % 12 + 1) + ':' + t.slice(3) + (h >= 12 ? 'pm' : 'am'); }
    function fmtDate(d) { return new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); }

    fetch('/api/demo-booking?b=' + encodeURIComponent(id) + '&t=' + encodeURIComponent(token)).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.booking) { document.getElementById('err').textContent = r.error || 'Booking not found. Please start again.'; return; }
      var b = r.booking;
      if (b.status === 'confirmed') { location.href = back + '#book'; return; }
      document.getElementById('amount').textContent = b.deposit;
      document.getElementById('summary').innerHTML =
        '<div class="row"><span>Treatment</span><span>' + b.treatment + '</span></div>' +
        '<div class="row"><span>With</span><span>' + b.staff + '</span></div>' +
        '<div class="row"><span>When</span><span>' + fmtDate(b.date) + ', ' + fmtTime(b.time) + '</span></div>';
      var btn = document.getElementById('payBtn'); btn.disabled = false; btn.textContent = 'Pay ' + b.deposit;
    });

    document.getElementById('payForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = document.getElementById('payBtn'); btn.disabled = true; btn.textContent = 'Processing';
      fetch('/api/demo-pay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: id, token: token }) })
        .then(function (r) { return r.json(); }).then(function (r) {
          if (r.booking && r.booking.status === 'confirmed') { location.href = back + '#book'; return; }
          document.getElementById('err').textContent = r.error || 'Payment did not go through. Your time may have expired, please start again.';
          btn.textContent = 'Pay';
        });
    });
  