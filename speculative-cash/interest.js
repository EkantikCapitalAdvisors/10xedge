/* 10x Speculative Cash — register-interest form.
   Posts to the shared Ekantik interest Apps Script, which files it on the
   "Speculative Cash" tab (page=speculative-cash). A plain form post keeps the request
   CORS-simple (Apps Script cannot answer a preflight). Success is shown only on a parsed
   { ok: true }; anything else says nothing was recorded and offers email. */
{
  const form = document.getElementById('interest-form');
  if (form) {
    const status = document.getElementById('f-status');
    const btn = document.getElementById('f-submit');
    const say = (msg, kind) => { status.textContent = msg; status.className = 'iform__status' + (kind ? ' is-' + kind : ''); };
    const ref = (() => { try { return (new URLSearchParams(location.search).get('ref') || '').slice(0, 80); } catch (e) { return ''; } })();
    let busy = false;

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy) return;
      if (!form.checkValidity()) { form.reportValidity(); say('Please complete the required fields and tick the box.', 'error'); return; }
      const f = form.elements;
      const data = {
        name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
        amount: f.amount.value, futures_experience: f.futures_experience.value, message: f.message.value.trim(),
        acknowledged: f.acknowledged.checked ? 'yes' : '', _gotcha: f._gotcha.value,
        ref, page: 'speculative-cash'
      };
      busy = true; btn.disabled = true; btn.textContent = 'Sending…'; say('');
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
        const r = await fetch(form.getAttribute('data-endpoint'), { method: 'POST', body: new URLSearchParams(data), signal: ctl.signal });
        clearTimeout(t);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const res = await r.json();
        if (!res || res.ok !== true) throw new Error((res && res.error) || 'rejected');
        form.reset();
        say('Thank you. Your interest is registered, and we will be in touch once the strategy can be offered.', 'ok');
      } catch (err) {
        say('That did not go through, and nothing was recorded. Please try again, or email ' + form.getAttribute('data-mailto') + '.', 'error');
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Register interest';
      }
    });
  }
}
