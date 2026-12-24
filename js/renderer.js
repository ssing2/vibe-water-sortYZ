// =============================================================
// 渲染模块：负责所有 Canvas 2D 绘制逻辑（动画增强版）
// =============================================================

class Renderer {
  /**
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D 上下文
   * @param {object} design - 设计 tokens (DESIGN)
   * @param {object} colorMap - 颜色映射表 (COLOR_MAP)
   */
  constructor(ctx, design, colorMap) {
    this.ctx = ctx;
    this.DESIGN = design;
    this.COLOR_MAP = colorMap;

    // 背景浮动气泡粒子
    this.bubbles = [];
    this._initBubbles();

    // 胜利粒子
    this.winParticles = [];
    this.winParticlesInited = false;
  }

  // ================================================================
  // 初始化背景气泡
  // ================================================================
  _initBubbles() {
    const D = this.DESIGN;
    for (let i = 0; i < D.bubbleCount; i++) {
      this.bubbles.push({
        x: Math.random() * 500,
        y: Math.random() * 900,
        r: D.bubbleMinR + Math.random() * (D.bubbleMaxR - D.bubbleMinR),
        speed: D.bubbleSpeed * (0.5 + Math.random()),
        alpha: 0.05 + Math.random() * 0.12,
        wobble: Math.random() * Math.PI * 2, // 左右漂移相位
      });
    }
  }

