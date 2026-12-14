/* ══════════════════════════════════════════════════════════════════
   토끼 댄서 — 옷 색/코디 '트렌디 컬러' 시안 4종  (2026-12-14)

   수야 님 피드백: "1번 토끼 옷은 좀더 트랜디한 색으로"
   → 몸통 민트 + 오른팔 통째 파랑 + 왼팔 통째 분홍이 장난감 같다는 지적.
   → 후디/재킷은 한 벌로 맞춰 입히고, **좌우 손 구분은 장갑·손목밴드·운동화
      포인트 컬러로만** 살립니다. (화면 왼쪽 = 연주자 오른손 / 오른쪽 = 왼손)

   characters.js 의 도형 도구(helpers)를 그대로 써서 실루엣·관절·얼굴은
   기존 토끼와 같고, 옷만 바뀝니다.

   주소로 미리보기: index.html?char=rabbita | rabbitb | rabbitc | rabbitd
     (characters.js 다음에 이 파일을 불러와야 합니다)
   뽑기: sh /workspace/.toolchain/run_e2e.sh test/trendy_preview.py

   A. rabbitA — 차콜·오트밀 스트릿 후디
   B. rabbitB — 라벤더·크림 파스텔 셋업
   C. rabbitC — 버터 크림·네이비 바시티
   D. rabbitD — 올리브·세이지 모던 룩
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const C = window.CHARACTERS;
  if (!C || !C.helpers) { console.warn('[trendy] characters.js 를 먼저 불러와야 합니다.'); return; }
  const H = C.helpers;
  const BODY = H.BODY, INK = H.INK;

  /* 어깨·머리 높이는 프레임마다 opt 로 살찍 흔들린다(들솩임·끄더임). */
  let SH = -72, HD = -126;
  const SHX = 37, HR = 56, FLOOR = BODY.foot;
  const SLEEVE_W = 28;      // 위팔(오버사이즈 소매)
  const FOREARM_W = 22;     // 아래팔(살짝 좁아지는 소매)
  const HIP = 22;           // 크롭 기장(몸통 밑단)

  /* ── 잔손질 도구 ─────────────────────────────────────────── */
  function along(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  /* 손끝에서 d 만큼 떨어진 지점 — 포즈마다 팔 길이가 달라도 밴드가 손목에 붙는다 */
  function atHand(el, hand, d) {
    const len = Math.hypot(hand[0] - el.x, hand[1] - el.y) || 1;
    const t = 1 - d / len;
    return [el.x + (hand[0] - el.x) * t, el.y + (hand[1] - el.y) * t];
  }
  function band(g, a, b, color, w, lw) {
    H.limb(g, [a, b], w, color, { lw: lw || 2.6, hi: false });
  }
  function torsoPath(g) {
    g.beginPath();
    g.moveTo(-SHX, SH + 6);
    g.bezierCurveTo(-50, -52, -46, -12, -39, HIP);
    g.quadraticCurveTo(0, HIP + 13, 39, HIP);
    g.bezierCurveTo(46, -12, 50, -52, SHX, SH + 6);
    g.quadraticCurveTo(0, SH - 20, -SHX, SH + 6);
    g.closePath();
  }
  function roundBox(g, x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) { g.roundRect(x, y, w, h, r); return; }
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function heart(g, x, y, k, color, line) {
    g.save(); g.translate(x, y); g.scale(k, k);
    g.fillStyle = color; g.strokeStyle = line || 'rgba(0,0,0,.26)'; g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(0, 9); g.bezierCurveTo(-13, -2, -8.5, -12, 0, -5.5);
    g.bezierCurveTo(8.5, -12, 13, -2, 0, 9);
    g.fill(); g.stroke();
    g.restore();
  }
  /* 스니커 — 밑창(아이보리) 먼저, 그 위에 갑피 */
  function shoe(g, d, c, sole) {
    g.save(); g.translate(d * 35, 114);
    // 밑창 (청키)
    g.fillStyle = sole; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.ellipse(d * 3, 12, 23, 8, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // 갑피
    const ug = g.createLinearGradient(0, -14, 0, 8);
    ug.addColorStop(0, c.hi); ug.addColorStop(1, c.base);
    g.fillStyle = ug;
    g.beginPath(); g.ellipse(d * 3, -1, 21, 12.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // 앞코 캡
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath(); g.ellipse(d * 13, 3, 6.5, 4.6, -.12, 0, Math.PI * 2); g.fill();
    // 발등 끈
    g.strokeStyle = c.lace || 'rgba(255,255,255,.9)'; g.lineWidth = 1.9; g.lineCap = 'round';
    [-3, 2].forEach(dy => {
      g.beginPath(); g.moveTo(d * -7, -5 + dy); g.lineTo(d * 1, -6 + dy); g.stroke();
    });
    g.restore();
  }

  /* ── 토끼 한 마리 (옷 설정만 바꿔 4벌) ───────────────────── */
  function make(cfg) {
    const F = cfg.fabric, P = cfg.pants;
    const SL = cfg.sleeve || cfg.fabric;

    return {
      id: cfg.id, no: cfg.no, name: cfg.name, short: cfg.short, swatch: cfg.swatch,

      draw(g, cx, feetY, s, hands, opt) {
        opt = opt || {};
        const bob = opt.bob || 0;
        SH = -72 + (opt.shrug || 0); HD = -126 + (opt.head || 0);

        H.enter(g, cx, feetY, s, opt);
        H.shadow(g, FLOOR, 92, .5);

        /* ── 다리: 조거 팬츠 ─────────────────────────────── */
        const L = H.legPts(30, 33, 88, 35, 25, bob);
        // 발목까지만 — 발끝까지 가면 신발 밑으로 바지가 삐져나온다
        const legR = [L.R[0], L.R[1], [L.R[2][0], 104]];
        const legL = [L.L[0], L.L[1], [L.L[2][0], 104]];
        H.limb(g, legR, 37, '', { grad: [P.light, P.dark] });
        H.limb(g, legL, 37, '', { grad: [P.light, P.dark] });
        // 무릎 접힘 + 바깥 옆선
        g.save(); g.globalAlpha = .7; g.strokeStyle = P.seam; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-27.5, 36); g.quadraticCurveTo(-35, 64, -36, 90); g.stroke();
        g.beginPath(); g.moveTo(27.5, 36); g.quadraticCurveTo(35, 64, 36, 90); g.stroke();
        g.beginPath(); g.moveTo(-31, 72); g.quadraticCurveTo(-27, 76, -22, 74); g.stroke();
        g.beginPath(); g.moveTo(31, 72); g.quadraticCurveTo(27, 76, 22, 74); g.stroke();
        g.restore();
        // 발목 고무줄
        H.limb(g, [[legR[2][0], 90], [legR[2][0], 103]], 33, P.cuff, { lw: 4, hi: false });
        H.limb(g, [[legL[2][0], 90], [legL[2][0], 103]], 33, P.cuff, { lw: 4, hi: false });
        // 운동화
        shoe(g, -1, cfg.shoe.R, cfg.sole);
        shoe(g, 1, cfg.shoe.L, cfg.sole);

        /* ── 위팔: 소매 (몸통 뒤) ─────────────────────────── */
        const shR = [-SHX + 3, SH + 4], shL = [SHX - 3, SH + 4];
        const eR = H.elbow(shR, hands.R, 24, opt.elbR), eL = H.elbow(shL, hands.L, 24, opt.elbL);
        const up = { up: [SL.light, SL.mid], low: [SL.mid, SL.dark], w1: SLEEVE_W, w2: FOREARM_W, lw: 5 };
        H.upperArm(g, shR, eR, up);
        H.upperArm(g, shL, eL, up);

        /* ── 몸통 ───────────────────────────────────────── */
        g.save();
        torsoPath(g);
        const tg = g.createLinearGradient(-26, SH, 26, HIP);
        tg.addColorStop(0, F.light); tg.addColorStop(.46, F.mid); tg.addColorStop(1, F.dark);
        g.fillStyle = tg; g.strokeStyle = INK; g.lineWidth = 3.4;
        g.fill(); g.stroke();
        g.restore();

        /* 몸통 안쪽 디테일 (몸통 모양으로 잘라서) */
        g.save();
        torsoPath(g); g.clip();
        // 천 접힘 하이라이트
        g.globalAlpha = F.hiAlpha == null ? .26 : F.hiAlpha;
        g.fillStyle = F.hi || '#ffffff';
        g.beginPath(); g.ellipse(-15, -38, 8, 17, -.20, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
        // 밑단 리브 (배색)
        g.fillStyle = F.rib;
        g.fillRect(-52, HIP - 4, 104, 24);
        // 밑단 경계 — 배색이 있으면 그 색 파이핑
        g.strokeStyle = F.ribStripe || F.ribEdge;
        g.lineWidth = F.ribStripe ? 3 : 1.6;
        g.beginPath(); g.moveTo(-46, HIP - 4); g.quadraticCurveTo(0, HIP + 8, 46, HIP - 4); g.stroke();
        // 앞 주머니 (캥거루)
        if (cfg.pocket) {
          g.fillStyle = F.pocket;
          g.beginPath();
          g.moveTo(-24, -8); g.quadraticCurveTo(0, 1, 24, -8);
          g.lineTo(22, 11); g.quadraticCurveTo(0, 19, -22, 11);
          g.closePath(); g.fill();
          g.strokeStyle = F.pocketLine; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(-24, -8); g.quadraticCurveTo(0, 1, 24, -8); g.stroke();
        }
        // 바시티 플래킷
        if (cfg.style === 'varsity') {
          g.strokeStyle = F.placket; g.lineWidth = 4;
          g.beginPath(); g.moveTo(0, -78); g.lineTo(0, HIP + 2); g.stroke();
        }
        g.restore();

        /* 앞면 디테일 (몸통 위) */
        // 어깨 라글란 선 (천이 떨어지는 방향)
        g.save();
        g.strokeStyle = F.seam; g.lineWidth = 2; g.globalAlpha = .45; g.lineCap = 'round';
        [-1, 1].forEach(d => {
          g.beginPath(); g.moveTo(d * 17, -77);
          g.quadraticCurveTo(d * 40, -72, d * 43, -55); g.stroke();
        });
        g.restore();
        if (cfg.style === 'hoodie') {
          // 목선에 접힌 후드 단 (U자)
          g.save();
          g.strokeStyle = F.hoodShade; g.lineWidth = 10; g.lineCap = 'round';
          g.beginPath(); g.ellipse(0, -77, 29, 16, 0, .12 * Math.PI, .88 * Math.PI); g.stroke();
          g.strokeStyle = F.hoodEdge; g.lineWidth = 7;
          g.beginPath(); g.ellipse(0, -77, 29, 16, 0, .12 * Math.PI, .88 * Math.PI); g.stroke();
          // 후드 안쪽 그늘
          g.globalAlpha = .5; g.strokeStyle = F.hoodShade; g.lineWidth = 2.4;
          g.beginPath(); g.ellipse(0, -76, 22, 11.5, 0, .18 * Math.PI, .82 * Math.PI); g.stroke();
          g.globalAlpha = 1;
          g.restore();
          // 후드 끈
          g.save(); g.strokeStyle = F.string; g.lineWidth = 2.8; g.lineCap = 'round';
          [-11, 11].forEach(dx => {
            g.beginPath(); g.moveTo(dx, -70);
            g.quadraticCurveTo(dx * 1.15, -56, dx * 1.4, -44); g.stroke();
          });
          g.fillStyle = F.string;
          [-11, 11].forEach(dx => {
            g.beginPath(); g.ellipse(dx * 1.4, -42, 2.1, 3.6, 0, 0, Math.PI * 2); g.fill();
          });
          g.restore();
        } else {
          // 리브 칼라 (목선 아래로 보이는 U자) + 스냅
          g.save();
          g.strokeStyle = F.collar || F.rib; g.lineWidth = 8; g.lineCap = 'round';
          g.beginPath(); g.ellipse(0, -70, 27, 15, 0, .12 * Math.PI, .88 * Math.PI); g.stroke();
          if (F.ribStripe) {
            g.strokeStyle = F.collar2 || F.ribStripe; g.lineWidth = 2;
            g.beginPath(); g.ellipse(0, -68.5, 22, 10.5, 0, .16 * Math.PI, .84 * Math.PI); g.stroke();
          } else {
            g.strokeStyle = F.placket; g.lineWidth = 1.8;
            g.beginPath(); g.ellipse(0, -71, 31, 18, 0, .12 * Math.PI, .88 * Math.PI); g.stroke();
          }
          [-52, -34, -16, 2].forEach(y => {
            g.fillStyle = F.snap; g.strokeStyle = F.placket; g.lineWidth = 1.4;
            g.beginPath(); g.arc(0, y, 2.8, 0, Math.PI * 2); g.fill(); g.stroke();
          });
          g.restore();
        }
        // 가슴 미니 하트
        heart(g, cfg.heartAt ? cfg.heartAt[0] : 0, cfg.heartAt ? cfg.heartAt[1] : -27,
          cfg.heartK || .8, cfg.heart, cfg.heartLine);

        /* ── 아래팔 + 소매 리브 + 손목 밴드 + 장갑 ─────────── */
        /* 머리·얼굴을 다 그린 뒤(아래)에 그린다. 손을 높이 들거나 모았을 때
           손이 머리 뒤로 가려지지 않도록(지휘봉 쥔 손이 보이게). */
        function lowerArm(el, hand, acc) {
          const len = Math.hypot(hand[0] - el.x, hand[1] - el.y) || 1;
          H.limb(g, [[el.x, el.y], hand], FOREARM_W, '', { grad: [SL.mid, SL.dark], lw: 5 });
          const cuffRib = F.cuffRib || F.rib;
          if (len > 50) {
            band(g, atHand(el, hand, 41), atHand(el, hand, 33), cuffRib, FOREARM_W + 1.6, 2.4);
            if (F.cuffStripe) band(g, atHand(el, hand, 32), atHand(el, hand, 27), F.cuffStripe, FOREARM_W + 1.6, 2.4);
          }
          if (len > 30) band(g, atHand(el, hand, 25), atHand(el, hand, 16), acc.cuff || acc.band, FOREARM_W + 3, 2.8);
        }

        /* ── 귀 ─────────────────────────────────────────── */
        [[-1, -14], [1, 14]].forEach(([d, dx]) => {
          g.save(); g.translate(dx, HD - 32); g.rotate(d * .20);
          g.fillStyle = '#FFF6F2'; g.strokeStyle = INK; g.lineWidth = 3.2;
          g.beginPath(); g.ellipse(0, -34, 16, 38, 0, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#FFB3CE'; g.strokeStyle = 'rgba(150,80,110,.28)'; g.lineWidth = 1.4;
          g.beginPath(); g.ellipse(0, -32, 8, 27, 0, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = 'rgba(255,255,255,.6)';
          g.beginPath(); g.ellipse(-4, -48, 2.8, 7.5, -.1, 0, Math.PI * 2); g.fill();
          g.restore();
        });

        /* ── 머리 + 얼굴 ─────────────────────────────────── */
        H.ball(g, 0, HD, HR, '#FFF6FA', { hi: '#ffffff', shade: '#EBD6DB', lw: 3.4 });
        H.eye(g, -17, HD - 1, 7.8, 1); H.eye(g, 17, HD - 1, 7.8, 1);
        H.blush(g, -31, HD + 14, 10.5, 6.6, '#FF7EA8');
        H.blush(g, 31, HD + 14, 10.5, 6.6, '#FF7EA8');
        g.save(); g.fillStyle = '#FF7EA8'; g.strokeStyle = 'rgba(150,70,100,.32)'; g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(-5.5, HD + 9); g.lineTo(5.5, HD + 9); g.lineTo(0, HD + 15); g.closePath();
        g.fill(); g.stroke(); g.restore();
        g.save(); g.strokeStyle = '#2B1B33'; g.lineWidth = 2.8; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-10, HD + 17); g.quadraticCurveTo(-5, HD + 25, 0, HD + 17);
        g.quadraticCurveTo(5, HD + 25, 10, HD + 17); g.stroke(); g.restore();
        g.save(); g.strokeStyle = 'rgba(70,45,60,.32)'; g.lineWidth = 1.7;
        [-1, 1].forEach(d => {
          g.beginPath(); g.moveTo(d * 14, HD + 12); g.lineTo(d * 35, HD + 7); g.stroke();
          g.beginPath(); g.moveTo(d * 14, HD + 18); g.lineTo(d * 34, HD + 21); g.stroke();
        });
        g.restore();

        /* ── 아래팔 + 손 (머리 앞) ─────────────────── */
        lowerArm(eR, hands.R, cfg.accR);
        lowerArm(eL, hands.L, cfg.accL);
        H.mitten(g, hands.R[0], hands.R[1], 14, cfg.accR.glove, cfg.accR.gloveD);
        H.mitten(g, hands.L[0], hands.L[1], 14, cfg.accL.glove, cfg.accL.gloveD);

        g.restore();
      }
    };
  }

  /* ══════════════ A. 차콜·오트밀 스트릿 후디 ══════════════ */
  const A = make({
    id: 'rabbita', no: 'A', name: '토끼 댄서 — 차콜 스트릿 후디', short: '차콜 후디',
    swatch: ['#3E414C', '#E8DFCC', '#6FCBEE', '#FF819C'],
    style: 'hoodie', pocket: true,
    fabric: { light: '#565A68', mid: '#3E414C', dark: '#262932', hood: '#33363F',
      hoodEdge: '#4C505C', hoodShade: 'rgba(12,10,18,.55)',
      rib: '#E3D8C2', ribEdge: 'rgba(90,80,60,.35)', hi: '#AEB4C4', hiAlpha: .28,
      seam: 'rgba(0,0,0,.35)',
      pocket: 'rgba(0,0,0,.16)', pocketLine: 'rgba(255,255,255,.18)',
      string: '#F1E8D6' },
    pants: { light: '#F3EBDB', mid: '#E6DAC4', dark: '#C9B99C', cuff: '#D6C7AB', seam: 'rgba(120,105,80,.30)' },
    accR: { band: '#6FCBEE', cuff: '#2E9CC4', glove: '#7FD7F4', gloveD: '#2E9CC4' },
    accL: { band: '#FF819C', cuff: '#D8446A', glove: '#FF97AE', gloveD: '#D8446A' },
    shoe: { R: { base: '#6FCBEE', hi: '#A9E8FA', lace: '#FFFFFF' }, L: { base: '#FF819C', hi: '#FFC0CE', lace: '#FFFFFF' } },
    sole: '#FBF7EF',
    heart: '#F1E8D6', heartLine: 'rgba(0,0,0,.20)'
  });

  /* ══════════════ B. 라벤더·크림 파스텔 셋업 ══════════════ */
  const B = make({
    id: 'rabbitb', no: 'B', name: '토끼 댄서 — 라벤더 파스텔 셋업', short: '라벤더 셋업',
    swatch: ['#CBB9EE', '#FFF6E6', '#5FE0C0', '#FFB183'],
    style: 'hoodie', pocket: true,
    fabric: { light: '#E9DFFB', mid: '#CBB9EE', dark: '#9E88D6', hood: '#BEAEE4',
      hoodEdge: '#DACBF6', hoodShade: 'rgba(70,40,110,.42)',
      rib: '#B4A2DE', ribEdge: 'rgba(70,50,120,.42)', hi: '#FFFFFF', hiAlpha: .34,
      seam: 'rgba(90,60,140,.28)',
      pocket: 'rgba(90,60,140,.12)', pocketLine: 'rgba(255,255,255,.55)',
      string: '#FFF6E6' },
    pants: { light: '#FFF8EC', mid: '#F4E6D0', dark: '#D8C4A4', cuff: '#EBDCBE', seam: 'rgba(150,120,80,.26)' },
    accR: { band: '#5FE0C0', cuff: '#3FC8A6', glove: '#7DEBCF', gloveD: '#2FB995' },
    accL: { band: '#FFB183', cuff: '#F09A63', glove: '#FFC49E', gloveD: '#E0864C' },
    shoe: { R: { base: '#5FE0C0', hi: '#B6F5E6', lace: '#FFFFFF' }, L: { base: '#FFB183', hi: '#FFDCC5', lace: '#FFFFFF' } },
    sole: '#FFFDF7',
    heart: '#FFF6E6', heartLine: 'rgba(110,70,150,.28)'
  });

  /* ══════════════ C. 버터 크림·네이비 바시티 ══════════════ */
  const Cv = make({
    id: 'rabbitc', no: 'C', name: '토끼 댄서 — 버터 크림 바시티', short: '바시티',
    swatch: ['#F7E6B8', '#33456E', '#4FB8E8', '#FF8A78'],
    style: 'varsity', pocket: false,
    heartAt: [15, -42], heartK: .72,
    fabric: { light: '#FFF7DC', mid: '#F7E6B8', dark: '#DCC28A', hood: '#E7D099',
      hoodEdge: '#F7E6B8', hoodShade: 'rgba(90,70,30,.30)',
      rib: '#33456E', ribEdge: 'rgba(20,30,55,.55)', hi: '#FFFFFF', hiAlpha: .36,
      seam: 'rgba(120,90,40,.26)', ribStripe: '#8FD4F0', cuffRib: '#33456E', cuffStripe: '#8FD4F0',
      collar: '#8FD4F0', collar2: '#FBF2D6',
      pocket: 'rgba(120,90,40,.10)', pocketLine: 'rgba(120,90,40,.22)',
      string: '#F7E6B8', placket: '#33456E', snap: '#C9D6EE' },
    sleeve: { light: '#4B5F8C', mid: '#33456E', dark: '#1E2A49' },
    pants: { light: '#F8F2E4', mid: '#EDE3CE', dark: '#CEC0A2', cuff: '#E4D8BE', seam: 'rgba(120,100,70,.24)' },
    accR: { band: '#4FB8E8', cuff: '#1F86B8', glove: '#6BCBF2', gloveD: '#1F86B8' },
    accL: { band: '#FF8A78', cuff: '#D95A48', glove: '#FFA294', gloveD: '#D95A48' },
    shoe: { R: { base: '#33456E', hi: '#54688F', lace: '#FBF2D6' }, L: { base: '#33456E', hi: '#54688F', lace: '#FBF2D6' } },
    sole: '#FBF7EF',
    heart: '#33456E', heartLine: 'rgba(60,40,20,.22)'
  });

  /* ══════════════ D. 올리브·세이지 모던 룩 ══════════════ */
  const D = make({
    id: 'rabbitd', no: 'D', name: '토끼 댄서 — 세이지 모던 룩', short: '세이지',
    swatch: ['#A2B695', '#D6D0C6', '#7BA6CE', '#CE8E9A'],
    style: 'hoodie', pocket: true,
    fabric: { light: '#C8D7BD', mid: '#A2B695', dark: '#7A8E6E', hood: '#93A886',
      hoodEdge: '#B7C8AD', hoodShade: 'rgba(40,55,35,.45)',
      rib: '#E3DDCC', ribEdge: 'rgba(80,80,60,.30)', hi: '#F2F8EA', hiAlpha: .30,
      seam: 'rgba(40,60,35,.28)',
      pocket: 'rgba(50,70,45,.14)', pocketLine: 'rgba(255,255,255,.40)',
      string: '#EFEADF' },
    pants: { light: '#E4DFD6', mid: '#D3CDC2', dark: '#B3AA9B', cuff: '#C8C0B2', seam: 'rgba(90,85,75,.26)' },
    accR: { band: '#7BA6CE', cuff: '#4A7BA8', glove: '#94BADD', gloveD: '#4A7BA8' },
    accL: { band: '#CE8E9A', cuff: '#A55E6C', glove: '#DDAAB4', gloveD: '#A55E6C' },
    shoe: { R: { base: '#7BA6CE', hi: '#B7D3EA', lace: '#FFFFFF' }, L: { base: '#CE8E9A', hi: '#E6C3CA', lace: '#FFFFFF' } },
    sole: '#FAF7F0',
    heart: '#EFEADF', heartLine: 'rgba(50,60,40,.24)'
  });

  /* 등록 — ORDER(후보 1~4)에는 넣지 않습니다. 주소 ?char=rabbita 식으로만. */
  C.list.rabbita = A; C.list.rabbitb = B; C.list.rabbitc = Cv; C.list.rabbitd = D;
  C.trendy = { order: ['rabbita', 'rabbitb', 'rabbitc', 'rabbitd'], list: { rabbita: A, rabbitb: B, rabbitc: Cv, rabbitd: D } };
  /* 수야 님이 4번(세이지)을 골라 기본 캐릭터로 확정 (2026-12-14). */
  C.defaultId = 'rabbitd';
})();
