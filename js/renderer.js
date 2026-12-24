// =============================================================
// 渲染模块：Canvas 2D 绘制（薄荷绿 / 奶油白 / 轻拟物）
// -------------------------------------------------------------
// 契约：
//   new Renderer(ctx, DESIGN, COLOR_MAP)
//   页面方法：drawBackground / drawHome / drawLevelSelect / drawHeader /
//             drawTubes / drawBottomBar / drawPauseOverlay / drawWinOverlay /
//             drawSettings / drawToast
//   除 drawBackground / drawTubes / drawToast 外，均返回按钮数组：
//     [{ id, x, y, w, h, expand? }]
// 仅使用 Canvas 2D、Math、Date.now()；不依赖 DOM / window / document /
// localStorage / emoji。
// =============================================================

const FONT_FAMILY = '-apple-system, PingFang SC, sans-serif';

class Renderer {
  /**
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D 上下文
   * @param {object} design - 设计 tokens (DESIGN)
   * @param {object} colorMap - 颜色映射表 (COLOR_MAP)
   */
  constructor(ctx, design, colorMap) {
    this.ctx = ctx;
    this.DESIGN = design || {};
    this.COLOR_MAP = colorMap || {};

    // 背景浮动气泡粒子
    this.bubbles = [];
    this._initBubbles();

    // 胜利粒子
    this.winParticles = [];
    this.winParticlesInited = false;
  }

  // ================================================================
  // 基础工具
  // ================================================================
  _font(size, weight) {
    const px = Math.round(size * 10) / 10;
    return (weight ? weight + ' ' : '') + px + 'px ' + FONT_FAMILY;
  }

  _clamp(v, min, max) {
    if (v < min) return min;
    if (v > max) return max;
    return v;
  }

  _num(v, fallback) {
    return typeof v === 'number' && isFinite(v) ? v : fallback;
  }

  _safeTop(s) {
    return s && s.safeTop != null ? this._num(s.safeTop, 44) : 44;
  }

  _safeBottom(s) {
    return s && s.safeBottom != null ? this._num(s.safeBottom, 0) : 0;
  }

  _findLayout(layouts, index) {
    if (!layouts || !layouts.length) return null;
    for (let i = 0; i < layouts.length; i++) {
      if (layouts[i] && layouts[i].index === index) return layouts[i];
    }
    return null;
  }

  _hexToRgb(hex) {
    if (typeof hex !== 'string') return null;
    let h = hex.trim();
    if (h.charAt(0) === '#') h = h.slice(1);
    if (h.length === 3) {
      h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    }
    if (h.length !== 6) return null;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
    return { r: r, g: g, b: b };
  }

  _lightenColor(hex, amount) {
    const c = this._hexToRgb(hex);
    if (!c) return hex || '#FFFFFF';
    const r = Math.min(255, c.r + amount);
    const g = Math.min(255, c.g + amount);
    const b = Math.min(255, c.b + amount);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  _darkenColor(hex, amount) {
    const c = this._hexToRgb(hex);
    if (!c) return hex || '#000000';
    const r = Math.max(0, c.r - amount);
    const g = Math.max(0, c.g - amount);
    const b = Math.max(0, c.b - amount);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  _easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = this._clamp(t, 0, 1);
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }

  _easeOutCubic(t) {
    const x = this._clamp(t, 0, 1);
    return 1 - Math.pow(1 - x, 3);
  }

  // ================================================================
  // 通用绘制：圆角矩形路径（不填充）
  // ================================================================
  drawRoundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  // 底部圆角矩形路径（用于水体贴合杯底）
  drawRoundRectBottom(x, y, w, h, r) {
    const ctx = this.ctx;
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y);
    ctx.closePath();
  }

