(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.INVITE || {};

  // Optional links: shown only once filled in config.js
  if (cfg.mapUrl) { $('directions').href = cfg.mapUrl; $('directions').hidden = false; }
  const phone = String(cfg.whatsapp || '').replace(/\D/g, '');
  if (phone) {
    const text = 'Assalamu alaikum! Thank you for the housewarming invitation on 31 December. We will be there, in sha Allah. Number of guests: ';
    $('rsvp').href = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    $('rsvp').hidden = false;
  }

  // Countdown, in Kerala time wherever the guest is
  const start = Date.parse('2026-12-31T11:00:00+05:30');
  const dayEnd = Date.parse('2027-01-01T00:00:00+05:30');
  const pad = (n) => String(n).padStart(2, '0');
  let timer;
  function tick() {
    const now = Date.now();
    if (now >= start) {
      $('cd-grid').hidden = true;
      $('cd-done').hidden = false;
      const over = now >= dayEnd;
      $('cd-title').textContent = over ? 'Thank You' : 'Welcome!';
      $('cd-done').textContent = over
        ? 'Thank you for your prayers and for sharing our joy.'
        : 'Our doors are open and the feast has begun. Come on in!';
      if (over) clearInterval(timer);
      return;
    }
    const s = Math.floor((start - now) / 1000);
    $('cd-d').textContent = Math.floor(s / 86400);
    $('cd-h').textContent = pad(Math.floor(s / 3600) % 24);
    $('cd-m').textContent = pad(Math.floor(s / 60) % 60);
    $('cd-s').textContent = pad(s % 60);
  }
  timer = setInterval(tick, 1000);
  tick();

  $('save-date').addEventListener('click', () => $('cal').showModal());
  $('cal').addEventListener('click', (e) => { if (e.target === $('cal')) $('cal').close(); });

  // The lights come on in the house when guests reach it
  const house = document.querySelector('.house');
  new IntersectionObserver((entries, io) => {
    if (entries[0].isIntersecting) { house.classList.add('lit'); io.disconnect(); }
  }, { threshold: 0.6 }).observe(house);

  if (cfg.music) {
    const btn = $('music');
    const audio = new Audio();
    audio.preload = 'none';
    audio.loop = true;
    audio.src = cfg.music;
    const show = () => {
      btn.setAttribute('aria-pressed', String(!audio.paused));
      btn.querySelector('span').textContent = audio.paused ? 'Play Music' : 'Stop Music';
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
    f.textContent = `— ${name}`;
    el.append(p, f);
    return el;
  };
  fetch('/api/wishes').then((r) => (r.ok ? r.json() : Promise.reject())).then(({ wishes }) => {
    $('w-track').append(...wishes.map(card));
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
      const r = await fetch('/api/wishes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      if (out.wish) $('w-track').prepend(card(out.wish));
      $('w-wall').hidden = false;
      $('w-track').scrollTo({ left: 0 });
      form.reset();
      status.textContent = 'Thank you for your lovely wish!';
    } catch (err) {
      status.textContent = err.message || 'Could not send. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
})();
