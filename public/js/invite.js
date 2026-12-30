(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.INVITE || {};
  const wishesUrl = `/api/wishes?event=${cfg.event}`;

  // The doors open onto the invitation
  const root = document.documentElement;
  const house = document.querySelector('.house');
  $('main').inert = true;
  $('open').addEventListener('click', () => {
    root.classList.replace('closed', 'opening');
    $('main').inert = false;
    $('names').focus({ preventScroll: true });
    house.classList.add('draw');
    setTimeout(() => { $('cover').remove(); root.classList.remove('opening'); }, cfg.openMs || 2000);
  }, { once: true });

  if (cfg.mapUrl) { $('directions').href = cfg.mapUrl; $('directions').hidden = false; }

  // Countdown, to 11:00 AM Indian time (UTC+5:30) wherever the guest is
  const start = Date.parse(cfg.start);
  const dayEnd = Date.parse(cfg.dayEnd);
  const pad = (n) => String(n).padStart(2, '0');
  let timer;
  function tick() {
    const now = Date.now();
    if (now >= start) {
      $('cd-grid').hidden = true;
      $('cd-zone').hidden = true;
      $('cd-done').hidden = false;
      const over = now >= dayEnd;
      $('cd-title').textContent = over ? 'Thank you' : 'Welcome';
      $('cd-done').textContent = over
        ? 'It was a joy to have you with us.'
        : cfg.dayText || 'Our doors are open. Please come in.';
      if (over) clearInterval(timer);
      return;
    }
    const s = Math.floor((start - now) / 1000);
    const days = Math.floor(s / 86400);
    $('cd-d').textContent = days;
    $('cd-dl').textContent = days === 1 ? 'day' : 'days';
    $('cd-h').textContent = pad(Math.floor(s / 3600) % 24);
    $('cd-m').textContent = pad(Math.floor(s / 60) % 60);
    $('cd-s').textContent = pad(s % 60);
  }
  timer = setInterval(tick, 1000);
  tick();

  $('save-date').addEventListener('click', () => $('cal').showModal());
  $('cal').addEventListener('click', (e) => { if (e.target === $('cal')) $('cal').close(); });

  if (cfg.music) {
    const btn = $('music');
    const audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    audio.src = cfg.music;
    const show = () => {
      btn.setAttribute('aria-label', audio.paused ? 'Play music' : 'Stop music');
    };
    audio.addEventListener('play', show);
    audio.addEventListener('pause', show);
    btn.addEventListener('click', () => { if (audio.paused) audio.play().catch(show); else audio.pause(); });
    btn.hidden = false;
  }

  // Guest wishes: the section appears only when the database is connected
  const card = ({ name, message }) => {
    const el = document.createElement('article');
    const p = document.createElement('p');
    const f = document.createElement('footer');
    p.textContent = message;
    p.dir = 'auto';
    f.textContent = name;
    el.append(p, f);
    return el;
  };
  fetch(wishesUrl).then((r) => (r.ok ? r.json() : Promise.reject())).then(({ wishes }) => {
    $('w-wall').append(...wishes.map(card));
    $('w-wall').hidden = !wishes.length;
    $('wishes').hidden = false;
  }).catch(() => {});

  $('wish-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const status = $('w-status');
    const button = form.querySelector('button');
    const data = Object.fromEntries(new FormData(form));
    if (!data.name.trim() || !data.message.trim()) {
      status.textContent = 'Please enter your name and message.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const r = await fetch(wishesUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      if (out.wish) $('w-wall').prepend(card(out.wish));
      $('w-wall').hidden = false;
      $('w-wall').scrollTo({ top: 0 });
      form.reset();
      status.textContent = 'Thank you for your kind wishes.';
    } catch (err) {
      status.textContent = err.message || 'Could not send. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
})();
