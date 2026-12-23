'use strict';
{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

$('#year').textContent = new Date().getFullYear();

/* ---------- Mood: the whole page changes colour with the section ---------- */
const scenes = $$('[data-mood]');
const setMood = () => {
  const now = scenes.findLast((s) => s.getBoundingClientRect().top <= innerHeight * 0.55) || scenes[0];
  if (document.documentElement.dataset.skin !== now.dataset.mood) document.documentElement.dataset.skin = now.dataset.mood;
};
addEventListener('scroll', setMood, { passive: true });
setMood();

/* ---------- Capability Studio demo (illustrative data) ---------- */
const MAX = 5;
const roles = {
  'Sales manager': [['Coaching', 4, 3], ['Negotiation', 5, 5], ['Forecasting', 4, 2], ['Customer insight', 3, 4]],
  'Product engineer': [['System design', 4, 3], ['Code quality', 5, 4], ['Collaboration', 3, 3], ['Product sense', 3, 2]],
  'HR partner': [['Workforce planning', 4, 2], ['Facilitation', 4, 4], ['Data literacy', 3, 2], ['Change management', 4, 3]],
};
let role = Object.keys(roles)[0];
const motion = Boolean(window.gsap && window.ScrollTrigger && !calm);
const meter = { v: 0 };
const paintMeter = () => {
  $('#ready').textContent = Math.round(meter.v) + '%';
  $('#readybar').style.transform = `scaleX(${meter.v / 100})`;
};

$('#roles').innerHTML = Object.keys(roles).map((r) => `<button type="button" data-role="${r}">${r}</button>`).join('');

const showStudio = () => {
  $$('#roles button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.role === role));
  let need = 0, met = 0, worst = null;
  $$('#rows .row').forEach((row, i) => {
    const [name, required, current] = roles[role][i];
    const short = Math.max(0, required - current);
    need += required; met += Math.min(required, current);
    if (short && (!worst || short > worst.short)) worst = { name, short };
    $$('button', row).forEach((b, j) => {
      const level = j + 1;
      b.className = level <= Math.min(current, required) ? 'have' : level <= required ? 'need' : level <= current ? 'extra' : '';
      b.setAttribute('aria-pressed', level === required);
    });
    const out = $('output', row);
    out.textContent = short ? `${short} to close` : 'met';
    out.className = short ? 'short' : '';
  });
  const pct = Math.round((met / need) * 100);
  if (motion) gsap.to(meter, { v: pct, duration: 0.7, ease: 'power2.out', overwrite: true, onUpdate: paintMeter });
  else { meter.v = pct; paintMeter(); }
  $('#gap').textContent = worst ? `Biggest gap: ${worst.name}, ${worst.short} level${worst.short > 1 ? 's' : ''} below the requirement.` : 'Every requirement is met.';
};
const buildStudio = () => {
  $('#rows').innerHTML = roles[role].map(([name], i) => `<div class="row"><span>${name}</span><div class="levels" role="group" aria-label="Required level for ${name}">${
    Array.from({ length: MAX }, (_, j) => `<button type="button" data-i="${i}" data-l="${j + 1}" aria-label="Level ${j + 1}"></button>`).join('')
  }</div><output></output></div>`).join('');
  showStudio();
};
$('#roles').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  role = b.dataset.role;
  buildStudio();
  if (motion) gsap.from('#rows .levels button', { scaleX: 0, transformOrigin: 'left', duration: 0.4, ease: 'power2.out', stagger: 0.018, clearProps: 'transform' });
});
$('#rows').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { roles[role][b.dataset.i][1] = +b.dataset.l; showStudio(); }
});
buildStudio();

