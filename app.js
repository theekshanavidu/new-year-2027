(() => {
  'use strict';

  /* =========================================================
     CONSTANTS & MANIFEST
     ========================================================= */
  const CACHE_NAME = 'new-year-2027-memories-v1';
  const SL_TIMEZONE = 'Asia/Colombo';
  const MIDNIGHT_SL_MS = Date.parse('2027-01-01T00:00:00+05:30');
  const MEMORIES_UNLOCK_SL_MS = Date.parse('2027-01-01T00:01:00+05:30');
  const SPEED_OPTIONS_MS = [2500, 4000, 5500];
  const KB_CLASSES = ['kb-zoom-in', 'kb-zoom-out', 'kb-drift-left', 'kb-drift-right'];

  const ASSETS = window.NEW_YEAR_ASSETS || { hero: 'assets/hero.jpg', memories: [] };
  const MEMORIES = Array.isArray(ASSETS.memories) ? ASSETS.memories : [];
  const MEMORY_COUNT = MEMORIES.length;

  /* =========================================================
     DOM REFERENCES
     ========================================================= */
  const el = {
    countdownView: document.getElementById('countdown-view'),
    celebrationView: document.getElementById('celebration-view'),
    slClockReadout: document.getElementById('sl-clock-readout'),
    calendarCard: document.getElementById('calendar-card'),
    calFrontMonth: document.getElementById('cal-front-month'),
    calFrontDay: document.getElementById('cal-front-day'),
    calFrontYear: document.getElementById('cal-front-year'),
    unitDays: document.getElementById('unit-days'),
    countdownSubtitle: document.getElementById('countdown-subtitle'),

    cacheStatus: document.getElementById('cache-status'),
    cacheIcon: document.getElementById('cache-icon'),
    cacheText: document.getElementById('cache-text'),
    cacheProgressFill: document.getElementById('cache-progress-fill'),

    heroImage: document.getElementById('hero-image'),
    unlockTeaser: document.getElementById('unlock-teaser'),
    unlockCountdown: document.getElementById('unlock-countdown'),
    memoriesCtaWrap: document.getElementById('memories-cta-wrap'),
    openMemoriesBtn: document.getElementById('open-memories-btn'),
    memoriesCtaSub: document.getElementById('memories-cta-sub'),
    burstFireworksBtn: document.getElementById('burst-fireworks-btn'),
    soundToggleBtn: document.getElementById('sound-toggle-btn'),
    soundIcon: document.getElementById('sound-icon'),
    soundLabel: document.getElementById('sound-label'),

    bgCanvas: document.getElementById('bg-canvas'),
    slideshowCanvas: document.getElementById('slideshow-hearts-canvas'),
    heartsLayer: document.getElementById('hearts-layer'),

    overlay: document.getElementById('memories-overlay'),
    memCounter: document.getElementById('mem-counter'),
    memProgressFill: document.getElementById('mem-progress-fill'),
    memCloseBtn: document.getElementById('mem-close-btn'),
    memStage: document.getElementById('mem-stage'),
    slotA: document.getElementById('slide-slot-a'),
    slotB: document.getElementById('slide-slot-b'),
    memFinale: document.getElementById('mem-finale'),
    finaleReplayBtn: document.getElementById('finale-replay-btn'),
    finaleBackBtn: document.getElementById('finale-back-btn'),
    memPrevBtn: document.getElementById('mem-prev-btn'),
    memPlayBtn: document.getElementById('mem-play-btn'),
    iconPause: document.getElementById('icon-pause'),
    iconPlay: document.getElementById('icon-play'),
    memNextBtn: document.getElementById('mem-next-btn'),
    memSpeedBtn: document.getElementById('mem-speed-btn'),
    memMuteBtn: document.getElementById('mem-mute-btn')
  };

  /* =========================================================
     DYNAMIC COPY INIT
     ========================================================= */
  const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
  if (el.memoriesCtaSub) {
    el.memoriesCtaSub.textContent =
      MEMORY_COUNT > 0
        ? `Tap to relive our ${MEMORY_COUNT} moments together`
        : 'Tap to relive our moments together';
  }
  if (el.memCounter) {
    el.memCounter.textContent = `01 / ${pad2(MEMORY_COUNT)}`;
  }

  /* =========================================================
     TIME ENGINE (SRI LANKA TIME + OPTIONAL NON-BLOCKING SYNC)
     ========================================================= */
  let serverOffsetMs = 0; // worldtimeapi SL ms - Date.now()

  const slTimeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: SL_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });

  const slDateFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: SL_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  function getNowMs() {
    return Date.now() + serverOffsetMs;
  }

  async function syncSriLankaTime() {
    if (window.location.protocol === 'file:') return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const res = await fetch('https://worldtimeapi.org/api/timezone/Asia/Colombo', {
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.datetime) {
        const parsed = Date.parse(data.datetime);
        if (Number.isFinite(parsed)) {
          serverOffsetMs = parsed - Date.now();
        }
      }
    } catch {
      // Silent fallback to local device UTC clock converted to UTC+05:30
    } finally {
      clearTimeout(timer);
    }
  }

  syncSriLankaTime();

  /* =========================================================
     3D FLIP CLOCK & CALENDAR CONTROLLER
     ========================================================= */
  const flipCards = {};
  document.querySelectorAll('.flip-card').forEach((card) => {
    const unit = card.dataset.unit;
    flipCards[unit] = {
      card,
      value: null,
      top: card.querySelector('.card-top span'),
      bottom: card.querySelector('.card-bottom span'),
      flipTop: card.querySelector('.flip-top span'),
      flipBottom: card.querySelector('.flip-bottom span'),
      timer: null
    };
  });

  function setFlipUnit(unit, newVal, immediate = false) {
    const entry = flipCards[unit];
    if (!entry) return;
    const str = pad2(newVal);
    if (entry.value === str) return;

    const prevStr = entry.value === null ? str : entry.value;
    entry.value = str;

    if (immediate || prevStr === str) {
      entry.top.textContent = str;
      entry.bottom.textContent = str;
      entry.flipTop.textContent = str;
      entry.flipBottom.textContent = str;
      entry.card.classList.remove('is-flipping');
      return;
    }

    // Prepare flip animation layers
    entry.flipTop.textContent = prevStr;
    entry.bottom.textContent = prevStr;
    entry.top.textContent = str;
    entry.flipBottom.textContent = str;

    entry.card.classList.remove('is-flipping');
    void entry.card.offsetWidth; // trigger reflow for smooth consecutive flips
    entry.card.classList.add('is-flipping');

    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      entry.bottom.textContent = str;
      entry.flipTop.textContent = str;
      entry.card.classList.remove('is-flipping');
    }, 590);
  }

  function updateCalendarFront(ms) {
    try {
      const parts = slDateFormatter.formatToParts(new Date(ms));
      const d = parts.find((p) => p.type === 'day')?.value || '31';
      const m = (parts.find((p) => p.type === 'month')?.value || 'DEC').toUpperCase();
      const y = parts.find((p) => p.type === 'year')?.value || '2026';
      el.calFrontDay.textContent = d;
      el.calFrontMonth.textContent = m;
      el.calFrontYear.textContent = y;
    } catch {
      el.calFrontDay.textContent = '31';
      el.calFrontMonth.textContent = 'DEC';
      el.calFrontYear.textContent = '2026';
    }
  }

  /* =========================================================
     GENTLE WEB AUDIO CHIMES (OPT-IN)
     ========================================================= */
  let audioCtx = null;
  let chimesEnabled = false;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playChimeChord() {
    if (!chimesEnabled) return;
    ensureAudioCtx();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C5 E5 G5 C6 E6
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 1.8);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 1.9);
    });
  }

  if (el.soundToggleBtn) {
    el.soundToggleBtn.addEventListener('click', () => {
      chimesEnabled = !chimesEnabled;
      el.soundToggleBtn.setAttribute('aria-pressed', String(chimesEnabled));
      el.soundIcon.textContent = chimesEnabled ? '🔔' : '🔇';
      el.soundLabel.textContent = chimesEnabled ? 'Chimes On' : 'Chimes Off';
      if (chimesEnabled) {
        ensureAudioCtx();
        playChimeChord();
      }
    });
  }

  /* =========================================================
     DUAL-LAYER BROWSER CACHE & PRELOADER (WITH RETRY)
     ========================================================= */
  const blobUrlMap = new Map();
  const decodedImages = [];
  const cachedSrcSet = new Set();
  const totalToCache = (ASSETS.hero ? 1 : 0) + MEMORY_COUNT;
  let retryTimer = null;
  let pendingRetryQueue = [];
  let isRetrying = false;

  const delayMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function updateCacheUI(done, total, complete = false) {
    if (!el.cacheText || !el.cacheProgressFill || !el.cacheStatus) return;
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 100;
    el.cacheProgressFill.style.width = `${pct}%`;

    if (complete) {
      el.cacheStatus.classList.add('is-complete');
      el.cacheIcon.textContent = '♥';
      el.cacheText.textContent = `All ${total} images downloaded & cached for midnight`;
    } else {
      el.cacheStatus.classList.remove('is-complete');
      el.cacheIcon.textContent = '◌';
      el.cacheText.textContent = `Downloading & caching images… ${Math.min(done, total)} / ${total} (${pct}%)`;
    }
  }

  async function requestPersistentStorage() {
    try {
      if (navigator.storage && typeof navigator.storage.persist === 'function') {
        await navigator.storage.persist();
      }
    } catch {
      // Optional best-effort hint to keep browser cache until midnight
    }
  }

  async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    try {
      await navigator.serviceWorker.register('./sw.js');
    } catch {
      // Non-fatal; active Cache API + Blob preloader still caches everything
    }
  }

  async function preloadAsset(item) {
    const src = item.src;
    if (cachedSrcSet.has(src)) return true;

    const isVideo = item.type === 'video';
    const absUrl = new URL(src, window.location.href).href;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
          let response = null;
          if ('caches' in window) {
            const cache = await caches.open(CACHE_NAME);
            response = await cache.match(absUrl, { ignoreSearch: true });
            if (!response) {
              const netRes = await fetch(absUrl);
              if (!netRes || !netRes.ok) {
                throw new Error(`HTTP ${netRes ? netRes.status : 'ERR'}`);
              }
              await cache.put(absUrl, netRes.clone());
              response = netRes;
            }
          } else {
            const netRes = await fetch(absUrl);
            if (!netRes || !netRes.ok) {
              throw new Error(`HTTP ${netRes ? netRes.status : 'ERR'}`);
            }
            response = netRes;
          }

          const blob = await response.blob();
          const objUrl = URL.createObjectURL(blob);
          blobUrlMap.set(src, objUrl);
          if (!isVideo) {
            const img = new Image();
            img.src = objUrl;
            if (typeof img.decode === 'function') {
              await img.decode().catch(() => {});
            }
            decodedImages.push(img);
          }
          if (src === ASSETS.hero && el.heroImage) {
            el.heroImage.src = objUrl;
          }
          cachedSrcSet.add(src);
          updateCacheUI(cachedSrcSet.size, totalToCache, cachedSrcSet.size >= totalToCache);
          return true;
        }

        // Graceful fallback for file:// protocol
        if (!isVideo) {
          const ok = await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              decodedImages.push(img);
              resolve(true);
            };
            img.onerror = () => resolve(false);
            img.src = src;
          });
          if (!ok) throw new Error('Image load failed');
        }
        cachedSrcSet.add(src);
        updateCacheUI(cachedSrcSet.size, totalToCache, cachedSrcSet.size >= totalToCache);
        return true;
      } catch {
        if (attempt < maxAttempts) {
          await delayMs(600);
        }
      }
    }
    return false;
  }

  async function processQueue(items) {
    const failed = [];
    const concurrency = 4;
    let cursor = 0;

    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        const item = items[idx];
        const ok = await preloadAsset(item);
        if (!ok) failed.push(item);
      }
    });

    await Promise.all(workers);
    return failed;
  }

  function scheduleRetryFailed() {
    if (pendingRetryQueue.length === 0 || retryTimer) return;
    retryTimer = setTimeout(async () => {
      retryTimer = null;
      if (isRetrying || pendingRetryQueue.length === 0) return;
      isRetrying = true;
      const toRetry = pendingRetryQueue.slice();
      pendingRetryQueue = [];
      const stillFailed = await processQueue(toRetry);
      pendingRetryQueue = stillFailed;
      isRetrying = false;
      if (pendingRetryQueue.length > 0) {
        scheduleRetryFailed();
      } else {
        updateCacheUI(totalToCache, totalToCache, true);
      }
    }, 5000);
  }

  window.addEventListener('online', () => {
    if (pendingRetryQueue.length > 0 && !isRetrying) {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      scheduleRetryFailed();
    }
  });

  async function startBackgroundPreload() {
    requestPersistentStorage();
    registerServiceWorker();

    const queue = [];
    if (ASSETS.hero) queue.push({ type: 'image', src: ASSETS.hero });
    MEMORIES.forEach((m) => queue.push(m));

    if (queue.length === 0) {
      updateCacheUI(0, 0, true);
      return;
    }

    updateCacheUI(0, queue.length, false);
    // Prioritize hero first so Midnight Wish appears instantaneously
    const first = queue.shift();
    if (first) {
      const ok = await preloadAsset(first);
      if (!ok) pendingRetryQueue.push(first);
    }

    const failedRest = await processQueue(queue);
    pendingRetryQueue = pendingRetryQueue.concat(failedRest);

    if (pendingRetryQueue.length === 0) {
      updateCacheUI(totalToCache, totalToCache, true);
    } else {
      scheduleRetryFailed();
    }
  }

  function getMediaUrl(src) {
    return blobUrlMap.get(src) || src;
  }

  /* =========================================================
     CANVAS ENGINE: STARS, FLOATING HEARTS, FIREWORKS & BURSTS
     ========================================================= */
  class RomanticCanvas {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mode = opts.mode || 'main'; // main | overlay
      this.width = 0;
      this.height = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.stars = [];
      this.hearts = [];
      this.sparks = [];
      this.heartDensity = opts.heartDensity || 0.25;
      this.fireworksActive = false;
      this.fireworkTimer = 0;
      this.active = opts.autoStart !== false;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      if (this.mode === 'main') {
        this.initStars();
      }
      this.seedHearts(opts.initialHearts || 14);
      this.lastTime = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    initStars() {
      const count = Math.min(130, Math.floor((this.width * this.height) / 11000));
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: Math.random() * 1.5 + 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 1.6 + 0.6,
        hue: Math.random() < 0.3 ? '#ffe6a8' : Math.random() < 0.5 ? '#ffc8df' : '#ffffff'
      }));
    }

    createHeart(randomY = false) {
      const palette = ['#ff5e95', '#ff85b3', '#ff3b77', '#f7c873', '#ffb3cf'];
      const size = Math.random() * 15 + 8;
      return {
        x: Math.random() * this.width,
        y: randomY ? Math.random() * this.height : this.height + size + 16,
        size,
        vy: Math.random() * 34 + 22,
        vxDrift: (Math.random() - 0.5) * 18,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 1.8 + 0.8,
        alpha: Math.random() * 0.45 + 0.25,
        color: palette[Math.floor(Math.random() * palette.length)],
        rotation: (Math.random() - 0.5) * 0.45
      };
    }

    seedHearts(count) {
      this.hearts = Array.from({ length: count }, () => this.createHeart(true));
    }

    drawHeartPath(ctx, size) {
      const s = size * 0.5;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.72);
      ctx.bezierCurveTo(s * 1.35, -s * 0.1, s * 1.1, -s * 1.35, 0, -s * 0.48);
      ctx.bezierCurveTo(-s * 1.1, -s * 1.35, -s * 1.35, -s * 0.1, 0, s * 0.72);
      ctx.closePath();
    }

    launchFirework(x = null, y = null, heartShaped = null) {
      const cx = x !== null ? x : this.width * (0.16 + Math.random() * 0.68);
      const cy = y !== null ? y : this.height * (0.14 + Math.random() * 0.42);
      const isHeart = heartShaped !== null ? heartShaped : Math.random() < 0.45;
      const colors = ['#f7c873', '#ffe6a8', '#ff5e95', '#ff9ec4', '#b88aff', '#ffffff'];
      const primary = colors[Math.floor(Math.random() * colors.length)];
      const secondary = colors[Math.floor(Math.random() * colors.length)];

      if (isHeart) {
        const count = 42;
        for (let i = 0; i < count; i++) {
          const t = (i / count) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3);
          const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          const scale = 6.2 + Math.random() * 1.4;
          this.sparks.push({
            x: cx,
            y: cy,
            vx: hx * scale,
            vy: hy * scale,
            life: 1,
            decay: 0.58 + Math.random() * 0.25,
            size: Math.random() * 2.5 + 1.8,
            color: i % 2 === 0 ? '#ff5e95' : '#ffe6a8',
            isHeart: i % 6 === 0
          });
        }
      } else {
        const count = 46;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.12;
          const speed = 75 + Math.random() * 145;
          this.sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.62 + Math.random() * 0.32,
            size: Math.random() * 2.4 + 1.2,
            color: i % 3 === 0 ? secondary : primary,
            isHeart: false
          });
        }
      }
    }

    burstCelebration() {
      this.launchFirework(this.width * 0.25, this.height * 0.26, true);
      setTimeout(() => this.launchFirework(this.width * 0.75, this.height * 0.24, true), 260);
      setTimeout(() => this.launchFirework(this.width * 0.5, this.height * 0.19, false), 520);
      setTimeout(() => this.launchFirework(this.width * 0.35, this.height * 0.32, false), 820);
      setTimeout(() => this.launchFirework(this.width * 0.66, this.height * 0.3, true), 1100);
      for (let i = 0; i < 14; i++) {
        this.hearts.push(this.createHeart(false));
      }
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (this.active) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Twinkling stars
        if (this.mode === 'main') {
          const sec = now * 0.001;
          for (const s of this.stars) {
            const alpha = 0.25 + 0.68 * (0.5 + 0.5 * Math.sin(sec * s.speed + s.phase));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = s.hue;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // Maintain floating hearts
        const targetHearts = Math.floor(
          (this.width / 55) * (this.heartDensity * 2.2) + 8
        );
        if (this.hearts.length < targetHearts && Math.random() < 0.18) {
          this.hearts.push(this.createHeart(false));
        }

        // Draw floating hearts
        for (let i = this.hearts.length - 1; i >= 0; i--) {
          const h = this.hearts[i];
          h.y -= h.vy * dt;
          h.wobblePhase += h.wobbleSpeed * dt;
          h.x += (Math.sin(h.wobblePhase) * 20 + h.vxDrift) * dt;

          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(h.rotation + Math.sin(h.wobblePhase) * 0.14);
          ctx.globalAlpha = h.alpha;
          ctx.fillStyle = h.color;
          ctx.shadowColor = h.color;
          ctx.shadowBlur = 12;
          this.drawHeartPath(ctx, h.size);
          ctx.fill();
          ctx.restore();

          if (h.y < -40) {
            this.hearts.splice(i, 1);
          }
        }

        // Fireworks spawner
        if (this.fireworksActive) {
          this.fireworkTimer -= dt;
          if (this.fireworkTimer <= 0) {
            this.launchFirework();
            this.fireworkTimer = 0.95 + Math.random() * 1.15;
          }
        }

        // Fireworks sparks
        for (let i = this.sparks.length - 1; i >= 0; i--) {
          const p = this.sparks[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 42 * dt; // soft gravity
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.life -= p.decay * dt;

          if (p.life <= 0) {
            this.sparks.splice(i, 1);
            continue;
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          if (p.isHeart) {
            ctx.translate(p.x, p.y);
            this.drawHeartPath(ctx, p.size * 3.8);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      requestAnimationFrame(this.loop);
    }
  }

  const mainCanvas = new RomanticCanvas(el.bgCanvas, {
    mode: 'main',
    heartDensity: 0.35,
    initialHearts: 16,
    autoStart: true
  });

  const overlayCanvas = new RomanticCanvas(el.slideshowCanvas, {
    mode: 'overlay',
    heartDensity: 0.65,
    initialHearts: 22,
    autoStart: false
  });

  /* Click/Tap heart burst everywhere */
  function spawnHeartPop(x, y, count = 7) {
    const glyphs = ['♥', '❤', '♡', '✦'];
    const colors = ['#ff5e95', '#ff85b3', '#ffe6a8', '#ff3b77', '#ffc2d8'];
    for (let i = 0; i < count; i++) {
      const span = document.createElement('span');
      span.className = 'pop-heart';
      span.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const dist = 46 + Math.random() * 68;
      span.style.left = `${x}px`;
      span.style.top = `${y}px`;
      span.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      span.style.setProperty('--dy', `${Math.sin(angle) * dist - 42}px`);
      span.style.setProperty('--rot', `${(Math.random() - 0.5) * 60}deg`);
      span.style.setProperty('--size', `${14 + Math.random() * 14}px`);
      span.style.setProperty('--dur', `${0.85 + Math.random() * 0.45}s`);
      span.style.setProperty('--color', colors[Math.floor(Math.random() * colors.length)]);
      el.heartsLayer.appendChild(span);
      setTimeout(() => span.remove(), 1400);
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    spawnHeartPop(e.clientX, e.clientY, 6);
  });

  if (el.burstFireworksBtn) {
    el.burstFireworksBtn.addEventListener('click', () => {
      mainCanvas.burstCelebration();
      const rect = el.burstFireworksBtn.getBoundingClientRect();
      spawnHeartPop(rect.left + rect.width / 2, rect.top, 10);
      playChimeChord();
    });
  }

  /* =========================================================
     PHASE TRANSITIONS (COUNTDOWN -> 12:00 WISH -> 12:01 BUTTON)
     ========================================================= */
  let phase = 'countdown'; // countdown | midnight | unlocked
  let calendarFlipped = false;

  function showCountdownPhase(immediate = false) {
    phase = 'countdown';
    calendarFlipped = false;
    el.calendarCard.classList.remove('is-flipped');
    el.countdownView.classList.add('is-active');
    el.countdownView.classList.remove('final-countdown');
    el.celebrationView.classList.remove('is-active');
    mainCanvas.fireworksActive = false;
    mainCanvas.heartDensity = 0.35;
    if (immediate) {
      el.unlockTeaser.classList.remove('is-hidden');
      el.memoriesCtaWrap.classList.add('is-hidden');
    }
  }

  function enterMidnightPhase(withBurst = true) {
    if (phase === 'midnight' || phase === 'unlocked') return;
    phase = 'midnight';

    // Flip the desk calendar page from DEC 31 2026 -> JAN 01 2027
    if (!calendarFlipped) {
      calendarFlipped = true;
      el.calendarCard.classList.add('is-flipped');
    }

    const switchDelay = withBurst ? 650 : 0;
    setTimeout(() => {
      el.countdownView.classList.remove('is-active', 'final-countdown');
      el.celebrationView.classList.add('is-active');
      el.unlockTeaser.classList.remove('is-hidden');
      el.memoriesCtaWrap.classList.add('is-hidden');
      mainCanvas.fireworksActive = true;
      mainCanvas.heartDensity = 0.85;
      if (withBurst) {
        mainCanvas.burstCelebration();
        playChimeChord();
      }
    }, switchDelay);
  }

  function enterUnlockedPhase(withBurst = true) {
    if (phase === 'countdown') {
      phase = 'midnight';
      calendarFlipped = true;
      el.calendarCard.classList.add('is-flipped');
      el.countdownView.classList.remove('is-active', 'final-countdown');
      el.celebrationView.classList.add('is-active');
      mainCanvas.fireworksActive = true;
      mainCanvas.heartDensity = 0.85;
    }
    if (phase === 'unlocked') return;
    phase = 'unlocked';

    el.unlockTeaser.classList.add('is-hidden');
    el.memoriesCtaWrap.classList.remove('is-hidden');
    if (withBurst) {
      mainCanvas.burstCelebration();
    }
  }

  /* =========================================================
     MAIN CLOCK TICK LOOP
     ========================================================= */
  function tick(immediate = false) {
    const nowMs = getNowMs();

    // Update live Sri Lanka time pill readout
    el.slClockReadout.textContent = slTimeFormatter.format(new Date(nowMs)).toUpperCase();

    if (nowMs < MIDNIGHT_SL_MS) {
      const diffMs = MIDNIGHT_SL_MS - nowMs;
      const totalSec = Math.ceil(diffMs / 1000);
      const days = Math.floor(totalSec / 86400);
      const hours = Math.floor((totalSec % 86400) / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      if (days > 0) {
        el.unitDays.classList.remove('is-hidden');
        setFlipUnit('days', days, immediate);
      } else {
        el.unitDays.classList.add('is-hidden');
      }

      setFlipUnit('hours', hours, immediate);
      setFlipUnit('minutes', minutes, immediate);
      setFlipUnit('seconds', seconds, immediate);

      if (totalSec <= 10) {
        el.countdownView.classList.add('final-countdown');
      } else {
        el.countdownView.classList.remove('final-countdown');
      }
      return;
    }

    // Reached or passed midnight (12:00 AM SL time)
    if (phase === 'countdown') {
      setFlipUnit('days', 0, true);
      setFlipUnit('hours', 0, true);
      setFlipUnit('minutes', 0, true);
      setFlipUnit('seconds', 0, true);
      enterMidnightPhase(true);
    }

    // Between 12:00 and 12:01 unlock threshold
    if (nowMs < MEMORIES_UNLOCK_SL_MS) {
      const remainSec = Math.max(0, Math.ceil((MEMORIES_UNLOCK_SL_MS - nowMs) / 1000));
      el.unlockCountdown.textContent = `00:${pad2(remainSec)}`;
    } else if (phase !== 'unlocked') {
      enterUnlockedPhase(true);
    }
  }

  /* =========================================================
     PHASE 4: FULL-SCREEN MEMORIES SLIDESHOW
     ========================================================= */
  let slideOpen = false;
  let slideIndex = 0;
  let isPlaying = true;
  let speedIdx = 1; // default 4s
  let autoTimer = null;
  let activeSlotIsA = true;
  let activeVideoEl = null;
  let videoMuted = false;

  function clearAutoTimer() {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  function stopActiveVideo() {
    if (activeVideoEl) {
      try {
        activeVideoEl.pause();
        activeVideoEl.removeAttribute('src');
        activeVideoEl.load();
      } catch {
        // ignore
      }
      activeVideoEl = null;
    }
    el.memMuteBtn.classList.add('is-hidden');
  }

  function updatePlayIcons() {
    if (isPlaying) {
      el.iconPause.classList.remove('is-hidden');
      el.iconPlay.classList.add('is-hidden');
      el.memPlayBtn.setAttribute('aria-label', 'Pause slideshow');
    } else {
      el.iconPause.classList.add('is-hidden');
      el.iconPlay.classList.remove('is-hidden');
      el.memPlayBtn.setAttribute('aria-label', 'Play slideshow');
    }
  }

  function scheduleNextSlide() {
    clearAutoTimer();
    if (!slideOpen || !isPlaying || activeVideoEl) return;
    if (el.memFinale.classList.contains('is-visible')) return;
    autoTimer = setTimeout(() => {
      goToSlide(slideIndex + 1);
    }, SPEED_OPTIONS_MS[speedIdx]);
  }

  function renderSlideContent(slot, item, kbClass) {
    slot.className = 'slide-slot';
    slot.innerHTML = '';

    const url = getMediaUrl(item.src);

    if (item.type === 'video') {
      const wrap = document.createElement('div');
      wrap.className = 'slide-foreground-wrap';

      const video = document.createElement('video');
      video.className = 'slide-media';
      video.src = url;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.controls = false;
      video.muted = videoMuted;
      wrap.appendChild(video);
      slot.appendChild(wrap);

      activeVideoEl = video;
      el.memMuteBtn.classList.remove('is-hidden');
      el.memMuteBtn.textContent = video.muted ? '🔇 Unmute' : '🔊 Mute';

      video.addEventListener('ended', () => {
        if (slideOpen && isPlaying && activeVideoEl === video) {
          goToSlide(slideIndex + 1);
        }
      });

      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Browser blocked unmuted autoplay — retry muted and show clear Unmute button
          video.muted = true;
          videoMuted = true;
          el.memMuteBtn.textContent = '🔇 Unmute';
          video.play().catch(() => {});
        });
      }
      return;
    }

    // Soft blurred edge-to-edge ambient background for luxury framing
    const bg = document.createElement('img');
    bg.className = 'slide-bg-blur';
    bg.src = url;
    bg.alt = '';
    bg.setAttribute('aria-hidden', 'true');
    slot.appendChild(bg);

    // Crisp foreground image with zero face cropping
    const wrap = document.createElement('div');
    wrap.className = 'slide-foreground-wrap';
    const img = document.createElement('img');
    img.className = 'slide-media';
    img.src = url;
    img.alt = `2026 memory ${item.id}`;
    img.decoding = 'async';
    wrap.appendChild(img);
    slot.appendChild(wrap);

    // Apply rotating Ken Burns motion preset
    slot.classList.add(kbClass);
  }

  function showFinale() {
    clearAutoTimer();
    stopActiveVideo();
    el.memFinale.classList.add('is-visible');
    el.memFinale.setAttribute('aria-hidden', 'false');
    el.memProgressFill.style.width = '100%';
    el.memCounter.textContent = `${pad2(MEMORY_COUNT)} / ${pad2(MEMORY_COUNT)}`;
    overlayCanvas.burstCelebration();
    playChimeChord();
  }

  function goToSlide(idx) {
    if (MEMORY_COUNT === 0) {
      showFinale();
      return;
    }
    if (idx < 0) idx = 0;
    if (idx >= MEMORY_COUNT) {
      showFinale();
      return;
    }

    el.memFinale.classList.remove('is-visible');
    el.memFinale.setAttribute('aria-hidden', 'true');
    clearAutoTimer();
    stopActiveVideo();

    slideIndex = idx;
    const item = MEMORIES[slideIndex];
    const nextSlot = activeSlotIsA ? el.slotB : el.slotA;
    const prevSlot = activeSlotIsA ? el.slotA : el.slotB;
    activeSlotIsA = !activeSlotIsA;

    const kbClass = KB_CLASSES[slideIndex % KB_CLASSES.length];
    renderSlideContent(nextSlot, item, kbClass);

    void nextSlot.offsetWidth; // ensure fresh CSS animation trigger
    nextSlot.classList.add('is-visible');
    prevSlot.classList.remove('is-visible');

    // Update counter & progress bar
    el.memCounter.textContent = `${pad2(slideIndex + 1)} / ${pad2(MEMORY_COUNT)}`;
    const pct = ((slideIndex + 1) / MEMORY_COUNT) * 100;
    el.memProgressFill.style.width = `${pct}%`;

    // Romantic mini heart burst on each transition
    if (slideOpen) {
      overlayCanvas.hearts.push(overlayCanvas.createHeart(false));
      if (slideIndex % 5 === 0) {
        overlayCanvas.launchFirework(
          window.innerWidth * (0.2 + Math.random() * 0.6),
          window.innerHeight * 0.25,
          true
        );
      }
    }

    scheduleNextSlide();
  }

  function openSlideshow() {
    slideOpen = true;
    isPlaying = true;
    updatePlayIcons();
    el.overlay.classList.add('is-open');
    el.overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    overlayCanvas.active = true;
    overlayCanvas.resize();
    overlayCanvas.burstCelebration();
    goToSlide(0);
  }

  function closeSlideshow() {
    if (!slideOpen) return;
    slideOpen = false;
    clearAutoTimer();
    stopActiveVideo();
    el.overlay.classList.remove('is-open');
    el.overlay.setAttribute('aria-hidden', 'true');
    el.memFinale.classList.remove('is-visible');
    el.memFinale.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    overlayCanvas.active = false;
  }

  if (el.openMemoriesBtn) {
    el.openMemoriesBtn.addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      spawnHeartPop(rect.left + rect.width / 2, rect.top + rect.height / 2, 14);
      openSlideshow();
    });
  }

  el.memCloseBtn.addEventListener('click', closeSlideshow);
  el.finaleBackBtn.addEventListener('click', closeSlideshow);
  el.finaleReplayBtn.addEventListener('click', () => {
    isPlaying = true;
    updatePlayIcons();
    goToSlide(0);
  });

  el.memPrevBtn.addEventListener('click', () => goToSlide(slideIndex - 1));
  el.memNextBtn.addEventListener('click', () => {
    if (el.memFinale.classList.contains('is-visible')) return;
    goToSlide(slideIndex + 1);
  });

  el.memPlayBtn.addEventListener('click', () => {
    isPlaying = !isPlaying;
    updatePlayIcons();
    if (activeVideoEl) {
      if (isPlaying) activeVideoEl.play().catch(() => {});
      else activeVideoEl.pause();
    } else if (isPlaying) {
      scheduleNextSlide();
    } else {
      clearAutoTimer();
    }
  });

  el.memSpeedBtn.addEventListener('click', () => {
    speedIdx = (speedIdx + 1) % SPEED_OPTIONS_MS.length;
    el.memSpeedBtn.textContent = `${SPEED_OPTIONS_MS[speedIdx] / 1000}s`;
    scheduleNextSlide();
  });

  el.memMuteBtn.addEventListener('click', () => {
    if (!activeVideoEl) return;
    activeVideoEl.muted = !activeVideoEl.muted;
    videoMuted = activeVideoEl.muted;
    el.memMuteBtn.textContent = videoMuted ? '🔇 Unmute' : '🔊 Mute';
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (!slideOpen) return;
    if (e.key === 'Escape') {
      closeSlideshow();
    } else if (e.key === 'ArrowRight') {
      goToSlide(slideIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      goToSlide(slideIndex - 1);
    } else if (e.key === ' ') {
      e.preventDefault();
      el.memPlayBtn.click();
    }
  });

  // Touch swipe navigation on mobile
  let touchStartX = null;
  let touchStartY = null;
  el.memStage.addEventListener('touchstart', (e) => {
    if (!e.touches || !e.touches[0]) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  el.memStage.addEventListener('touchend', (e) => {
    if (touchStartX === null || !e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) goToSlide(slideIndex + 1);
      else goToSlide(slideIndex - 1);
    }
  }, { passive: true });

  /* =========================================================
     BOOT (PURE PRODUCTION)
     ========================================================= */
  const bootNow = getNowMs();
  updateCalendarFront(bootNow);
  if (bootNow >= MEMORIES_UNLOCK_SL_MS) {
    enterUnlockedPhase(false);
  } else if (bootNow >= MIDNIGHT_SL_MS) {
    enterMidnightPhase(false);
  } else {
    showCountdownPhase(true);
    tick(true);
  }
  setInterval(() => tick(false), 250);
  startBackgroundPreload();
})();