  // ================================================================
  // 渐变背景 + 浮动气泡
  // ================================================================
  drawBackground(cw, ch) {
    const ctx = this.ctx, D = this.DESIGN;
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, D.bgGradientTop);
    grad.addColorStop(0.55, D.bgGradientMid);
    grad.addColorStop(1, D.bgGradientBot);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, cw, ch);

    // 柔和的环境光晕与底部波纹装饰
    const glow = ctx.createRadialGradient(cw * 0.5, ch * 0.36, 8, cw * 0.5, ch * 0.36, cw * 0.72);
    glow.addColorStop(0, 'rgba(255,255,255,0.52)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.globalAlpha = 0.20;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const y = ch - 82 + i * 15;
      ctx.moveTo(0, y);
      for (let x = 0; x <= cw; x += 12) {
        ctx.lineTo(x, y + Math.sin(x * 0.018 + Date.now() * 0.0005 + i) * 5);
      }
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();

    const now = Date.now();
    this.bubbles.forEach(b => {
      b.y -= b.speed;
      b.wobble += 0.008;
      if (b.y + b.r < 0) { b.y = ch + b.r; b.x = Math.random() * cw; }
      const x = b.x + Math.sin(b.wobble) * 9;
      ctx.beginPath(); ctx.arc(x, b.y, b.r * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 1; ctx.stroke();
    });
  }

    // ================================================================
  // 品牌首页：轻量入口，适配微信小游戏安全区域
  // ================================================================
  drawHome(cw, ch, currentLevel, totalLevels, hasProgress) {
    const ctx = this.ctx;
    const buttons = [];
    const cardW = cw - 48;
    const cardX = 24;
    const cardY = Math.max(150, ch * 0.25);
    const cardH = Math.min(300, ch * 0.42);

    // 柔和装饰光晕
    ctx.save();
    const glow = ctx.createRadialGradient(cw / 2, cardY + 72, 8, cw / 2, cardY + 72, cw * 0.58);
    glow.addColorStop(0, 'rgba(255,255,255,0.72)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();

    // 品牌主卡片
    this.drawRoundRect(cardX, cardY, cardW, cardH, 30);
    const panel = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    panel.addColorStop(0, 'rgba(255,255,255,0.88)');
    panel.addColorStop(1, 'rgba(245,252,246,0.72)');
    ctx.fillStyle = panel;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 标题与副标题
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#24443D';
    ctx.font = 'bold 25px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('倒水瓶挑战大师', cw / 2, cardY + 54);
    ctx.fillStyle = '#66877D';
    ctx.font = '12px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('SORT  •  RELAX  •  ENJOY', cw / 2, cardY + 84);

    // 装饰性彩色水瓶示意
    const bottleY = cardY + 116;
    const bottleW = 31, bottleH = 104, gap = 18;
    const startX = cw / 2 - (bottleW * 3 + gap * 2) / 2;
    const palette = ['#F36B70', '#4E9BE8', '#53C58B'];
    for (let i = 0; i < 3; i++) {
      const bx = startX + i * (bottleW + gap);
      this.drawRoundRect(bx, bottleY, bottleW, bottleH, 8);
      ctx.save();
      this.drawRoundRect(bx + 3, bottleY + 3, bottleW - 6, bottleH - 6, 6);
      ctx.clip();
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = palette[(i + j) % palette.length];
        ctx.fillRect(bx + 3, bottleY + bottleH - 6 - (j + 1) * 31, bottleW - 6, 31);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx + 5, bottleY + 10);
      ctx.lineTo(bx + 5, bottleY + bottleH - 18);
      ctx.stroke();
    }

    // 进度信息
    ctx.fillStyle = '#66877D';
    ctx.font = '13px -apple-system, PingFang SC, sans-serif';
    ctx.fillText(hasProgress ? '进度已保存，欢迎回来！' : '准备好整理缤纷色彩了吗？', cw / 2, cardY + cardH - 38);

    // 开始按钮
    const btnW = Math.min(230, cw - 88);
    const btnH = 54;
    const btnX = (cw - btnW) / 2;
    const btnY = cardY + cardH + 26;
    buttons.push({ id: 'startGame', x: btnX, y: btnY, w: btnW, h: btnH });
    this.drawRoundRect(btnX, btnY, btnW, btnH, 27);
    const buttonGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
    buttonGrad.addColorStop(0, '#65D5AD');
    buttonGrad.addColorStop(1, '#32B987');
    ctx.fillStyle = buttonGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 17px -apple-system, PingFang SC, sans-serif';
    ctx.fillText(hasProgress ? '继续挑战  →' : '开始挑战  →', cw / 2, btnY + btnH / 2);

    ctx.fillStyle = '#66877D';
    ctx.font = '12px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('当前第 ' + (currentLevel + 1) + ' / ' + totalLevels + ' 关', cw / 2, btnY + btnH + 30);
    return buttons;
  }

  // ================================================================
  // 顶部信息栏（标题、关卡、步数）—— 加入图标和装饰
  // ================================================================
  drawHeader(cw, currentLevel, moves) {
    const ctx = this.ctx, D = this.DESIGN;
    const x = 18, y = 30, w = cw - 36, h = 76;
    ctx.save();
    ctx.shadowColor = 'rgba(48,116,91,0.12)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
    this.drawRoundRect(x, y, w, h, 24);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#FFFDF7'); g.addColorStop(1, '#F3F8E9');
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
    this.drawRoundRect(x, y, w, h, 24);
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillStyle = '#24443D';
    ctx.font = 'bold 17px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('倒水瓶挑战大师', x + 18, y + 25);
    ctx.fillStyle = '#6D8B80'; ctx.font = '12px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('SORT • RELAX • ENJOY', x + 19, y + 48);

    // 关卡信息放入第二行，避开微信右上角系统胶囊区域
    const statY = y + h + 15;
    this.drawRoundRect(x + 5, statY, w - 10, 38, 19);
    ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#24775D'; ctx.font = 'bold 13px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'left'; ctx.fillText('第 ' + (currentLevel + 1) + ' 关', x + 22, statY + 19);
    ctx.fillStyle = '#66877D'; ctx.font = '12px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'right'; ctx.fillText('本关步数', x + w - 66, statY + 19);
    ctx.fillStyle = '#24775D'; ctx.font = 'bold 16px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'right'; ctx.fillText(String(moves), x + w - 22, statY + 19);
  }

    // ================================================================
  // 绘制水滴图标
  // ================================================================
  _drawWaterDrop(cx, cy, size) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#22D3EE';
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size);
    ctx.bezierCurveTo(cx - size * 0.8, cy, cx - size * 0.8, cy + size * 0.6, cx, cy + size * 0.8);
    ctx.bezierCurveTo(cx + size * 0.8, cy + size * 0.6, cx + size * 0.8, cy, cx, cy - size);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // ================================================================
  // 绘制所有杯子（增强版：波浪、发光、玻璃质感）
  // ================================================================
  drawTubes(tubes, layouts, selectedTube, selectAnimProgress, pourAnim, capacity) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const now = Date.now();
    const cap = capacity || 4;  // 每杯容量

    layouts.forEach(layout => {
      const tube = tubes[layout.index];
      const isSelected = layout.index === selectedTube;
      const scale = layout.scale;

      // 平滑选中动画 (0~1)
      const selP = isSelected ? (selectAnimProgress || 1) : 0;
      const easedP = selP < 1 ? this._easeOutBack(selP) : 1;
      const lift = easedP * D.selectLift * scale;
      const tx = layout.x;
      const ty = layout.y - lift;
      const tw = layout.width;
      const th = layout.height;

      const wall = D.tubeWall * scale;
      const radius = D.tubeRadius * scale;
      const inset = D.waterInset * scale;

      // 判断是否完成（cap个同色）
      const isCompleted = tube.length === cap && tube.every(c => c === tube[0]);

      // —— 完成杯子发光效果 ——
      if (isCompleted) {
        ctx.save();
        ctx.shadowColor = D.completedGlowColor;
        ctx.shadowBlur = D.completedGlowBlur * scale;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx, ty + th - radius);
        ctx.arcTo(tx, ty + th, tx + radius, ty + th, radius);
        ctx.lineTo(tx + tw - radius, ty + th);
        ctx.arcTo(tx + tw, ty + th, tx + tw, ty + th - radius, radius);
        ctx.lineTo(tx + tw, ty);
        ctx.strokeStyle = 'rgba(255,211,105,0.4)';
        ctx.lineWidth = wall;
        ctx.stroke();
        ctx.restore();
      }

      // —— 选中指示箭头（带呼吸脉动）——
      if (isSelected) {
        const pulse = 0.8 + 0.2 * Math.sin(now * 0.006);
        const arrowSize = 8 * scale * pulse;
        ctx.fillStyle = '#24775D';
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now * 0.004);
        ctx.beginPath();
        ctx.moveTo(tx + tw / 2 - arrowSize, ty - arrowSize - 6 * scale);
        ctx.lineTo(tx + tw / 2, ty - 4 * scale);
        ctx.lineTo(tx + tw / 2 + arrowSize, ty - arrowSize - 6 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // —— 杯子内部半透明背景（玻璃质感）——
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tx + wall, ty + wall);
      ctx.lineTo(tx + wall, ty + th - radius);
      const innerR = Math.max(0, radius - wall);
      ctx.arcTo(tx + wall, ty + th, tx + wall + innerR, ty + th, innerR);
      ctx.lineTo(tx + tw - wall - innerR, ty + th);
      ctx.arcTo(tx + tw - wall, ty + th, tx + tw - wall, ty + th - innerR, innerR);
      ctx.lineTo(tx + tw - wall, ty + wall);
      ctx.closePath();

      // 玻璃质感渐变
      const glassGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty);
      glassGrad.addColorStop(0, 'rgba(255,255,255,0.04)');
      glassGrad.addColorStop(0.3, 'rgba(255,255,255,0.01)');
      glassGrad.addColorStop(0.7, 'rgba(255,255,255,0.01)');
      glassGrad.addColorStop(1, 'rgba(255,255,255,0.03)');
      ctx.fillStyle = glassGrad;
      ctx.fill();
      ctx.restore();

      // —— 绘制杯内的水（增强版：渐变、波浪）——
      // 根据容量动态计算水块高度
      const waterH = (D.tubeHeight * scale - wall * 2) / cap;
      tube.forEach((color, index) => {
        const colorValue = color.startsWith('#') ? color : (this.COLOR_MAP[color] || '#FFF');
        const waterY = ty + th - (index + 1) * waterH;
        const waterX = tx + wall + inset;
        const waterW = tw - wall * 2 - inset * 2;
        const isBottom = (index === 0);
        const isTop = (index === tube.length - 1);

        ctx.save();
        // 最底部水块贴合杯底圆角
        if (isBottom) {
          const bottomR = Math.max(0, radius - wall - inset);
          this.drawRoundRectBottom(waterX, waterY, waterW, waterH, bottomR);
          ctx.clip();
        }

        // 水块主体 — 带竖向渐变（更有立体感）
        const waterGrad = ctx.createLinearGradient(waterX, waterY, waterX, waterY + waterH);
        waterGrad.addColorStop(0, this._lightenColor(colorValue, 15));
        waterGrad.addColorStop(0.5, colorValue);
        waterGrad.addColorStop(1, this._darkenColor(colorValue, 15));
        ctx.fillStyle = waterGrad;
        ctx.fillRect(waterX, waterY, waterW, waterH);

        // 顶部动态波浪（仅最顶层）
        if (isTop) {
          const waveAmp = D.waveAmplitude * scale;
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.moveTo(waterX, waterY + waveAmp);
          for (let px = 0; px <= waterW; px += 2) {
            const wy = waterY + Math.sin((px + now * D.waveSpeed) * 0.15) * waveAmp;
            ctx.lineTo(waterX + px, wy);
          }
          ctx.lineTo(waterX + waterW, waterY + waveAmp + 6 * scale);
          ctx.lineTo(waterX, waterY + waveAmp + 6 * scale);
          ctx.closePath();
          ctx.fill();

          // 顶部高光条
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          const hlH = 4 * scale;
          this.drawRoundRect(waterX + 4 * scale, waterY + 2 * scale, waterW * 0.4, hlH, 2 * scale);
          ctx.fill();
        }

        // 水体内部柔和的纵向折射光
        const sheen = ctx.createLinearGradient(waterX, waterY, waterX + waterW, waterY);
        sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
        sheen.addColorStop(0.22, 'rgba(255,255,255,0.04)');
        sheen.addColorStop(0.72, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(255,255,255,0.10)');
        ctx.fillStyle = sheen;
        ctx.fillRect(waterX, waterY, waterW, waterH);

        // 底部分隔线
        if (!isBottom) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(waterX, waterY + waterH - 1 * scale, waterW, 1 * scale);
        }

        ctx.restore();
      });

      // —— 杯子边框（U 形 + 底部圆角 + 玻璃质感）——
      ctx.strokeStyle = isSelected ? D.borderTubeHighlight : (isCompleted ? 'rgba(255,211,105,0.5)' : D.borderTube);
      ctx.lineWidth = wall;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ty + th - radius);
      ctx.arcTo(tx, ty + th, tx + radius, ty + th, radius);
      ctx.lineTo(tx + tw - radius, ty + th);
      ctx.arcTo(tx + tw, ty + th, tx + tw, ty + th - radius, radius);
      ctx.lineTo(tx + tw, ty);
      ctx.stroke();

      // —— 杯口高光条（圆润）——
      const lipH = 3 * scale;
      const lipOverhang = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(tx - lipOverhang, ty);
      ctx.lineTo(tx + tw + lipOverhang, ty);
      ctx.strokeStyle = isSelected ? D.borderTubeHighlight : D.borderTube;
      ctx.lineWidth = lipH;
      ctx.lineCap = 'round';
      ctx.stroke();

      // —— 双层玻璃反射：左侧主高光与右侧细反光 ——
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx + 2.5 * scale, ty + 12 * scale);
      ctx.bezierCurveTo(tx + 2.5 * scale, ty + 34 * scale, tx + 2.5 * scale, ty + th * 0.42, tx + 2.5 * scale, ty + th * 0.58);
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 2.2 * scale;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tx + tw - 2.5 * scale, ty + 18 * scale);
      ctx.lineTo(tx + tw - 2.5 * scale, ty + th * 0.34);
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = 1.2 * scale;
      ctx.stroke();

      // 杯底厚玻璃折射线
      ctx.beginPath();
      ctx.moveTo(tx + radius * 0.72, ty + th - 3.5 * scale);
      ctx.quadraticCurveTo(tx + tw / 2, ty + th + 0.5 * scale, tx + tw - radius * 0.72, ty + th - 3.5 * scale);
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 1.6 * scale;
      ctx.stroke();
      ctx.restore();

      // —— 选中发光 ——
      if (isSelected) {
        ctx.save();
        ctx.shadowColor = 'rgba(255,213,105,0.35)';
        ctx.shadowBlur = 16;
        ctx.strokeStyle = 'rgba(255,213,105,0.35)';
        ctx.lineWidth = wall;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx, ty + th - radius);
        ctx.arcTo(tx, ty + th, tx + radius, ty + th, radius);
        ctx.lineTo(tx + tw - radius, ty + th);
        ctx.arcTo(tx + tw, ty + th, tx + tw, ty + th - radius, radius);
        ctx.lineTo(tx + tw, ty);
        ctx.stroke();
        ctx.restore();
      }
    });

    // —— 倒水飞行动画 ——
    if (pourAnim && pourAnim.active) {
      this._drawPourAnimation(pourAnim, layouts);
    }
  }

  // ================================================================
  // 倒水飞行动画绘制
  // ================================================================
  _drawPourAnimation(anim, layouts) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const progress = anim.progress; // 0~1
    const fromLayout = layouts[anim.fromIndex];
    const toLayout = layouts[anim.toIndex];
    if (!fromLayout || !toLayout) return;

    const scale = fromLayout.scale;
    const startX = fromLayout.x + fromLayout.width / 2;
    const startY = fromLayout.y - 10 * scale;
    const endX = toLayout.x + toLayout.width / 2;
    const endY = toLayout.y;

    // 贝塞尔抛物线
    const midX = (startX + endX) / 2;
    const midY = Math.min(startY, endY) - D.pourArcHeight * scale;

    const t = progress;
    const t1 = 1 - t;
    const cx = t1 * t1 * startX + 2 * t1 * t * midX + t * t * endX;
    const cy = t1 * t1 * startY + 2 * t1 * t * midY + t * t * endY;

    const blobR = D.pourBlobSize * scale * 0.5;

    // 拖尾效果
    for (let i = 3; i >= 0; i--) {
      const tt = Math.max(0, t - i * 0.04);
      const tt1 = 1 - tt;
      const tx = tt1 * tt1 * startX + 2 * tt1 * tt * midX + tt * tt * endX;
      const ty = tt1 * tt1 * startY + 2 * tt1 * tt * midY + tt * tt * endY;
      ctx.beginPath();
      ctx.arc(tx, ty, blobR * (1 - i * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = anim.color;
      ctx.globalAlpha = (1 - i * 0.25) * 0.6;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 主水球
    ctx.beginPath();
    ctx.arc(cx, cy, blobR, 0, Math.PI * 2);

    const ballGrad = ctx.createRadialGradient(cx - blobR * 0.3, cy - blobR * 0.3, 0, cx, cy, blobR);
    ballGrad.addColorStop(0, this._lightenColor(anim.color, 30));
    ballGrad.addColorStop(1, anim.color);
    ctx.fillStyle = ballGrad;
    ctx.fill();

    // 高光
    ctx.beginPath();
    ctx.arc(cx - blobR * 0.25, cy - blobR * 0.25, blobR * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fill();
  }

  // ================================================================
  // 底部操作栏（三个圆形按钮 — 更精致的样式）
  // ================================================================
  drawBottomBar(cw, ch, hasHistory) {
    const ctx = this.ctx;
    const btnW = Math.min(104, (cw - 54) / 3), btnH = 58, gap = 12;
    const totalW = btnW * 3 + gap * 2;
    const startX = (cw - totalW) / 2, y = ch - 92;
    const defs = [
      { id: 'undo', label: '撤销', icon: 'undo', enabled: hasHistory },
      { id: 'reset', label: '重玩', icon: 'reset', enabled: true },
      { id: 'hint', label: '提示', icon: 'hint', enabled: false }
    ];
    const hits = [];
    defs.forEach((b, i) => {
      const x = startX + i * (btnW + gap);
      hits.push({ id: b.id, isCircle: false, x, y, w: btnW, h: btnH });
      this.drawRoundRect(x, y + 3, btnW, btnH, 20);
      ctx.fillStyle = 'rgba(42,111,87,0.10)'; ctx.fill();
      this.drawRoundRect(x, y, btnW, btnH, 20);
      const grad = ctx.createLinearGradient(x, y, x, y + btnH);
      grad.addColorStop(0, b.enabled ? '#FFFDF7' : '#F1F3ED');
      grad.addColorStop(1, b.enabled ? '#F0F7EC' : '#E8ECE6');
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.3; ctx.stroke();

      ctx.save(); ctx.globalAlpha = b.enabled ? 1 : 0.42;
      ctx.strokeStyle = '#318D6D'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const cx = x + btnW / 2, cy = y + 22;
      if (b.icon === 'undo') this._drawUndoIcon(cx, cy, 10);
      else if (b.icon === 'reset') this._drawResetIcon(cx, cy, 10);
      else this._drawHintIcon(cx, cy, 10);
      ctx.fillStyle = '#285D4D'; ctx.font = 'bold 12px -apple-system, PingFang SC, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.label, cx, y + 44);
      ctx.restore();
    });
    return hits;
  }

    // ================================================================
  // 胜利弹窗覆盖层（增强版：粒子、多星星、弹性动画）
  // ================================================================
  drawWinOverlay(cw, ch, progress, moves, currentLevel, totalLevels) {
    const ctx = this.ctx;
    if (progress <= 0) return [];

    const winButtons = [];
    const now = Date.now();

    // 初始化胜利粒子
    if (!this.winParticlesInited) {
      this._initWinParticles(cw, ch);
      this.winParticlesInited = true;
    }

    // 遮罩（稍微带模糊感）
    ctx.fillStyle = `rgba(31,75,61,${0.42 * progress})`;
    ctx.fillRect(0, 0, cw, ch);

    const offsetY = (1 - this._easeOutBack(progress)) * 40;
    ctx.globalAlpha = progress;

    // —— 彩色粒子飞舞 ——
    this._updateAndDrawWinParticles(cw, ch);

    // —— 结算卡片：统一承载星星、成绩与操作 ——
    const panelW = Math.min(320, cw - 36);
    const panelH = 318;
    const panelX = (cw - panelW) / 2;
    const panelY = ch / 2 - 158 + offsetY;
    ctx.save();
    ctx.shadowColor = 'rgba(31,91,72,0.20)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    this.drawRoundRect(panelX, panelY, panelW, panelH, 28);
    const panelGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
    panelGrad.addColorStop(0, 'rgba(255,255,255,0.97)');
    panelGrad.addColorStop(1, 'rgba(235,250,243,0.96)');
    ctx.fillStyle = panelGrad;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 顶部小标签
    ctx.save();
    ctx.fillStyle = '#75B9A0';
    ctx.font = 'bold 11px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHALLENGE COMPLETED', cw / 2, panelY + 24);
    ctx.restore();

    // —— 三颗星（左小右小中大）——
    const starCY = ch / 2 - 90 + offsetY;
    const bounce = Math.sin(now / 600) * 4;
    const colors = ['#F5C84B', '#54C7A2', '#F5C84B'];
    const sizes = [20, 36, 20];
    const offsets = [-50, 0, 50];
    const bounces = [bounce * 0.7, bounce, bounce * 0.7];
    const rotations = [0.2, 0, -0.2];

    colors.forEach((c, i) => {
      ctx.save();
      ctx.translate(cw / 2 + offsets[i], starCY + bounces[i]);
      ctx.rotate(rotations[i] * Math.sin(now / 800));
      ctx.fillStyle = c;
      this._drawStar(0, 0, sizes[i], sizes[i] * 0.5, 5);
      ctx.fill();

      // 星星光晕
      ctx.shadowColor = c;
      ctx.shadowBlur = 15;
      this._drawStar(0, 0, sizes[i], sizes[i] * 0.5, 5);
      ctx.fill();
      ctx.restore();
    });

    // 恭喜过关
    ctx.save();
    ctx.shadowColor = 'rgba(84,199,162,0.35)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = this.DESIGN.textAccent;
    ctx.font = 'bold 28px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎉 恭喜过关！', cw / 2, ch / 2 - 20 + offsetY);
    ctx.restore();

    // 步数
    ctx.fillStyle = this.DESIGN.textSecondary;
    ctx.font = '14px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`仅用 ${moves} 步完成排列`, cw / 2, ch / 2 + 14 + offsetY);

    // 下一关按钮（渐变 + 光泽）
    const nextBtnW = 180;
    const nextBtnH = 48;
    const nextBtnX = (cw - nextBtnW) / 2;
    const nextBtnY = ch / 2 + 52 + offsetY;
    const nextBtnR = nextBtnH / 2;

    winButtons.push({
      id: 'nextLevel', isCircle: false,
      x: nextBtnX, y: nextBtnY, w: nextBtnW, h: nextBtnH
    });

    // 按钮阴影
    ctx.save();
    ctx.shadowColor = 'rgba(255,211,105,0.4)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    const grad = ctx.createLinearGradient(nextBtnX, nextBtnY, nextBtnX + nextBtnW, nextBtnY + nextBtnH);
    grad.addColorStop(0, '#65D5AD');
    grad.addColorStop(1, '#32B987');
    this.drawRoundRect(nextBtnX, nextBtnY, nextBtnW, nextBtnH, nextBtnR);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    // 按钮上方光泽
    ctx.save();
    this.drawRoundRect(nextBtnX, nextBtnY, nextBtnW, nextBtnH, nextBtnR);
    ctx.clip();
    const shineGrad = ctx.createLinearGradient(nextBtnX, nextBtnY, nextBtnX, nextBtnY + nextBtnH);
    shineGrad.addColorStop(0, 'rgba(255,255,255,0.25)');
    shineGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
    ctx.fillStyle = shineGrad;
    ctx.fillRect(nextBtnX, nextBtnY, nextBtnW, nextBtnH * 0.5);
    ctx.restore();

    // 按钮文字
    ctx.fillStyle = this.DESIGN.bgPrimary;
    ctx.font = 'bold 16px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const nextText = currentLevel < totalLevels - 1 ? '下一关 →' : '重新开始 →';
    ctx.fillText(nextText, cw / 2, nextBtnY + nextBtnH / 2);

    // 重玩本关
    const replayY = nextBtnY + nextBtnH + 28;
    const replayW = 100;
    const replayH = 30;
    winButtons.push({
      id: 'replay', isCircle: false,
      x: cw / 2 - replayW / 2, y: replayY - replayH / 2,
      w: replayW, h: replayH
    });

    ctx.fillStyle = this.DESIGN.textSecondary;
    ctx.font = '13px -apple-system, PingFang SC, sans-serif';
    ctx.fillText('重玩本关', cw / 2, replayY);

    ctx.globalAlpha = 1;

    return winButtons;
  }

  // ================================================================
  // 胜利粒子：初始化
  // ================================================================
  _initWinParticles(cw, ch) {
    this.winParticles = [];
    const colors = ['#ffd369', '#FF7F50', '#FF4C4C', '#22D3EE', '#4CDB8C', '#A855F7', '#F472B6'];
    for (let i = 0; i < this.DESIGN.winParticleCount; i++) {
      this.winParticles.push({
        x: cw / 2 + (Math.random() - 0.5) * 60,
        y: ch / 2,
        vx: (Math.random() - 0.5) * 8,
        vy: -3 - Math.random() * 6,
        r: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.005 + Math.random() * 0.01,
        gravity: 0.12,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.2,
        isRect: Math.random() > 0.5, // 混合圆形和方形粒子
      });
    }
  }

  // ================================================================
  // 胜利粒子：更新+绘制
  // ================================================================
  _updateAndDrawWinParticles(cw, ch) {
    const ctx = this.ctx;
    this.winParticles.forEach(p => {
      p.x += p.vx;
      p.vy += p.gravity;
      p.y += p.vy;
      p.life -= p.decay;
      p.rotation += p.rotSpeed;
      if (p.life <= 0) p.life = 0;

      ctx.save();
      ctx.globalAlpha = p.life * 0.8;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.isRect) {
        ctx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  // ================================================================
  // 辅助：颜色变亮
  // ================================================================
  _lightenColor(hex, amount) {
    const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + amount);
    const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + amount);
    const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + amount);
    return `rgb(${r},${g},${b})`;
  }

  // ================================================================
  // 辅助：颜色变暗
  // ================================================================
  _darkenColor(hex, amount) {
    const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - amount);
    const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - amount);
    const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - amount);
    return `rgb(${r},${g},${b})`;
  }

  // ================================================================
  // 辅助：easeOutBack 缓动函数
  // ================================================================
  _easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  // ================================================================
  // 辅助绘制：圆角矩形
  // ================================================================
  drawRoundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  // ================================================================
  // 辅助绘制：底部圆角矩形
  // ================================================================
  drawRoundRectBottom(x, y, w, h, r) {
    const ctx = this.ctx;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y);
    ctx.closePath();
  }

  // ================================================================
  // 内部：撤销图标
  // ================================================================
  _drawUndoIcon(cx, cy, size) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx + 1, cy, size * 0.7, -Math.PI * 0.8, Math.PI * 0.6);
    ctx.stroke();
    const ax = cx + 1 + Math.cos(-Math.PI * 0.8) * size * 0.7;
    const ay = cy + Math.sin(-Math.PI * 0.8) * size * 0.7;
    ctx.beginPath();
    ctx.moveTo(ax - 3, ay - 4);
    ctx.lineTo(ax, ay);
    ctx.lineTo(ax + 4, ay - 2);
    ctx.stroke();
  }

  // ================================================================
  // 内部：重玩图标
  // ================================================================
  _drawResetIcon(cx, cy, size) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.7, -Math.PI * 0.3, Math.PI * 0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.7, Math.PI * 0.7, Math.PI * 1.6);
    ctx.stroke();
    const a1x = cx + Math.cos(-Math.PI * 0.3) * size * 0.7;
    const a1y = cy + Math.sin(-Math.PI * 0.3) * size * 0.7;
    ctx.beginPath();
    ctx.moveTo(a1x + 3, a1y - 3);
    ctx.lineTo(a1x, a1y);
    ctx.lineTo(a1x + 4, a1y + 2);
    ctx.stroke();
    const a2x = cx + Math.cos(Math.PI * 0.7) * size * 0.7;
    const a2y = cy + Math.sin(Math.PI * 0.7) * size * 0.7;
    ctx.beginPath();
    ctx.moveTo(a2x - 3, a2y + 3);
    ctx.lineTo(a2x, a2y);
    ctx.lineTo(a2x - 4, a2y - 2);
    ctx.stroke();
  }

  // ================================================================
  // 内部：提示图标
  // ================================================================
  _drawHintIcon(cx, cy, size) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `bold ${size}px -apple-system, sans-serif`;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, cy);
  }

  // ================================================================
  // 内部：五角星
  // ================================================================
  _drawStar(cx, cy, outerR, innerR, spikes) {
    const ctx = this.ctx;
    let rot = -Math.PI / 2;
    const step = Math.PI / spikes;
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }
}

module.exports = Renderer;