/* ---------- Local binary pattern demo ---------- */
const px = [212, 148, 60, 176, 120, 92, 40, 132, 196];
const ring = [0, 1, 2, 5, 8, 7, 6, 3]; // clockwise from the top left
$('#pixels').innerHTML = px.map((_, i) => `<button type="button" data-i="${i}"></button>`).join('');
const showPixels = () => {
  $$('#pixels button').forEach((b, i) => {
    b.style.background = `rgb(${px[i]},${px[i]},${px[i]})`;
    b.style.color = px[i] > 118 ? '#0a0b0e' : '#f3f4f7';
    b.textContent = px[i];
    b.setAttribute('aria-label', `${i === 4 ? 'Centre pixel' : 'Pixel ' + (i + 1)}, brightness ${px[i]}`);
  });
  const bits = ring.map((i) => (px[i] >= px[4] ? 1 : 0)).join('');
  $('#bits').textContent = bits;
  $('#code').textContent = parseInt(bits, 2);
};
// Steps round the neighbours in reading order, revealing one bit at a time
let reading = 0;
const readRing = () => {
  clearInterval(reading);
  const cells = $$('#pixels button');
  cells.forEach((c) => c.classList.remove('read'));
  if (!motion) return;
  const bits = ring.map((i) => (px[i] >= px[4] ? 1 : 0)).join('');
  let n = 0;
  const step = () => {
    cells.forEach((c, i) => c.classList.toggle('read', i === ring[n]));
    n++;
    $('#bits').textContent = bits.slice(0, n).padEnd(8, '·');
    $('#code').textContent = parseInt(bits.slice(0, n).padEnd(8, '0'), 2);
    if (n > 8) { clearInterval(reading); showPixels(); }
  };
  step();
  reading = setInterval(step, 130);
};
$('#pixels').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { px[b.dataset.i] = (px[b.dataset.i] + 52) % 256; showPixels(); readRing(); }
});
showPixels();

/* ---------- Contact form: hands the message to the visitor's email app ---------- */
$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const subject = encodeURIComponent(`Portfolio message from ${f.get('name')}`);
  const body = encodeURIComponent(`${f.get('message')}\n\n${f.get('name')}\n${f.get('email')}`);
  location.href = `mailto:gauravsonar8180@gmail.com?subject=${subject}&body=${body}`;
  $('#status').textContent = 'Your email app should be open. If not, write to gauravsonar8180@gmail.com.';
});

/* ---------- Dock: the marker slides to the section on screen ---------- */
const links = $$('.dock a');
const marker = $('.marker');
const moveMarker = () => {
  const a = $('.dock a.on');
  marker.style.width = (a ? a.offsetWidth : 0) + 'px';
  if (a) marker.style.transform = `translateX(${a.offsetLeft}px)`;
};
const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
  const link = links.find((a) => a.hash === '#' + e.target.id);
  if (!e.isIntersecting || !link) return;
  links.forEach((a) => {
    a.classList.toggle('on', a === link);
    if (a === link) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  moveMarker();
}), { rootMargin: '-45% 0px -50%' });
$$('main > section[id]').forEach((s) => spy.observe(s));
const dockSizer = new ResizeObserver(moveMarker);
dockSizer.observe($('.dock'));

/* ---------- Header clock ---------- */
const time = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const tick = () => { $('#clock').textContent = `${time.format(new Date())} in Pune`; };
tick();
setInterval(tick, 10000);

/* ---------- PeopleBlox website: switch audience ---------- */
const playView = (view) => {
  if (!motion) return;
  const items = $$('.promise span, li, .result', view);
  gsap.killTweensOf(items);
  gsap.fromTo(items, { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity' });
};
$('#readers').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $$('#readers button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('#views > div').forEach((v) => { v.hidden = v.dataset.view !== b.dataset.view; if (!v.hidden) playView(v); });
});

/* ---------- Skills: chips that fall, stack and can be thrown ---------- */
const pit = $('.pit');
if (pit && window.Matter && !calm) {
  const { Engine, Bodies, Body, Composite, Mouse, MouseConstraint } = Matter;
  const chips = $$('li', pit);
  let engine = null, frame = 0, seen = false, onScreen = false, width = 0;
  const step = () => {
    Engine.update(engine, 1000 / 60);
    engine.chips.forEach((b, i) => { chips[i].style.transform = `translate(${b.position.x - b.w / 2}px,${b.position.y - b.h / 2}px) rotate(${b.angle}rad)`; });
    frame = onScreen ? requestAnimationFrame(step) : 0;
  };
  const fill = () => {
    if (engine) { Composite.clear(engine.world); Engine.clear(engine); }
    pit.classList.add('live');
    const w = (width = pit.clientWidth), h = pit.clientHeight, wall = { isStatic: true, restitution: 0.3 };
    engine = Engine.create();
    engine.chips = chips.map((el, i) => {
      const cw = el.offsetWidth, ch = el.offsetHeight;
      const b = Bodies.rectangle(cw / 2 + ((i * 0.37) % 1) * Math.max(1, w - cw), -60 - i * 62, cw, ch, { chamfer: { radius: ch / 2 - 1 }, restitution: 0.45, friction: 0.25, angle: ((i % 5) - 2) * 0.16 });
      b.w = cw; b.h = ch; return b;
    });
    Composite.add(engine.world, [...engine.chips, Bodies.rectangle(w / 2, h + 50, w * 3, 100, wall), Bodies.rectangle(-50, -500, 100, h * 6 + 1000, wall), Bodies.rectangle(w + 50, -500, 100, h * 6 + 1000, wall)]);
    if (mouse) {
      const grab = Mouse.create(pit);
      ['wheel', 'mousewheel', 'DOMMouseScroll'].forEach((n) => pit.removeEventListener(n, grab.mousewheel)); // keep page scrolling
      Composite.add(engine.world, MouseConstraint.create(engine, { mouse: grab, constraint: { stiffness: 0.16 } }));
    }
    if (!frame) frame = requestAnimationFrame(step);
  };
  // on touch screens a tap makes the chips jump, so dragging still scrolls the page
  if (!mouse) pit.addEventListener('click', () => engine?.chips.forEach((b) => Body.setVelocity(b, { x: (Math.random() - 0.5) * 12, y: -9 - Math.random() * 8 })));
  const pitWatch = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen && !seen) { seen = true; fill(); } else if (onScreen && !frame) frame = requestAnimationFrame(step);
  }, { threshold: 0.15 });
  pitWatch.observe(pit);
  addEventListener('resize', () => { if (seen && pit.clientWidth !== width) fill(); });
}

