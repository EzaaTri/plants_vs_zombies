(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});

  // Visual sizing per plant type on 1152x648 board (cell 88.5x109)
  const PLANT_DRAW_SPEC = {
    sunflower:  { h: 86, offsetY: 34, offsetX: 0 },
    peashooter: { h: 84, offsetY: 34, offsetX: 2 },
    snowpea:    { h: 84, offsetY: 34, offsetX: 2 },
    repeater:   { h: 86, offsetY: 34, offsetX: 2 },
    wallnut:    { h: 80, offsetY: 34, offsetX: 0 },
    potatomine: { h: 74, offsetY: 34, offsetX: 0 },
    chomper:    { h: 98, offsetY: 36, offsetX: 8 },
    cherrybomb: { h: 82, offsetY: 34, offsetX: 0 },
    jalapeno:   { h: 92, offsetY: 36, offsetX: 0 }
  };

  // Visual sizing matched to trimmed zombie PNGs so all zombies share consistent PopCap stature
  const ZOMBIE_DRAW_SPEC = {
    zombie_normal_run:  { h: 120, offsetY: 40 },
    zombie_normal_eat:  { h: 120, offsetY: 40 },
    zombie_flag_walk:   { h: 148, offsetY: 40 },
    zombie_flag_eat:    { h: 144, offsetY: 40 },
    zombie_cone_walk:   { h: 146, offsetY: 40 },
    zombie_cone_eat:    { h: 138, offsetY: 40 },
    zombie_bucket_walk: { h: 134, offsetY: 40 }
  };

  class Renderer {
    constructor(canvas, assets) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.assets = assets;

      // Offscreen scratch canvas for silhouette tinting (frost chill & white hit flash)
      this.tintCanvas = document.createElement("canvas");
      this.tintCanvas.width = 240;
      this.tintCanvas.height = 240;
      this.tintCtx = this.tintCanvas.getContext("2d");

      this.setupHiDPI();
    }

    setupHiDPI() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const g = PvZ.GRID;
      this.canvas.width = g.CANVAS_W * dpr;
      this.canvas.height = g.CANVAS_H * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
    }

    drawTintedSprite(ctx, img, dx, dy, dw, dh, tintColor, tintAlpha) {
      const tw = Math.min(240, Math.max(4, Math.ceil(dw)));
      const th = Math.min(240, Math.max(4, Math.ceil(dh)));
      const tctx = this.tintCtx;
      tctx.clearRect(0, 0, tw, th);
      tctx.globalCompositeOperation = "source-over";
      tctx.globalAlpha = 1;
      tctx.drawImage(img, 0, 0, tw, th);

      tctx.globalCompositeOperation = "source-atop";
      tctx.fillStyle = tintColor;
      tctx.globalAlpha = tintAlpha;
      tctx.fillRect(0, 0, tw, th);
      tctx.globalCompositeOperation = "source-over";
      tctx.globalAlpha = 1;

      ctx.drawImage(this.tintCanvas, 0, 0, tw, th, dx, dy, dw, dh);
    }

    render(game) {
      const ctx = this.ctx;
      const g = PvZ.GRID;

      ctx.save();
      if (game.shakeTime > 0) {
        const mag = game.shakeIntensity * (game.shakeTime / game.shakeDuration);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      this.drawBackground(ctx, g, game);
      this.drawHoverHighlight(ctx, game);

      // Row-by-row depth ordering
      for (let row = 0; row < g.ROWS; row++) {
        const mower = game.lawnmowers[row];
        if (mower && !mower.spent) {
          this.drawLawnmower(ctx, mower);
        }

        for (let i = 0; i < game.plants.length; i++) {
          const p = game.plants[i];
          if (!p.dead && p.row === row) {
            this.drawPlant(ctx, p);
          }
        }

        const rowZombies = game.zombies.filter(function (z) {
          return !z.dead && z.row === row;
        });
        rowZombies.sort(function (a, b) {
          return a.x - b.x;
        });
        for (let i = 0; i < rowZombies.length; i++) {
          this.drawZombie(ctx, rowZombies[i]);
        }

        // Falling & headless dying zombies in this row
        if (game.deathEffects) {
          for (let i = 0; i < game.deathEffects.length; i++) {
            const de = game.deathEffects[i];
            if (!de.dead && de.row === row) {
              this.drawZombieDeath(ctx, de);
            }
          }
        }
      }

      // Per-frame sprite effects (Powie, Jalapeno fire, Burnt Zombies)
      for (let i = 0; i < game.effects.length; i++) {
        const fx = game.effects[i];
        if (!fx.dead) {
          this.drawSpriteEffect(ctx, fx);
        }
      }

      // Projectiles
      for (let i = 0; i < game.projectiles.length; i++) {
        const proj = game.projectiles[i];
        if (!proj.dead) {
          this.drawProjectile(ctx, proj);
        }
      }

      // Particles
      for (let i = 0; i < game.particles.length; i++) {
        const pt = game.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Suns
      for (let i = 0; i < game.suns.length; i++) {
        const sun = game.suns[i];
        if (!sun.dead) {
          this.drawSun(ctx, sun);
        }
      }

      // Floating text
      for (let i = 0; i < game.floatingTexts.length; i++) {
        const ft = game.floatingTexts[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = "700 22px Fredoka, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(35, 18, 6, 0.9)";
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }

    drawBackground(ctx, g, game) {
      const lvl = PvZ.LEVELS[game.currentLevelIndex];
      const isNight = lvl && lvl.theme === "night" && game.state !== "menu";
      const bg = this.assets.getImage(isNight ? "lawn_night" : "lawn_day");

      if (bg && bg.complete && bg.naturalWidth > 0) {
        ctx.drawImage(bg, 0, 0, g.CANVAS_W, g.CANVAS_H);
      } else {
        ctx.fillStyle = isNight ? "#1a3326" : "#4b962e";
        ctx.fillRect(0, 0, g.CANVAS_W, g.CANVAS_H);
      }
    }

    drawHoverHighlight(ctx, game) {
      if (!game.hoverCell) return;
      const g = PvZ.GRID;
      const row = game.hoverCell.row;
      const col = game.hoverCell.col;
      const x = g.LEFT + col * g.CELL_W;
      const y = g.TOP + row * g.CELL_H;
      const occupied = Boolean(game.getPlantAt(row, col));

      if (game.shovelActive) {
        if (!occupied) return;
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
        ctx.fillRect(x + 2, y + 2, g.CELL_W - 4, g.CELL_H - 4);
        ctx.strokeStyle = "#ffe55c";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 3, y + 3, g.CELL_W - 6, g.CELL_H - 6);
        ctx.restore();
        return;
      }

      if (game.selectedPlant) {
        const canPlace = !occupied && game.canAffordAndReady(game.selectedPlant);
        if (!canPlace) return;

        ctx.save();
        // Classic subtle row & column targeting highlight like real PvZ
        ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
        ctx.fillRect(g.LEFT, y, g.COLS * g.CELL_W, g.CELL_H);
        ctx.fillRect(x, g.TOP, g.CELL_W, g.ROWS * g.CELL_H);
        ctx.fillStyle = "rgba(255, 250, 195, 0.16)";
        ctx.fillRect(x, y, g.CELL_W, g.CELL_H);

        const animKey =
          game.selectedPlant === "wallnut"
            ? "wallnut_full"
            : game.selectedPlant === "chomper"
              ? "chomper_idle"
              : game.selectedPlant;
        const frame = this.assets.getFrame(animKey, 0);
        if (frame && frame.naturalWidth > 0) {
          const spec = PLANT_DRAW_SPEC[game.selectedPlant] || { h: 84, offsetY: 34, offsetX: 0 };
          const dh = spec.h;
          const dw = (frame.naturalWidth / Math.max(1, frame.naturalHeight)) * dh;
          const cx = x + g.CELL_W * 0.5 + spec.offsetX;
          const by = y + g.CELL_H * 0.5 + spec.offsetY;
          ctx.globalAlpha = 0.52;
          ctx.drawImage(frame, cx - dw * 0.5, by - dh, dw, dh);
        }
        ctx.restore();
      }
    }

    drawPlant(ctx, p) {
      ctx.save();

      // Ground shadow
      ctx.fillStyle = "rgba(12, 30, 6, 0.34)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 34, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Unarmed Potato Mine renders as authentic buried earthen mound (no progress bar!)
      if (p.type === "potatomine" && !p.armed) {
        const progress = 1 - p.armTimer / p.def.armTime;
        ctx.fillStyle = "#6e4621";
        ctx.strokeStyle = "#3d240d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 31, 24, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Peeking spud top slowly emerging from the soil
        ctx.fillStyle = "#c48c52";
        ctx.beginPath();
        ctx.arc(p.x, p.y + 29 - progress * 5, 11, Math.PI, 0);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
        return;
      }

      // Sunflower warm glow right before generating sun
      if (p.type === "sunflower" && p.glowTimer > 0) {
        ctx.save();
        ctx.globalAlpha = p.glowTimer * 0.58;
        const grad = ctx.createRadialGradient(p.x, p.y - 6, 6, p.x, p.y - 6, 48);
        grad.addColorStop(0, "#fff89e");
        grad.addColorStop(1, "rgba(255, 224, 71, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 6, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const animKey = p.getAnimKey();
      const timeForAnim =
        p.type === "cherrybomb" || p.type === "jalapeno"
          ? p.age
          : p.age + p.animOffset;
      const frame = this.assets.getFrame(animKey, timeForAnim);

      if (frame && frame.naturalWidth > 0) {
        const spec = PLANT_DRAW_SPEC[p.type] || { h: 84, offsetY: 34, offsetX: 0 };
        let scale = 1;
        if (p.type === "cherrybomb" || p.type === "jalapeno") {
          const fuseProg = Math.min(1, 1 - p.fuseTimer / p.def.fuseTime);
          scale = 1 + fuseProg * 0.25;
        }
        const kickX = p.recoil > 0 ? -p.recoil * 4 : 0;
        const dh = spec.h * scale;
        const dw = (frame.naturalWidth / Math.max(1, frame.naturalHeight)) * dh;
        const dx = p.x + spec.offsetX + kickX - dw * 0.5;
        const dy = p.y + spec.offsetY - dh;

        if (p.hurtFlash > 0) {
          this.drawTintedSprite(ctx, frame, dx, dy, dw, dh, "#ffffff", 0.45);
        } else {
          ctx.drawImage(frame, dx, dy, dw, dh);
        }
      }

      ctx.restore();
    }

    drawZombie(ctx, z) {
      ctx.save();

      // Ground shadow
      ctx.fillStyle = "rgba(12, 30, 6, 0.34)";
      ctx.beginPath();
      ctx.ellipse(z.x, z.y + 39, 25, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const animKey = z.getAnimKey();
      const frame = this.assets.getFrame(animKey, z.animTime);

      if (frame && frame.naturalWidth > 0) {
        const spec = ZOMBIE_DRAW_SPEC[animKey] || { h: 120, offsetY: 40 };
        const dh = spec.h;
        const dw = (frame.naturalWidth / Math.max(1, frame.naturalHeight)) * dh;
        const dx = z.x - dw * 0.5;
        const dy = z.y + spec.offsetY - dh;

        if (z.hurtFlash > 0) {
          this.drawTintedSprite(ctx, frame, dx, dy, dw, dh, "#ffffff", 0.48);
        } else if (z.chillTimer > 0) {
          this.drawTintedSprite(ctx, frame, dx, dy, dw, dh, "#4ac9ff", 0.42);
        } else {
          ctx.drawImage(frame, dx, dy, dw, dh);
        }
      }

      ctx.restore();
    }

    drawZombieDeath(ctx, de) {
      const frame = this.assets.getFrame(de.animKey, de.animTime);
      if (!frame || frame.naturalWidth === 0) return;

      const spec = ZOMBIE_DRAW_SPEC[de.animKey] || { h: 120, offsetY: 40 };
      const dh = spec.h;
      const dw = (frame.naturalWidth / Math.max(1, frame.naturalHeight)) * dh;

      // Split sprite vertically into Head (top ~38%) and Headless Body (bottom ~62%)
      const splitRatio = de.animKey.indexOf("cone") !== -1 || de.animKey.indexOf("flag") !== -1 ? 0.44 : 0.37;
      const srcSplitY = Math.floor(frame.naturalHeight * splitRatio);
      const bodySrcH = frame.naturalHeight - srcSplitY;
      const headDstH = dh * splitRatio;
      const bodyDstH = dh - headDstH;

      // Smooth fade out in the last 0.45s
      const fadeAlpha = de.age > de.duration - 0.45
        ? Math.max(0, (de.duration - de.age) / 0.45)
        : 1;

      ctx.save();
      ctx.globalAlpha = fadeAlpha;

      // 1. Draw collapsing headless body pivoted around its feet
      const footX = de.x + de.bodyOffsetX;
      const footY = de.y + spec.offsetY + de.bodyOffsetY;
      ctx.save();
      ctx.translate(footX, footY);
      ctx.fillStyle = "rgba(12, 30, 6, 0.26)";
      ctx.beginPath();
      ctx.ellipse(de.bodyAngle * 22, -2, 26 + de.bodyAngle * 14, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(de.bodyAngle);
      ctx.drawImage(
        frame,
        0, srcSplitY, frame.naturalWidth, bodySrcH,
        -dw * 0.5, -bodyDstH, dw, bodyDstH
      );
      ctx.restore();

      // 2. Draw popped-off bouncing head
      ctx.save();
      ctx.translate(de.headX, de.headY);
      ctx.rotate(de.headRot);
      ctx.drawImage(
        frame,
        0, 0, frame.naturalWidth, srcSplitY,
        -dw * 0.5, -headDstH * 0.5, dw, headDstH
      );
      ctx.restore();

      ctx.restore();
    }

    drawSpriteEffect(ctx, fx) {
      const frame = this.assets.getFrame(fx.animKey, fx.age);
      if (!frame || frame.naturalWidth === 0) return;

      const dh = fx.height;
      const dw = fx.width || (frame.naturalWidth / Math.max(1, frame.naturalHeight)) * dh;
      const dx = fx.x - dw * 0.5;
      const dy = fx.anchorBottom ? fx.y - dh : fx.y - dh * 0.5;

      ctx.save();
      if (fx.age > fx.duration - 0.25) {
        ctx.globalAlpha = Math.max(0, (fx.duration - fx.age) / 0.25);
      }
      ctx.drawImage(frame, dx, dy, dw, dh);
      ctx.restore();
    }

    drawProjectile(ctx, proj) {
      const img = this.assets.getImage(proj.isFrozen ? "snowpea" : "pea");
      ctx.save();
      if (img && img.naturalWidth > 0) {
        ctx.drawImage(img, proj.x - 14, proj.y - 14, 28, 28);
      } else {
        ctx.fillStyle = proj.isFrozen ? "#7ee3ff" : "#7ee640";
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawSun(ctx, sun) {
      const fadeAlpha =
        !sun.collecting && sun.landed && sun.age > sun.maxLife - 2.2
          ? 0.4 + Math.abs(Math.sin(sun.age * 10)) * 0.6
          : 1;

      ctx.save();
      ctx.globalAlpha = fadeAlpha;
      ctx.translate(sun.x, sun.y);

      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 38);
      grad.addColorStop(0, "rgba(255, 240, 120, 0.55)");
      grad.addColorStop(1, "rgba(255, 210, 50, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(sun.age * 0.6);
      const img = this.assets.getImage("sun");
      if (img && img.naturalWidth > 0) {
        ctx.drawImage(img, -34, -34, 68, 68);
      } else {
        ctx.fillStyle = "#ffe54c";
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawLawnmower(ctx, m) {
      const img = m.active
        ? this.assets.getFrame("lawnmower_active", m.animTime)
        : this.assets.getImage("lawnmower_idle");

      ctx.save();
      ctx.fillStyle = "rgba(12, 30, 6, 0.3)";
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 24, 30, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (img && img.naturalWidth > 0) {
        const dh = 66;
        const dw = (img.naturalWidth / Math.max(1, img.naturalHeight)) * dh;
        ctx.drawImage(img, m.x - dw * 0.5, m.y + 26 - dh, dw, dh);
      }
      ctx.restore();
    }
  }

  PvZ.Renderer = Renderer;
})(window);
