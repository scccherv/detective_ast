/* Астраханский детектив — логика сайта.
   Настройки (сеансы, ссылки, тизер) лежат в data/config.js — код править не нужно. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. Загружаем конфиг без кэша, чтобы правки на хостинге применялись сразу ---------- */
  function loadConfig() {
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'data/config.js?v=' + Date.now();
      s.onload = () => resolve(window.SITE_CONFIG || {});
      s.onerror = () => { console.warn('Не удалось загрузить data/config.js'); resolve({}); };
      document.head.appendChild(s);
    });
  }

  function setLink(el, url) {
    if (!el) return;
    if (url) { el.href = url; } else { el.removeAttribute('href'); }
  }

  /* ---------- 2. Ссылки ---------- */
  function initLinks(cfg) {
    const vk = cfg.vk || {};
    $$('[data-vk-link]').forEach((a) => {
      setLink(a, vk.url);
      if (vk.buttonText) a.textContent = vk.buttonText;
    });
    const socials = cfg.socials || {};
    $$('[data-social]').forEach((a) => setLink(a, socials[a.dataset.social]));
  }

  /* ---------- 3. Попап выбора сеанса ---------- */
  function parseDate(str) {
    const m = /^\s*(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\s*$/.exec(String(str || ''));
    if (!m) return null;
    return { d: +m[1], m: +m[2], y: m[3] ? +m[3] : null };
  }
  const pad2 = (n) => String(n).padStart(2, '0');

  function initTickets(cfg) {
    const dlg = $('#tickets');
    if (!dlg) return;
    const datesEl = $('[data-dates]', dlg);
    const timesEl = $('[data-times]', dlg);
    const book = $('[data-book]', dlg);
    const body = $('[data-tickets-body]', dlg);
    const empty = $('[data-tickets-empty]', dlg);

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = (Array.isArray(cfg.sessions) ? cfg.sessions : [])
      .filter((d) => d && d.date && Array.isArray(d.times))
      .map((d) => ({ ...d, times: d.times.filter((t) => t && t.time) }))
      .filter((d) => d.times.length)
      .filter((d) => {
        const p = parseDate(d.date);
        if (!p || !p.y) return true;                 // без года — показываем всегда
        return new Date(p.y, p.m - 1, p.d) >= today; // с годом — прячем прошедшие
      });

    let dayIdx = -1;
    let timeIdx = -1;

    function chip(html, checked, onPick) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(checked));
      b.tabIndex = checked ? 0 : -1;
      b.innerHTML = html;
      b.addEventListener('click', onPick);
      return b;
    }

    // Стрелки внутри группы — как у обычных радиокнопок
    function arrowNav(group) {
      group.addEventListener('keydown', (e) => {
        const items = $$('.chip', group);
        const i = items.indexOf(document.activeElement);
        if (i < 0) return;
        let n = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % items.length;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + items.length) % items.length;
        if (n >= 0) { e.preventDefault(); items[n].click(); items[n].focus(); }
      });
    }
    arrowNav(datesEl);
    arrowNav(timesEl);

    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    function renderDates() {
      datesEl.innerHTML = '';
      days.forEach((d, i) => {
        const p = parseDate(d.date);
        const label = p ? `${pad2(p.d)}.${pad2(p.m)}` : d.date;
        datesEl.appendChild(chip(
          `<span class="chip__day">${esc(d.day || '')}</span><span class="chip__date">${esc(label)}</span>`,
          i === dayIdx,
          () => selectDay(i)
        ));
      });
    }

    function renderTimes() {
      timesEl.innerHTML = '';
      const d = days[dayIdx];
      if (!d) return;
      d.times.forEach((t, i) => {
        timesEl.appendChild(chip(esc(t.time), i === timeIdx, () => selectTime(i)));
      });
    }

    function updateBook() {
      const t = days[dayIdx] && days[dayIdx].times[timeIdx];
      if (t && t.url) {
        book.href = t.url;
        book.removeAttribute('aria-disabled');
      } else {
        book.removeAttribute('href');
        book.setAttribute('aria-disabled', 'true');
      }
    }

    function selectDay(i) {
      dayIdx = i;
      timeIdx = days[i] && days[i].times.length === 1 ? 0 : -1;
      renderDates(); renderTimes(); updateBook();
    }
    function selectTime(i) {
      timeIdx = i;
      renderTimes(); updateBook();
    }

    book.addEventListener('click', (e) => {
      if (book.getAttribute('aria-disabled') === 'true') {
        e.preventDefault();
        const first = $('.chip', timesEl);
        if (first) first.focus();
      }
    });

    if (!days.length) {
      body.hidden = true;
      empty.hidden = false;
    } else {
      selectDay(0);
    }

    function open() {
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      document.documentElement.style.overflow = 'hidden';
    }
    function close() {
      if (typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
    }
    dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
    $$('[data-open-tickets]').forEach((b) => b.addEventListener('click', open));
    $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', close));
    // Клик по затемнению — закрыть
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  }

  /* ---------- 4. Тизер ---------- */
  function initTeaser(cfg) {
    const slot = $('[data-teaser]');
    if (!slot) return;
    const t = cfg.teaser || {};
    const btn = $('.teaser__play', slot);
    const note = $('.teaser__note', slot);
    if (t.poster) slot.style.backgroundImage = `url("${t.poster}")`;

    function say(msg) { note.textContent = msg; note.hidden = false; }

    btn.addEventListener('click', () => {
      if (!t.src) { say('Тизер появится совсем скоро'); return; }
      note.hidden = true;

      if (t.type === 'iframe') {
        const f = document.createElement('iframe');
        f.src = t.src + (t.src.includes('?') ? '&' : '?') + 'autoplay=1';
        f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture; screen-wake-lock';
        f.allowFullscreen = true;
        f.title = 'Тизер «Астраханский детектив»';
        slot.appendChild(f);
        slot.classList.add('is-playing');
        return;
      }

      const v = document.createElement('video');
      v.src = t.src;
      v.controls = true;
      v.playsInline = true;
      v.preload = 'auto';
      if (t.poster) v.poster = t.poster;
      v.addEventListener('error', () => {
        v.remove();
        slot.classList.remove('is-playing');
        say('Тизер появится совсем скоро');
      });
      slot.appendChild(v);
      slot.classList.add('is-playing');
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    });
  }

  /* ---------- 5. Перетаскивание мышью для горизонтальных лент ---------- */
  function dragScroll(el) {
    let startX = 0, startLeft = 0, moved = false, down = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false;
      startX = e.clientX; startLeft = el.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('is-dragging'); el.style.scrollSnapType = 'none'; }
      if (moved) { el.scrollLeft = startLeft - dx; e.preventDefault(); }
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      el.classList.remove('is-dragging');
      el.style.scrollSnapType = '';
    });
    // Не открывать фото, если это было перетаскивание
    el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    el.addEventListener('dragstart', (e) => e.preventDefault());
  }

  /* ---------- 6. Галерея: фото берутся из папки /gallery ---------- */
  // Список фото подключаем как <script>, а не через fetch: так он грузится
  // в любом окружении (в т.ч. в изолированных превью, где fetch блокируется).
  function loadListScript(url) {
    return new Promise((resolve) => {
      window.GALLERY_LIST = undefined;
      const s = document.createElement('script');
      s.src = url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now();
      const done = () => {
        s.remove();
        const list = window.GALLERY_LIST;
        resolve(Array.isArray(list) && list.length ? list : null);
      };
      s.onload = done;
      s.onerror = done;
      document.head.appendChild(s);
    });
  }

  // Последний запасной вариант: ищем файлы 01.jpg, 02.jpg, … подряд.
  function probeNumbered(max = 60) {
    return new Promise((resolve) => {
      const found = [];
      const tryN = (n) => {
        if (n > max) return resolve(found);
        const name = String(n).padStart(2, '0') + '.jpg';
        const im = new Image();
        im.onload = () => { found.push({ src: name, w: im.naturalWidth, h: im.naturalHeight }); tryN(n + 1); };
        im.onerror = () => resolve(found);
        im.src = 'gallery/' + name;
      };
      tryN(1);
    });
  }

  async function initGallery() {
    const track = $('[data-gallery-track]');
    if (!track) return;
    const next = $('[data-gallery-next]');
    const prev = $('[data-gallery-prev]');

    // 1) list.php читает папку сам (если на хостинге есть PHP),
    // 2) иначе — ручной список gallery/list.js,
    // 3) иначе — файлы 01.jpg, 02.jpg, … по порядку.
    let list = await loadListScript('gallery/list.php?format=js');
    if (!list) list = await loadListScript('gallery/list.js');
    if (!list) list = await probeNumbered();
    const photos = (list || [])
      .map((x) => (typeof x === 'string' ? { src: x } : x))
      .filter((x) => x && x.src)
      .map((x) => ({ ...x, url: /^(https?:)?\/\//.test(x.src) || x.src.startsWith('/') ? x.src : 'gallery/' + encodeURI(x.src) }));

    if (!photos.length) {
      track.insertAdjacentHTML('afterend', '<p class="gallery__empty">Фотографии скоро появятся</p>');
      next.hidden = true;
      return;
    }

    photos.forEach((p, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'g-item';
      b.setAttribute('aria-label', `Открыть кадр ${i + 1} из ${photos.length}`);
      if (p.w && p.h) b.style.setProperty('--ar', `${p.w} / ${p.h}`);
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.loading = i < 6 ? 'eager' : 'lazy';
      img.draggable = false;
      img.src = p.url;
      if (!(p.w && p.h)) {
        img.addEventListener('load', () => {
          b.style.setProperty('--ar', `${img.naturalWidth} / ${img.naturalHeight}`);
          updateArrows();
        });
      }
      img.addEventListener('error', () => b.remove());
      b.appendChild(img);
      b.addEventListener('click', () => openLightbox(photos, i));
      track.appendChild(b);
    });

    function updateArrows() {
      const max = track.scrollWidth - track.clientWidth - 2;
      prev.hidden = track.scrollLeft <= 2;
      next.hidden = track.scrollLeft >= max;
    }
    const step = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' });
    next.addEventListener('click', () => step(1));
    prev.addEventListener('click', () => step(-1));
    track.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    dragScroll(track);
         // ---- Автопрокрутка галереи ----
    (function autoplay() {
      const DELAY = 4000;   // пауза между сдвигами, мс
      const RESUME = 8000;  // через сколько мс после касания/клика снова поехать
      if (reduceMotion) return;
      let visible = false, hover = false, pausedUntil = 0;
      const pause = () => { pausedUntil = Date.now() + RESUME; };

      setInterval(() => {
        if (!visible || hover || document.hidden || Date.now() < pausedUntil) return;
        if (document.getElementById('lightbox')?.open) return;
        const max = track.scrollWidth - track.clientWidth - 2;
        if (track.scrollLeft >= max) { track.scrollTo({ left: 0, behavior: 'smooth' }); return; }
        const r = track.getBoundingClientRect();
        const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
        const nextItem = [...track.children].find((el) => el.getBoundingClientRect().left > r.left + pad + 4);
        if (nextItem) track.scrollBy({ left: nextItem.getBoundingClientRect().left - r.left - pad, behavior: 'smooth' });
      }, DELAY);

      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.4 }).observe(track);
      if (matchMedia('(hover: hover)').matches) {
        track.addEventListener('mouseenter', () => { hover = true; });
        track.addEventListener('mouseleave', () => { hover = false; });
      }
      ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach((ev) => track.addEventListener(ev, pause, { passive: true }));
      [next, prev].forEach((b) => b.addEventListener('click', pause));
    })();
    updateArrows();
  }

  /* ---------- 7. Просмотр фото на весь экран ---------- */
  let lb = null;
  function openLightbox(photos, index) {
    const dlg = $('#lightbox');
    if (!dlg) return;
    if (!lb) {
      lb = { dlg, img: $('[data-lb-img]', dlg), count: $('[data-lb-count]', dlg), photos: [], i: 0 };
      const show = (i) => {
        const n = lb.photos.length;
        lb.i = (i + n) % n;
        lb.img.src = lb.photos[lb.i].url;
        lb.img.alt = `Кадр ${lb.i + 1}`;
        lb.count.textContent = `${lb.i + 1} / ${n}`;
      };
      lb.show = show;
      $('[data-lb-prev]', dlg).addEventListener('click', () => show(lb.i - 1));
      $('[data-lb-next]', dlg).addEventListener('click', () => show(lb.i + 1));
      $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
      dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') show(lb.i - 1);
        if (e.key === 'ArrowRight') show(lb.i + 1);
      });
      dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.classList.contains('lightbox__figure')) dlg.close(); });
      dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
      // свайп
      let x0 = null;
      dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      dlg.addEventListener('touchend', (e) => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 40) show(lb.i + (dx < 0 ? 1 : -1));
        x0 = null;
      });
    }
    lb.photos = photos;
    lb.show(index);
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
  }

  /* ---------- 8. Лента актёров ---------- */
  function initCast() {
    $$('[data-drag-scroll]').forEach(dragScroll);
  }

  /* ---------- Старт ---------- */
  initCast();
  initGallery();
  loadConfig().then((cfg) => {
    initLinks(cfg);
    initTickets(cfg);
    initTeaser(cfg);
  });
})();
