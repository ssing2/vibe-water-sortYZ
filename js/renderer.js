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
    const ctx = this.ctx;
    const D = this.DESIGN;

    // 渐变背景
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, D.bgGradientTop);
    grad.addColorStop(0.5, D.bgGradientMid);
    grad.addColorStop(1, D.bgGradientBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    // 微弱径向光晕 — 中上方暖光
    const glow = ctx.createRadialGradient(cw * 0.5, ch * 0.25, 0, cw * 0.5, ch * 0.25, cw * 0.6);
    glow.addColorStop(0, 'rgba(255,211,105,0.04)');
    glow.addColorStop(1, 'rgba(255,211,105,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, cw, ch);

    // 浮动气泡
    const now = Date.now();
    this.bubbles.forEach(b => {
      b.y -= b.speed;
      b.wobble += 0.01;
      if (b.y + b.r < 0) {
        b.y = ch + b.r;
        b.x = Math.random() * cw;
      }
      const wx = b.x + Math.sin(b.wobble) * 15;
      ctx.beginPath();
      ctx.arc(wx, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${b.alpha})`;
      ctx.fill();
    });
  }

  // ================================================================
  // 顶部信息栏（标题、关卡、步数）—— 加入图标和装饰
  // ================================================================
  drawHeader(cw, currentLevel, moves) {
    const ctx = this.ctx;
    const topY = 110;

    // 底部分割线
    ctx.beginPath();
    ctx.moveTo(20, topY + 20);
    ctx.lineTo(cw - 20, topY + 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 标题（带小水滴图标）
    ctx.fillStyle = this.DESIGN.textPrimary;
    ctx.font = 'bold 18px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // 水滴图标
    this._drawWaterDrop(20, topY, 8);
    ctx.fillText('水排序', 36, topY);

    // 关卡徽章 — 胶囊样式 + 微弱光晕
    const badgeText = `第 ${currentLevel + 1} 关`;
    ctx.font = '600 13px -apple-system, PingFang SC, sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 28;
    const badgeH = 28;
    const badgeX = (cw - badgeW) / 2;
    const badgeY = topY - badgeH / 2;

    // 徽章背景
    this.drawRoundRect(badgeX, badgeY, badgeW, badgeH, badgeH / 2);
    const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
    badgeGrad.addColorStop(0, 'rgba(255,211,105,0.12)');
    badgeGrad.addColorStop(1, 'rgba(255,127,80,0.08)');
    ctx.fillStyle = badgeGrad;
    ctx.fill();

    // 徽章边框
    this.drawRoundRect(badgeX, badgeY, badgeW, badgeH, badgeH / 2);
    ctx.strokeStyle = 'rgba(255,211,105,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = this.DESIGN.textAccent;
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, cw / 2, topY);

    // 步数（带图标）
    ctx.fillStyle = this.DESIGN.textSecondary;
    ctx.font = '13px -apple-system, PingFang SC, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`👣 ${moves} 步`, cw - 28, topY);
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
        ctx.fillStyle = this.DESIGN.textAccent;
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

        // 左侧高光条（玻璃反射）
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(waterX, waterY, 3 * scale, waterH);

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

      // —— 左侧杯壁高光（玻璃反射）——
      ctx.beginPath();
      ctx.moveTo(tx + 1.5 * scale, ty + 10 * scale);
      ctx.lineTo(tx + 1.5 * scale, ty + th * 0.6);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();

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
    const btnR = 24;
    const btnGap = 40;
    const btnY = ch - 120;

    const totalW = btnR * 2 * 3 + btnGap * 2;
    const startX = (cw - totalW) / 2 + btnR;

    const btns = [
      { id: 'undo', label: '撤销', cx: startX, icon: 'undo', enabled: hasHistory },
      { id: 'reset', label: '重玩', cx: startX + btnR * 2 + btnGap, icon: 'reset', enabled: true },
      { id: 'hint', label: '提示', cx: startX + (btnR * 2 + btnGap) * 2, icon: 'hint', enabled: false }
    ];

    const buttonHitAreas = [];

    btns.forEach(btn => {
      buttonHitAreas.push({
        id: btn.id, isCircle: true,
        cx: btn.cx, cy: btnY, r: btnR,
        x: btn.cx - btnR, y: btnY - btnR,
        w: btnR * 2, h: btnR * 2
      });

      // 圆形背景 — 渐变质感
      ctx.beginPath();
      ctx.arc(btn.cx, btnY, btnR, 0, Math.PI * 2);
      if (btn.enabled) {
        const btnGrad = ctx.createRadialGradient(btn.cx, btnY - 4, 0, btn.cx, btnY, btnR);
        btnGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
        btnGrad.addColorStop(1, 'rgba(255,255,255,0.04)');
        ctx.fillStyle = btnGrad;
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
      }
      ctx.fill();

      // 边框
      ctx.beginPath();
      ctx.arc(btn.cx, btnY, btnR, 0, Math.PI * 2);
      ctx.strokeStyle = btn.enabled ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 图标
      ctx.save();
      ctx.strokeStyle = btn.enabled ? this.DESIGN.textPrimary : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (btn.icon === 'undo') {
        this._drawUndoIcon(btn.cx, btnY, 10);
      } else if (btn.icon === 'reset') {
        this._drawResetIcon(btn.cx, btnY, 10);
      } else if (btn.icon === 'hint') {
        this._drawHintIcon(btn.cx, btnY, 10);
      }
      ctx.restore();

      // 标签
      ctx.fillStyle = btn.enabled ? this.DESIGN.textSecondary : 'rgba(255,255,255,0.2)';
      ctx.font = '11px -apple-system, PingFang SC, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(btn.label, btn.cx, btnY + btnR + 6);
    });

    return buttonHitAreas;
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
    ctx.fillStyle = `rgba(0,0,0,${0.7 * progress})`;
    ctx.fillRect(0, 0, cw, ch);

    const offsetY = (1 - this._easeOutBack(progress)) * 40;
    ctx.globalAlpha = progress;

    // —— 彩色粒子飞舞 ——
    this._updateAndDrawWinParticles(cw, ch);

    // —— 三颗星（左小右小中大）——
    const starCY = ch / 2 - 90 + offsetY;
    const bounce = Math.sin(now / 600) * 4;
    const colors = ['#ffd369', '#FF7F50', '#ffd369'];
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
    ctx.shadowColor = 'rgba(255,211,105,0.5)';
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
    grad.addColorStop(0, '#ffd369');
    grad.addColorStop(1, '#ff7f50');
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