/* A standalone, entirely hand-drawn share card for 准点开溜. */
(() => {
  'use strict';

  const C = {
    paper: '#f7f0df', paper2: '#fff9e9', ink: '#234c40', deep: '#183e37',
    green: '#3d8066', green2: '#74a87e', pale: '#dce9d6', mint: '#b9d3bc',
    orange: '#ef9755', yellow: '#f4cd76', pink: '#e7a28b', muted: '#879783',
    line: '#d6d9c3', wood: '#dcb786', woodLight: '#f0d3a4', woodDark: '#ad815c',
  };
  const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif';
  const STAMP = '"STXINGKA", "STKaiti", "KaiTi", ' + FONT;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const rounded = (ctx, x, y, w, h, r) => {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  };
  const line = (ctx, x1, y1, x2, y2, color, width = 2) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  };
  function polygon(ctx, pts, fill, stroke = null, width = 2) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function box(ctx, x, y, w, h, r, fill, stroke = null, width = 2) {
    rounded(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }
  function text(ctx, s, x, y, size, color, options = {}) {
    const {font = FONT, weight = 600, align = 'left', baseline = 'alphabetic', spacing = 0} = options;
    ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (!spacing) ctx.fillText(s, x, y);
    else {
      let width = 0;
      for (const c of [...s]) width += ctx.measureText(c).width + spacing;
      let cur = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
      ctx.textAlign = 'left';
      for (const c of [...s]) { ctx.fillText(c, cur, y); cur += ctx.measureText(c).width + spacing; }
    }
  }
  function circle(ctx, x, y, r, fill, stroke = null, width = 2) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function windowPane(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#cee5d5'); g.addColorStop(.57, '#b8d5d2'); g.addColorStop(1, '#f0dfb8');
    box(ctx, x, y, w, h, 7, g, '#527a69', 4);
    ctx.save(); rounded(ctx, x + 4, y + 4, w - 8, h - 8, 4); ctx.clip();
    polygon(ctx, [[x, y + h * .8], [x + w * .37, y + h * .32], [x + w * .6, y + h * .36], [x + w * .13, y + h]], '#e9efcfb0');
    polygon(ctx, [[x + w * .58, y + h], [x + w * .82, y + h * .55], [x + w, y + h * .48], [x + w, y + h]], '#ead8a588');
    for (let i = 1; i <= 2; i++) line(ctx, x + w * i / 3, y + 1, x + w * i / 3, y + h, '#f8f0d4', 5);
    line(ctx, x + 1, y + h * .68, x + w - 1, y + h * .68, '#f8f0d4', 5);
    ctx.restore();
    box(ctx, x - 4, y + h - 2, w + 8, 10, 4, C.woodLight, C.woodDark, 2);
  }

  function plant(ctx, x, y, scale = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.fillStyle = '#355b4830'; ctx.beginPath(); ctx.ellipse(2, 2, 25, 8, 0, 0, 7); ctx.fill();
    box(ctx, -19, -24, 38, 32, 6, '#d9b58e', '#947756', 3);
    box(ctx, -21, -27, 42, 8, 4, '#f0d6b3', '#947756', 2);
    const leaves = [[-5,-26,-28,-54,-12,-42],[-2,-28,5,-63,9,-37],[3,-25,31,-50,13,-32],[-7,-25,-35,-40,-12,-21],[4,-27,25,-31,11,-19]];
    for (let i = 0; i < leaves.length; i++) {
      const [sx, sy, cx, cy, ex, ey] = leaves[i]; ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.quadraticCurveTo(ex + 8, ey + 15, sx, sy);
      ctx.fillStyle = ['#468367', '#6c9d70', '#3b795f', '#85a675', '#4b8b6e'][i]; ctx.fill();
      ctx.strokeStyle = '#285a46'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }

  function desk(ctx, x, y, w, angle = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = '#48594725'; ctx.beginPath(); ctx.ellipse(4, 45, w * .55, 17, 0, 0, 7); ctx.fill();
    box(ctx, -w / 2 + 12, 8, 13, 45, 3, '#9b7653', '#705c43', 2);
    box(ctx, w / 2 - 25, 8, 13, 45, 3, '#9b7653', '#705c43', 2);
    polygon(ctx, [[-w / 2, 2], [-w / 2 + 15, -10], [w / 2 + 13, -10], [w / 2, 2]], C.woodDark, '#775c42', 3);
    polygon(ctx, [[-w / 2, -11], [w / 2, -11], [w / 2 + 13, -2], [-w / 2 + 13, -2]], '#fff0d0', '#986f4d', 3);
    polygon(ctx, [[-w / 2 + 6, -12], [w / 2 - 10, -12], [w / 2 + 7, -4], [-w / 2 + 24, -4]], C.woodLight);
    box(ctx, -24, -43, 50, 30, 4, '#345b54', '#203f39', 3);
    box(ctx, -19, -39, 40, 21, 2, '#a7d0c1');
    line(ctx, -13, -33, 11, -33, '#f3e4b8', 2); line(ctx, -13, -28, 5, -28, '#f3e4b8', 2);
    box(ctx, -36, -2, 39, 5, 2, '#a8ab91');
    box(ctx, w * .28, -9, 15, 19, 5, '#f0eee0', '#817660', 2);
    circle(ctx, w * .28 + 17, -1, 5, '#f0eee0', '#817660', 2);
    ctx.restore();
  }

  function character(ctx, x, y, {role = 0, boss = false, angle = -0.13, running = true, hide = false} = {}) {
    const palette = ['#e9a34e', '#6eaba0', '#dc95a5'];
    const coat = boss ? '#d96f52' : palette[clamp(+role || 0, 0, 2)];
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Ground shadow, with a long cartoon sprint trail.
    ctx.fillStyle = '#28524429'; ctx.beginPath(); ctx.ellipse(1, 55, boss ? 31 : 35, 10, 0, 0, 7); ctx.fill();
    if (running && !hide && !boss) {
      for (let i = 0; i < 4; i++) {
        const yy = 21 + i * 12; line(ctx, -48 - i * 8, yy, -30 - i * 4, yy - 2, i < 2 ? '#eea358' : '#8ba88a', 4 - i * .35);
      }
    }
    if (running && !hide) {
      // Broad palms and heroic diagonal strides.
      line(ctx, -8, 25, -26, 35, '#244d42', 11);
      line(ctx, -26, 35, -39, 23, '#244d42', 10);
      circle(ctx, -40, 22, 7, '#ffd2a3', '#244d42', 3);
      line(ctx, 9, 24, 20, 8, '#244d42', 11);
      line(ctx, 20, 8, 32, 2, '#244d42', 10);
      circle(ctx, 34, 1, 7, '#ffd2a3', '#244d42', 3);
      line(ctx, -6, 48, -22, 65, '#264d42', 13);
      line(ctx, -22, 65, -44, 60, '#264d42', 12);
      line(ctx, 7, 48, 23, 61, '#264d42', 13);
      line(ctx, 23, 61, 43, 53, '#264d42', 12);
      line(ctx, -52, 61, -39, 59, '#f6edda', 9);
      line(ctx, 35, 54, 48, 51, '#f6edda', 9);
    } else {
      line(ctx, -14, 36, -14, 56, '#294d42', 12); line(ctx, 14, 36, 14, 56, '#294d42', 12);
      line(ctx, -22, 58, -8, 58, '#f6edda', 9); line(ctx, 8, 58, 22, 58, '#f6edda', 9);
      line(ctx, -20, 5, -31, 26, '#294d42', 10); circle(ctx, -33, 27, 6, '#ffd2a3', '#244d42', 2);
      line(ctx, 20, 5, 31, 25, '#294d42', 10); circle(ctx, 33, 27, 6, '#ffd2a3', '#244d42', 2);
    }
    // Shirt, collar, lanyard, and the outline give the sprites a little print-like depth.
    box(ctx, -23, -4, 46, 54, 15, coat, '#244d42', 4);
    polygon(ctx, [[-10,-3],[0,5],[10,-3],[7,12],[0,16],[-7,12]], '#fff1d5', '#31594a', 2);
    line(ctx, 2, 10, 7, 36, '#f4d97f', 3);
    circle(ctx, 7, 37, 4, '#f4d97f', '#855f42', 2);
    // Ears, face, hair and cap/ears.
    circle(ctx, -24, -28, 7, '#f3bd91', '#294d42', 3); circle(ctx, 24, -28, 7, '#f3bd91', '#294d42', 3);
    circle(ctx, 0, -31, 27, '#ffd2a3', '#244d42', 4);
    ctx.beginPath(); ctx.moveTo(-24,-39); ctx.quadraticCurveTo(-24,-67,2,-61); ctx.quadraticCurveTo(26,-63,27,-36); ctx.quadraticCurveTo(13,-48,-1,-42); ctx.quadraticCurveTo(-13,-35,-24,-39); ctx.fillStyle='#4d4737'; ctx.fill(); ctx.strokeStyle='#244d42'; ctx.lineWidth=3; ctx.stroke();
    if (!boss && role === 0) {
      box(ctx, -27, -57, 52, 13, 7, '#3d8b70', '#244d42', 3);
      polygon(ctx, [[-22,-57],[2,-68],[27,-56],[22,-48],[-19,-49]], '#438b70', '#244d42', 3);
      line(ctx, -10, -60, 7, -63, '#f4d28b', 3);
    } else if (!boss && role === 1) {
      ctx.beginPath(); ctx.ellipse(0, -39, 29, 20, 0, Math.PI, 2 * Math.PI); ctx.strokeStyle = '#4a7970'; ctx.lineWidth = 5; ctx.stroke();
      box(ctx, -34, -40, 8, 17, 4, '#58867b', '#244d42', 2); box(ctx, 26, -40, 8, 17, 4, '#58867b', '#244d42', 2);
    } else if (!boss && role === 2) {
      polygon(ctx, [[-21,-52],[-20,-75],[-3,-61],[-6,-49]], '#d995a5', '#244d42', 3);
      polygon(ctx, [[9,-53],[20,-76],[27,-55],[20,-47]], '#d995a5', '#244d42', 3);
      polygon(ctx, [[-16,-63],[-17,-70],[-8,-63]], '#f1bac0'); polygon(ctx, [[17,-63],[20,-69],[22,-58]], '#f1bac0');
    } else if (boss) {
      polygon(ctx, [[-28,-54],[0,-66],[28,-55],[22,-49],[-22,-49]], '#f0e4c6', '#244d42', 3);
      box(ctx, -5, -62, 10, 8, 2, '#ef9561');
      ctx.beginPath(); ctx.arc(-5, -31, 11, Math.PI * 1.1, Math.PI * 1.93); ctx.strokeStyle='#464c43'; ctx.lineWidth=3; ctx.stroke();
      ctx.beginPath(); ctx.arc(5, -31, 11, Math.PI * 1.07, Math.PI * 1.9); ctx.strokeStyle='#464c43'; ctx.lineWidth=3; ctx.stroke();
      line(ctx, -1, -31, 1, -31, '#464c43', 3);
    }
    circle(ctx, -10, -28, 2.8, '#264239'); circle(ctx, 10, -28, 2.8, '#264239');
    if (boss) {
      ctx.beginPath(); ctx.moveTo(-6,-17); ctx.quadraticCurveTo(0,-12,7,-18); ctx.strokeStyle='#ad5949'; ctx.lineWidth=2.5; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-5,-17); ctx.quadraticCurveTo(0,-11,8,-17); ctx.strokeStyle='#b97058'; ctx.lineWidth=2.5; ctx.stroke();
      circle(ctx, -16, -19, 4, '#eea18b6b'); circle(ctx, 17, -19, 4, '#eea18b6b');
    }
    if (!boss) {
      // A little over-the-shoulder laptop bag.
      box(ctx, -23, 5, 15, 30, 5, '#3e7561', '#244d42', 3);
      line(ctx, -21, 11, -7, 4, '#f0d08a', 2);
    }
    if (hide) {
      circle(ctx, 39, -44, 13, '#fff2ce', '#d99b5a', 2);
      text(ctx, '嘘', 39, -40, 13, '#ad7548', {weight: 800, align: 'center'});
    }
    ctx.restore();
  }

  function drawForm(ctx, x, y, angle = 0, label = '签') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.fillStyle = '#4b5b3c30'; ctx.beginPath(); ctx.ellipse(4, 26, 27, 8, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.shadowColor = '#ffd377'; ctx.shadowBlur = 26;
    circle(ctx, 0, 0, 32, '#ffd98218'); ctx.restore();
    box(ctx, -19, -27, 39, 53, 4, '#fff7df', '#776948', 3);
    box(ctx, -13, -20, 26, 7, 2, '#f09a61');
    line(ctx, -12, -5, 11, -5, '#87967c', 2); line(ctx, -12, 2, 11, 2, '#87967c', 2); line(ctx, -12, 9, 5, 9, '#87967c', 2);
    ctx.beginPath(); ctx.arc(7, 15, 7, .2, Math.PI * 1.8); ctx.strokeStyle = '#dc8560'; ctx.lineWidth = 2.5; ctx.stroke();
    circle(ctx, 25, -24, 10, '#f1c26f', '#9d7445', 2); text(ctx, label, 25, -20, 11, '#745536', {weight: 850, align: 'center'});
    ctx.restore();
  }

  function drawScene(ctx, data) {
    const {win, role = 0, stamps = 0, reason = ''} = data;
    box(ctx, 32, 238, 896, 482, 25, '#38675a', '#1e473d', 5);
    ctx.save(); rounded(ctx, 38, 244, 884, 470, 19); ctx.clip();
    // Honey-coloured sunset through the windows.
    const bg = ctx.createLinearGradient(0, 240, 0, 690); bg.addColorStop(0, '#dae7cf'); bg.addColorStop(.47, '#c8d9be'); bg.addColorStop(1, '#9db899');
    ctx.fillStyle = bg; ctx.fillRect(38, 244, 884, 470);
    windowPane(ctx, 80, 273, 177, 119); windowPane(ctx, 273, 273, 177, 119); windowPane(ctx, 466, 273, 177, 119);
    windowPane(ctx, 659, 273, 171, 119);
    // Late-sun glow and its broad pools of light on the floor.
    const glow = ctx.createRadialGradient(767, 372, 3, 767, 372, 288); glow.addColorStop(0, '#ffe9b780'); glow.addColorStop(1, '#ffe9b700'); ctx.fillStyle = glow; ctx.fillRect(470, 250, 450, 440);
    polygon(ctx, [[110,390],[390,390],[680,710],[330,710]], '#fff5d62b');
    polygon(ctx, [[540,390],[700,390],[903,590],[903,710],[795,710]], '#fff1ca2b');
    // Carpet tile lines converge towards the far windows.
    polygon(ctx, [[39,391],[921,391],[921,722],[39,722]], '#b7ccac');
    polygon(ctx, [[40,395],[920,395],[920,719],[40,719]], '#c9d6b8');
    ctx.save(); ctx.globalAlpha = .43; ctx.strokeStyle = '#eff0d8'; ctx.lineWidth = 2;
    for (let i = -8; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(480 + i * 33, 395); ctx.lineTo(480 + i * 91, 719); ctx.stroke(); }
    for (let j = 0; j <= 5; j++) { const y = 396 + j * j * 10; line(ctx, 40, y, 920, y, '#eff0d8', 2); }
    ctx.restore();
    // Framed wall, signage, and elevator waiting to be unlocked.
    box(ctx, 838, 399, 67, 164, 8, '#375c50', '#26483f', 4); box(ctx, 846, 408, 51, 145, 4, '#8da894', '#e6e7cb', 3);
    box(ctx, 854, 414, 35, 131, 3, '#a7b9a8'); line(ctx, 871, 416, 871, 544, '#f0e3c5', 3);
    box(ctx, 857, 439, 26, 5, 2, '#f6d57f');
    box(ctx, 847, 371, 49, 22, 4, '#fff3d4', '#60806a', 2); text(ctx, '电梯', 871, 387, 13, '#4d765d', {weight: 800, align: 'center'});
    box(ctx, 822, 417, 9, 26, 3, '#e4cf9d', '#705c43', 2); circle(ctx, 826, 423, 2.5, '#ea9c59'); circle(ctx, 826, 435, 2.5, '#8eba89');
    // Busy work stations set a clear route through the room.
    desk(ctx, 176, 443, 174, -.04); desk(ctx, 466, 423, 177, .015); desk(ctx, 742, 452, 174, -.035);
    desk(ctx, 305, 554, 183, .035); desk(ctx, 641, 565, 192, -.025);
    plant(ctx, 74, 558, .86); plant(ctx, 860, 597, .85); plant(ctx, 529, 379, .58);
    // Chairs and harmless details in the foreground.
    for (const [x, y, color] of [[170,498,'#65958a'],[464,480,'#d3926d'],[740,511,'#568c80'],[302,607,'#629187'],[646,618,'#d09470']]) {
      ctx.save(); ctx.translate(x, y); ctx.fillStyle='#294b4140'; ctx.beginPath(); ctx.ellipse(0,8,20,9,0,0,7); ctx.fill();
      box(ctx,-21,-13,42,10,4,color,'#345c50',3); box(ctx,-16,-32,32,21,7,color,'#345c50',3);
      line(ctx,0,-3,0,12,'#465f53',3); line(ctx,-14,15,14,15,'#465f53',3); line(ctx,-12,13,-16,19,'#465f53',2); line(ctx,12,13,16,19,'#465f53',2);
      ctx.restore();
    }
    // Suspended directional chevrons and light motion ribbons.
    ctx.save(); ctx.globalAlpha = .48;
    for (let i = 0; i < 4; i++) {
      const x = 463 + i * 62, y = 650 - i * 15;
      polygon(ctx, [[x,y-5],[x+16,y],[x,y+5]], '#f9e2a4');
    }
    ctx.restore();
    // A phone call and one last floating approval form make the workplace story legible.
    drawForm(ctx, 781, 609, -.16, '✓');
    if (stamps < 3 && !win) drawForm(ctx, 687, 385, .12, '签');
    // Tiny speech balloon.
    if (!win && reason === 'caught') {
      ctx.save(); ctx.translate(674, 478); box(ctx, -82, -40, 145, 37, 12, '#fff4dc', '#866c4b', 2.5);
      polygon(ctx, [[-45,-4],[-29,-4],[-39,8]], '#fff4dc', '#866c4b', 2);
      text(ctx, '开个会，就五分钟。', -9, -16, 12, '#a5654f', {weight: 750, align: 'center'}); ctx.restore();
    }
    // Broad curved tracks and warm dust kick on a clean escape.
    if (win) {
      ctx.save(); ctx.setLineDash([7, 8]); ctx.globalAlpha = .45; ctx.lineWidth = 3; ctx.strokeStyle = '#f8e2a4';
      ctx.beginPath(); ctx.moveTo(145,628); ctx.bezierCurveTo(350,613,596,647,824,494); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      circle(ctx, 743, 495, 12, '#f5cd78', '#ab8152', 2); text(ctx, '17:59', 743, 499, 7, '#77583a', {weight: 850, align: 'center'});
    }
    // The leaping employee leads each composition.
    character(ctx, win ? 482 : 469, win ? 583 : 583, {role, angle: win ? -.1 : -.23, running: true});
    character(ctx, win ? 635 : 630, win ? 454 : 462, {boss: true, angle: win ? .1 : -.05, running: !win});
    if (win) {
      // Signed papers fly behind a happy escape.
      drawForm(ctx, 361, 518, -.34, '✓'); drawForm(ctx, 555, 486, .27, '✓');
      circle(ctx, 578, 516, 3, '#f7d982'); circle(ctx, 584, 487, 3, '#f3a56e'); circle(ctx, 378, 576, 3, '#f3a56e');
      ctx.save(); ctx.translate(746, 482); ctx.rotate(.1); box(ctx, -22, -17, 45, 35, 8, '#fff4d8', '#876d4a', 2); text(ctx, '17:59', 0, 3, 10, '#48765b', {weight: 900, align:'center'}); ctx.restore();
    } else {
      // A little urgency halo without frightening or harsh visual effects.
      ctx.save(); ctx.globalAlpha = .37; ctx.setLineDash([4,7]); ctx.strokeStyle = '#dc805b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(631, 451, 52, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    ctx.restore();
    // Caption rail integrated into the picture.
    box(ctx, 58, 678, 844, 31, 9, '#fff7e4dd', '#edf0d7', 1.5);
    circle(ctx, 77, 693, 4, win ? '#79a576' : '#e89460');
    text(ctx, win ? '电梯门开了。下班真的值得奔跑。' : reason === 'caught' ? '老板又递来需求了。明天，我要走得更快。' : '签字到手，只差最后一段路。明天再接再厉。', 95, 698, 12, '#55765c', {weight: 650});
  }

  function makeTicket(input = {}) {
    const d = {
      win: Boolean(input.win), rank: String(input.rank || (input.win ? 'S' : 'C')).slice(0, 4),
      role: clamp(Number(input.role) || 0, 0, 2), name: String(input.name || ['阿准', '椅神', '摸鱼喵'][clamp(Number(input.role) || 0,0,2)]).slice(0,12),
      level: clamp(Number(input.level) || 0, 0, 2), stage: String(input.stage || `第 ${clamp(Number(input.level) || 0,0,2)+1} 关`).slice(0,20),
      hits: Math.max(0, Math.floor(Number(input.hits) || 0)), elapsed: Math.max(0, Number(input.elapsed) || 0),
      time: Math.max(0, Number(input.time) || 0), distance: Math.max(0, Math.floor(Number(input.distance) || 0)),
      stamps: clamp(Math.floor(Number(input.stamps) || 0), 0, 3), reason: String(input.reason || ''),
      title: String(input.title || (input.win ? '下班特种兵' : '明天再溜')).slice(0, 22),
      quote: String(input.quote || (input.win ? '今日份自由，已准时签收。' : '下班这件事，明天继续认真。')).slice(0, 36),
    };
    const canvas = document.createElement('canvas'); canvas.width = 960; canvas.height = 1240;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('无法创建战报画布');
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, 960, 1240);
    // Paper fibres and quiet corner decorations.
    ctx.save(); ctx.globalAlpha = .12; ctx.fillStyle = '#78866b';
    for (let i=0;i<190;i++) { const x=(i*193+37)%960, y=(i*271+91)%1240; ctx.fillRect(x,y,(i%3)+1,1); }
    ctx.restore();
    circle(ctx, 905, 104, 51, '#ef9a5c1b'); circle(ctx, 48, 1124, 42, '#59886312');
    // Header: warm screen-print brand mark, chapter marker, folio number.
    box(ctx, 43, 36, 39, 39, 12, C.green, C.deep, 2);
    ctx.save(); ctx.translate(62,55); ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 2.8; ctx.lineCap='round';
    line(ctx,-6,3,-2,-5,'#fff1d0',3); line(ctx,-2,-5,5,-10,'#fff1d0',3); line(ctx,-3,-3,-9,-3,'#fff1d0',2.5);
    line(ctx,-2,1,-8,9,'#fff1d0',2.5); line(ctx,-8,9,-12,9,'#fff1d0',2.5); line(ctx,-1,1,5,8,'#fff1d0',2.5); line(ctx,5,8,10,7,'#fff1d0',2.5);
    circle(ctx,5,-14,3,'#f4c970'); ctx.restore();
    text(ctx,'下班行动组',95,52,17,C.deep,{weight:850});
    text(ctx,'THE CLOCK-OUT CLUB',95,68,8,C.muted,{weight:600,spacing:1.45});
    box(ctx, 720, 43, 193, 29, 14, '#e7ecd9', '#d6dfca', 1.3);
    text(ctx, `${String(d.level+1).padStart(2,'0')}  /  ${d.stage}`, 816, 62, 11, '#65836b', {weight:750,align:'center'});
    line(ctx,44,94,916,94,'#d9ddc8',1.3);

    // The title is bespoke for this outcome. A small curved orange stroke acts as underline.
    text(ctx,'准点',48,171,71,C.deep,{font:STAMP,weight:850,spacing:1});
    text(ctx,'开溜',204,171,71,C.orange,{font:STAMP,weight:850,spacing:1});
    text(ctx,'!',344,171,73,C.yellow,{font:'Georgia, serif',weight:900});
    ctx.beginPath(); ctx.moveTo(48,187); ctx.quadraticCurveTo(151,198,275,185); ctx.strokeStyle='#dfa35e'; ctx.lineWidth=4; ctx.lineCap='round'; ctx.stroke();
    text(ctx,d.win?'准时下班，才是今日最佳战绩':'离下班，只差那么一点点',49,218,16,'#718771',{weight:600});
    // Prominent, individually composed grade seal.
    ctx.save(); ctx.translate(841,168); ctx.rotate(.12);
    circle(ctx,0,0,52,'#fff6e0','#d7975e',2.4); circle(ctx,0,0,45,'#fff6e0','#d7975e',1.5);
    ctx.setLineDash([2,4]); ctx.beginPath(); ctx.arc(0,0,37,0,Math.PI*2);ctx.strokeStyle='#d8a878';ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([]);
    text(ctx,d.rank,0,13,d.rank.length>2?27:42,d.win?'#c48248':'#bb815c',{font:'Georgia, serif',weight:900,align:'center'});
    text(ctx,d.win?'准点章':'鉴定章',0,-21,9,'#9b8261',{weight:750,align:'center',spacing:.4});ctx.restore();

    drawScene(ctx,d);

    // Job title and an actionable result strip follow the illustration.
    const rankNames = d.win ? {S:'摸鱼大师',A:'下班特种兵',B:'有惊无险',C:'全身而退'} : {S:'加班免疫体质',A:'临门一脚',B:'下次更灵活',C:'办公室幸存者'};
    const label = d.title || rankNames[d.rank] || rankNames.C;
    text(ctx,'今日鉴定',50,754,10,C.muted,{weight:750,spacing:1.6});
    text(ctx,label,50,798,31,C.deep,{font:STAMP,weight:850});
    text(ctx,`${d.name}  ·  ${d.stage}`,51,821,11,'#8c967f',{weight:600});
    // Medal-style outcome mark.
    box(ctx,708,762,197,50,15,d.win?'#e5ecd9':'#f2e5d2',d.win?'#bdcda9':'#e2c6a7',1.4);
    circle(ctx,733,787,12,d.win?'#77a779':'#dc9666');
    if (d.win) { ctx.strokeStyle='#fff8e6';ctx.lineWidth=2.4;ctx.beginPath();ctx.moveTo(727,787);ctx.lineTo(732,792);ctx.lineTo(740,782);ctx.stroke(); }
    else { text(ctx,'↗',733,791,15,'#fff8e6',{weight:900,align:'center'}); }
    text(ctx,d.win?'签收自由 · 按时下班':'人生经验 · 明日继续',755,792,12,d.win?'#5c805e':'#9c7756',{weight:750});

    // Quiet perforation gives the figures an archival, collectible ticket feel.
    ctx.save(); ctx.setLineDash([3,5]); line(ctx,50,852,910,852,'#d9ddc8',1.2); ctx.setLineDash([]); ctx.restore();
    const cells=[
      {x:53,w:193,label:'签字收集',value:`${d.stamps} / 3`},
      {x:273,w:193,label:'临时需求',value:`${d.hits} 次`},
      {x:493,w:193,label:d.win?'提前下班':'坚持时间',value:d.win?`${d.time.toFixed(1)} 秒`:`${d.elapsed.toFixed(1)} 秒`},
      {x:713,w:193,label:'逃生路程',value:`${d.distance} 米`},
    ];
    for (const m of cells) {
      box(ctx,m.x,872,m.w,83,12,C.paper2,'#e7e3d0',1.2);
      text(ctx,m.label,m.x+16,896,10,'#96a08a',{weight:650});
      text(ctx,m.value,m.x+16,934,21,C.green,{weight:850});
      circle(ctx,m.x+m.w-22,892,3.1,C.orange);
    }
    // Natural Chinese line break keeps a submitted quotation readable at thumbnail size.
    box(ctx,50,978,860,142,16,'#e9efdf','#d4dfca',1.4);
    box(ctx,68,997,34,30,9,C.green,null);
    text(ctx,'“',85,1023,28,'#fff2d0',{font:'Georgia, serif',weight:700,align:'center'});
    text(ctx,d.quote,119,1018,17,'#375e4d',{font:STAMP,weight:750});
    text(ctx,d.win?'今日的自由，得之不易。明天继续。':d.reason==='caught'?'老板：再留一下。你：我刚打卡了。':'签字收到了，可惜电梯跑得比我快。',119,1050,11,'#83927a',{weight:550});
    // Progress dots turn defeat into a clear, gentle challenge.
    text(ctx,'',120,0,1,C.ink);
    for (let i=0;i<3;i++) {
      const x=120+i*18; circle(ctx,x,1084,5.1,i<d.stamps?(d.win?'#679473':'#e5a166'):'#d1d7c3');
    }
    text(ctx,d.win?'今天没收到一张好评卡。真是太好了。':'三张签字都在原位。下次争取一次收齐。',182,1088,9,'#84917b',{weight:600});
    line(ctx,50,1150,910,1150,'#d7ddca',1.2);
    text(ctx,'GOOD WORK. GREAT EVENING.',51,1175,8,'#899681',{weight:650,spacing:1.6});
    text(ctx,`STAFF  ${d.name}   /   FILE  ${String(d.level+1).padStart(2,'0')}-${d.stamps}${d.win?'✓':'·'}`,909,1175,8,'#899681',{weight:650,align:'right',spacing:.35});
    text(ctx,'把这一局，分享给也不想加班的朋友。',480,1204,11,'#b09b79',{font:STAMP,weight:650,align:'center'});
    return canvas;
  }

  window.makeTicket = makeTicket;
})();