/* ---------- Motion (GSAP + Lenis). Without them the page is simply still. ---------- */
if (motion) {
  gsap.registerPlugin(ScrollTrigger);
  if (window.Lenis) {
    document.documentElement.style.scrollBehavior = 'auto';
    const lenis = new Lenis({ lerp: 0.11, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    if (mouse) gsap.ticker.lagSmoothing(0); // on phones a slow frame pauses an animation instead of making it jump
  }

  // Split text into words, and words into letters when asked. Screen readers keep the plain text.
  const split = (el, letters) => {
    const plain = el.textContent.replace(/\s+/g, ' ').trim();
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) return walk(n);
      if (n.nodeType !== 3) return;
      n.replaceWith(...n.textContent.split(/(\s+)/).filter(Boolean).map((t) => {
        if (!t.trim()) return document.createTextNode(' ');
        const word = document.createElement('span'); word.className = 'word';
        (letters ? [...t] : [t]).forEach((c) => { const s = document.createElement('span'); s.textContent = c; word.append(s); });
        return word;
      }));
    });
    walk(el);
    const box = document.createElement('span'); box.setAttribute('aria-hidden', 'true'); box.append(...el.childNodes);
    const read = document.createElement('span'); read.className = 'sr'; read.textContent = plain;
    el.append(read, box);
    return $$('.word > span', box);
  };

  // Opening
  gsap.from(split($('h1'), true), { yPercent: 115, rotate: 9, duration: 1.1, ease: 'power4.out', stagger: 0.028, delay: 0.5 });
  gsap.from('.portrait', { y: 40, scale: 0.94, autoAlpha: 0, duration: 1, ease: 'power3.out', delay: 0.5 });
  gsap.from('.hero-side > *', { y: 30, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12, delay: 0.9 });
  gsap.from('.dock', { y: 110, duration: 0.9, ease: 'back.out(1.4)', delay: 1.2, clearProps: 'transform' });
  gsap.to('h1 .l1', { xPercent: -14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('h1 .l2', { xPercent: 10, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // Statement: words light up as you read
  gsap.from(split($('.statement p')), { opacity: 0.16, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.statement p', start: 'top 80%', end: 'bottom 55%', scrub: 0.4 } });

  // Big headings rise letter by letter
  $$('.giant').forEach((el) => gsap.from(split(el, true), { yPercent: 115, rotate: 7, duration: 0.9, ease: 'power4.out', stagger: 0.022, scrollTrigger: { trigger: el, start: 'top 88%', once: true } }));

  // The strip leans with scroll speed
  const lean = gsap.quickTo('.strip', 'skewX', { duration: 0.5, ease: 'power3' });
  ScrollTrigger.create({ onUpdate: (s) => lean(gsap.utils.clamp(-14, 14, s.getVelocity() / -140)) });
  gsap.fromTo('.strip', { xPercent: 0 }, { xPercent: -33.333, duration: 30, ease: 'none', repeat: -1 });

  const mm = gsap.matchMedia();
  // Project cards stack: each one tips back as the next slides over it
  mm.add('(min-width: 961px) and (min-height: 700px)', () => {
    const cards = $$('.work');
    cards.slice(0, -1).forEach((card, i) => gsap.fromTo(card.firstElementChild, { filter: 'brightness(1)' }, { scale: 0.88, rotateX: -9, y: -30, filter: 'brightness(0.62)', transformOrigin: '50% 0', ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 4%', scrub: true } }));
  });
  // Phones and small windows: cards stack here too, and their contents arrive as you reach them
  mm.add('(max-width: 960px), (max-height: 699px)', () => {
    const cards = $$('.work'), projects = $('.projects');
    // a card taller than the screen scrolls to its end first, then holds while the next one slides over it
    const heights = new Map();
    let settle = 0;
    const hold = () => cards.forEach((c) => c.style.setProperty('--hold', Math.min(12, innerHeight - 84 - c.offsetHeight) + 'px'));
    const sizer = new ResizeObserver((entries) => {
      hold();
      const changed = entries.some(({ target: c }) => { const old = heights.get(c); heights.set(c, c.offsetHeight); return old && old !== c.offsetHeight; });
      if (changed) { clearTimeout(settle); settle = setTimeout(() => ScrollTrigger.refresh(), 250); }
    });
    hold(); projects.classList.add('stacked'); cards.forEach((c) => sizer.observe(c));
    cards.slice(0, -1).forEach((card, i) => gsap.to(card, { scale: 0.86, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: cards[i + 1], start: 'top 90%', end: 'top 10%', scrub: 0.3 } }));
    cards.forEach((card, i) => gsap.from(card.firstElementChild, { y: 90, scale: 0.92, rotate: i % 2 ? -3 : 3, duration: 0.9, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: card, start: 'top 94%', once: true } }));

    const arrive = (targets, trigger, from, start = 'top 86%') => { if (targets.length) gsap.from(targets, { opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09, clearProps: 'transform,opacity', ...from, scrollTrigger: { trigger, start, once: true } }); };
    $$('.about-work').forEach((el) => arrive([...el.children].filter((c) => c.id !== 'readers'), el, { y: 36 }));
    arrive($$('#roles button'), '#roles', { y: 20, scale: 0.8, ease: 'back.out(1.8)' });
    $$('#rows .row').forEach((row) => { arrive([row.firstElementChild, row.lastElementChild], row, { x: -24 }); arrive($$('.levels button', row), row, { scaleX: 0, transformOrigin: 'left', duration: 0.45, stagger: 0.07 }); });
    ScrollTrigger.create({ trigger: '.score', start: 'top 88%', once: true, onEnter: () => { meter.v = 0; showStudio(); } });
    $$('.flow > *').forEach((el, i) => arrive([el], el, el.tagName === 'I' ? { scaleY: 0, transformOrigin: 'top' } : { x: i % 4 ? 48 : -48 }, 'top 90%'));
    arrive($$('#readers button'), '#readers', { x: -32 });
    arrive($$('#pixels button'), '#pixels', { scale: 0, ease: 'back.out(1.7)', stagger: 0.05 });
    arrive($$('.lbp-out, .lbp .note'), '.lbp-out', { y: 28 });
    $$('.ai-row').forEach((el) => arrive([...el.children], el, { x: -36, stagger: 0.14 }, 'top 90%'));
    arrive($$('.bio > *'), '.bio', { y: 36, stagger: 0.16 });
    arrive($$('.contact .lead, .links li'), '.contact-grid', { y: 30 });
    arrive($$('.sheet-form'), '.sheet-form', { y: 70, scale: 0.94 }, 'top 94%');
    arrive([...$('#form').children], '#form', { y: 24, stagger: 0.06 });
    return () => { sizer.disconnect(); clearTimeout(settle); projects.classList.remove('stacked'); };
  });
  // Career on phones: the screen holds while each year loads in and the blocks build its step.
  // blocks.js reads window.climb (0 = first job, 1 = second, ...) and uses the same media query.
  let digits;
  mm.add('(max-width: 900px) and (min-height: 600px)', () => {
    const section = $('#experience'), track = $('.track'), jobs = $$('.job');
    digits ||= jobs.map((el) => split($('time', el), true));
    const rail = document.createElement('div'); rail.className = 'rail'; rail.setAttribute('aria-hidden', 'true');
    rail.innerHTML = jobs.map(() => '<i><b></b></i>').join('');
    $('.giant', track).after(rail);
    section.classList.add('climb'); section.style.setProperty('--jobs', jobs.length);
    const fills = $$('b', rail), parts = (el) => [...el.children].slice(1);
    // the first job loads as the section arrives
    const first = { trigger: section, start: 'top 45%', once: true };
    gsap.from(digits[0], { yPercent: 115, duration: 0.8, ease: 'power4.out', stagger: 0.06, scrollTrigger: first });
    gsap.from(parts(jobs[0]), { y: 40, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.1, delay: 0.15, scrollTrigger: first });
    // the rest follow the thumb: leave, arrive, then hold long enough to read
    const tl = gsap.timeline({ defaults: { ease: 'power2.out' }, onUpdate: () => { window.climb = tl.time(); }, scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.35 } });
    fills.forEach((b, i) => tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' }, i));
    jobs.forEach((el, i) => {
      if (i) {
        tl.fromTo(digits[i], { yPercent: 115 }, { yPercent: 0, duration: 0.24, stagger: 0.03 }, i - 0.16);
        tl.fromTo(parts(el), { y: 44, opacity: 0 }, { y: 0, opacity: 1, duration: 0.24, stagger: 0.05 }, i - 0.1);
      }
      if (i < jobs.length - 1) tl.fromTo(el, { y: 0, opacity: 1 }, { y: -50, opacity: 0, duration: 0.18, ease: 'power2.in' }, i + 0.66);
    });
    return () => { rail.remove(); section.classList.remove('climb'); window.climb = 0; };
  });
  // Very short or in-between screens: a line draws itself down the years
  mm.add('(max-height: 599px), (min-width: 901px) and (max-width: 960px)', () => {
    const track = $('.track');
    track.classList.add('timeline');
    const thread = document.createElement('span'); thread.className = 'thread'; thread.setAttribute('aria-hidden', 'true');
    track.append(thread);
    const place = () => { thread.style.top = $('.job').offsetTop + 24 + 'px'; };
    place(); ScrollTrigger.addEventListener('refresh', place);
    gsap.fromTo(thread, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.job', start: 'top 70%', endTrigger: track, end: 'bottom 70%', scrub: 0.4 } });
    $$('.job').forEach((el) => {
      ScrollTrigger.create({ trigger: el, start: 'top 70%', onToggle: (s) => el.classList.toggle('passed', s.isActive || s.progress === 1), end: 'max' });
      gsap.from(el.children, { x: 44, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09, clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 84%', once: true } });
    });
    return () => { ScrollTrigger.removeEventListener('refresh', place); thread.remove(); track.classList.remove('timeline'); };
  });
  // Career runs sideways while the page is held in place
  mm.add('(min-width: 961px) and (min-height: 600px)', () => {
    const track = $('.track'), far = () => track.scrollWidth - innerWidth;
    $('#experience').classList.add('sideways');
    gsap.to(track, { x: () => -far(), ease: 'none', scrollTrigger: { trigger: '#experience', start: 'top top', end: () => '+=' + far(), pin: true, scrub: 0.5, invalidateOnRefresh: true, refreshPriority: 1 } });
    return () => $('#experience').classList.remove('sideways');
  });

  $$('.ai-row').forEach((el) => gsap.from(el, { y: 60, duration: 0.8, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: el, start: 'top 96%', once: true } }));
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  ScrollTrigger.create({ trigger: '#views', start: 'top 70%', once: true, onEnter: () => playView($('#views > div:not([hidden])')) });
  ScrollTrigger.create({ trigger: '#pixels', start: 'top 75%', once: true, onEnter: readRing });
  document.fonts.ready.then(() => ScrollTrigger.refresh());

  if (mouse) {
    // Cursor companion: a ring that trails the pointer and names what a target does
    const ring = document.createElement('div'); ring.className = 'cursor'; ring.setAttribute('aria-hidden', 'true'); ring.append(document.createElement('span'));
    document.body.append(ring);
    const x = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' }), y = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    addEventListener('pointermove', (e) => { ring.classList.add('on'); x(e.clientX); y(e.clientY); }, { passive: true });
    addEventListener('pointerover', (e) => {
      const named = e.target.closest('[data-cursor]');
      ring.classList.toggle('named', Boolean(named)); if (named) ring.firstChild.textContent = named.dataset.cursor;
      ring.classList.toggle('small', !named && Boolean(e.target.closest('a,button,input,textarea')));
    });
    // Buttons pull towards the pointer
    $$('.btn').forEach((el) => {
      const bx = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' }), by = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' });
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); bx((e.clientX - r.left - r.width / 2) * 0.25); by((e.clientY - r.top - r.height / 2) * 0.35); });
      el.addEventListener('pointerleave', () => { bx(0); by(0); });
    });
  }
}
}
