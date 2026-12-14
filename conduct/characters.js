/* ══════════════════════════════════════════════════════════════════
   모션 지휘 게임 — 캐릭터 후보 4종 (캐릭터 렌더러 모듈)

   index.html 의 drawFigure() 와 **똑같은 인자**로 그립니다.
     CHARACTERS.draw(id, ctx2d, cx, feetY, s, hands, opt)
   - hands : {L:[x,y], R:[x,y]}  몸 기준 좌표 (원본 BODY 좌표계, 발=126)
   - opt   : {bob, sway, elb}

   게임에 적용: index.html 주소에 ?char=rabbit|hanbok|bear|robot (?char=1~4)
   를 붙이면 그 캐릭터로 그려집니다. 값이 없으면 기존 네온 연주자 그대로.
   CHARACTERS.defaultId 를 지정하면 기본 캐릭터가 됩니다.

   색 규칙 (기존 게임과 동일)
     화면 왼쪽 = 연주자 **오른손** = 파랑 #35D6FF
     화면 오른쪽 = 연주자 **왼손** = 분홍 #FF3D8B
   ══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const BODY = { hip: -2, sh: -112, head: -158, headR: 27, shHalf: 44, hipHalf: 18, l1: 76, l2: 68, foot: 126 };
  const RIGHT = '#35D6FF', LEFT = '#FF3D8B';
  const RIGHT_D = '#0B93B8', LEFT_D = '#C21F63';
  const INK = 'rgba(34,20,44,.92)';

  /* ── 공통 도구 ─────────────────────────────────────────── */
  /* 팔꿈치: 어깨→손 직선을 살짝 바깥으로 부풀린 부드러운 관절.
     (긴 팔 + 몸 가까운 손 위치에서도 닭날개처럼 꺾이지 않는다) */
  function elbow(sh, hand, bow, forced) {
    if (forced && isFinite(forced.x) && isFinite(forced.y)) return { x: forced.x, y: forced.y };
    const dx = hand[0] - sh[0], dy = hand[1] - sh[1];
    const d = Math.hypot(dx, dy) || 1;
    let px = -dy / d, py = dx / d;
    // 몸 바깥쪽(어깨가 있는 쪽)으로 부풀린다
    if (px * sh[0] + py * 0 < 0) { px = -px; py = -py; }
    const t = .32;
    return { x: sh[0] + dx * t + px * bow, y: sh[1] + dy * t + py * bow };
  }
  function line(g, pts) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  }
  function limb(g, pts, w, fill, opt) {
    opt = opt || {};
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = opt.line || INK; g.lineWidth = w + (opt.lw || 6); line(g, pts); g.stroke();
    if (opt.grad) {
      const a = pts[0], b = pts[pts.length - 1];
      const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
      gr.addColorStop(0, opt.grad[0]); gr.addColorStop(1, opt.grad[1]);
      g.strokeStyle = gr;
    } else g.strokeStyle = fill;
    g.lineWidth = w; line(g, pts); g.stroke();
    if (opt.hi !== false) {
      g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = Math.max(1.2, w * .22);
      line(g, pts); g.stroke();
    }
    g.restore();
  }
  function ball(g, x, y, r, fill, opt) {
    opt = opt || {};
    g.save();
    const gr = g.createRadialGradient(x - r * .34, y - r * .42, r * .1, x, y, r * 1.05);
    gr.addColorStop(0, opt.hi || '#ffffff');
    gr.addColorStop(.45, fill);
    gr.addColorStop(1, opt.shade || fill);
    g.fillStyle = gr;
    g.strokeStyle = opt.line || INK; g.lineWidth = opt.lw || Math.max(1.5, r * .12);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  function shadow(g, y, rx, a) {
    g.save();
    const gr = g.createRadialGradient(0, y, 0, 0, y, rx);
    gr.addColorStop(0, 'rgba(0,0,0,' + (a || .45) + ')');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, y + 2, rx, rx * .24, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function eye(g, x, y, r, look) {
    g.save();
    g.fillStyle = '#2B1B33';
    g.beginPath(); g.ellipse(x + (look || 0), y, r * .82, r, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(x - r * .26 + (look || 0), y - r * .40, r * .34, 0, Math.PI * 2); g.fill();
    g.globalAlpha = .7;
    g.beginPath(); g.arc(x + r * .28 + (look || 0), y + r * .34, r * .16, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function blush(g, x, y, rx, ry, c) {
    g.save(); g.globalAlpha = .45;
    const gr = g.createRadialGradient(x, y, 0, x, y, rx);
    gr.addColorStop(0, c || '#FF7EA8'); gr.addColorStop(1, 'rgba(255,126,168,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry || rx * .66, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function smile(g, x, y, w, h, color, lw) {
    g.save(); g.strokeStyle = color || '#2B1B33'; g.lineWidth = lw || 3.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h, x + w, y); g.stroke(); g.restore();
  }
  function enter(g, cx, feetY, s, opt) {
    g.save();
    g.translate(cx, feetY); g.scale(s, s);
    g.translate((opt.sway || 0) * .5, -BODY.foot + (opt.bob || 0));
    g.lineCap = 'round'; g.lineJoin = 'round';
  }
  /* 다리 좌표 — hip(몸통 연결) → 무릎 → 발 */
  function legPts(hipY, kneeX, kneeY, footX, hipX, bob) {
    const lift = Math.abs(bob || 0) * .3;
    return {
      R: [[-hipX, hipY], [-kneeX, kneeY + lift], [-footX, BODY.foot]],
      L: [[hipX, hipY], [kneeX, kneeY + lift], [footX, BODY.foot]]
    };
  }
  /* 팔 — 위팔(몸통 뒤) / 아래팔(몸통 앞)로 나눠 그린다 */
  function upperArm(g, sh, el, o) {
    limb(g, [sh, [el.x, el.y]], o.w1 || 23, '', { grad: o.up, lw: o.lw });
  }
  function foreArm(g, el, hand, o) {
    limb(g, [[el.x, el.y], hand], o.w2 || 21, '', { grad: o.low, lw: o.lw });
    if (o.cuff) {
      const t0 = o.cuffAt || .80, t1 = (o.cuffAt || .80) + .12;
      limb(g, [[el.x + (hand[0] - el.x) * t0, el.y + (hand[1] - el.y) * t0],
               [el.x + (hand[0] - el.x) * t1, el.y + (hand[1] - el.y) * t1]],
        (o.w2 || 21) + 1.5, o.cuff, { lw: 3, hi: false });
    }
  }
  function mitten(g, x, y, r, color, dark) {
    const d = x > 0 ? -1 : 1;
    g.save();
    g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = Math.max(1.6, r * .15);
    g.beginPath(); g.ellipse(x + d * r * .78, y + r * .30, r * .36, r * .27, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    g.restore();
    ball(g, x, y, r, color, { hi: '#ffffff', shade: dark, lw: Math.max(2, r * .17) });
  }

  /* ══════════════ 1. 귀여운 토끼 댄서 (약 3등신) ══════════════ */
  const rabbit = {
    id: 'rabbit', no: 1, name: '귀여운 토끼 댄서', short: '토끼 댄서',
    swatch: ['#FFF6F2', '#8FE3D2', RIGHT, LEFT],
    draw(g, cx, feetY, s, hands, opt) {
      opt = opt || {};
      const bob = opt.bob || 0;
      const SH = -72 + (opt.shrug || 0), SHX = 37, HD = -126 + (opt.head || 0), HR = 56;
      enter(g, cx, feetY, s, opt);

      shadow(g, BODY.foot, 92, .5);

      // 다리
      const L = legPts(30, 33, 88, 35, 25, bob);
      limb(g, L.R, 38, '', { grad: ['#FFF8F4', '#EED7D0'] });
      limb(g, L.L, 38, '', { grad: ['#FFF8F4', '#EED7D0'] });
      limb(g, [[L.R[2][0], 100], [L.R[2][0], 111]], 37, '#FFFFFF', { lw: 4, hi: false });
      limb(g, [[L.L[2][0], 100], [L.L[2][0], 111]], 37, '#FFFFFF', { lw: 4, hi: false });
      // 운동화
      [[-1, RIGHT, RIGHT_D], [1, LEFT, LEFT_D]].forEach(([d, c, cd]) => {
        g.save(); g.translate(d * 35, 116);
        g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 3;
        g.beginPath(); g.ellipse(d * 3, 0, 23, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#FFFFFF';
        g.beginPath(); g.ellipse(d * 1, 6.4, 21, 5.6, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.8;
        g.beginPath(); g.moveTo(d * -6, -1); g.lineTo(d * 4, -1); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.55)';
        g.beginPath(); g.ellipse(d * -3, -5, 7, 2.6, -.15, 0, Math.PI * 2); g.fill();
        g.restore();
      });

      // 팔 (위팔 → 몸통 → 아래팔)
      const shR = [-SHX + 3, SH + 4], shL = [SHX - 3, SH + 4];
      const eR = elbow(shR, hands.R, 24, opt.elbR), eL = elbow(shL, hands.L, 24, opt.elbL);
      const armR = { up: ['#A6EEFF', RIGHT], low: [RIGHT, RIGHT_D], w1: 26, w2: 23, cuff: '#FFFFFF' };
      const armL = { up: ['#FFC6DC', LEFT], low: [LEFT, LEFT_D], w1: 26, w2: 23, cuff: '#FFFFFF' };
      upperArm(g, shR, eR, armR); upperArm(g, shL, eL, armL);

      // 몸통 (민트 후디)
      g.save();
      g.beginPath();
      g.moveTo(-SHX, SH + 6);
      g.bezierCurveTo(-48, -48, -45, -6, -37, 28);
      g.quadraticCurveTo(0, 42, 37, 28);
      g.bezierCurveTo(45, -6, 48, -48, SHX, SH + 6);
      g.quadraticCurveTo(0, SH - 20, -SHX, SH + 6);
      g.closePath();
      const tg = g.createLinearGradient(-26, SH, 26, 30);
      tg.addColorStop(0, '#C6F8EC'); tg.addColorStop(.5, '#8FE3D2'); tg.addColorStop(1, '#4CB29B');
      g.fillStyle = tg; g.strokeStyle = INK; g.lineWidth = 3.4; g.fill(); g.stroke();
      g.globalAlpha = .4; g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(-14, -38, 8, 18, -.22, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      // 가슴 하트
      g.save(); g.translate(4, -44); g.fillStyle = '#FF6FA5';
      g.strokeStyle = 'rgba(150,40,80,.45)'; g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(0, 8); g.bezierCurveTo(-12, -2, -8, -12, 0, -6);
      g.bezierCurveTo(8, -12, 12, -2, 0, 8); g.fill(); g.stroke();
      g.restore();
      g.restore();

      // 아래팔 + 손
      foreArm(g, eR, hands.R, armR); mitten(g, hands.R[0], hands.R[1], 14, RIGHT, RIGHT_D);
      foreArm(g, eL, hands.L, armL); mitten(g, hands.L[0], hands.L[1], 14, LEFT, LEFT_D);

      // 귀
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

      // 머리
      ball(g, 0, HD, HR, '#FFF6FA', { hi: '#ffffff', shade: '#EBD6DB', lw: 3.4 });
      eye(g, -17, HD - 1, 7.8, 1); eye(g, 17, HD - 1, 7.8, 1);
      blush(g, -31, HD + 14, 10.5, 6.6, '#FF7EA8'); blush(g, 31, HD + 14, 10.5, 6.6, '#FF7EA8');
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

      g.restore();
    }
  };

  /* ══════════════ 2. 한복 입은 국악 꼬마 ══════════════ */
  const hanbok = {
    id: 'hanbok', no: 2, name: '한복 입은 국악 꼬마', short: '한복 꼬마',
    swatch: ['#FBEEDC', '#4A6FD4', '#F07CA0'],
    draw(g, cx, feetY, s, hands, opt) {
      opt = opt || {};
      const bob = opt.bob || 0;
      const SH = -98 + (opt.shrug || 0), SHX = 31, HD = -146 + (opt.head || 0), HR = 40;
      enter(g, cx, feetY, s, opt);

      shadow(g, BODY.foot, 88, .5);

      // 댕기 (머리 뒤)
      g.save();
      g.strokeStyle = LEFT; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-7, HD + 22); g.quadraticCurveTo(-32, HD + 48, -28, HD + 76); g.stroke();
      g.beginPath(); g.moveTo(7, HD + 22); g.quadraticCurveTo(32, HD + 48, 28, HD + 76); g.stroke();
      g.restore();

      // 다리
      const L = legPts(8, 26, 66, 30, 19, bob);
      limb(g, L.R, 26, '', { grad: ['#4A5A94', '#232C57'] });
      limb(g, L.L, 26, '', { grad: ['#4A5A94', '#232C57'] });
      limb(g, [[L.R[2][0], 104], [L.R[2][0], 114]], 25, '', { grad: ['#FFFFFF', '#E2E5EF'] });
      limb(g, [[L.L[2][0], 104], [L.L[2][0], 114]], 25, '', { grad: ['#FFFFFF', '#E2E5EF'] });
      [-1, 1].forEach(d => {
        g.save(); g.translate(d * 30, 121);
        g.fillStyle = '#F6BCCB'; g.strokeStyle = INK; g.lineWidth = 2.8;
        g.beginPath(); g.ellipse(d * 3, 0, 17.5, 9.2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(d * -8, -4); g.quadraticCurveTo(d * 3, -7, d * 13, -3); g.stroke();
        g.restore();
      });

      // 팔 위팔
      const shR = [-SHX + 2, SH + 12], shL = [SHX - 2, SH + 12];
      const eR = elbow(shR, hands.R, 21, opt.elbR), eL = elbow(shL, hands.L, 21, opt.elbL);
      const armR = { up: ['#A8C8FF', '#3E63C8'], low: ['#6E8EDD', '#33509E'], w1: 32, w2: 18, cuff: '#FFFDF8', lw: 5 };
      const armL = { up: ['#FFC8DA', '#E86C93'], low: ['#F58CAE', '#C94E76'], w1: 32, w2: 18, cuff: '#FFFDF8', lw: 5 };
      upperArm(g, shR, eR, armR); upperArm(g, shL, eL, armL);

      // 저고리
      g.save();
      g.beginPath();
      g.moveTo(-SHX - 12, SH + 4);
      g.bezierCurveTo(-46, -68, -45, -22, -41, 14);
      g.quadraticCurveTo(0, 30, 41, 14);
      g.bezierCurveTo(45, -22, 46, -68, SHX + 12, SH + 4);
      g.quadraticCurveTo(0, SH - 18, -SHX - 12, SH + 4);
      g.closePath();
      const tg = g.createLinearGradient(-32, SH, 30, 14);
      tg.addColorStop(0, '#FFFDF8'); tg.addColorStop(.5, '#FAEAD2'); tg.addColorStop(1, '#E0C8A4');
      g.fillStyle = tg; g.strokeStyle = INK; g.lineWidth = 3.2; g.fill(); g.stroke();
      // 밑단 선
      g.strokeStyle = 'rgba(120,95,65,.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-40, 12); g.quadraticCurveTo(0, 27, 40, 12); g.stroke();
      g.restore();
      // 깃 (흰 동정 + 쪽빛 깃) — V자 목선
      g.save();
      g.lineCap = 'round';
      // 흰 동정
      g.strokeStyle = '#FFFFFF'; g.lineWidth = 9;
      g.beginPath(); g.moveTo(-19, SH - 8); g.quadraticCurveTo(-8, SH + 8, 2, SH + 20); g.stroke();
      g.beginPath(); g.moveTo(19, SH - 8); g.quadraticCurveTo(8, SH + 8, 2, SH + 20); g.stroke();
      // 색깔 깃
      g.strokeStyle = '#3E63C8'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-17, SH - 9); g.quadraticCurveTo(-7, SH + 6, 2, SH + 18); g.stroke();
      g.strokeStyle = '#7C9BE0'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(17, SH - 9); g.quadraticCurveTo(7, SH + 6, 2, SH + 18); g.stroke();
      g.restore();
      // 고름 (나비 매듭)
      g.save();
      g.fillStyle = LEFT; g.strokeStyle = 'rgba(140,30,70,.55)'; g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(-11, SH + 26, 9, 5.4, .45, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(11, SH + 26, 9, 5.4, -.45, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, SH + 26, 4.6, 4.6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      // 늘어뜨린 끝
      g.strokeStyle = LEFT; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-3, SH + 30); g.quadraticCurveTo(-12, -52, -22, -22); g.stroke();
      g.beginPath(); g.moveTo(3, SH + 30); g.quadraticCurveTo(10, -56, 18, -30); g.stroke();
      g.restore();

      // 아래팔 + 손
      foreArm(g, eR, hands.R, armR);
      ball(g, hands.R[0], hands.R[1], 10.5, '#FBE2C6', { hi: '#FFF6EA', shade: '#E3B992', lw: 2.2 });
      foreArm(g, eL, hands.L, armL);
      ball(g, hands.L[0], hands.L[1], 10.5, '#FBE2C6', { hi: '#FFF6EA', shade: '#E3B992', lw: 2.2 });

      // 머리
      ball(g, 0, HD, HR, '#FCE6D0', { hi: '#FFF7EE', shade: '#E8C4A6', lw: 3 });
      // 앞머리
      g.save();
      const hair = g.createLinearGradient(0, HD - HR, 0, HD + HR * .4);
      hair.addColorStop(0, '#453353'); hair.addColorStop(.62, '#2C2038'); hair.addColorStop(1, '#191220');
      g.fillStyle = hair; g.strokeStyle = 'rgba(16,8,22,.9)'; g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, HD, HR + 1.5, Math.PI * 1.015, Math.PI * 1.985);
      g.lineTo(HR * .90, HD - 8);
      g.quadraticCurveTo(HR * .52, HD - 5, HR * .28, HD - 15);
      g.quadraticCurveTo(0, HD - 7, -HR * .32, HD - 16);
      g.quadraticCurveTo(-HR * .60, HD - 4, -HR * .90, HD - 9);
      g.closePath(); g.fill(); g.stroke();
      // 옆머리
      [-1, 1].forEach(d => {
        g.beginPath();
        g.moveTo(d * (HR - 2), HD - 12);
        g.quadraticCurveTo(d * (HR + 3), HD + 12, d * (HR - 5), HD + 22);
        g.quadraticCurveTo(d * (HR - 13), HD + 4, d * (HR - 8), HD - 10);
        g.closePath(); g.fill(); g.stroke();
      });
      g.globalAlpha = .26; g.strokeStyle = '#CBB8E6'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath(); g.arc(0, HD - 2, HR * .66, -2.55, -1.95); g.stroke();
      g.globalAlpha = 1;
      // 댕기 매듭
      g.fillStyle = LEFT; g.strokeStyle = 'rgba(140,30,70,.6)'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(-HR + 4, HD - 6, 7, 5, -.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
      // 얼굴
      eye(g, -15, HD + 1, 6.4, 0); eye(g, 15, HD + 1, 6.4, 0);
      blush(g, -26, HD + 14, 9, 5.8, '#F0708F'); blush(g, 26, HD + 14, 9, 5.8, '#F0708F');
      smile(g, 0, HD + 13, 7, 6.5, '#8A4A5C', 2.6);

      g.restore();
    }
  };

  /* ══════════════ 3. 동글동글 곰돌이 마스코트 ══════════════ */
  const bear = {
    id: 'bear', no: 3, name: '동글동글 곰돌이 마스코트', short: '곰돌이',
    swatch: ['#B07A52', '#F0E6DA', RIGHT, LEFT],
    draw(g, cx, feetY, s, hands, opt) {
      opt = opt || {};
      const bob = opt.bob || 0;
      const SH = -76 + (opt.shrug || 0), SHX = 42, HD = -124 + (opt.head || 0), HR = 52;
      enter(g, cx, feetY, s, opt);

      shadow(g, BODY.foot, 100, .5);

      // 다리
      const L = legPts(32, 33, 94, 32, 26, bob);
      limb(g, L.R, 40, '', { grad: ['#C9946A', '#8A5A38'] });
      limb(g, L.L, 40, '', { grad: ['#C9946A', '#8A5A38'] });
      limb(g, [[L.R[2][0], 100], [L.R[2][0], 108]], 41, '#A97049', { lw: 4, hi: false });
      limb(g, [[L.L[2][0], 100], [L.L[2][0], 108]], 41, '#A97049', { lw: 4, hi: false });
      [[-1, RIGHT, RIGHT_D], [1, LEFT, LEFT_D]].forEach(([d, c, cd]) => {
        g.save(); g.translate(d * 33, 116);
        g.fillStyle = c; g.strokeStyle = INK; g.lineWidth = 3;
        g.beginPath(); g.ellipse(d * 3, 0, 24, 13.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#FFFDF8';
        g.beginPath(); g.ellipse(d * 1, 7, 22, 6, 0, 0, Math.PI * 2); g.fill();
        g.globalAlpha = .45; g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(d * -3, -5, 8, 3, -.2, 0, Math.PI * 2); g.fill();
        g.restore();
      });

      // 위팔
      const shR = [-SHX + 4, SH + 6], shL = [SHX - 4, SH + 6];
      const eR = elbow(shR, hands.R, 24, opt.elbR), eL = elbow(shL, hands.L, 24, opt.elbL);
      const armR = { up: ['#FFC964', '#F0AE3C'], low: ['#E8A532', '#C4871E'], w1: 29, w2: 26, cuff: RIGHT, cuffAt: .74, lw: 5 };
      const armL = { up: ['#FFC964', '#F0AE3C'], low: ['#E8A532', '#C4871E'], w1: 29, w2: 26, cuff: LEFT, cuffAt: .74, lw: 5 };
      upperArm(g, shR, eR, armR); upperArm(g, shL, eL, armL);

      // 뒤 후드
      g.save();
      g.fillStyle = '#DE9F35'; g.strokeStyle = INK; g.lineWidth = 3.2;
      g.beginPath(); g.ellipse(0, SH + 8, 54, 27, 0, Math.PI, Math.PI * 2); g.fill(); g.stroke();
      g.restore();

      // 몸통
      g.save();
      g.beginPath();
      g.moveTo(-SHX, SH + 8);
      g.bezierCurveTo(-54, -44, -48, -2, -36, 26);
      g.quadraticCurveTo(0, 42, 36, 26);
      g.bezierCurveTo(48, -2, 54, -44, SHX, SH + 8);
      g.quadraticCurveTo(0, SH - 18, -SHX, SH + 8);
      g.closePath();
      const tg = g.createRadialGradient(-14, SH + 40, 4, 0, -20, 90);
      tg.addColorStop(0, '#FFCE72'); tg.addColorStop(.45, '#F0AE3C'); tg.addColorStop(1, '#B87C1C');
      g.fillStyle = tg; g.strokeStyle = INK; g.lineWidth = 3.4; g.fill(); g.stroke();
      // 앞주머니
      g.save();
      g.fillStyle = 'rgba(0,0,0,.10)';
      g.beginPath(); g.moveTo(-26, 6); g.quadraticCurveTo(0, 16, 26, 6); g.lineTo(24, 24);
      g.quadraticCurveTo(0, 32, -24, 24); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(90,60,20,.35)'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-26, 6); g.quadraticCurveTo(0, 16, 26, 6); g.stroke();
      g.restore();
      // 끈
      g.strokeStyle = '#FFFDF8'; g.lineWidth = 3.4;
      [-12, 12].forEach(dx => { g.beginPath(); g.moveTo(dx, SH + 6); g.lineTo(dx * 1.3, SH + 30); g.stroke(); });
      g.fillStyle = '#FFFDF8';
      [-16, 16].forEach(dx => { g.beginPath(); g.arc(dx, SH + 31, 3.6, 0, Math.PI * 2); g.fill(); });
      g.restore();

      // 아래팔 + 손
      foreArm(g, eR, hands.R, armR); mitten(g, hands.R[0], hands.R[1], 13.5, RIGHT, RIGHT_D);
      foreArm(g, eL, hands.L, armL); mitten(g, hands.L[0], hands.L[1], 13.5, LEFT, LEFT_D);

      // 귀
      [[-1, -34], [1, 34]].forEach(([d, dx]) => {
        ball(g, dx, HD - 38, 19, '#B07A52', { hi: '#E6BE97', shade: '#77492C', lw: 3 });
        g.save(); g.fillStyle = '#F8DCC2'; g.globalAlpha = .95;
        g.beginPath(); g.arc(dx, HD - 38, 9.2, 0, Math.PI * 2); g.fill(); g.restore();
      });

      // 머리
      ball(g, 0, HD, HR, '#B07A52', { hi: '#E6BE97', shade: '#77492C', lw: 3.4 });
      g.save(); g.globalAlpha = .28; g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(-17, HD - 23, 13, 7, -.5, 0, Math.PI * 2); g.fill(); g.restore();
      g.save();
      g.fillStyle = '#F8E1CA'; g.strokeStyle = 'rgba(110,70,45,.4)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, HD + 17, 23, 15.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
      g.save(); g.fillStyle = '#33222C';
      g.beginPath(); g.ellipse(0, HD + 9, 8.4, 6.2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath(); g.ellipse(-2.8, HD + 6.4, 2.6, 1.7, -.4, 0, Math.PI * 2); g.fill();
      g.restore();
      g.save(); g.strokeStyle = '#3A2430'; g.lineWidth = 2.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, HD + 15); g.lineTo(0, HD + 19); g.stroke();
      g.beginPath(); g.moveTo(-8, HD + 19); g.quadraticCurveTo(-4, HD + 25, 0, HD + 19);
      g.quadraticCurveTo(4, HD + 25, 8, HD + 19); g.stroke();
      g.restore();
      eye(g, -17, HD - 4, 6.6, 0); eye(g, 17, HD - 4, 6.6, 0);
      blush(g, -33, HD + 17, 10, 6, '#D9705E'); blush(g, 33, HD + 17, 10, 6, '#D9705E');

      g.restore();
    }
  };

  /* ══════════════ 4. 네온 리듬 로봇·요정 ══════════════ */
  const robot = {
    id: 'robot', no: 4, name: '네온 리듬 로봇·요정', short: '네온 로봇',
    swatch: ['#1B1035', RIGHT, LEFT, '#FFE14D'],
    draw(g, cx, feetY, s, hands, opt) {
      opt = opt || {};
      const bob = opt.bob || 0;
      const SH = -94 + (opt.shrug || 0), SHX = 33, HD = -146 + (opt.head || 0), HR = 35;
      enter(g, cx, feetY, s, opt);

      g.save();
      const sg = g.createRadialGradient(0, BODY.foot + 2, 0, 0, BODY.foot + 2, 108);
      sg.addColorStop(0, 'rgba(53,214,255,.40)'); sg.addColorStop(.55, 'rgba(255,61,139,.14)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.beginPath(); g.ellipse(0, BODY.foot + 2, 104, 24, 0, 0, Math.PI * 2); g.fill();
      g.restore();

      function neon(path, color, w, blur) {
        g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = blur || 18;
        g.globalAlpha = .24; g.lineWidth = w + 9; path(); g.stroke();
        g.globalAlpha = 1; g.lineWidth = w; path(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = Math.max(1.2, w * .24);
        g.shadowBlur = 8; path(); g.stroke();
        g.restore();
      }

      // 날개
      g.save();
      [[-1, '#35D6FF'], [1, '#FF3D8B']].forEach(([d, c]) => {
        g.globalAlpha = .42; g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 22;
        g.beginPath();
        g.moveTo(d * 14, -70);
        g.bezierCurveTo(d * 52, -112, d * 71, -80, d * 42, -56);
        g.bezierCurveTo(d * 57, -62, d * 48, -42, d * 14, -70);
        g.fill();
        g.globalAlpha = .75; g.strokeStyle = c; g.lineWidth = 1.8; g.stroke();
      });
      g.restore();

      // 다리
      const L = legPts(10, 26, 68, 29, 18, bob);
      [[L.R, 1], [L.L, -1]].forEach(([pts, d]) => {
        const c = d > 0 ? RIGHT : LEFT;
        neon(() => line(g, [pts[0], pts[1]]), c, 12, 15);
        neon(() => line(g, [pts[1], pts[2]]), c, 10, 15);
        g.save(); g.fillStyle = '#0E0720'; g.strokeStyle = c; g.lineWidth = 2.6;
        g.shadowColor = c; g.shadowBlur = 12;
        g.beginPath(); g.arc(pts[1][0], pts[1][1], 6, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
        g.save(); g.translate(pts[2][0] + d * 2, pts[2][1] - 1);
        g.fillStyle = '#150B2B'; g.strokeStyle = c; g.lineWidth = 2.8; g.shadowColor = c; g.shadowBlur = 18;
        g.beginPath(); g.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = c; g.globalAlpha = .8;
        g.beginPath(); g.ellipse(0, 2.6, 11, 3, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      });

      // 위팔
      const shR = [-SHX + 4, SH + 6], shL = [SHX - 4, SH + 6];
      const eR = elbow(shR, hands.R, 20, opt.elbR), eL = elbow(shL, hands.L, 20, opt.elbL);
      neon(() => line(g, [shR, [eR.x, eR.y]]), RIGHT, 11, 15);
      neon(() => line(g, [shL, [eL.x, eL.y]]), LEFT, 11, 15);

      // 몸통
      g.save();
      g.beginPath();
      g.moveTo(-SHX, SH + 6);
      g.bezierCurveTo(-40, -64, -36, -14, -26, 16);
      g.quadraticCurveTo(0, 26, 26, 16);
      g.bezierCurveTo(36, -14, 40, -64, SHX, SH + 6);
      g.quadraticCurveTo(0, SH - 16, -SHX, SH + 6);
      g.closePath();
      const tg = g.createLinearGradient(0, SH, 0, 20);
      tg.addColorStop(0, '#3B2464'); tg.addColorStop(.5, '#241347'); tg.addColorStop(1, '#150B2C');
      g.fillStyle = tg; g.fill();
      g.strokeStyle = 'rgba(170,140,255,.8)'; g.lineWidth = 2.4; g.shadowColor = '#8B5CFF'; g.shadowBlur = 14; g.stroke();
      g.restore();
      // 코어
      g.save();
      const pg = g.createRadialGradient(0, -52, 1, 0, -52, 19);
      pg.addColorStop(0, 'rgba(255,255,255,.95)'); pg.addColorStop(.3, 'rgba(255,225,77,.88)');
      pg.addColorStop(1, 'rgba(255,225,77,0)');
      g.fillStyle = pg; g.beginPath(); g.arc(0, -52, 18, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFF7CE'; g.shadowColor = '#FFE14D'; g.shadowBlur = 18;
      g.beginPath(); g.arc(0, -52, 5.4, 0, Math.PI * 2); g.fill();
      g.restore();
      g.save();
      [RIGHT, LEFT].forEach((c, i) => {
        g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 10;
        g.beginPath(); g.arc((i ? 1 : -1) * 14, -20, 3, 0, Math.PI * 2); g.fill();
      });
      g.restore();

      // 아래팔 + 손
      function robotFore(el, hand, c) {
        neon(() => line(g, [[el.x, el.y], hand]), c, 9.5, 15);
        g.save(); g.fillStyle = '#0E0720'; g.strokeStyle = c; g.lineWidth = 2.4;
        g.shadowColor = c; g.shadowBlur = 10;
        g.beginPath(); g.arc(el.x, el.y, 5.2, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore();
        g.save(); g.translate(hand[0], hand[1]);
        g.fillStyle = '#0E0720'; g.strokeStyle = c; g.lineWidth = 2.8; g.shadowColor = c; g.shadowBlur = 20;
        g.beginPath(); g.arc(0, 0, 9.5, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#fff'; g.shadowBlur = 16;
        g.beginPath(); g.arc(0, 0, 3.4, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      robotFore(eR, hands.R, RIGHT);
      robotFore(eL, hands.L, LEFT);

      // 헤드셋 + 안테나
      g.save();
      g.strokeStyle = '#A98CFF'; g.lineWidth = 5.5; g.shadowColor = '#8B5CFF'; g.shadowBlur = 14;
      g.beginPath(); g.arc(0, HD - 4, HR + 7, Math.PI * 1.16, Math.PI * 1.84); g.stroke();
      g.strokeStyle = RIGHT; g.lineWidth = 3;
      g.beginPath(); g.moveTo(4, HD - HR - 7); g.quadraticCurveTo(15, HD - HR - 26, 4, HD - HR - 38); g.stroke();
      g.fillStyle = LEFT; g.shadowColor = LEFT; g.shadowBlur = 20;
      g.beginPath(); g.arc(4, HD - HR - 40, 5.5, 0, Math.PI * 2); g.fill();
      g.restore();

      // 머리
      g.save();
      const hg = g.createRadialGradient(-10, HD - 14, 4, 0, HD, HR + 8);
      hg.addColorStop(0, '#4C317F'); hg.addColorStop(.6, '#251445'); hg.addColorStop(1, '#120A26');
      g.fillStyle = hg; g.strokeStyle = '#B49CFF'; g.lineWidth = 2.8; g.shadowColor = '#8B5CFF'; g.shadowBlur = 16;
      g.beginPath();
      if (g.roundRect) g.roundRect(-HR, HD - HR, HR * 2, HR * 2, HR * .46);
      else g.arc(0, HD, HR, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.restore();
      // 바이저
      g.save();
      g.fillStyle = 'rgba(8,4,20,.94)'; g.strokeStyle = 'rgba(53,214,255,.85)'; g.lineWidth = 2.2;
      g.shadowColor = RIGHT; g.shadowBlur = 16;
      g.beginPath();
      if (g.roundRect) g.roundRect(-HR + 4, HD - 13, HR * 2 - 8, 26, 13);
      else g.ellipse(0, HD, HR - 4, 12, 0, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.restore();
      g.save();
      g.strokeStyle = '#9BF5FF'; g.lineWidth = 3; g.lineCap = 'round';
      g.shadowColor = RIGHT; g.shadowBlur = 14;
      [-1, 1].forEach(d => {
        g.beginPath(); g.moveTo(d * 14 - 4.5, HD - 1); g.quadraticCurveTo(d * 14, HD - 8, d * 14 + 4.5, HD - 1); g.stroke();
      });
      g.lineWidth = 2.2; g.globalAlpha = .85;
      g.beginPath(); g.moveTo(-5, HD + 7); g.quadraticCurveTo(0, HD + 11, 5, HD + 7); g.stroke();
      g.restore();
      // 이어패드
      [[-1, RIGHT], [1, LEFT]].forEach(([d, c]) => {
        g.save(); g.fillStyle = '#1B1035'; g.strokeStyle = c; g.lineWidth = 2.8;
        g.shadowColor = c; g.shadowBlur = 14;
        g.beginPath(); g.ellipse(d * (HR + 4), HD + 3, 6.5, 12, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = c; g.globalAlpha = .85;
        g.beginPath(); g.ellipse(d * (HR + 4), HD + 3, 2.6, 6.4, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      });

      g.restore();
    }
  };

  const ORDER = ['rabbit', 'hanbok', 'bear', 'robot'];
  const LIST = { rabbit, hanbok, bear, robot };

  window.CHARACTERS = {
    body: BODY,
    order: ORDER,
    list: LIST,
    /* characters-trendy.js(토끼 옷 색 시안)가 같은 도형 도구를 그대로 쓰도록 공개.
       그림 자체는 바뀌지 않습니다. */
    helpers: {
      INK: INK, RIGHT: RIGHT, LEFT: LEFT, RIGHT_D: RIGHT_D, LEFT_D: LEFT_D, BODY: BODY,
      elbow: elbow, line: line, limb: limb, ball: ball, shadow: shadow,
      eye: eye, blush: blush, smile: smile, enter: enter, legPts: legPts,
      upperArm: upperArm, foreArm: foreArm, mitten: mitten
    },
    /** 게임 기본 캐릭터로 삼고 싶을 때 이 값만 바꾸면 됩니다. */
    defaultId: null,
    draw(id, g, cx, feetY, s, hands, opt) {
      const c = LIST[id];
      if (!c || !g) return false;
      c.draw(g, cx, feetY, s, hands, opt || {});
      return true;
    },
    no(n) { const id = ORDER[n - 1]; return id && LIST[id] ? id : null; }
  };
})();