  // ================================================================
  // 通用绘制：奶油白卡片面板
  // ================================================================
  _drawPanel(x, y, w, h, r, options) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const o = options || {};
    const radius = r !== undefined ? r : 24;
    const shadowOn = o.shadow !== false;
    if (shadowOn) {
      ctx.save();
      ctx.shadowColor = o.shadowColor || 'rgba(48,116,91,0.16)';
      ctx.shadowBlur = o.shadowBlur !== undefined ? o.shadowBlur : 20;
      ctx.shadowOffsetY = o.shadowOffsetY !== undefined ? o.shadowOffsetY : 8;
      this.drawRoundRect(x, y, w, h, radius);
      ctx.fillStyle = o.top || D.cardBgTop || 'rgba(255,255,255,0.9)';
      ctx.fill();
      ctx.restore();
    }
    this.drawRoundRect(x, y, w, h, radius);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, o.top || D.cardBgTop || 'rgba(255,255,255,0.9)');
    g.addColorStop(1, o.bottom || D.cardBgBottom || 'rgba(245,252,246,0.76)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = o.border || D.cardBorder || 'rgba(255,255,255,0.96)';
    ctx.lineWidth = o.borderWidth !== undefined ? o.borderWidth : 1.5;
    ctx.stroke();
  }

  // ================================================================
  // 通用绘制：按钮（返回 {id,x,y,w,h,expand?}）
  // ================================================================
  _drawButton(id, x, y, w, h, label, options) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const o = options || {};
    const variant = o.variant || 'primary';
    const disabled = !!o.disabled || variant === 'disabled';
    const radius = o.radius !== undefined ? o.radius : h / 2;
    const fontSize = o.fontSize || 15;
    const text = label == null ? '' : String(label);
    const btn = { id: id, x: x, y: y, w: w, h: h };
    if (o.expand !== undefined) btn.expand = o.expand;

    // —— 投影层 ——
    if (!disabled && variant !== 'ghost') {
      ctx.save();
      if (variant === 'primary') ctx.shadowColor = 'rgba(50,185,135,0.32)';
      else if (variant === 'danger') ctx.shadowColor = 'rgba(228,103,95,0.28)';
      else ctx.shadowColor = 'rgba(48,116,91,0.14)';
      ctx.shadowBlur = o.shadowBlur !== undefined ? o.shadowBlur : 14;
      ctx.shadowOffsetY = o.shadowOffsetY !== undefined ? o.shadowOffsetY : 5;
      this.drawRoundRect(x, y, w, h, radius);
      if (variant === 'primary') ctx.fillStyle = D.accentGreen || '#32B987';
      else if (variant === 'danger') ctx.fillStyle = D.accentDanger || '#E4675F';
      else ctx.fillStyle = '#F4FAF4';
      ctx.fill();
      ctx.restore();
    }

    // —— 按钮本体 ——
    this.drawRoundRect(x, y, w, h, radius);
    let textColor = '#FFFFFF';
    let borderColor = 'rgba(255,255,255,0.55)';
    if (variant === 'primary') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, D.accentGreenLight || '#65D5AD');
      g.addColorStop(1, D.accentGreen || '#32B987');
      ctx.fillStyle = g;
      textColor = '#FFFFFF';
      borderColor = 'rgba(255,255,255,0.55)';
    } else if (variant === 'danger') {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#F08A82');
      g.addColorStop(1, D.accentDanger || '#E4675F');
      ctx.fillStyle = g;
      textColor = '#FFFFFF';
      borderColor = 'rgba(255,255,255,0.5)';
    } else if (variant === 'secondary') {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, '#EFF8EF');
      ctx.fillStyle = g;
      textColor = D.accentGreenDark || '#24775D';
      borderColor = 'rgba(255,255,255,0.95)';
    } else if (variant === 'ghost') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      textColor = D.textSecondary || '#66877D';
      borderColor = 'rgba(255,255,255,0.75)';
    } else {
      // disabled
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#F3F5F0');
      g.addColorStop(1, D.lockedBg || '#E8ECE6');
      ctx.fillStyle = g;
      textColor = D.lockedText || '#A9B7B0';
      borderColor = 'rgba(255,255,255,0.7)';
    }
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = o.borderWidth !== undefined ? o.borderWidth : 1.3;
    ctx.stroke();

    // —— 主按钮顶部高光 ——
    if (variant === 'primary' || variant === 'danger') {
      ctx.save();
      this.drawRoundRect(x, y, w, h, radius);
      ctx.clip();
      const shine = ctx.createLinearGradient(x, y, x, y + h);
      shine.addColorStop(0, 'rgba(255,255,255,0.28)');
      shine.addColorStop(0.55, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine;
      ctx.fillRect(x, y, w, h * 0.6);
      ctx.restore();
    }

    // —— 文字与图标 ——
    const iconSize = o.iconSize || 14;
    const gap = 6;
    // 中文按 1em/字 估算宽度，仅用于让图标+文字整体居中（不依赖 measureText）
    const estTw = text.length * fontSize;
    const textX = x + w / 2 + (o.icon ? (iconSize + gap) / 2 : 0);
    ctx.fillStyle = textColor;
    ctx.font = this._font(fontSize, 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (o.icon) {
      const iconCX = x + w / 2 - estTw / 2 - gap / 2;
      this._drawIcon(o.icon, iconCX, y + h / 2, iconSize, textColor);
    }
    ctx.fillText(text, textX, y + h / 2 + (o.textOffsetY || 0));
    return btn;
  }

  // ================================================================
  // 通用绘制：矢量图标（不依赖 emoji）
  // ================================================================
  _drawIcon(name, cx, cy, size, color) {
    const ctx = this.ctx;
    const s = size / 2;
    ctx.save();
    ctx.strokeStyle = color || '#24775D';
    ctx.fillStyle = color || '#24775D';
    ctx.lineWidth = Math.max(1.6, size * 0.15);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (name) {
      case 'chevronLeft':
        ctx.beginPath();
        ctx.moveTo(cx + s * 0.38, cy - s * 0.62);
        ctx.lineTo(cx - s * 0.32, cy);
        ctx.lineTo(cx + s * 0.38, cy + s * 0.62);
        ctx.stroke();
        break;
      case 'chevronRight':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.38, cy - s * 0.62);
        ctx.lineTo(cx + s * 0.32, cy);
        ctx.lineTo(cx - s * 0.38, cy + s * 0.62);
        ctx.stroke();
        break;
      case 'pause':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.34, cy - s * 0.62);
        ctx.lineTo(cx - s * 0.34, cy + s * 0.62);
        ctx.moveTo(cx + s * 0.34, cy - s * 0.62);
        ctx.lineTo(cx + s * 0.34, cy + s * 0.62);
        ctx.stroke();
        break;
      case 'undo':
        this._drawUndoIcon(cx, cy, s * 1.05);
        break;
      case 'reset':
      case 'replay':
        this._drawResetIcon(cx, cy, s * 1.05);
        break;
      case 'hint':
        this._drawHintIcon(cx, cy, s * 1.05);
        break;
      case 'play':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.38, cy - s * 0.56);
        ctx.lineTo(cx + s * 0.6, cy);
        ctx.lineTo(cx - s * 0.38, cy + s * 0.56);
        ctx.closePath();
        ctx.fill();
        break;
      case 'grid': {
        const q = s * 0.56;
        const off = s * 0.36;
        const gap = s * 0.18;
        const cells = [
          [-off - q, -off - q], [gap, -off - q],
          [-off - q, gap], [gap, gap]
        ];
        for (let i = 0; i < cells.length; i++) {
          this.drawRoundRect(cx + cells[i][0], cy + cells[i][1], q, q, q * 0.28);
          ctx.fill();
        }
        break;
      }
      case 'gear':
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * s * 0.48, cy + Math.sin(a) * s * 0.48);
          ctx.lineTo(cx + Math.cos(a) * s * 0.82, cy + Math.sin(a) * s * 0.82);
          ctx.stroke();
        }
        break;
      case 'home':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.78, cy - s * 0.02);
        ctx.lineTo(cx, cy - s * 0.74);
        ctx.lineTo(cx + s * 0.78, cy - s * 0.02);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.56, cy - s * 0.02);
        ctx.lineTo(cx - s * 0.56, cy + s * 0.66);
        ctx.lineTo(cx + s * 0.56, cy + s * 0.66);
        ctx.lineTo(cx + s * 0.56, cy - s * 0.02);
        ctx.stroke();
        break;
      case 'lock':
        ctx.beginPath();
        ctx.arc(cx, cy - s * 0.12, s * 0.42, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.42, cy - s * 0.12);
        ctx.lineTo(cx - s * 0.42, cy + s * 0.06);
        ctx.moveTo(cx + s * 0.42, cy - s * 0.12);
        ctx.lineTo(cx + s * 0.42, cy + s * 0.06);
        ctx.stroke();
        this.drawRoundRect(cx - s * 0.66, cy + s * 0.02, s * 1.32, s * 0.9, s * 0.22);
        ctx.fill();
        break;
      case 'check':
        ctx.beginPath();
        ctx.moveTo(cx - s * 0.56, cy + s * 0.04);
        ctx.lineTo(cx - s * 0.12, cy + s * 0.46);
        ctx.lineTo(cx + s * 0.62, cy - s * 0.44);
        ctx.stroke();
        break;
      default:
        break;
    }
    ctx.restore();
  }

  // ================================================================
  // 通用绘制：开关
  // ================================================================
  _drawSwitch(x, y, w, h, on) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const r = h / 2;
    ctx.save();
    ctx.shadowColor = on ? 'rgba(50,185,135,0.35)' : 'rgba(36,68,61,0.10)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
    this.drawRoundRect(x, y, w, h, r);
    if (on) {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, D.accentGreenLight || '#65D5AD');
      g.addColorStop(1, D.accentGreen || '#32B987');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(36,68,61,0.14)';
    }
    ctx.fill();
    ctx.restore();

    // 滑块
    const kr = r - 4;
    const kx = on ? x + w - r : x + r;
    ctx.save();
    ctx.shadowColor = 'rgba(31,75,61,0.22)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.beginPath();
    ctx.arc(kx, y + r, kr, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // 开关文字
    ctx.font = this._font(10, 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillText('开', x + r - 1, y + r + 0.5);
    } else {
      ctx.fillStyle = D.textSecondary || '#66877D';
      ctx.fillText('关', x + w - r + 1, y + r + 0.5);
    }
  }

  // ================================================================
  // 通用绘制：五角星路径
  // ================================================================
  _drawStar(cx, cy, outerR, innerR, spikes) {
    const ctx = this.ctx;
    const n = spikes || 5;
    let rot = -Math.PI / 2;
    const step = Math.PI / n;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
  }

  // 三颗小星（实心 / 空心）
  _drawMiniStars(cx, cy, count, outerR, gap) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const filledCount = Math.max(0, Math.min(3, Math.round(count || 0)));
    const step = outerR * 2 + gap;
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * step;
      this._drawStar(sx, cy, outerR, outerR * 0.48, 5);
      if (i < filledCount) {
        ctx.fillStyle = D.accentGold || '#F5C84B';
        ctx.fill();
        ctx.strokeStyle = 'rgba(217,154,53,0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = D.starEmpty || 'rgba(36,68,61,0.16)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,68,61,0.20)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // 通用绘制：统计行（左标签 / 右数值）
  _drawStatRow(x, y, w, label, value, opts) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const o = opts || {};
    ctx.font = this._font(12);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.fillText(String(label), x, y);
    ctx.font = this._font(14, 'bold');
    ctx.textAlign = 'right';
    ctx.fillStyle = o.valueColor || D.textPrimary || '#24443D';
    ctx.fillText(String(value), x + w, y);
    ctx.textAlign = 'left';
  }

  // 通用绘制：首页装饰小水瓶
  _drawMiniBottle(bx, by, bw, bh, colors) {
    const ctx = this.ctx;
    const r = Math.min(8, bw * 0.26);
    this.drawRoundRect(bx, by, bw, bh, r);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();

    ctx.save();
    this.drawRoundRect(bx + 2.5, by + 2.5, bw - 5, bh - 5, Math.max(1, r - 1.5));
    ctx.clip();
    const innerH = bh - 5;
    const unitH = innerH / 3;
    for (let j = 0; j < 3; j++) {
      const c = colors[j % colors.length];
      const wy = by + bh - 2.5 - (j + 1) * unitH;
      ctx.fillStyle = c;
      ctx.fillRect(bx + 2.5, wy, bw - 5, unitH + 0.6);
      // 水体柔光
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fillRect(bx + 2.5, wy, (bw - 5) * 0.34, unitH + 0.6);
    }
    ctx.restore();

    this.drawRoundRect(bx, by, bw, bh, r);
    ctx.strokeStyle = 'rgba(255,255,255,0.96)';
    ctx.lineWidth = Math.max(1.6, bw * 0.075);
    ctx.stroke();

    // 左侧玻璃高光
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.2, by + bh * 0.12);
    ctx.lineTo(bx + bw * 0.2, by + bh * 0.78);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1.2, bw * 0.055);
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // ================================================================
  // 背景：渐变 + 环境光晕 + 底部波纹 + 浮动气泡
  // ================================================================
  _initBubbles() {
    const D = this.DESIGN;
    const count = D.bubbleCount || 15;
    const minR = D.bubbleMinR || 2;
    const maxR = D.bubbleMaxR || 6;
    const speed = D.bubbleSpeed || 0.3;
    for (let i = 0; i < count; i++) {
      this.bubbles.push({
        x: Math.random() * 500,
        y: Math.random() * 900,
        r: minR + Math.random() * (maxR - minR),
        speed: speed * (0.5 + Math.random()),
        alpha: 0.05 + Math.random() * 0.12,
        wobble: Math.random() * Math.PI * 2
      });
    }
  }

  drawBackground(cw, ch) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    grad.addColorStop(0, D.bgGradientTop || '#DDF7EE');
    grad.addColorStop(0.55, D.bgGradientMid || '#BCEBDD');
    grad.addColorStop(1, D.bgGradientBot || '#EAF8F1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    // 环境光晕
    const glow = ctx.createRadialGradient(cw * 0.5, ch * 0.36, 8, cw * 0.5, ch * 0.36, cw * 0.72);
    glow.addColorStop(0, 'rgba(255,255,255,0.52)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, cw, ch);

    // 右上角柔光
    ctx.save();
    const topGlow = ctx.createRadialGradient(cw * 0.86, 0, 4, cw * 0.86, 0, cw * 0.6);
    topGlow.addColorStop(0, 'rgba(255,255,255,0.42)');
    topGlow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, cw, ch * 0.5);
    ctx.restore();

    // 底部波纹
    const now = Date.now();
    ctx.save();
    ctx.globalAlpha = 0.20;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const y = ch - 82 + i * 15;
      ctx.moveTo(0, y);
      for (let x = 0; x <= cw; x += 12) {
        ctx.lineTo(x, y + Math.sin(x * 0.018 + now * 0.0005 + i) * 5);
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();

    // 浮动气泡
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      const rr = b.r * 1.35;
      // 首次绘制时把设计稿坐标系里的气泡收进当前屏幕
      if (b.y > ch + 20) b.y = Math.random() * Math.max(1, ch - 20);
      if (b.x > cw + 20) b.x = Math.random() * cw;
      b.y -= b.speed;
      b.wobble += 0.008;
      if (b.y < rr - 4) {
        b.y = ch - b.r;
        b.x = Math.random() * cw;
      }
      let x = b.x + Math.sin(b.wobble) * 9;
      if (x < rr) x = rr;
      if (x > cw - rr) x = cw - rr;
      ctx.beginPath();
      ctx.arc(x, b.y, rr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.52)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // ================================================================
  // 首页
  // state = { currentLevel, totalLevels, hasProgress, completedCount,
  //           totalStars, maxStars, allCompleted, safeTop, safeBottom }
  // 按钮：startGame / openLevelSelect / openSettings
  // ================================================================
  drawHome(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeTop = this._safeTop(s);
    const safeBottom = this._safeBottom(s);
    const currentLevel = Math.max(0, this._num(s.currentLevel, 0));
    const totalLevels = Math.max(0, this._num(s.totalLevels, 0));
    const hasProgress = !!s.hasProgress;
    const allCompleted = !!s.allCompleted;
    const completedCount = Math.max(0, this._num(s.completedCount, 0));
    const totalStars = Math.max(0, this._num(s.totalStars, 0));
    const maxStars = s.maxStars != null ? this._num(s.maxStars, totalLevels * 3) : totalLevels * 3;
    const buttons = [];

    ctx.save();

    // —— 垂直布局 ——
    const bottomLimit = ch - safeBottom - 14;
    const topY = safeTop + 12;
    const titleY0 = topY + 28;
    const subtitleY0 = titleY0 + 28;
    const cardY0 = subtitleY0 + 24;
    const primaryH = 54;
    const rowH = 46;
    const gap = 12;
    // 卡片下方：18 间距 + 主按钮 + 12 + 次按钮行 + 26（底部提示）
    const belowCard = 18 + primaryH + gap + rowH + 26;
    let cardH = bottomLimit - cardY0 - belowCard;
    cardH = Math.max(150, Math.min(252, cardH));
    const contentH = (cardY0 - topY) + cardH + belowCard;
    const extra = bottomLimit - topY - contentH;
    const shift = Math.max(0, Math.min(extra * 0.5, 140));
    const titleY = titleY0 + shift;
    const subtitleY = subtitleY0 + shift;
    const cardY = cardY0 + shift;
    const cardX = 20;
    const cardW = cw - 40;

    // —— 标题区 ——
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = Math.min(28, Math.max(24, cw * 0.068));
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(titleSize, 'bold');
    ctx.fillText('倒水瓶挑战大师', cw / 2, titleY);
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(11, 'bold');
    ctx.fillText('SORT  •  RELAX  •  ENJOY', cw / 2, subtitleY);

    // —— 进度主卡片 ——
    this._drawPanel(cardX, cardY, cardW, cardH, 28, {});

    // 卡片顶部小标签
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(10, 'bold');
    ctx.fillText(allCompleted ? 'ALL CLEARED' : 'CURRENT PROGRESS', cw / 2, cardY + 20);

    // 三只装饰水瓶
    const barY = cardY + cardH - 28;
    const line2Y = barY - 22;
    const line1Y = line2Y - 24;
    const bottleY = cardY + 34;
    let bottleH = line1Y - 14 - bottleY;
    bottleH = Math.max(36, Math.min(104, bottleH));
    const bottleW = Math.round(bottleH * 0.30);
    const bottleGap = Math.round(bottleH * 0.18);
    const totalBW = bottleW * 3 + bottleGap * 2;
    const startBX = cw / 2 - totalBW / 2;
    const palette = ['#F36B70', '#4E9BE8', '#53C58B'];
    for (let i = 0; i < 3; i++) {
      const colors = [palette[i % 3], palette[(i + 1) % 3], palette[(i + 2) % 3]];
      this._drawMiniBottle(startBX + i * (bottleW + bottleGap), bottleY, bottleW, bottleH, colors);
    }

    // 关卡进度文字
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(15, 'bold');
    ctx.fillText('第 ' + (currentLevel + 1) + ' / ' + totalLevels + ' 关', cw / 2, line1Y);

    // 星星与完成数（矢量星图标 + 文本）
    const fontA = this._font(12, 'bold');
    const fontB = this._font(12);
    const partA = totalStars + ' / ' + maxStars;
    const partB = '已完成 ' + completedCount + '/' + totalLevels;
    const wA = this._measureWidth(partA, fontA);
    const wB = this._measureWidth(partB, fontB);
    const starIcon = 13;
    const sepW = 6;
    const groupW = starIcon + 5 + wA + 12 + sepW + 12 + wB;
    let gx = cw / 2 - groupW / 2;
    // 单颗实心小星作为“星星总数”图标
    this._drawStar(gx + starIcon / 2, line2Y, 6.5, 3.1, 5);
    ctx.fillStyle = D.accentGold || '#F5C84B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,154,53,0.65)';
    ctx.lineWidth = 1;
    ctx.stroke();
    gx += starIcon + 5;
    ctx.textAlign = 'left';
    ctx.fillStyle = D.accentGoldDark || '#D99A35';
    ctx.font = fontA;
    ctx.fillText(partA, gx, line2Y);
    gx += wA + 12;
    ctx.fillStyle = 'rgba(36,68,61,0.28)';
    ctx.font = fontB;
    ctx.fillText('·', gx, line2Y);
    gx += sepW + 12;
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = fontB;
    ctx.fillText(partB, gx, line2Y);
    ctx.textAlign = 'center';

    // 完成度进度条
    const barW = Math.min(cardW - 80, 240);
    const barH = 8;
    const barX = cw / 2 - barW / 2;
    this.drawRoundRect(barX, barY, barW, barH, barH / 2);
    ctx.fillStyle = 'rgba(36,68,61,0.08)';
    ctx.fill();
    const ratio = totalLevels > 0 ? this._clamp(completedCount / totalLevels, 0, 1) : 0;
    if (ratio > 0) {
      const fw = Math.max(barH, barW * ratio);
      this.drawRoundRect(barX, barY, fw, barH, barH / 2);
      const bg = ctx.createLinearGradient(barX, barY, barX + fw, barY);
      bg.addColorStop(0, D.accentGreenLight || '#65D5AD');
      bg.addColorStop(1, allCompleted ? (D.accentGold || '#F5C84B') : (D.accentGreen || '#32B987'));
      ctx.fillStyle = bg;
      ctx.fill();
    }

    // —— 主按钮：开始 / 继续 / 重温 ——
    let startLabel = '开始挑战';
    if (allCompleted) startLabel = '重温第 ' + (currentLevel + 1) + ' 关';
    else if (hasProgress) startLabel = '继续挑战';
    const btnW = Math.min(260, cw - 64);
    const btnX = (cw - btnW) / 2;
    const primaryY = cardY + cardH + 18;
    buttons.push(this._drawButton('startGame', btnX, primaryY, btnW, primaryH, startLabel, {
      variant: 'primary', fontSize: 17, icon: 'play', iconSize: 16, expand: 8
    }));

    // —— 次级按钮：关卡选择 / 设置 ——
    const rowY = primaryY + primaryH + gap;
    const halfW = (btnW - 12) / 2;
    buttons.push(this._drawButton('openLevelSelect', btnX, rowY, halfW, rowH, '关卡选择', {
      variant: 'secondary', fontSize: 14, icon: 'grid', iconSize: 14, expand: 5
    }));
    buttons.push(this._drawButton('openSettings', btnX + halfW + 12, rowY, halfW, rowH, '设置', {
      variant: 'secondary', fontSize: 14, icon: 'gear', iconSize: 14, expand: 5
    }));

    // —— 底部提示 ——
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(11);
    ctx.textAlign = 'center';
    const footText = allCompleted ? '全部关卡已通关，随时可以重温' : (hasProgress ? '进度已自动保存' : '整理色彩，放松心情');
    ctx.fillText(footText, cw / 2, rowY + rowH + 14);

    ctx.restore();
    return buttons;
  }

  // 文本宽度测量（真实 canvas 用 measureText，mock 环境回退估算）
  _measureWidth(text, font) {
    const ctx = this.ctx;
    const str = String(text);
    let w = 0;
    if (typeof ctx.measureText === 'function') {
      try {
        if (font) ctx.font = font;
        const m = ctx.measureText(str);
        if (m && typeof m.width === 'number' && isFinite(m.width)) w = m.width;
      } catch (e) {
        w = 0;
      }
    }
    if (!w || w <= 0) {
      // 粗略估算：中文 1em，其余 0.58em
      let fs = 12;
      if (font) {
        const m = /([\d.]+)px/.exec(font);
        if (m) fs = parseFloat(m[1]) || 12;
      }
      for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        w += code > 255 ? fs : fs * 0.58;
      }
    }
    return w;
  }

  // ================================================================
  // 关卡选择
  // state = { page, perPage, totalLevels, currentLevel, unlockedCount,
  //           completedLevels, stars, allCompleted, safeTop, safeBottom }
  // 按钮：level_<index>(expand:4) / levelPrev / levelNext / backHome
  // ================================================================
  drawLevelSelect(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeTop = this._safeTop(s);
    const safeBottom = this._safeBottom(s);
    const perPage = Math.max(1, this._num(s.perPage, D.levelSelectPerPage || 25));
    const cols = Math.max(1, this._num(D.levelSelectCols, 5));
    const rows = Math.max(1, this._num(D.levelSelectRows, 5));
    const totalLevels = Math.max(0, this._num(s.totalLevels, 0));
    const currentLevel = Math.max(0, this._num(s.currentLevel, 0));
    const unlockedCount = Math.max(0, this._num(s.unlockedCount, 0));
    const completedLevels = Array.isArray(s.completedLevels) ? s.completedLevels : [];
    const stars = s.stars || {};
    const pageCount = Math.max(1, Math.ceil(totalLevels / perPage));
    const page = this._clamp(Math.floor(this._num(s.page, 0)), 0, pageCount - 1);
    const buttons = [];

    ctx.save();

    // —— 顶部栏 ——
    buttons.push(this._drawButton('backHome', 18, safeTop + 4, 78, 34, '返回', {
      variant: 'secondary', fontSize: 13, icon: 'chevronLeft', iconSize: 12, radius: 17, shadowBlur: 8, expand: 8
    }));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(22, 'bold');
    ctx.fillText('关卡选择', cw / 2, safeTop + 21);
    ctx.textAlign = 'right';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(11);
    ctx.fillText('已解锁 ' + unlockedCount + ' 关', cw - 18, safeTop + 22);

    // —— 网格布局 ——
    const bottomLimit = ch - safeBottom - 14;
    const topY = safeTop + 54;
    const navH = 44;
    const navGap = 12;
    const gridBottom = bottomLimit - navH - navGap;
    const availH = Math.max(80, gridBottom - topY);
    const marginX = 18;
    const gridW = cw - marginX * 2;
    const gapX = cw < 350 ? 8 : 10;
    const gapY = cw < 350 ? 8 : 10;
    const cellW = Math.min(64, (gridW - gapX * (cols - 1)) / cols);
    let cellH = Math.min(76, (availH - gapY * (rows - 1)) / rows);
    cellH = Math.max(44, cellH);
    const totalW = cellW * cols + gapX * (cols - 1);
    const totalH = cellH * rows + gapY * (rows - 1);
    const gridX = (cw - totalW) / 2;
    const extraY = availH - totalH;
    const gridY = topY + Math.max(0, Math.min(extraY * 0.45, 90));

    const cellRadius = Math.min(16, cellW * 0.28);
    const numSize = Math.min(19, Math.max(15, cellW * 0.32));
    const starR = Math.min(6.2, cellW * 0.105);
    const starGap = starR * 0.9;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const index = page * perPage + r * cols + c;
        if (index >= totalLevels) continue;
        const x = gridX + c * (cellW + gapX);
        const y = gridY + r * (cellH + gapY);
        const isLocked = index >= unlockedCount;
        const isCurrent = index === currentLevel;
        const isCompleted = completedLevels.indexOf(index) !== -1;
        let starCount = 0;
        if (typeof stars === 'object' && stars !== null) {
          const sv = stars[String(index)];
          if (sv !== undefined) starCount = Math.round(this._num(sv, 0));
        }
        starCount = this._clamp(starCount, 0, 3);

        buttons.push({ id: 'level_' + index, x: x, y: y, w: cellW, h: cellH, expand: 4 });

        const cx = x + cellW / 2;

        if (isLocked) {
          // 锁定态
          ctx.save();
          ctx.shadowColor = 'rgba(48,116,91,0.10)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 2;
          this.drawRoundRect(x, y, cellW, cellH, cellRadius);
          const lg = ctx.createLinearGradient(x, y, x, y + cellH);
          lg.addColorStop(0, '#F0F3EE');
          lg.addColorStop(1, D.lockedBg || '#E8ECE6');
          ctx.fillStyle = lg;
          ctx.fill();
          ctx.restore();
          this.drawRoundRect(x, y, cellW, cellH, cellRadius);
          ctx.strokeStyle = 'rgba(255,255,255,0.65)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          this._drawIcon('lock', cx, y + cellH * 0.40, Math.min(18, cellW * 0.34), D.lockedText || '#A9B7B0');
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = D.lockedText || '#A9B7B0';
          ctx.font = this._font(10, 'bold');
          ctx.fillText(String(index + 1), cx, y + cellH * 0.74);
          continue;
        }

        // 解锁态
        ctx.save();
        ctx.shadowColor = isCurrent ? 'rgba(50,185,135,0.38)' : 'rgba(48,116,91,0.14)';
        ctx.shadowBlur = isCurrent ? 14 : 8;
        ctx.shadowOffsetY = 3;
        this.drawRoundRect(x, y, cellW, cellH, cellRadius);
        const g = ctx.createLinearGradient(x, y, x, y + cellH);
        if (isCurrent) {
          g.addColorStop(0, 'rgba(255,255,255,0.99)');
          g.addColorStop(1, 'rgba(214,246,232,0.96)');
        } else if (isCompleted) {
          g.addColorStop(0, '#FFFFFF');
          g.addColorStop(1, '#F0FAF3');
        } else {
          g.addColorStop(0, '#FFFDF7');
          g.addColorStop(1, '#F4FAEF');
        }
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();

        this.drawRoundRect(x, y, cellW, cellH, cellRadius);
        ctx.strokeStyle = isCurrent ? (D.accentGreen || '#32B987') : 'rgba(255,255,255,0.95)';
        ctx.lineWidth = isCurrent ? 2.2 : 1.3;
        ctx.stroke();

        if (isCurrent) {
          ctx.save();
          ctx.shadowColor = 'rgba(50,185,135,0.45)';
          ctx.shadowBlur = 10;
          this.drawRoundRect(x - 2, y - 2, cellW + 4, cellH + 4, cellRadius + 2);
          ctx.strokeStyle = D.accentGreen || '#32B987';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.restore();
          ctx.beginPath();
          ctx.arc(x + cellW - 9, y + 9, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = D.accentGreen || '#32B987';
          ctx.fill();
        }

        // 关卡号
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isCurrent ? (D.accentGreenDark || '#24775D') : (D.textPrimary || '#24443D');
        ctx.font = this._font(numSize, 'bold');
        ctx.fillText(String(index + 1), cx, y + cellH * 0.36);

        // 0-3 星
        this._drawMiniStars(cx, y + cellH * 0.73, starCount, starR, starGap);
      }
    }

    // —— 翻页栏 ——
    const navY = bottomLimit - navH;
    const navW = 86;
    const prevDisabled = page <= 0;
    const nextDisabled = page >= pageCount - 1;
    buttons.push(this._drawButton('levelPrev', 18, navY, navW, navH, '上一页', {
      variant: prevDisabled ? 'disabled' : 'secondary', disabled: prevDisabled,
      fontSize: 13, icon: 'chevronLeft', iconSize: 12, expand: 6
    }));
    buttons.push(this._drawButton('levelNext', cw - 18 - navW, navY, navW, navH, '下一页', {
      variant: nextDisabled ? 'disabled' : 'secondary', disabled: nextDisabled,
      fontSize: 13, icon: 'chevronRight', iconSize: 12, expand: 6
    }));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(13, 'bold');
    ctx.fillText('第 ' + (page + 1) + ' / ' + pageCount + ' 页', cw / 2, navY + navH / 2);

    ctx.restore();
    return buttons;
  }

  // ================================================================
  // 顶部信息栏
  // state = { currentLevel, totalLevels, moves, par, bestMoves, safeTop }
  // 返回 [{ id:'pause', x:cw-18-62, y:safeTop+38, w:56, h:26 }]
  // ================================================================
  drawHeader(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeTop = this._safeTop(s);
    const currentLevel = Math.max(0, this._num(s.currentLevel, 0));
    const totalLevels = Math.max(0, this._num(s.totalLevels, 0));
    const moves = Math.max(0, this._num(s.moves, 0));
    const par = Math.max(0, this._num(s.par, 0));
    const bestMoves = s.bestMoves != null && typeof s.bestMoves === 'number' ? s.bestMoves : null;

    ctx.save();

    // —— 头部卡片 x=18, y=safeTop, w=cw-36, h=72 ——
    const x = 18;
    const y = safeTop;
    const w = cw - 36;
    const h = 72;
    this._drawPanel(x, y, w, h, 24, { top: '#FFFDF7', bottom: '#F3F8E9' });

    // 关卡信息
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(Math.min(20, Math.max(16, cw * 0.048)), 'bold');
    ctx.fillText('第 ' + (currentLevel + 1) + ' / ' + totalLevels + ' 关', x + 18, y + 26);
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(10, 'bold');
    ctx.fillText('SORT  •  RELAX  •  ENJOY', x + 19, y + 50);

    // 暂停按钮（精确坐标）
    const pauseBtn = this._drawButton('pause', cw - 18 - 62, safeTop + 38, 56, 26, '暂停', {
      variant: 'secondary', fontSize: 11, icon: 'pause', iconSize: 10, radius: 13, shadowBlur: 6, shadowOffsetY: 2
    });

    // —— 状态行 y=safeTop+82, h=36 ——
    const rowY = safeTop + 82;
    const rowH = 36;
    const innerX = x + 5;
    const innerW = w - 10;
    this.drawRoundRect(innerX, rowY, innerW, rowH, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const cells = [
      { label: '步数', value: String(moves), color: (par > 0 && moves <= par) ? (D.accentGreenDark || '#24775D') : (D.textPrimary || '#24443D') },
      { label: 'Par', value: par > 0 ? String(par) : '--', color: D.textPrimary || '#24443D' },
      { label: '最佳', value: bestMoves != null ? String(bestMoves) : '--', color: bestMoves != null ? (D.accentGoldDark || '#D99A35') : (D.lockedText || '#A9B7B0') }
    ];
    const segW = innerW / 3;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const segX = innerX + i * segW;
      if (i > 0) {
        ctx.beginPath();
        ctx.moveTo(segX, rowY + 9);
        ctx.lineTo(segX, rowY + rowH - 9);
        ctx.strokeStyle = 'rgba(36,68,61,0.10)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.font = this._font(11);
      ctx.textAlign = 'left';
      ctx.fillStyle = D.textSecondary || '#66877D';
      ctx.fillText(c.label, segX + 12, rowY + rowH / 2);
      ctx.font = this._font(15, 'bold');
      ctx.textAlign = 'right';
      ctx.fillStyle = c.color;
      ctx.fillText(c.value, segX + segW - 12, rowY + rowH / 2);
    }

    ctx.restore();
    return [pauseBtn];
  }

  // ================================================================
  // 杯子与倒水动画
  // drawTubes(tubes, layouts, selectedTube, selectAnimProgress, pourAnim,
  //           capacity, hint, invalidTube)
  // hint: null | { from, to }
  // ================================================================
  drawTubes(tubes, layouts, selectedTube, selectAnimProgress, pourAnim, capacity, hint, invalidTube) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const now = Date.now();
    const cap = capacity || 4;
    const list = Array.isArray(layouts) ? layouts : [];
    const tubeList = Array.isArray(tubes) ? tubes : [];
    const invalidIdx = typeof invalidTube === 'number' ? invalidTube : -1;
    const hintFrom = hint && typeof hint.from === 'number' ? hint.from : -1;
    const hintTo = hint && typeof hint.to === 'number' ? hint.to : -1;
    const pulse = 0.5 + 0.5 * Math.sin(now * (D.hintPulseSpeed || 0.006));
    const flash = 0.5 + 0.5 * Math.sin(now * 0.018);

    ctx.save();

    for (let li = 0; li < list.length; li++) {
      const layout = list[li];
      if (!layout) continue;
      const tube = tubeList[layout.index];
      if (!tube) continue;

      const isSelected = layout.index === selectedTube;
      const scale = layout.scale || 1;
      const selRaw = selectAnimProgress === undefined || selectAnimProgress === null ? 1 : selectAnimProgress;
      const selP = isSelected ? this._clamp(selRaw, 0, 1) : 0;
      const easedP = selP < 1 ? this._easeOutBack(selP) : 1;
      const lift = easedP * (D.selectLift || 18) * scale;
      const tx = layout.x;
      const ty = layout.y - lift;
      const tw = layout.width;
      const th = layout.height;

      const wall = (D.tubeWall || 3) * scale;
      const radius = (D.tubeRadius || 12) * scale;
      const inset = (D.waterInset || 2) * scale;

      const isCompleted = tube.length === cap && tube.length > 0 && tube.every(function (c) { return c === tube[0]; });

      // —— 完成杯子发光 ——
      if (isCompleted) {
        ctx.save();
        ctx.shadowColor = D.completedGlowColor || 'rgba(84,199,162,0.35)';
        ctx.shadowBlur = (D.completedGlowBlur || 16) * scale;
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
        const arrowPulse = 0.8 + 0.2 * Math.sin(now * 0.006);
        const arrowSize = 8 * scale * arrowPulse;
        ctx.save();
        ctx.fillStyle = D.accentGreenDark || '#24775D';
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(now * 0.004);
        ctx.beginPath();
        ctx.moveTo(tx + tw / 2 - arrowSize, ty - arrowSize - 6 * scale);
        ctx.lineTo(tx + tw / 2, ty - 4 * scale);
        ctx.lineTo(tx + tw / 2 + arrowSize, ty - arrowSize - 6 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // —— 杯子内部半透明玻璃底 ——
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
      const glassGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty);
      glassGrad.addColorStop(0, 'rgba(255,255,255,0.04)');
      glassGrad.addColorStop(0.3, 'rgba(255,255,255,0.01)');
      glassGrad.addColorStop(0.7, 'rgba(255,255,255,0.01)');
      glassGrad.addColorStop(1, 'rgba(255,255,255,0.03)');
      ctx.fillStyle = glassGrad;
      ctx.fill();
      ctx.restore();

      // —— 杯内的水：渐变、高光、波浪 ——
      const waterH = (th - wall * 2) / cap;
      for (let index = 0; index < tube.length; index++) {
        const color = tube[index];
        const colorValue = (typeof color === 'string' && color.charAt(0) === '#')
          ? color
          : (this.COLOR_MAP[color] || '#4E9BE8');
        const waterY = ty + th - (index + 1) * waterH;
        const waterX = tx + wall + inset;
        const waterW = tw - wall * 2 - inset * 2;
        const isBottom = index === 0;
        const isTop = index === tube.length - 1;

        ctx.save();
        if (isBottom) {
          const bottomR = Math.max(0, radius - wall - inset);
          this.drawRoundRectBottom(waterX, waterY, waterW, waterH, bottomR);
          ctx.clip();
        }

        // 水块主体：竖向渐变
        const waterGrad = ctx.createLinearGradient(waterX, waterY, waterX, waterY + waterH);
        waterGrad.addColorStop(0, this._lightenColor(colorValue, 15));
        waterGrad.addColorStop(0.5, colorValue);
        waterGrad.addColorStop(1, this._darkenColor(colorValue, 15));
        ctx.fillStyle = waterGrad;
        ctx.fillRect(waterX, waterY, waterW, waterH);

        // 顶部动态波浪（仅最顶层）
        if (isTop) {
          const waveAmp = (D.waveAmplitude || 2) * scale;
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.moveTo(waterX, waterY + waveAmp);
          for (let px = 0; px <= waterW; px += 2) {
            const wy = waterY + Math.sin((px + now * (D.waveSpeed || 0.003)) * 0.15) * waveAmp;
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

        // 水体内部柔和折射光
        const sheen = ctx.createLinearGradient(waterX, waterY, waterX + waterW, waterY);
        sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
        sheen.addColorStop(0.22, 'rgba(255,255,255,0.04)');
        sheen.addColorStop(0.72, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(255,255,255,0.10)');
        ctx.fillStyle = sheen;
        ctx.fillRect(waterX, waterY, waterW, waterH);

        // 水块分隔线
        if (!isBottom) {
          ctx.fillStyle = 'rgba(0,0,0,0.1)';
          ctx.fillRect(waterX, waterY + waterH - 1 * scale, waterW, 1 * scale);
        }

        ctx.restore();
      }

      // —— 杯身边框 ——
      ctx.strokeStyle = isSelected
        ? (D.borderTubeHighlight || 'rgba(255,255,255,1)')
        : (isCompleted ? 'rgba(255,211,105,0.5)' : (D.borderTube || 'rgba(255,255,255,0.92)'));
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

      // —— 杯口高光条 ——
      const lipH = 3 * scale;
      const lipOverhang = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(tx - lipOverhang, ty);
      ctx.lineTo(tx + tw + lipOverhang, ty);
      ctx.strokeStyle = isSelected ? (D.borderTubeHighlight || 'rgba(255,255,255,1)') : (D.borderTube || 'rgba(255,255,255,0.92)');
      ctx.lineWidth = lipH;
      ctx.lineCap = 'round';
      ctx.stroke();

      // —— 双层玻璃反射 ——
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

      // —— 提示高亮 / 非法红框 ——
      const isInvalid = layout.index === invalidIdx;
      const isHintFrom = layout.index === hintFrom;
      const isHintTo = layout.index === hintTo;
      if (isInvalid || isHintFrom || isHintTo) {
        const pad = 4 * scale;
        const rr = radius + 5 * scale;
        const boxX = tx - pad;
        const boxY = ty - pad;
        const boxW = tw + pad * 2;
        const boxH = th + pad * 2;

        if (isInvalid) {
          const a = 0.35 + 0.65 * flash;
          ctx.save();
          ctx.shadowColor = 'rgba(228,103,95,' + (0.35 + 0.3 * flash).toFixed(3) + ')';
          ctx.shadowBlur = 16 * scale;
          this.drawRoundRect(boxX, boxY, boxW, boxH, rr);
          ctx.fillStyle = 'rgba(228,103,95,' + (0.05 + 0.07 * flash).toFixed(3) + ')';
          ctx.fill();
          ctx.strokeStyle = 'rgba(228,103,95,' + a.toFixed(3) + ')';
          ctx.lineWidth = Math.max(2, 2.6 * scale);
          ctx.stroke();
          ctx.restore();
        }
        if (isHintFrom) {
          const a = 0.40 + 0.50 * pulse;
          ctx.save();
          ctx.shadowColor = 'rgba(50,185,135,' + (0.35 + 0.35 * pulse).toFixed(3) + ')';
          ctx.shadowBlur = 18 * scale;
          this.drawRoundRect(boxX, boxY, boxW, boxH, rr);
          ctx.fillStyle = 'rgba(50,185,135,' + (0.05 + 0.09 * pulse).toFixed(3) + ')';
          ctx.fill();
          ctx.strokeStyle = 'rgba(50,185,135,' + a.toFixed(3) + ')';
          ctx.lineWidth = Math.max(2, 2.4 * scale);
          ctx.stroke();
          ctx.restore();
        }
        if (isHintTo) {
          const a = 0.42 + 0.50 * pulse;
          ctx.save();
          ctx.shadowColor = 'rgba(245,200,75,' + (0.35 + 0.35 * pulse).toFixed(3) + ')';
          ctx.shadowBlur = 18 * scale;
          this.drawRoundRect(boxX, boxY, boxW, boxH, rr);
          ctx.fillStyle = 'rgba(245,200,75,' + (0.06 + 0.10 * pulse).toFixed(3) + ')';
          ctx.fill();
          ctx.strokeStyle = 'rgba(245,200,75,' + a.toFixed(3) + ')';
          ctx.lineWidth = Math.max(2, 2.4 * scale);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // —— 提示箭头（源杯 → 目标杯）——
    if (hint && hintFrom >= 0 && hintTo >= 0 && hintFrom !== hintTo) {
      const fromL = this._findLayout(list, hintFrom);
      const toL = this._findLayout(list, hintTo);
      if (fromL && toL) {
        const fs = fromL.scale || 1;
        const ts = toL.scale || 1;
        const sx = fromL.x + fromL.width / 2;
        const sy = fromL.y - 20 * fs;
        const ex = toL.x + toL.width / 2;
        const ey = toL.y - 20 * ts;
        const mx = (sx + ex) / 2;
        const my = Math.min(sy, ey) - Math.max(26, 36 * Math.min(fs, ts));
        ctx.save();
        ctx.strokeStyle = 'rgba(217,154,53,' + (0.45 + 0.4 * pulse).toFixed(3) + ')';
        ctx.fillStyle = 'rgba(217,154,53,' + (0.55 + 0.35 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
        const angle = Math.atan2(ey - my, ex - mx);
        const ah = 7;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - ah * Math.cos(angle - 0.5), ey - ah * Math.sin(angle - 0.5));
        ctx.lineTo(ex - ah * Math.cos(angle + 0.5), ey - ah * Math.sin(angle + 0.5));
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // —— 倒水飞行动画 ——
    if (pourAnim && pourAnim.active) {
      this._drawPourAnimation(pourAnim, list);
    }

    ctx.restore();
  }

  // ================================================================
  // 倒水飞行动画
  // ================================================================
  _drawPourAnimation(anim, layouts) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const list = layouts || [];
    const fromLayout = this._findLayout(list, anim.fromIndex) || list[anim.fromIndex];
    const toLayout = this._findLayout(list, anim.toIndex) || list[anim.toIndex];
    if (!fromLayout || !toLayout) return;

    const progress = this._clamp(typeof anim.progress === 'number' ? anim.progress : 0, 0, 1);
    const scale = fromLayout.scale || 1;
    const rawColor = anim.color;
    const color = (typeof rawColor === 'string' && rawColor.charAt(0) === '#')
      ? rawColor
      : (this.COLOR_MAP[rawColor] || '#4E9BE8');

    const startX = fromLayout.x + fromLayout.width / 2;
    const startY = fromLayout.y - 10 * scale;
    const endX = toLayout.x + toLayout.width / 2;
    const endY = toLayout.y;
    const midX = (startX + endX) / 2;
    const midY = Math.min(startY, endY) - (D.pourArcHeight || 80) * scale;

    const t = progress;
    const t1 = 1 - t;
    const cx = t1 * t1 * startX + 2 * t1 * t * midX + t * t * endX;
    const cy = t1 * t1 * startY + 2 * t1 * t * midY + t * t * endY;
    const blobR = (D.pourBlobSize || 20) * scale * 0.5;

    ctx.save();

    // 拖尾
    for (let i = 3; i >= 0; i--) {
      const tt = Math.max(0, t - i * 0.04);
      const tt1 = 1 - tt;
      const tx = tt1 * tt1 * startX + 2 * tt1 * tt * midX + tt * tt * endX;
      const ty = tt1 * tt1 * startY + 2 * tt1 * tt * midY + tt * tt * endY;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(0.5, blobR * (1 - i * 0.2)), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = (1 - i * 0.25) * 0.6;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 主水球
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, blobR), 0, Math.PI * 2);
    const ballGrad = ctx.createRadialGradient(cx - blobR * 0.3, cy - blobR * 0.3, 0, cx, cy, Math.max(1, blobR));
    ballGrad.addColorStop(0, this._lightenColor(color, 30));
    ballGrad.addColorStop(1, color);
    ctx.fillStyle = ballGrad;
    ctx.fill();

    // 高光
    ctx.beginPath();
    ctx.arc(cx - blobR * 0.25, cy - blobR * 0.25, Math.max(0.5, blobR * 0.3), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fill();

    // 落入杯口时的涟漪
    if (progress > 0.55) {
      const rp = (progress - 0.55) / 0.45;
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.55;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(endX, endY + 4 * scale, (8 + 16 * rp) * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // ================================================================
  // 底部操作栏
  // state = { canUndo, hintEnabled, hintActive, safeBottom }
  // y = ch - safeBottom - 14 - 58；按钮：undo / reset / hint
  // ================================================================
  drawBottomBar(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeBottom = this._safeBottom(s);
    const canUndo = !!s.canUndo;
    const hintEnabled = s.hintEnabled !== false;
    const hintActive = !!s.hintActive;
    const btnH = D.bottomBarHeight || 58;
    const margin = D.bottomBarMargin || 14;
    const y = ch - safeBottom - margin - btnH;
    const gap = 12;
    const btnW = Math.min(104, (cw - 54) / 3);
    const totalW = btnW * 3 + gap * 2;
    const startX = (cw - totalW) / 2;
    const now = Date.now();

    const defs = [
      { id: 'undo', label: '撤销', icon: 'undo', enabled: canUndo, active: false },
      { id: 'reset', label: '重玩', icon: 'reset', enabled: true, active: false },
      { id: 'hint', label: '提示', icon: 'hint', enabled: hintEnabled, active: hintActive }
    ];
    const buttons = [];

    ctx.save();
    for (let i = 0; i < defs.length; i++) {
      const b = defs[i];
      const x = startX + i * (btnW + gap);
      buttons.push({ id: b.id, x: x, y: y, w: btnW, h: btnH });

      // 底部投影
      this.drawRoundRect(x, y + 3, btnW, btnH, 20);
      ctx.fillStyle = 'rgba(42,111,87,0.10)';
      ctx.fill();

      // 卡片底
      this.drawRoundRect(x, y, btnW, btnH, 20);
      const grad = ctx.createLinearGradient(x, y, x, y + btnH);
      if (!b.enabled) {
        grad.addColorStop(0, '#F3F5F0');
        grad.addColorStop(1, D.lockedBg || '#E8ECE6');
      } else if (b.active) {
        grad.addColorStop(0, 'rgba(101,213,173,0.38)');
        grad.addColorStop(1, 'rgba(50,185,135,0.22)');
      } else {
        grad.addColorStop(0, '#FFFDF7');
        grad.addColorStop(1, '#F0F7EC');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = b.active ? 'rgba(50,185,135,0.75)' : 'rgba(255,255,255,0.95)';
      ctx.lineWidth = b.active ? 1.8 : 1.3;
      ctx.stroke();

      if (b.active) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
        ctx.save();
        ctx.shadowColor = 'rgba(50,185,135,' + (0.35 + 0.35 * pulse).toFixed(3) + ')';
        ctx.shadowBlur = 14;
        this.drawRoundRect(x, y, btnW, btnH, 20);
        ctx.strokeStyle = 'rgba(50,185,135,' + (0.35 + 0.3 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // 图标 + 文案
      const cx = x + btnW / 2;
      const iconColor = b.active ? (D.accentGreenDark || '#24775D') : (b.enabled ? '#318D6D' : '#8FA39A');
      const textColor = b.active ? (D.accentGreenDark || '#24775D') : (b.enabled ? '#285D4D' : '#8FA39A');
      ctx.save();
      ctx.globalAlpha = b.enabled ? 1 : 0.45;
      this._drawIcon(b.icon, cx, y + 21, 20, iconColor);
      ctx.fillStyle = textColor;
      ctx.font = this._font(12, 'bold');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, cx, y + 44);
      ctx.restore();
    }
    ctx.restore();
    return buttons;
  }

  // ================================================================
  // 暂停弹窗
  // state = { currentLevel, totalLevels, moves, par, safeTop, safeBottom }
  // 按钮：resume / pauseReset / pauseHome
  // ================================================================
  drawPauseOverlay(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeTop = this._safeTop(s);
    const safeBottom = this._safeBottom(s);
    const currentLevel = Math.max(0, this._num(s.currentLevel, 0));
    const totalLevels = Math.max(0, this._num(s.totalLevels, 0));
    const moves = Math.max(0, this._num(s.moves, 0));
    const par = Math.max(0, this._num(s.par, 0));
    const buttons = [];

    ctx.save();

    // 遮罩
    ctx.fillStyle = D.overlayMask || 'rgba(31,75,61,0.42)';
    ctx.fillRect(0, 0, cw, ch);

    // 卡片
    const cardW = Math.min(320, cw - 40);
    const cardH = 352;
    const cardX = (cw - cardW) / 2;
    const areaTop = safeTop + 6;
    const areaBottom = ch - safeBottom - 6;
    let cardY = areaTop + (areaBottom - areaTop - cardH) / 2;
    if (cardY < areaTop) cardY = areaTop;

    this._drawPanel(cardX, cardY, cardW, cardH, 28, {
      top: 'rgba(255,255,255,0.98)',
      bottom: 'rgba(236,250,243,0.97)',
      shadowColor: 'rgba(31,91,72,0.24)',
      shadowBlur: 28,
      shadowOffsetY: 10
    });

    // 顶部标签
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#75B9A0';
    ctx.font = this._font(10, 'bold');
    ctx.fillText('PAUSED', cw / 2, cardY + 24);

    // 标题
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(24, 'bold');
    ctx.fillText('游戏暂停', cw / 2, cardY + 54);

    // 关卡
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(12);
    ctx.fillText('第 ' + (currentLevel + 1) + ' / ' + totalLevels + ' 关', cw / 2, cardY + 80);

    // 统计盒
    const innerX = cardX + 26;
    const innerW = cardW - 52;
    const boxY = cardY + 98;
    const boxH = 58;
    const boxGap = 12;
    const boxW = (innerW - boxGap) / 2;
    const stats = [
      { label: '本关步数', value: String(moves), color: D.textPrimary || '#24443D' },
      { label: 'Par 目标', value: par > 0 ? String(par) : '--', color: D.accentGoldDark || '#D99A35' }
    ];
    for (let i = 0; i < stats.length; i++) {
      const st = stats[i];
      const bx = innerX + i * (boxW + boxGap);
      this.drawRoundRect(bx, boxY, boxW, boxH, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = D.textSecondary || '#66877D';
      ctx.font = this._font(11);
      ctx.fillText(st.label, bx + boxW / 2, boxY + 18);
      ctx.fillStyle = st.color;
      ctx.font = this._font(20, 'bold');
      ctx.fillText(st.value, bx + boxW / 2, boxY + 40);
    }

    // 按钮
    let by = cardY + 180;
    buttons.push(this._drawButton('resume', innerX, by, innerW, 50, '继续游戏', {
      variant: 'primary', fontSize: 16, icon: 'play', iconSize: 14, expand: 8
    }));
    by += 50 + 12;
    buttons.push(this._drawButton('pauseReset', innerX, by, innerW, 46, '重玩本关', {
      variant: 'secondary', fontSize: 15, expand: 6
    }));
    by += 46 + 10;
    buttons.push(this._drawButton('pauseHome', innerX, by, innerW, 44, '返回首页', {
      variant: 'ghost', fontSize: 14, expand: 6
    }));

    ctx.restore();
    return buttons;
  }

  // ================================================================
  // 胜利 / 全部通关弹窗
  // state = { progress, moves, par, stars, bestMoves, bestStars, isNewBest,
  //           isLastLevel, currentLevel, totalLevels, totalStars, maxStars,
  //           completedCount, safeTop, safeBottom }
  // 非最后一关：nextLevel / replay / home
  // 最后一关：home / replay / levelSelect（绝不返回 nextLevel）
  // ================================================================
  drawWinOverlay(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const progress = this._clamp(this._num(s.progress, 1), 0, 1);
    if (progress <= 0) return [];

    const moves = Math.max(0, this._num(s.moves, 0));
    const par = Math.max(0, this._num(s.par, 0));
    const stars = this._clamp(Math.round(this._num(s.stars, 0)), 0, 3);
    const bestMoves = s.bestMoves != null ? Math.max(0, this._num(s.bestMoves, moves)) : moves;
    const bestStars = this._clamp(Math.round(this._num(s.bestStars, 0)), 0, 3);
    const isNewBest = !!s.isNewBest;
    const isLast = !!s.isLastLevel;
    const currentLevel = Math.max(0, this._num(s.currentLevel, 0));
    const totalLevels = Math.max(0, this._num(s.totalLevels, 0));
    const totalStars = Math.max(0, this._num(s.totalStars, 0));
    const maxStars = s.maxStars != null ? this._num(s.maxStars, totalLevels * 3) : totalLevels * 3;
    const completedCount = Math.max(0, this._num(s.completedCount, 0));
    const safeTop = this._safeTop(s);
    const safeBottom = this._safeBottom(s);
    const now = Date.now();
    const buttons = [];

    if (!this.winParticlesInited) {
      this._initWinParticles(cw, ch);
      this.winParticlesInited = true;
    }

    ctx.save();

    // 遮罩
    ctx.fillStyle = 'rgba(31,75,61,' + (0.42 * progress).toFixed(3) + ')';
    ctx.fillRect(0, 0, cw, ch);

    // 彩色粒子
    this._updateAndDrawWinParticles(cw, ch);

    // 卡片几何
    const offsetY = (1 - this._easeOutBack(progress)) * 40;
    const panelW = Math.min(324, cw - 32);
    const panelH = isLast ? 428 : 384;
    const areaTop = safeTop + 6;
    const areaBottom = ch - safeBottom - 6;
    let baseY = areaTop + (areaBottom - areaTop - panelH) / 2;
    if (baseY < areaTop) baseY = areaTop;
    const panelX = (cw - panelW) / 2;
    const panelY = baseY + offsetY;
    const centerX = cw / 2;

    ctx.globalAlpha = progress;

    // 结算卡片
    this._drawPanel(panelX, panelY, panelW, panelH, 28, {
      top: 'rgba(255,255,255,0.98)',
      bottom: 'rgba(235,250,243,0.97)',
      shadowColor: 'rgba(31,91,72,0.24)',
      shadowBlur: 28,
      shadowOffsetY: 10
    });

    // 顶部标签
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#75B9A0';
    ctx.font = this._font(10, 'bold');
    ctx.fillText(isLast ? 'ALL LEVELS CLEARED' : 'CHALLENGE COMPLETED', centerX, panelY + 24);

    // —— 真实星级：实心 / 空心 ——
    const starCY = panelY + 84;
    const spread = Math.min(50, panelW * 0.16);
    const starDefs = [
      { ox: -spread, r: 19, rot: 0.16 },
      { ox: 0, r: 35, rot: 0 },
      { ox: spread, r: 19, rot: -0.16 }
    ];
    for (let i = 0; i < 3; i++) {
      const def = starDefs[i];
      const filled = i < stars;
      const bounce = filled ? Math.sin(now / 600 + i * 0.8) * 3 : 0;
      ctx.save();
      ctx.translate(centerX + def.ox, starCY + bounce);
      if (filled) ctx.rotate(def.rot * Math.sin(now / 800));
      this._drawStar(0, 0, def.r, def.r * 0.48, 5);
      if (filled) {
        const g = ctx.createLinearGradient(0, -def.r, 0, def.r);
        g.addColorStop(0, '#FFE08A');
        g.addColorStop(0.55, D.accentGold || '#F5C84B');
        g.addColorStop(1, D.accentGoldDark || '#D99A35');
        ctx.save();
        ctx.shadowColor = 'rgba(245,200,75,0.75)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.fillStyle = D.starEmpty || 'rgba(36,68,61,0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(36,68,61,0.24)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 标题
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLast ? (D.accentGreenDark || '#24775D') : (D.textAccent || '#D99A35');
    ctx.font = this._font(26, 'bold');
    ctx.fillText(isLast ? '全部通关！' : '恭喜过关！', centerX, panelY + 132);

    // 副标题
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(12);
    ctx.fillText(isLast ? '所有关卡已全部完成' : ('第 ' + (currentLevel + 1) + ' / ' + totalLevels + ' 关'), centerX, panelY + 157);

    // 新纪录徽章
    if (isNewBest) {
      const bw = 54;
      const bh = 20;
      const bx = centerX + 62;
      const by = panelY + 147;
      ctx.save();
      ctx.shadowColor = 'rgba(217,154,53,0.4)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;
      this.drawRoundRect(bx, by, bw, bh, 10);
      const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      g.addColorStop(0, '#FFD86B');
      g.addColorStop(1, D.accentGoldDark || '#D99A35');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = this._font(10, 'bold');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('新纪录', bx + bw / 2, by + bh / 2 + 0.5);
    }

    // —— 成绩面板 ——
    const infoX = panelX + 22;
    const infoW = panelW - 44;
    const infoY = panelY + 172;
    const rowH = 24;
    const rowCount = isLast ? 4 : 2;
    const infoH = rowCount * rowH + 24;
    this._drawPanel(infoX, infoY, infoW, infoH, 20, {
      shadow: false,
      top: 'rgba(255,255,255,0.72)',
      bottom: 'rgba(241,250,244,0.55)',
      border: 'rgba(255,255,255,0.9)',
      borderWidth: 1.2
    });

    // 行分隔线
    for (let i = 1; i < rowCount; i++) {
      const ly = infoY + 8 + i * rowH;
      ctx.beginPath();
      ctx.moveTo(infoX + 14, ly);
      ctx.lineTo(infoX + infoW - 14, ly);
      ctx.strokeStyle = 'rgba(36,68,61,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const y0 = infoY + 20;
    const halfW = infoW / 2;

    // 第 1 行：本次步数 / Par
    ctx.font = this._font(12);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.fillText('本次步数', infoX + 14, y0);
    ctx.font = this._font(14, 'bold');
    ctx.textAlign = 'right';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.fillText(String(moves), infoX + halfW - 8, y0);
    ctx.font = this._font(12);
    ctx.textAlign = 'left';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.fillText('Par', infoX + halfW + 10, y0);
    ctx.font = this._font(14, 'bold');
    ctx.textAlign = 'right';
    ctx.fillStyle = par > 0 ? (D.accentGoldDark || '#D99A35') : (D.lockedText || '#A9B7B0');
    ctx.fillText(par > 0 ? String(par) : '--', infoX + infoW - 14, y0);

    // 第 2 行：历史最佳（步数 + 星级）
    const y1 = infoY + 20 + rowH;
    const miniR = 5.2;
    const miniGap = 3;
    const miniTotal = 3 * miniR * 2 + 2 * miniGap;
    const starRight = infoX + infoW - 14;
    const starCenterX = starRight - miniTotal / 2;
    this._drawMiniStars(starCenterX, y1, bestStars, miniR, miniGap);
    ctx.font = this._font(14, 'bold');
    ctx.textAlign = 'right';
    ctx.fillStyle = isNewBest ? (D.accentGoldDark || '#D99A35') : (D.textPrimary || '#24443D');
    ctx.fillText(bestMoves + ' 步', starRight - miniTotal - 8, y1);
    ctx.font = this._font(12);
    ctx.textAlign = 'left';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.fillText('历史最佳', infoX + 14, y1);

    // 最后一行：总星星 / 已通关
    if (isLast) {
      const y2 = infoY + 20 + rowH * 2;
      this._drawStatRow(infoX + 14, y2, infoW - 28, '总星星', totalStars + ' / ' + maxStars, {
        valueColor: D.accentGoldDark || '#D99A35'
      });
      const y3 = infoY + 20 + rowH * 3;
      this._drawStatRow(infoX + 14, y3, infoW - 28, '已通关', completedCount + ' / ' + totalLevels, {});
    }

    // —— 按钮 ——
    const btnX = panelX + 22;
    const btnW = panelW - 44;
    const primaryY = infoY + infoH + 14;
    const primaryH = isLast ? 48 : 50;
    const secondaryY = primaryY + primaryH + 12;
    const secondaryH = isLast ? 42 : 44;
    const halfBtn = (btnW - 12) / 2;

    if (isLast) {
      buttons.push(this._drawButton('home', btnX, primaryY, btnW, primaryH, '返回首页', {
        variant: 'primary', fontSize: 16, icon: 'home', iconSize: 15, expand: 8
      }));
      buttons.push(this._drawButton('replay', btnX, secondaryY, halfBtn, secondaryH, '重玩本关', {
        variant: 'secondary', fontSize: 14, expand: 5
      }));
      buttons.push(this._drawButton('levelSelect', btnX + halfBtn + 12, secondaryY, halfBtn, secondaryH, '关卡选择', {
        variant: 'secondary', fontSize: 14, icon: 'grid', iconSize: 13, expand: 5
      }));
    } else {
      buttons.push(this._drawButton('nextLevel', btnX, primaryY, btnW, primaryH, '下一关', {
        variant: 'primary', fontSize: 16, expand: 8
      }));
      buttons.push(this._drawButton('replay', btnX, secondaryY, halfBtn, secondaryH, '重玩本关', {
        variant: 'secondary', fontSize: 14, expand: 5
      }));
      buttons.push(this._drawButton('home', btnX + halfBtn + 12, secondaryY, halfBtn, secondaryH, '返回首页', {
        variant: 'secondary', fontSize: 14, icon: 'home', iconSize: 13, expand: 5
      }));
    }

    ctx.globalAlpha = 1;
    ctx.restore();
    return buttons;
  }

  // ================================================================
  // 胜利粒子：初始化
  // ================================================================
  _initWinParticles(cw, ch) {
    const D = this.DESIGN;
    const count = D.winParticleCount || 40;
    const colors = ['#ffd369', '#FF7F50', '#FF4C4C', '#22D3EE', '#4CDB8C', '#A855F7', '#F472B6'];
    this.winParticles = [];
    for (let i = 0; i < count; i++) {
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
        isRect: Math.random() > 0.5
      });
    }
  }

  // ================================================================
  // 胜利粒子：更新 + 绘制
  // ================================================================
  _updateAndDrawWinParticles(cw, ch) {
    const ctx = this.ctx;
    if (!this.winParticles || !this.winParticles.length) return;
    for (let i = 0; i < this.winParticles.length; i++) {
      const p = this.winParticles[i];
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
    }
  }

  // ================================================================
  // 设置页
  // state = { sound, vibration, confirmClear, completedCount, totalStars,
  //           safeTop, safeBottom }
  // 按钮：toggleSound / toggleVibration / clearProgress / backHome
  // confirmClear=true 时仅返回 confirmClear / cancelClear
  // ================================================================
  drawSettings(cw, ch, state) {
    const ctx = this.ctx;
    const D = this.DESIGN;
    const s = state || {};
    const safeTop = this._safeTop(s);
    const safeBottom = this._safeBottom(s);
    const sound = !!s.sound;
    const vibration = !!s.vibration;
    const confirmClear = !!s.confirmClear;
    const completedCount = Math.max(0, this._num(s.completedCount, 0));
    const totalStars = Math.max(0, this._num(s.totalStars, 0));
    const buttons = [];

    ctx.save();

    // —— 顶部栏 ——
    buttons.push(this._drawButton('backHome', 18, safeTop + 4, 78, 34, '返回', {
      variant: 'secondary', fontSize: 13, icon: 'chevronLeft', iconSize: 12, radius: 17, shadowBlur: 8, expand: 8
    }));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(22, 'bold');
    ctx.fillText('设置', cw / 2, safeTop + 21);

    // —— 垂直布局 ——
    const contentW = Math.min(360, cw - 36);
    const cardX = (cw - contentW) / 2;
    const card1H = 128;
    const card2H = 148;
    const gap = 16;
    const contentH = card1H + gap + card2H + 44;
    const availH = ch - safeBottom - 14 - (safeTop + 58);
    const shift = Math.max(0, Math.min((availH - contentH) * 0.35, 28));
    const startY = safeTop + 58 + shift;

    // —— 卡片 1：声音与震动 ——
    this._drawPanel(cardX, startY, contentW, card1H, 24, {});
    const rowH = 56;
    const row1Y = startY + 8;
    const row2Y = startY + 8 + rowH;

    // 行分隔线
    ctx.beginPath();
    ctx.moveTo(cardX + 22, row2Y);
    ctx.lineTo(cardX + contentW - 22, row2Y);
    ctx.strokeStyle = 'rgba(36,68,61,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const rows = [
      { id: 'toggleSound', y: row1Y, title: '音效', desc: '点击、倒水与过关提示音', on: sound },
      { id: 'toggleVibration', y: row2Y, title: '震动', desc: '操作时的触感反馈', on: vibration }
    ];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      buttons.push({ id: r.id, x: cardX + 8, y: r.y, w: contentW - 16, h: rowH, expand: 2 });
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = D.textPrimary || '#24443D';
      ctx.font = this._font(15, 'bold');
      ctx.fillText(r.title, cardX + 24, r.y + 20);
      ctx.fillStyle = D.textSecondary || '#66877D';
      ctx.font = this._font(11);
      ctx.fillText(r.desc, cardX + 24, r.y + 40);
      this._drawSwitch(cardX + contentW - 22 - 52, r.y + 13, 52, 30, r.on);
    }

    // —— 卡片 2：游戏进度 ——
    const card2Y = startY + card1H + gap;
    this._drawPanel(cardX, card2Y, contentW, card2H, 24, {});
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = D.textPrimary || '#24443D';
    ctx.font = this._font(14, 'bold');
    ctx.fillText('游戏进度', cardX + 24, card2Y + 26);
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(12);
    ctx.fillText('已完成 ' + completedCount + ' 关  ·  已获得 ' + totalStars + ' 颗星', cardX + 24, card2Y + 56);
    buttons.push(this._drawButton('clearProgress', cardX + 22, card2Y + 82, contentW - 44, 44, '清除游戏进度', {
      variant: 'danger', fontSize: 14, expand: 6
    }));

    // 底部提示
    ctx.textAlign = 'center';
    ctx.fillStyle = D.textSecondary || '#66877D';
    ctx.font = this._font(11);
    ctx.fillText('进度仅保存在本机，清除后无法恢复', cw / 2, card2Y + card2H + 26);

    // —— 二次确认弹窗 ——
    if (confirmClear) {
      ctx.fillStyle = D.overlayMask || 'rgba(31,75,61,0.42)';
      ctx.fillRect(0, 0, cw, ch);

      const modalW = Math.min(300, cw - 48);
      const modalH = 212;
      const modalX = (cw - modalW) / 2;
      const areaTop = safeTop + 6;
      const areaBottom = ch - safeBottom - 6;
      let modalY = areaTop + (areaBottom - areaTop - modalH) / 2;
      if (modalY < areaTop) modalY = areaTop;

      this._drawPanel(modalX, modalY, modalW, modalH, 26, {
        top: 'rgba(255,255,255,0.99)',
        bottom: 'rgba(240,251,245,0.98)',
        shadowColor: 'rgba(31,91,72,0.26)',
        shadowBlur: 28,
        shadowOffsetY: 10
      });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = D.textPrimary || '#24443D';
      ctx.font = this._font(20, 'bold');
      ctx.fillText('清除游戏进度？', cw / 2, modalY + 46);
      ctx.fillStyle = D.textSecondary || '#66877D';
      ctx.font = this._font(13);
      ctx.fillText('将清空所有通关记录与星星，', cw / 2, modalY + 84);
      ctx.fillText('此操作无法撤销。', cw / 2, modalY + 106);

      const innerX = modalX + 22;
      const innerW = modalW - 44;
      const bw = (innerW - 12) / 2;
      const by = modalY + 142;
      // 弹窗打开时只返回弹窗按钮，避免误触底层
      buttons.length = 0;
      buttons.push(this._drawButton('confirmClear', innerX, by, bw, 46, '确认清除', {
        variant: 'danger', fontSize: 14, expand: 4
      }));
      buttons.push(this._drawButton('cancelClear', innerX + bw + 12, by, bw, 46, '取消', {
        variant: 'secondary', fontSize: 14, expand: 4
      }));
    }

    ctx.restore();
    return buttons;
  }

  // ================================================================
  // 轻提示
  // toast = { text, until }；按 Date.now() 剩余时间衰减 alpha
  // ================================================================
  drawToast(cw, ch, toast) {
    if (!toast || !toast.text) return;
    const ctx = this.ctx;
    const D = this.DESIGN;
    const now = Date.now();
    const until = typeof toast.until === 'number' ? toast.until : now;
    const remaining = until - now;
    if (remaining <= 0) return;

    const total = D.toastDuration || 1800;
    let alpha = 1;
    if (remaining < 240) {
      alpha = remaining / 240;
    } else if (remaining < total) {
      alpha = Math.min(1, 0.2 + (total - remaining) / 160);
    }
    alpha = this._clamp(alpha, 0, 1);

    const text = String(toast.text);
    const font = this._font(13, 'bold');
    const tw = this._measureWidth(text, font);
    const pillW = Math.min(cw - 40, Math.max(120, tw + 44));
    const pillH = 40;
    const pillX = (cw - pillW) / 2;
    const pillY = ch - 164;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.shadowColor = 'rgba(31,75,61,0.25)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    this.drawRoundRect(pillX, pillY, pillW, pillH, 20);
    ctx.fillStyle = 'rgba(31,75,61,0.88)';
    ctx.fill();
    ctx.restore();

    this.drawRoundRect(pillX, pillY, pillW, pillH, 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cw / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  // ================================================================
  // 兼容旧辅助：撤销 / 重玩 / 提示图标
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

  _drawHintIcon(cx, cy, size) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = this._font(Math.max(9, size * 0.95), 'bold');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const prevFill = ctx.fillStyle;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillText('?', cx, cy + 0.5);
    ctx.fillStyle = prevFill;
  }
}

module.exports = Renderer;
