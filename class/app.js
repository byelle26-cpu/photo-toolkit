/* 국악기 수업 자료 — 4자리 PIN 잠금 · 암호화 PDF 슬라이드 · 암호화 오디오 재생기 */
(() => {
  'use strict';

  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const el = {
    lockScreen: $('#lockScreen'), lockCard: $('.lock-card'), dots: $$('#pinDots i'),
    lockMsg: $('#lockMsg'), keypad: $('#keypad'),
    viewer: $('#viewer'), stage: $('#stage'), pageWrap: $('#pageWrap'),
    pdf: $('#pdfCanvas'), ink: $('#inkCanvas'),
    laserCanvas: $('#laserCanvas'), laserDot: $('#laserDot'),
    pageNow: $('#pageNow'), pageTotal: $('#pageTotal'), brandSub: $('#brandSub'),
    audioDock: $('#audioDock'),
    loader: $('#loader'), loaderTitle: $('#loaderTitle'), loaderBar: $('#loaderBar'),
    gridOverlay: $('#gridOverlay'), gridBody: $('#gridBody'), gridClose: $('#gridClose'),
    penPop: $('#penPop'), penColors: $('#penColors'),
    prev: $('#prevBtn'), next: $('#nextBtn'), grid: $('#gridBtn'), laser: $('#laserBtn'),
    pen: $('#penBtn'), eraser: $('#eraserBtn'), full: $('#fullBtn'), lock: $('#lockBtn'),
    pagePill: $('#pagePill'), undo: $('#undoBtn'), clear: $('#clearBtn'),
  };

  const state = {
    key: null, manifest: null, pdf: null, pdfBytes: null,
    page: 1, total: 25, tool: 'none', color: '#ff5b4f', width: 0.0042,
    strokes: new Map(), audioEntries: new Map(), titles: {},
  };
  const audio = { el: new Audio(), id: null, cache: new Map(), loading: false, player: null };
  audio.el.preload = 'auto';

  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);
  const hexToBytes = (hex) => {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  };
  const fmtTime = (s) => {
    if (!isFinite(s)) return '0:00';
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${m}:${String(r).padStart(2, '0')}`;
  };

  /* ============================================================
     잠금 화면
     ============================================================ */
  let pin = '';
  let unlocking = false;

  function renderDots() {
    el.dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
  }
  function setMsg(text, info) {
    el.lockMsg.textContent = text || '';
    el.lockMsg.classList.toggle('show', !!text);
    el.lockMsg.classList.toggle('info', !!info);
  }
  function setKeypadEnabled(on) {
    $$('button', el.keypad).forEach((b) => (b.disabled = !on));
  }
  function wrongPin() {
    pin = '';
    renderDots();
    el.lockCard.classList.remove('shake');
    void el.lockCard.offsetWidth;
    el.lockCard.classList.add('shake');
    setMsg('PIN이 올바르지 않습니다. 다시 입력해 주세요.');
    setKeypadEnabled(true);
    unlocking = false;
  }

  async function deriveKey(pinText, salt) {
    const base = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(pinText), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }

  async function decryptBuf(buf) {
    const u8 = new Uint8Array(buf);
    return crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: u8.subarray(16, 28) }, state.key, u8.subarray(28));
  }

  async function submitPin() {
    if (unlocking || pin.length !== 4) return;
    unlocking = true;
    setKeypadEnabled(false);
    setMsg('확인 중…', true);
    let man;
    try {
      const res = await fetch('assets/manifest.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('manifest ' + res.status);
      man = await res.json();
    } catch (err) {
      setMsg('자료를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
      setKeypadEnabled(true); unlocking = false; return;
    }
    let key;
    try {
      key = await deriveKey(pin, hexToBytes(man.salt));
    } catch (err) {
      setMsg('이 브라우저에서는 열 수 없습니다(암호화 미지원).');
      setKeypadEnabled(true); unlocking = false; return;
    }
    state.key = key;
    try {
      const vres = await fetch('assets/verify.enc', { cache: 'no-store' });
      if (!vres.ok) throw new Error('verify ' + vres.status);
      await decryptBuf(await vres.arrayBuffer());
    } catch (err) {
      state.key = null;
      if (err && (err.name === 'InvalidTag' || err.name === 'OperationError')) { wrongPin(); return; }
      setMsg('자료를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.');
      setKeypadEnabled(true); unlocking = false; return;
    }
    state.manifest = man;
    await boot();
  }

  el.keypad.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    pressKey(btn.dataset.key);
  });

  function pressKey(k) {
    if (unlocking) return;
    if (k === 'clear') { pin = ''; renderDots(); setMsg(''); return; }
    if (k === 'back') { pin = pin.slice(0, -1); renderDots(); return; }
    if (!/^\d$/.test(k) || pin.length >= 4) return;
    pin += k; renderDots(); setMsg('');
    if (pin.length === 4) setTimeout(submitPin, 90);
  }

  /* ============================================================
     자료 로딩
     ============================================================ */
  function setLoader(text, frac) {
    el.loaderTitle.textContent = text;
    el.loaderBar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
  }

  async function fetchWithProgress(url, onProgress) {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const len = Number(res.headers.get('content-length') || 0);
    if (!res.body || !len || !onProgress) return await res.arrayBuffer();
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      onProgress(got / len);
    }
    const out = new Uint8Array(got);
    let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    return out.buffer;
  }

  async function ensurePdfjs() {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN + 'pdf.worker.min.js';
      return window.pdfjsLib;
    }
    // CDN이 막힌 경우 저장소에 함께 올린 로컬 사본 사용
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/pdf.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('pdf.js load failed'));
      document.head.appendChild(s);
    });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
    return window.pdfjsLib;
  }

  async function boot() {
    el.lockScreen.hidden = true;
    el.viewer.hidden = false;
    el.loader.hidden = false;
    setLoader('수업 자료를 준비하는 중…', 0.03);

    const man = state.manifest;
    state.total = man.pages || 25;
    state.titles = man.titles || {};
    (man.audio || []).forEach((a) => state.audioEntries.set(a.slide, a));

    try {
      const lib = await ensurePdfjs();
      setLoader('수업 자료를 불러오는 중…', 0.06);
      const enc = await fetchWithProgress('assets/gukak.pdf.enc',
        (p) => setLoader('수업 자료를 불러오는 중…', 0.06 + p * 0.8));
      setLoader('암호를 푸는 중…', 0.9);
      const plain = await decryptBuf(enc);
      state.pdfBytes = new Uint8Array(plain);
      state.pdf = await lib.getDocument({ data: state.pdfBytes, isEvalSupported: false }).promise;
      state.total = state.pdf.numPages;
      el.pageTotal.textContent = state.total;
      fitStage();
      await renderPage(1, { immediate: true });
      el.loader.hidden = true;
    } catch (err) {
      console.error('[load]', err);
      setLoader('자료를 여는 데 실패했습니다. 새로고침해 주세요.', 1);
    }
    unlocking = false;
  }

  /* ============================================================
     슬라이드 렌더링
     ============================================================ */
  const off = document.createElement('canvas');
  let renderSeq = 0;
  let renderTask = null;

  function fitStage() {
    const w = el.stage.clientWidth, h = el.stage.clientHeight;
    if (!w || !h) return;
    const mx = w < 760 ? 8 : 16, my = w < 760 ? 8 : 12;
    const dockH = el.audioDock.hidden ? 0 : el.audioDock.offsetHeight + 10;
    const s = Math.min((w - mx * 2) / 16, (h - my * 2 - dockH) / 9);
    el.pageWrap.style.width = Math.round(s * 16) + 'px';
    el.pageWrap.style.height = Math.round(s * 9) + 'px';
    const lc = el.laserCanvas;
    lc.width = Math.round(w * DPR());
    lc.height = Math.round(h * DPR());
    resizeInk();
    drawInk();
  }

  function resizeInk() {
    const r = el.pageWrap.getBoundingClientRect();
    if (!r.width) return;
    el.ink.width = Math.round(r.width * DPR());
    el.ink.height = Math.round(r.height * DPR());
  }

  async function renderPage(n, opts = {}) {
    if (!state.pdf) return;
    n = Math.max(1, Math.min(state.total, n));
    const seq = ++renderSeq;
    if (renderTask) { try { renderTask.cancel(); } catch (_) {} renderTask = null; }
    state.page = n;
    syncChrome();
    stopAudioForPageChange();
    if (!opts.silent) updateAudioDock();
    fitStage();

    let page;
    try { page = await state.pdf.getPage(n); } catch (err) { console.warn(err); return; }
    if (seq !== renderSeq) return;

    const r = el.pageWrap.getBoundingClientRect();
    if (!r.width) return;
    const dpr = DPR();
    const vp1 = page.getViewport({ scale: 1 });
    const scale = (r.width * dpr) / vp1.width;
    const vp = page.getViewport({ scale });
    off.width = Math.round(vp.width);
    off.height = Math.round(vp.height);
    const octx = off.getContext('2d', { alpha: false });
    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, off.width, off.height);

    let task;
    try {
      task = page.render({ canvasContext: octx, viewport: vp, intent: 'display' });
      renderTask = task;
      await task.promise;
    } catch (err) {
      if (err && err.name !== 'RenderingCancelledException') console.warn('[render]', err);
      return;
    }
    if (seq !== renderSeq) return;
    renderTask = null;

    const c = el.pdf;
    if (c.width !== off.width || c.height !== off.height) {
      c.width = off.width; c.height = off.height;
    }
    const ctx = c.getContext('2d', { alpha: false });
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(off, 0, 0);
    el.pageWrap.classList.remove('dim');

    resizeInk();
    drawInk();
    prefetchAudio();
  }

  function relayout() {
    if (!state.pdf || el.viewer.hidden) return;
    fitStage();
    renderPage(state.page, { silent: true });
  }

  function goto(n) {
    if (!state.pdf) return;
    n = Math.max(1, Math.min(state.total, n));
    if (n === state.page) return;
    renderPage(n);
  }
  const step = (d) => goto(state.page + d);

  function syncChrome() {
    el.pageNow.textContent = state.page;
    el.pageTotal.textContent = state.total;
    el.prev.disabled = state.page <= 1;
    el.prev.style.opacity = state.page <= 1 ? .35 : 1;
    el.next.disabled = state.page >= state.total;
    el.next.style.opacity = state.page >= state.total ? .35 : 1;
    const entry = state.audioEntries.get(state.page);
    el.brandSub.textContent = entry ? entry.label : (state.titles[state.page] || '');
    const tile = el.gridBody.querySelector('.tile.cur');
    if (tile) tile.classList.remove('cur');
    const cur = el.gridBody.querySelector(`.tile[data-page="${state.page}"]`);
    if (cur) cur.classList.add('cur');
  }

  /* ============================================================
     필기 (펜 · 지우개)
     ============================================================ */
  function strokesOf(p) {
    if (!state.strokes.has(p)) state.strokes.set(p, []);
    return state.strokes.get(p);
  }
  const npos = (e) => {
    const r = el.pageWrap.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  function drawInk() {
    const c = el.ink, ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const list = state.strokes.get(state.page) || [];
    if (!list.length) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of list) {
      const P = s.pts;
      if (!P.length) continue;
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = Math.max(1, s.w * c.width);
      if (P.length === 1) {
        ctx.beginPath();
        ctx.arc(P[0].x * c.width, P[0].y * c.height, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(P[0].x * c.width, P[0].y * c.height);
      for (let i = 1; i < P.length - 1; i++) {
        const mx = (P[i].x + P[i + 1].x) / 2, my = (P[i].y + P[i + 1].y) / 2;
        ctx.quadraticCurveTo(P[i].x * c.width, P[i].y * c.height, mx * c.width, my * c.height);
      }
      const last = P[P.length - 1];
      ctx.lineTo(last.x * c.width, last.y * c.height);
      ctx.stroke();
    }
  }

  let activeStroke = null, erasing = false;

  function eraseAt(p) {
    const list = state.strokes.get(state.page);
    if (!list || !list.length) return;
    const R = 0.028;
    const keep = list.filter((s) => !s.pts.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < R));
    if (keep.length !== list.length) {
      state.strokes.set(state.page, keep);
      drawInk();
    }
  }

  el.ink.addEventListener('pointerdown', (e) => {
    if (state.tool !== 'pen' && state.tool !== 'eraser') return;
    e.preventDefault();
    try { el.ink.setPointerCapture(e.pointerId); } catch (_) {}
    const p = npos(e);
    if (state.tool === 'eraser') { erasing = true; eraseAt(p); return; }
    activeStroke = { color: state.color, w: state.width, pts: [p] };
    strokesOf(state.page).push(activeStroke);
    drawInk();
  });

  el.ink.addEventListener('pointermove', (e) => {
    if (erasing) { eraseAt(npos(e)); return; }
    if (!activeStroke) return;
    const p = npos(e);
    const last = activeStroke.pts[activeStroke.pts.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) < 0.0022) return;
    activeStroke.pts.push(p);
    drawInk();
  });

  const endStroke = () => { activeStroke = null; erasing = false; };
  el.ink.addEventListener('pointerup', endStroke);
  el.ink.addEventListener('pointercancel', endStroke);

  el.undo.addEventListener('click', () => {
    const list = state.strokes.get(state.page);
    if (list && list.length) { list.pop(); drawInk(); }
  });
  el.clear.addEventListener('click', () => {
    state.strokes.set(state.page, []);
    drawInk();
  });

  el.penColors.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.color = b.dataset.color;
    $$('button', el.penColors).forEach((x) => x.classList.toggle('on', x === b));
    setTool('pen');
  });
  $$('button', el.penColors).forEach((b) => b.classList.toggle('on', b.dataset.color === state.color));

  /* ============================================================
     도구 전환 · 레이저
     ============================================================ */
  function clearTool() {
    state.tool = 'none';
    document.body.dataset.tool = 'none';
    el.pen.classList.remove('on'); el.pen.setAttribute('aria-pressed', 'false');
    el.eraser.classList.remove('on'); el.eraser.setAttribute('aria-pressed', 'false');
    el.laser.classList.remove('on'); el.laser.setAttribute('aria-pressed', 'false');
    el.penPop.hidden = true;
    hideLaser();
  }

  function setTool(t) {
    state.tool = (state.tool === t) ? 'none' : t;
    document.body.dataset.tool = state.tool;
    el.pen.classList.toggle('on', state.tool === 'pen');
    el.pen.setAttribute('aria-pressed', String(state.tool === 'pen'));
    el.eraser.classList.toggle('on', state.tool === 'eraser');
    el.eraser.setAttribute('aria-pressed', String(state.tool === 'eraser'));
    el.laser.classList.toggle('on', state.tool === 'laser');
    el.laser.setAttribute('aria-pressed', String(state.tool === 'laser'));
    el.penPop.hidden = !(state.tool === 'pen' || state.tool === 'eraser');
    if (state.tool !== 'laser') hideLaser();
  }

  const laser = { x: 0, y: 0, px: 0, py: 0, last: 0, raf: 0, fadeTimer: 0 };

  function hideLaser() {
    el.laserDot.classList.remove('on');
    cancelAnimationFrame(laser.raf);
    laser.raf = 0;
    const ctx = el.laserCanvas.getContext('2d');
    ctx.clearRect(0, 0, el.laserCanvas.width, el.laserCanvas.height);
  }

  function laserTick() {
    const c = el.laserCanvas, ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.055)';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.globalCompositeOperation = 'source-over';
    if (performance.now() - laser.last < 700) {
      const dpr = c.width / Math.max(1, el.stage.clientWidth);
      ctx.strokeStyle = 'rgba(255,72,58,0.9)';
      ctx.lineWidth = Math.max(9, 14 * dpr);
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(255,64,48,0.85)';
      ctx.shadowBlur = 16 * dpr;
      ctx.beginPath();
      ctx.moveTo(laser.px * dpr, laser.py * dpr);
      ctx.lineTo(laser.x * dpr, laser.y * dpr);
      ctx.stroke();
      ctx.shadowBlur = 0;
      laser.px = laser.x; laser.py = laser.y;
      laser.raf = requestAnimationFrame(laserTick);
    } else {
      laser.raf = 0;
      clearTimeout(laser.fadeTimer);
      laser.fadeTimer = setTimeout(() => {
        ctx.clearRect(0, 0, c.width, c.height);
        el.laserDot.classList.remove('on');
      }, 450);
    }
  }

  function moveLaser(e) {
    if (state.tool !== 'laser') return;
    const r = el.stage.getBoundingClientRect();
    laser.x = e.clientX - r.left;
    laser.y = e.clientY - r.top;
    if (!laser.last) { laser.px = laser.x; laser.py = laser.y; }
    laser.last = performance.now();
    el.laserDot.style.left = laser.x + 'px';
    el.laserDot.style.top = laser.y + 'px';
    el.laserDot.classList.add('on');
    if (!laser.raf) laser.raf = requestAnimationFrame(laserTick);
  }

  el.stage.addEventListener('pointermove', moveLaser);
  el.stage.addEventListener('pointerdown', moveLaser);

  /* ============================================================
     오디오
     ============================================================ */
  function audioEntryNow() { return state.audioEntries.get(state.page) || null; }

  function updateAudioDock() {
    const entry = audioEntryNow();
    el.audioDock.innerHTML = '';
    audio.player = null;
    if (!entry) { el.audioDock.hidden = true; return; }
    el.audioDock.hidden = false;
    const pending = audio.pendingEntry === entry.id || audio.id === entry.id;
    if (pending && audio.el.src && audio.id === entry.id) showPlayer(entry);
    else showLaunch(entry);
  }

  function showLaunch(entry, note) {
    el.audioDock.innerHTML = '';
    el.audioDock.hidden = false;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'audio-launch';
    b.innerHTML = `<span aria-hidden="true" style="font-size:18px">🔊</span><span>${entry.label} 소리 듣기</span>`;
    b.addEventListener('click', () => loadAndPlay(entry));
    el.audioDock.append(b);
    audio.player = null;
    if (note) {
      const n = document.createElement('div');
      n.className = 'audio-loading';
      n.textContent = note;
      el.audioDock.append(n);
    }
  }

  function showLoading(entry) {
    el.audioDock.innerHTML = '';
    el.audioDock.hidden = false;
    const d = document.createElement('div');
    d.className = 'audio-loading';
    d.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${entry.label} 소리를 준비하는 중…</span>`;
    el.audioDock.append(d);
    audio.player = null;
  }

  function showPlayer(entry) {
    el.audioDock.innerHTML = '';
    el.audioDock.hidden = false;
    const wrap = document.createElement('div');
    wrap.className = 'player';
    wrap.innerHTML = `
      <button type="button" class="play" aria-label="재생/일시정지">
        <svg class="icon"><use href="#i-pause"/></svg>
      </button>
      <div class="meta"><b>${entry.label}</b><span class="time">0:00 / 0:00</span></div>
      <input type="range" min="0" max="1000" value="0" aria-label="${entry.label} 재생 위치">
      <button type="button" class="stop" aria-label="소리 닫기"><svg class="icon"><use href="#i-close"/></svg></button>`;
    el.audioDock.append(wrap);

    const playBtn = $('.play', wrap);
    const timeEl = $('.time', wrap);
    const seek = $('input', wrap);
    const playing = () => !audio.el.paused && audio.id === entry.id;

    const syncIcon = () => {
      playBtn.innerHTML = `<svg class="icon"><use href="#${playing() ? 'i-pause' : 'i-play'}"/></svg>`;
      playBtn.classList.toggle('paused', !playing());
    };
    const syncTime = () => {
      const d = isFinite(audio.el.duration) ? audio.el.duration : 0;
      const t = isFinite(audio.el.currentTime) ? audio.el.currentTime : 0;
      timeEl.textContent = `${fmtTime(t)} / ${fmtTime(d)}`;
      const p = d ? (t / d) * 1000 : 0;
      seek.value = String(p);
      seek.style.setProperty('--p', (p / 10).toFixed(2) + '%');
    };

    playBtn.addEventListener('click', () => {
      if (playing()) { audio.el.pause(); }
      else { audio.el.play().catch(() => {}); }
    });
    seek.addEventListener('input', () => {
      const d = audio.el.duration || 0;
      if (d) audio.el.currentTime = (Number(seek.value) / 1000) * d;
    });
    $('.stop', wrap).addEventListener('click', () => {
      audio.el.pause();
      audio.el.removeAttribute('src');
      audio.el.load();
      audio.id = null;
      updateAudioDock();
      relayout();
    });
    audio.el.onplay = syncIcon;
    audio.el.onpause = syncIcon;

    audio.player = { entry, playBtn, timeEl, seek, wrap };
    syncIcon();
    syncTime();
    audio.el.ontimeupdate = syncTime;
    audio.el.onloadedmetadata = syncTime;
    audio.el.onended = () => { syncIcon(); syncTime(); };
  }

  async function getAudioBlobUrl(entry) {
    if (audio.cache.has(entry.id)) return audio.cache.get(entry.id);
    const res = await fetch(entry.file, { cache: 'force-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const plain = await decryptBuf(await res.arrayBuffer());
    const url = URL.createObjectURL(new Blob([plain], { type: 'audio/wav' }));
    audio.cache.set(entry.id, url);
    return url;
  }

  async function loadAndPlay(entry) {
    if (audio.loading) return;
    audio.loading = true;
    audio.pendingEntry = entry.id;
    try {
      let url = audio.cache.get(entry.id);
      if (!url) {
        showLoading(entry);
        url = await getAudioBlobUrl(entry);
      }
      if (state.page !== entry.slide) return;
      audio.id = entry.id;
      audio.el.src = url;
      audio.el.currentTime = 0;
      audio.pendingEntry = null;
      showPlayer(entry);
      relayout();
      try { await audio.el.play(); }
      catch (err) { console.info('[audio] 재생 대기', err.name); }
    } catch (err) {
      console.error('[audio]', err);
      if (state.page === entry.slide) { showLaunch(entry, '소리를 불러오지 못했습니다. 다시 눌러 주세요.'); relayout(); }
    } finally {
      audio.loading = false;
      audio.pendingEntry = null;
    }
  }

  function stopAudioForPageChange() {
    const entry = audioEntryNow();
    if (audio.el.src && audio.id && (!entry || entry.id !== audio.id)) {
      audio.el.pause();
      audio.el.currentTime = 0;
    }
  }

  let prefetchTimer = 0;
  function prefetchAudio() {
    const entry = audioEntryNow();
    clearTimeout(prefetchTimer);
    if (!entry || audio.cache.has(entry.id)) return;
    if (navigator.connection && navigator.connection.saveData) return;
    prefetchTimer = setTimeout(() => {
      if (audioEntryNow() === entry) getAudioBlobUrl(entry).catch(() => {});
    }, 900);
  }

  /* ============================================================
     목차
     ============================================================ */
  let gridBuilt = false;

  function buildGrid() {
    if (gridBuilt || !state.pdf) return;
    gridBuilt = true;
    el.gridBody.innerHTML = '';
    const tiles = [];
    for (let p = 1; p <= state.total; p++) {
      const t = document.createElement('button');
      t.type = 'button';
      t.className = 'tile' + (p === state.page ? ' cur' : '');
      t.dataset.page = p;
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = p;
      t.append(num);
      if (state.audioEntries.has(p)) {
        const s = document.createElement('span');
        s.className = 'snd';
        s.textContent = '🔊';
        t.append(s);
      }
      const lab = document.createElement('span');
      lab.className = 'lab';
      lab.textContent = state.titles[p] || `슬라이드 ${p}`;
      t.append(lab);
      t.addEventListener('click', () => { closeGrid(); goto(p); });
      el.gridBody.append(t);
      tiles.push(t);
    }
    (async () => {
      for (let p = 1; p <= state.total; p++) {
        if (!state.pdf) return;
        try {
          const page = await state.pdf.getPage(p);
          const vp1 = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: 360 / vp1.width });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width);
          c.height = Math.round(vp.height);
          const ctx = c.getContext('2d', { alpha: false });
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp, intent: 'print' }).promise;
          tiles[p - 1].insertBefore(c, tiles[p - 1].firstChild);
        } catch (err) { /* 썸네일 실패는 무시 */ }
      }
    })();
  }

  function openGrid() {
    buildGrid();
    el.gridOverlay.hidden = false;
  }
  function closeGrid() { el.gridOverlay.hidden = true; }
  function toggleGrid() { el.gridOverlay.hidden ? openGrid() : closeGrid(); }

  /* ============================================================
     전체화면 · 잠금
     ============================================================ */
  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  function toggleFull() {
    const d = document.documentElement;
    if (fsElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    const req = d.requestFullscreen || d.webkitRequestFullscreen;
    if (req) {
      const p = req.call(d, { navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => toggleImmersive());
    } else {
      toggleImmersive();
    }
  }
  function toggleImmersive() {
    document.body.classList.toggle('immersive');
  }
  document.addEventListener('fullscreenchange', () => {
    const on = !!fsElement();
    el.full.innerHTML = `<svg class="icon"><use href="#${on ? 'i-exit-full' : 'i-full'}"/></svg>`;
    if (on) document.body.classList.remove('immersive');
    setTimeout(() => { fitStage(); renderPage(state.page); }, 60);
  });

  function lockNow() {
    if (!el.viewer.hidden) {
      audio.el.pause();
      stopAudio();
      if (state.pdf) { try { state.pdf.destroy(); } catch (_) {} }
      state.pdf = null;
      state.pdfBytes = null;
      state.key = null;
      state.strokes.clear();
      state.audioEntries.clear();
      state.tool = 'none';
      document.body.dataset.tool = 'none';
      el.viewer.hidden = true;
      el.lockScreen.hidden = false;
      el.loader.hidden = true;
      el.gridOverlay.hidden = true;
      gridBuilt = false;
      el.gridBody.innerHTML = '';
      pin = '';
      renderDots();
      setMsg('');
      setKeypadEnabled(true);
      unlocking = false;
      el.pdf.getContext('2d').clearRect(0, 0, el.pdf.width, el.pdf.height);
      el.ink.getContext('2d').clearRect(0, 0, el.ink.width, el.ink.height);
      hideLaser();
    }
  }

  function stopAudio() {
    audio.el.pause();
    audio.el.removeAttribute('src');
    audio.el.load();
    audio.id = null;
    audio.cache.forEach((u) => URL.revokeObjectURL(u));
    audio.cache.clear();
  }

  /* ============================================================
     이벤트 연결
     ============================================================ */
  el.prev.addEventListener('click', () => step(-1));
  el.next.addEventListener('click', () => step(1));
  el.grid.addEventListener('click', toggleGrid);
  el.pagePill.addEventListener('click', toggleGrid);
  el.laser.addEventListener('click', () => setTool('laser'));
  el.pen.addEventListener('click', () => setTool('pen'));
  el.eraser.addEventListener('click', () => setTool('eraser'));
  el.full.addEventListener('click', toggleFull);
  el.lock.addEventListener('click', lockNow);
  el.gridClose.addEventListener('click', closeGrid);
  el.gridOverlay.addEventListener('click', (e) => { if (e.target === el.gridOverlay) closeGrid(); });

  // 터치 스와이프
  let swipe = null;
  el.stage.addEventListener('pointerdown', (e) => {
    if (state.tool === 'pen' || state.tool === 'eraser') return;
    if (e.target.closest('button, input, #audioDock')) return;
    swipe = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  });
  el.stage.addEventListener('pointerup', (e) => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    const dt = performance.now() - swipe.t;
    swipe = null;
    if (dt < 900 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      step(dx < 0 ? 1 : -1);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (el.viewer.hidden) {
      if (/^[0-9]$/.test(e.key)) { pressKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); pressKey('back'); }
      else if (e.key === 'Escape' || e.key === 'Delete') { pressKey('clear'); }
      else if (e.key === 'Enter') { submitPin(); }
      return;
    }
    const k = e.key;
    if (k === 'Escape') {
      if (!el.gridOverlay.hidden) { closeGrid(); return; }
      if (document.body.classList.contains('immersive')) { toggleImmersive(); return; }
      if (state.tool !== 'none') { clearTool(); }
      return;
    }
    if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); step(-1); }
    else if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { e.preventDefault(); step(1); }
    else if (k === 'Home') { e.preventDefault(); goto(1); }
    else if (k === 'End') { e.preventDefault(); goto(state.total); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); toggleFull(); }
    else if (k === 'g' || k === 'G') { e.preventDefault(); toggleGrid(); }
    else if (k === 'l' || k === 'L') { setTool('laser'); }
    else if (k === 'p' || k === 'P') { setTool('pen'); }
    else if (k === 'e' || k === 'E') { setTool('eraser'); }
  });

  let rz = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if (el.viewer.hidden || !state.pdf) return;
      fitStage();
      renderPage(state.page);
    }, 140);
  });

  renderDots();
  window.addEventListener('load', () => setTimeout(() => $('.keypad button')?.focus?.(), 300));
})();
