/* 수야 수업 자료실 — PIN 잠금 + 암호화 청크 다운로드
 *
 * 자료는 PBKDF2-SHA256(100,000회)로 만든 키로 AES-256-GCM 암호화되어 있다.
 * PIN은 저장소 어디에도 남기지 않고, 브라우저 메모리 안에서만 키를 만든다.
 */
(function () {
  "use strict";

  var S = {
    manifest: null,
    key: null,
    pin: "",
    verifying: false,
    filters: { q: "", category: "전체", sort: "new" },
    downloads: Object.create(null)
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var lockScreen = $("lockScreen"), drive = $("drive");
  var dots = $("dots"), keypad = $("keypad"), lockMsg = $("lockMsg");
  var listEl = $("list"), emptyEl = $("empty"), countEl = $("count"), emptyTextEl = $("emptyText");
  var categoryChips = $("purposeTabs");
  var searchEl = $("q"), clearEl = $("qClear"), sortEl = $("sort"), toastEl = $("toast");
  var cards = [], cardById = Object.create(null);
  var SORT_LABELS = { new: "최신순", old: "오래된순", name: "이름순" };

  /* ───────────── 공통 ───────────── */

  function hexToBytes(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
  }

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3200);
  }

  function loadManifest() {
    return fetch("assets/manifest.json", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("manifest " + r.status);
      return r.json();
    });
  }

  function deriveKey(pin, kdf) {
    var enc = new TextEncoder();
    return crypto.subtle
      .importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          {
            name: "PBKDF2",
            salt: hexToBytes(kdf.salt),
            iterations: kdf.iterations,
            hash: "SHA-256"
          },
          base,
          { name: "AES-GCM", length: 256 },
          false,
          ["decrypt"]
        );
      });
  }

  function checkVerify(key, manifest) {
    return fetch(manifest.site.verify, { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("verify " + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        var buf = new Uint8Array(ab);
        return crypto.subtle
          .decrypt({ name: "AES-GCM", iv: buf.subarray(0, 12) }, key, buf.subarray(12))
          .then(function (plain) {
            return new TextDecoder().decode(plain) === "classroom-ok-v1";
          })
          .catch(function () { return false; });
      });
  }

  /* ───────────── 잠금 화면 ───────────── */

  function renderDots() {
    var spans = dots.querySelectorAll("span");
    for (var i = 0; i < spans.length; i++) {
      spans[i].classList.toggle("on", i < S.pin.length);
    }
  }

  function setMsg(text, kind) {
    lockMsg.textContent = text || "";
    lockMsg.className = "lock-msg" + (kind ? " " + kind : "");
  }

  function pressKey(key) {
    if (S.verifying || !lockScreen || lockScreen.hidden) return;
    if (key === "del") {
      S.pin = S.pin.slice(0, -1);
      renderDots();
      setMsg("");
      return;
    }
    if (!/^[0-9]$/.test(key) || S.pin.length >= 4) return;
    S.pin += key;
    renderDots();
    setMsg("");
    if (S.pin.length === 4) submitPin();
  }

  function submitPin() {
    var pin = S.pin;
    S.verifying = true;
    keypad.setAttribute("aria-disabled", "true");
    dots.classList.remove("ok", "shake");
    dots.classList.add("checking");
    setMsg("확인 중…", "info");

    (S.manifest ? Promise.resolve(S.manifest) : loadManifest())
      .then(function (manifest) {
        S.manifest = manifest;
        return deriveKey(pin, manifest.site.kdf).then(function (key) {
          return checkVerify(key, manifest).then(function (ok) {
            if (!ok) throw new Error("bad-pin");
            return key;
          });
        });
      })
      .then(function (key) {
        S.key = key;
        S.pin = "";
        renderDots();
        dots.classList.remove("checking");
        dots.classList.add("ok");
        setMsg("");
        setTimeout(enterDrive, 150);
      })
      .catch(function (err) {
        S.pin = "";
        renderDots();
        dots.classList.remove("checking");
        dots.classList.add("shake");
        setMsg(
          err && err.message === "bad-pin"
            ? "비밀번호가 맞지 않습니다. 다시 입력해 주세요."
            : "자료실을 열지 못했습니다. 잠시 후 다시 시도해 주세요."
        );
        setTimeout(function () { dots.classList.remove("shake"); }, 500);
      })
      .then(function () {
        S.verifying = false;
        keypad.removeAttribute("aria-disabled");
      });
  }

  /* ───────────── 자료실 ───────────── */

  function formatIcon(format) {
    return String(format || "파일").slice(0, 4);
  }

  function applySiteMeta() {
    var site = S.manifest.site || {};
    if (site.title) {
      $("siteTitle").textContent = site.title;
      document.title = site.title;
    }
    if (site.subtitle) $("siteSub").textContent = site.subtitle;
    if (site.note) $("note").textContent = "💡 " + site.note;
  }

  function unique(arr) {
    var seen = Object.create(null), out = [];
    arr.forEach(function (v) {
      if (v && !seen[v]) { seen[v] = 1; out.push(v); }
    });
    return out;
  }

  function buildChips(container, values, current, onPick) {
    container.innerHTML = "";
    values.forEach(function (v) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = v;
      b.setAttribute("aria-pressed", v === current ? "true" : "false");
      b.addEventListener("click", function () {
        Array.prototype.forEach.call(container.children, function (c) {
          c.setAttribute("aria-pressed", c === b ? "true" : "false");
        });
        onPick(v);
      });
      container.appendChild(b);
    });
  }

  function renderChips() {
    var mats = S.manifest.materials || [];
    var present = unique(mats.reduce(function (acc, m) {
      return acc.concat(m.categories || []);
    }, []));
    var order = (S.manifest.site && S.manifest.site.tabs) || ["수업자료", "공연자료"];
    var cats = ["전체"].concat(unique(order.concat(present)));

    categoryChips.hidden = cats.length <= 1;
    if (cats.length > 1) {
      buildChips(categoryChips, cats, S.filters.category, function (v) {
        S.filters.category = v;
        applyFilter();
      });
    }
  }

  function tagsHtml(m) {
    return (m.categories || []).map(function (c) {
      return '<span class="tag' + (c === "공연자료" ? " perf" : "") + '">' + esc(c) + "</span>";
    }).join("");
  }

  function buildCard(m) {
    var card = document.createElement("article");
    card.className = "card";
    card.dataset.id = m.id;
    card.dataset.format = m.format || "";
    card.dataset.categories = (m.categories || []).join("|");
    card.dataset.search = [m.name, m.desc, (m.categories || []).join(" "), m.format]
      .join(" ").toLowerCase();

    /* 웹앱 바로가기 카드 — 파일 대신 사이트를 새 탭으로 연다 */
    if (m.href) {
      card.dataset.kind = "link";
      card.innerHTML =
        '<div class="card-icon emoji" aria-hidden="true">' + esc(m.icon || "🔗") + "</div>" +
        '<div class="card-main">' +
          '<div class="card-head">' +
            '<h2 class="card-title">' + esc(m.name) + "</h2>" +
            tagsHtml(m) +
          "</div>" +
          '<p class="card-meta"><span>' + esc(m.format) + "</span>" +
            '<i class="dot-sep" aria-hidden="true"></i><span>웹에서 바로 열기</span></p>' +
          '<p class="card-desc">' + esc(m.desc) + "</p>" +
          '<div class="dl-area">' +
            '<a class="open-btn" href="' + esc(m.href) + '" target="_blank" rel="noopener noreferrer">' +
              '열기 <span class="open-arrow" aria-hidden="true">↗</span></a>' +
            '<span class="open-hint">설치 없이 브라우저에서 바로 실행됩니다</span>' +
          "</div>" +
        "</div>";
      return card;
    }

    card.innerHTML =
      '<div class="card-icon" data-format="' + esc(m.format) + '" aria-hidden="true">' +
        esc(formatIcon(m.format)) +
      "</div>" +
      '<div class="card-main">' +
        '<div class="card-head">' +
          '<h2 class="card-title">' + esc(m.name) + "</h2>" +
          tagsHtml(m) +
        "</div>" +
        '<p class="card-meta"><span>' + esc(m.format) + "</span>" +
          '<i class="dot-sep" aria-hidden="true"></i><span>' + esc(m.sizeLabel) + "</span></p>" +
        '<p class="card-desc">' + esc(m.desc) + "</p>" +
        '<div class="dl-area">' +
          '<button type="button" class="dl-btn">⬇️ 바로 다운로드</button>' +
          '<div class="progress" hidden>' +
            '<div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
              '<div class="bar"></div>' +
            "</div>" +
            '<p class="ptext" aria-live="polite"></p>' +
          "</div>" +
        "</div>" +
      "</div>";

    card.querySelector(".dl-btn").addEventListener("click", function () {
      downloadMaterial(m, card);
    });
    return card;
  }

  function enterDrive() {
    lockScreen.hidden = true;
    drive.hidden = false;
    applySiteMeta();
    renderChips();
    renderList();
    window.scrollTo(0, 0);
  }

  /* ───────────── 정렬 ───────────── */

  /* manifest 는 빌드할 때 이미 최신 업로드 순으로 들어 있다(같은 날은 나중에 올린 것이 위).
   * 그래도 added 값으로 한 번 더 정렬해 두고, 그 목록을 기준으로 오래된순·이름순을 만든다. */
  function newestFirst() {
    return (S.manifest.materials || [])
      .map(function (m, i) { return { m: m, i: i }; })
      .sort(function (a, b) {
        var x = String(a.m.added || ""), y = String(b.m.added || "");
        if (x !== y) return x < y ? 1 : -1;
        return a.i - b.i;
      })
      .map(function (o) { return o.m; });
  }

  function orderedMaterials() {
    var base = newestFirst();
    if (S.filters.sort === "old") return base.slice().reverse();
    if (S.filters.sort === "name") {
      return base.slice().sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name), "ko",
          { numeric: true, sensitivity: "base" });
      });
    }
    return base;
  }

  function applyOrder() {
    orderedMaterials().forEach(function (m) {
      var c = cardById[m.id];
      if (c) listEl.appendChild(c);
    });
  }

  /* ───────────── 검색·탭 ───────────── */

  function renderList() {
    listEl.innerHTML = "";
    cardById = Object.create(null);
    cards = (S.manifest.materials || []).map(function (m) {
      var c = buildCard(m);
      cardById[m.id] = c;
      return c;
    });
    applyOrder();
    applyFilter();
  }

  function applyFilter() {
    var q = S.filters.q.trim().toLowerCase();
    var total = 0, shown = 0;
    cards.forEach(function (card) {
      var cats = (card.dataset.categories || "").split("|");
      var inTab = S.filters.category === "전체" || cats.indexOf(S.filters.category) !== -1;
      var matches = !q || card.dataset.search.indexOf(q) !== -1;
      if (inTab) total++;
      var ok = inTab && matches;
      card.hidden = !ok;
      if (ok) shown++;
    });
    emptyEl.hidden = shown !== 0;
    var label = S.filters.category === "전체" ? "자료" : S.filters.category;
    var query = S.filters.q.trim();
    countEl.textContent = (shown === total
      ? label + " " + total + "개"
      : label + " " + total + "개 중 " + shown + "개 표시") +
      " · " + (SORT_LABELS[S.filters.sort] || SORT_LABELS.new);
    if (emptyTextEl) {
      emptyTextEl.textContent = query
        ? "‘" + query + "’ 검색 결과가 없어요."
        : "이 용도에는 자료가 없어요.";
    }
  }

  function syncClear() {
    if (clearEl) clearEl.hidden = !searchEl.value;
  }

  function resetFilters() {
    S.filters = { q: "", category: "전체", sort: "new" };
    searchEl.value = "";
    if (sortEl) sortEl.value = "new";
    syncClear();
    renderChips();
    applyOrder();
    applyFilter();
  }

  function lockNow(message) {
    S.key = null;
    S.pin = "";
    renderDots();
    dots.classList.remove("ok", "checking", "shake");
    drive.hidden = true;
    lockScreen.hidden = false;
    setMsg(message || "", message ? "info" : "");
    window.scrollTo(0, 0);
  }

  /* ───────────── 다운로드 ───────────── */

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 120000);
  }

  function fetchChunk(url, onProgress) {
    return fetch(url, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("chunk " + res.status);
      var len = parseInt(res.headers.get("content-length") || "0", 10);
      if (!res.body || !res.body.getReader) {
        return res.arrayBuffer().then(function (ab) {
          onProgress(ab.byteLength, ab.byteLength || len);
          return new Uint8Array(ab);
        });
      }
      var reader = res.body.getReader();
      var pieces = [], received = 0;
      function pump() {
        return reader.read().then(function (r) {
          if (r.done) {
            var out = new Uint8Array(received), off = 0;
            pieces.forEach(function (p) { out.set(p, off); off += p.length; });
            return out;
          }
          pieces.push(r.value);
          received += r.value.length;
          onProgress(received, len || received);
          return pump();
        });
      }
      return pump();
    });
  }

  function downloadMaterial(m, card) {
    var st = S.downloads[m.id];
    if (st && st.running) return;
    var key = S.key;
    if (!key) { lockNow("세션이 만료되었습니다. 비밀번호를 다시 입력해 주세요."); return; }

    var btn = card.querySelector(".dl-btn");
    var prog = card.querySelector(".progress");
    var track = card.querySelector(".track");
    var bar = card.querySelector(".bar");
    var ptext = card.querySelector(".ptext");

    S.downloads[m.id] = { running: true };

    btn.disabled = true;
    btn.textContent = "⏳ 내려받는 중…";
    prog.hidden = false;
    bar.style.width = "0%";
    bar.classList.remove("done");
    ptext.classList.remove("err");
    ptext.textContent = "다운로드를 시작합니다…";

    var lastPaint = 0;
    function paint(pct, text, force) {
      var now = performance.now();
      if (!force && now - lastPaint < 70) return;
      lastPaint = now;
      bar.style.width = Math.max(0, Math.min(100, pct)).toFixed(1) + "%";
      track.setAttribute("aria-valuenow", String(Math.round(pct)));
      ptext.textContent = text;
    }

    var total = m.size;
    var doneBytes = 0;
    var parts = [];
    var chain = Promise.resolve();

    m.chunks.forEach(function (ch, idx) {
      chain = chain.then(function () {
        return fetchChunk(ch.file, function (loaded, len) {
          var frac = len ? Math.min(1, loaded / len) : 0;
          var pct = ((doneBytes + ch.plain * 0.85 * frac) / total) * 100;
          paint(pct, "내려받는 중… " + Math.floor(pct) + "% · " +
            (idx + 1) + "/" + m.chunks.length + " 조각");
        }).then(function (buf) {
          paint(((doneBytes + ch.plain * 0.85) / total) * 100,
            "복호화하는 중… · " + (idx + 1) + "/" + m.chunks.length + " 조각", true);
          var iv = buf.subarray(0, 12);
          var ct = buf.subarray(12);
          return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, ct)
            .catch(function () { throw new Error("decrypt"); })
            .then(function (plain) {
              if (plain.byteLength !== ch.plain) throw new Error("decrypt");
              parts.push(plain);
              doneBytes += ch.plain;
              paint((doneBytes / total) * 100,
                "내려받는 중… " + Math.floor((doneBytes / total) * 100) + "%", true);
            });
        });
      });
    });

    chain
      .then(function () {
        paint(100, "파일을 저장하는 중…", true);
        var blob = new Blob(parts, { type: m.mime || "application/octet-stream" });
        if (blob.size !== m.size) throw new Error("decrypt");
        saveBlob(blob, m.name);
        bar.classList.add("done");
        paint(100, "✅ 저장 완료 · " + m.name + " (" + m.sizeLabel + ")", true);
        btn.disabled = false;
        btn.classList.add("done");
        btn.textContent = "⬇️ 다시 다운로드";
        S.downloads[m.id] = { running: false };
        toast(m.name + " 다운로드가 시작되었습니다.");
      })
      .catch(function (err) {
        S.downloads[m.id] = { running: false };
        bar.classList.remove("done");
        bar.style.width = "0%";
        track.setAttribute("aria-valuenow", "0");
        ptext.classList.add("err");
        ptext.textContent = err && err.message === "decrypt"
          ? "복호화에 실패했습니다. 새로고침 후 다시 시도해 주세요."
          : "다운로드에 실패했습니다. 네트워크를 확인하고 다시 시도해 주세요.";
        btn.disabled = false;
        btn.textContent = "⬇️ 다시 시도";
      });
  }

  /* ───────────── 이벤트 ───────────── */

  keypad.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-key]");
    if (!b) return;
    var k = b.getAttribute("data-key");
    if (k !== "") pressKey(k);
  });

  document.addEventListener("keydown", function (e) {
    if (!lockScreen.hidden) {
      if (/^[0-9]$/.test(e.key)) { pressKey(e.key); e.preventDefault(); }
      else if (e.key === "Backspace") { pressKey("del"); e.preventDefault(); }
      else if (e.key === "Escape") { S.pin = ""; renderDots(); setMsg(""); }
      return;
    }
    if (e.key === "/" && document.activeElement !== searchEl) {
      searchEl.focus();
      e.preventDefault();
    }
  });

  $("lockBtn").addEventListener("click", function () {
    lockNow("잠갔습니다. 비밀번호를 입력해 주세요.");
  });

  searchEl.addEventListener("input", function () {
    S.filters.q = searchEl.value;
    syncClear();
    applyFilter();
  });

  if (clearEl) {
    clearEl.addEventListener("click", function () {
      searchEl.value = "";
      S.filters.q = "";
      syncClear();
      applyFilter();
      searchEl.focus();
    });
  }

  if (sortEl) {
    sortEl.value = S.filters.sort;
    sortEl.addEventListener("change", function () {
      S.filters.sort = sortEl.value;
      applyOrder();
      applyFilter();
    });
  }

  searchEl.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { searchEl.value = ""; S.filters.q = ""; syncClear(); applyFilter(); }
  });

  $("resetFilter").addEventListener("click", resetFilters);

  /* ───────────── 시작 ───────────── */

  renderDots();
  syncClear();
  loadManifest()
    .then(function (manifest) {
      S.manifest = manifest;
      applySiteMeta();
    })
    .catch(function () {
      setMsg("자료실을 불러오지 못했습니다. 새로고침해 주세요.");
    });
})();
