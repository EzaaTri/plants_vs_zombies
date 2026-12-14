(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});
  let nextEntityId = 1;

  PvZ.gridToPixel = function (row, col) {
    const g = PvZ.GRID;
    return {
      x: g.LEFT + col * g.CELL_W + g.CELL_W * 0.5,
      y: g.TOP + row * g.CELL_H + g.CELL_H * 0.5
    };
  };

  PvZ.pixelToGrid = function (x, y) {
    const g = PvZ.GRID;
    const col = Math.floor((x - g.LEFT) / g.CELL_W);
    const row = Math.floor((y - g.TOP) / g.CELL_H);
    if (row < 0 || row >= g.ROWS || col < 0 || col >= g.COLS) {
      return null;
    }
    return { row: row, col: col };
  };

  class SpriteEffect {
    constructor(animKey, x, y, width, height, anchorBottom, duration) {
      this.animKey = animKey;
      this.x = x;
      this.y = y;
      this.width = width;
      this.height = height;
      this.anchorBottom = Boolean(anchorBottom);
      this.age = 0;
      this.duration = duration || 1.0;
      this.dead = false;
    }

    update(dt) {
      this.age += dt;
      if (this.age >= this.duration) {
        this.dead = true;
      }
    }
  }

  class ZombieDeathEffect {
    constructor(zombie, mowed) {
      this.x = zombie.x;
      this.y = zombie.y;
      this.row = zombie.row;
      this.animKey = zombie.getAnimKey();
      this.animTime = zombie.animTime;
      this.isChilled = zombie.chillTimer > 0;
      this.mowed = Boolean(mowed);
      this.age = 0;
      this.duration = this.mowed ? 0.95 : 1.75;
      this.dead = false;
      this.bodyThudDone = false;

      // Head pop physics (pops up and tumbles onto the grass like real PvZ!)
      this.headX = zombie.x - 4;
      this.headY = zombie.y - 54;
      this.headVx = this.mowed ? 175 + Math.random() * 60 : (Math.random() < 0.5 ? -42 : 34);
      this.headVy = this.mowed ? -230 : -155;
      this.headRot = 0;
      this.headRotVel = this.mowed ? 10 : (this.headVx > 0 ? 5.8 : -6.2);
      this.headBounced = false;
      this.groundY = zombie.y + 34;

      // Body stagger & collapse
      this.bodyAngle = 0;
      this.bodyOffsetX = 0;
      this.bodyOffsetY = 0;
    }

    update(dt, game) {
      this.age += dt;
      if (this.age >= this.duration) {
        this.dead = true;
        return;
      }

      // Head gravity + grass bounce
      if (this.headY < this.groundY || this.headVy < 0) {
        this.headVy += 680 * dt;
        this.headX += this.headVx * dt;
        this.headY += this.headVy * dt;
        this.headRot += this.headRotVel * dt;

        if (this.headY >= this.groundY) {
          this.headY = this.groundY;
          if (!this.headBounced) {
            this.headBounced = true;
            this.headVy = -115;
            this.headVx *= 0.55;
            this.headRotVel *= 0.55;
            if (game) game.spawnDirtBurst(this.headX, this.groundY + 4, 4, "#6f8c4e");
          } else {
            this.headVy = 0;
            this.headVx *= 0.6;
            this.headRotVel = 0;
          }
        }
      }

      if (this.mowed) {
        // Knocked backward dramatically by the lawnmower
        const p = Math.min(1, this.age / 0.55);
        this.bodyOffsetX = p * 85;
        this.bodyOffsetY = -Math.sin(p * Math.PI) * 34;
        this.bodyAngle = p * 1.48;
      } else if (this.age < 0.42) {
        // Brief headless stagger forward before collapsing
        this.bodyOffsetX -= 16 * dt;
        this.bodyAngle = Math.sin(this.age * 14) * 0.08;
      } else {
        // Topple smoothly backward onto the grass
        const fallT = Math.min(1, (this.age - 0.42) / 0.52);
        const eased = fallT * fallT;
        this.bodyAngle = eased * 1.46;
        if (fallT >= 1 && !this.bodyThudDone) {
          this.bodyThudDone = true;
          if (game) game.spawnDirtBurst(this.x + 28, this.y + 34, 8, "#587d2e");
        }
      }
    }
  }

  class Plant {
    constructor(type, row, col) {
      const def = PvZ.PLANT_MAP[type];
      const pos = PvZ.gridToPixel(row, col);
      this.id = nextEntityId++;
      this.type = type;
      this.def = def;
      this.row = row;
      this.col = col;
      this.x = pos.x;
      this.y = pos.y;
      this.hp = def.hp;
      this.maxHp = def.hp;
      this.age = 0;
      this.animOffset = Math.random() * 1.5;
      this.dead = false;
      this.hurtFlash = 0;
      this.recoil = 0;

      // Sunflower
      this.produceTimer = def.initialProduceDelay || 5.0;
      this.glowTimer = 0;

      // Shooters
      this.fireTimer = 0.5;
      this.burstRemaining = 0;
      this.burstTimer = 0;

      // Potato Mine
      this.armed = false;
      this.armTimer = def.armTime || 8.5;

      // Chomper
      this.chewTimer = 0;

      // Cherry Bomb / Jalapeno
      this.fuseTimer = def.fuseTime || 0.85;
    }

    getAnimKey() {
      switch (this.type) {
        case "sunflower":
          return "sunflower";
        case "peashooter":
          return "peashooter";
        case "snowpea":
          return "snowpea";
        case "repeater":
          return "repeater";
        case "wallnut": {
          const r = this.hp / this.maxHp;
          if (r > 0.66) return "wallnut_full";
          if (r > 0.33) return "wallnut_half";
          return "wallnut_dying";
        }
        case "potatomine":
          return "potatomine";
        case "chomper":
          return this.chewTimer > 0 ? "chomper_eat" : "chomper_idle";
        case "cherrybomb":
          return "cherrybomb";
        case "jalapeno":
          return "jalapeno";
        default:
          return "peashooter";
      }
    }

    takeDamage(amount) {
      this.hp -= amount;
      this.hurtFlash = 0.12;
      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
      }
    }

    update(dt, game) {
      this.age += dt;
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5);

      if (this.type === "sunflower") {
        this.produceTimer -= dt;
        if (this.produceTimer <= 1.2 && this.produceTimer > 0) {
          this.glowTimer = 1 - this.produceTimer / 1.2;
        } else {
          this.glowTimer = 0;
        }
        if (this.produceTimer <= 0) {
          this.produceTimer = this.def.produceInterval;
          this.glowTimer = 0;
          const offsetX = Math.random() * 44 - 22;
          const offsetY = 16 + Math.random() * 14;
          game.spawnSun(this.x, this.y - 14, this.x + offsetX, this.y + offsetY, 25, false);
        }
        return;
      }

      if (this.type === "peashooter" || this.type === "snowpea" || this.type === "repeater") {
        if (this.burstRemaining > 0) {
          this.burstTimer -= dt;
          if (this.burstTimer <= 0) {
            this.fireProjectile(game);
            this.burstRemaining--;
            this.burstTimer = this.def.burstDelay || 0.18;
          }
          return;
        }

        this.fireTimer -= dt;
        if (this.fireTimer <= 0 && game.hasZombieAhead(this.row, this.x - 16)) {
          this.fireProjectile(game);
          if (this.type === "repeater") {
            this.burstRemaining = 1;
            this.burstTimer = this.def.burstDelay;
          }
          this.fireTimer = this.def.fireRate;
        }
        return;
      }

      if (this.type === "potatomine") {
        if (!this.armed) {
          this.armTimer -= dt;
          if (this.armTimer <= 0) {
            this.armed = true;
            game.spawnDirtBurst(this.x, this.y + 24, 10);
          }
        } else {
          const target = game.findZombieInCell(this.row, this.x, 38);
          if (target) {
            game.detonatePotatoMine(this);
          }
        }
        return;
      }

      if (this.type === "chomper") {
        if (this.chewTimer > 0) {
          this.chewTimer = Math.max(0, this.chewTimer - dt);
        } else {
          const victim = game.findZombieForChomper(this);
          if (victim) {
            victim.armor = 0;
            victim.takeDamage(9999, false, game, false, false, true);
            this.chewTimer = this.def.chewTime;
            this.recoil = 1;
            game.sound.gulp();
            game.spawnDirtBurst(this.x + 28, this.y, 10, "#8f4fb8");
            game.spawnFloatingText(this.x + 12, this.y - 36, "NYAM!", "#e8b3ff");
          }
        }
        return;
      }

      if (this.type === "cherrybomb") {
        this.fuseTimer -= dt;
        if (this.fuseTimer <= 0) {
          game.detonateCherryBomb(this);
        }
        return;
      }

      if (this.type === "jalapeno") {
        this.fuseTimer -= dt;
        if (this.fuseTimer <= 0) {
          game.detonateJalapeno(this);
        }
      }
    }

    fireProjectile(game) {
      const isFrozen = this.type === "snowpea";
      this.recoil = 1;
      game.spawnProjectile(this.x + 26, this.y - 12, this.row, this.def.damage, isFrozen);
      game.sound.shoot(isFrozen);
    }
  }

  class Zombie {
    constructor(type, row, spawnX) {
      const def = PvZ.ZOMBIES[type];
      const pos = PvZ.gridToPixel(row, 0);
      this.id = nextEntityId++;
      this.type = type;
      this.def = def;
      this.row = row;
      this.x = spawnX;
      this.y = pos.y;
      this.hp = def.hp;
      this.maxHp = def.hp;
      this.armor = def.armor || 0;
      this.maxArmor = def.armor || 0;
      this.armorType = def.armorType || null;
      this.baseSpeed = def.speed;
      this.biteDps = def.biteDps;
      this.chillTimer = 0;
      this.hurtFlash = 0;
      this.animTime = Math.random() * 2;
      this.dead = false;
      this.eating = false;
    }

    getAnimKey() {
      if (this.eating) {
        if (this.type === "flag") return "zombie_flag_eat";
        if (this.armor > 0 && this.armorType === "cone") return "zombie_cone_eat";
        return "zombie_normal_eat";
      }
      if (this.type === "flag") return "zombie_flag_walk";
      if (this.armor > 0 && this.armorType === "cone") return "zombie_cone_walk";
      if (this.armor > 0 && this.armorType === "bucket") return "zombie_bucket_walk";
      return "zombie_normal_run";
    }

    getCurrentSpeed() {
      let spd = this.baseSpeed;
      if (this.chillTimer > 0) spd *= 0.5;
      return spd;
    }

    getCurrentBiteDps() {
      let dps = this.biteDps;
      if (this.chillTimer > 0) dps *= 0.5;
      return dps;
    }

    takeDamage(amount, isFrozen, game, burnDeath, mowedDeath, swallowed) {
      if (this.dead) return;
      this.hurtFlash = 0.1;

      if (isFrozen) {
        this.chillTimer = 4.5;
      }

      let remaining = amount;
      let hitArmorType = null;

      if (this.armor > 0) {
        hitArmorType = this.armorType;
        if (this.armor >= remaining) {
          this.armor -= remaining;
          remaining = 0;
        } else {
          remaining -= this.armor;
          this.armor = 0;
        }

        if (this.armor === 0) {
          game.spawnArmorBreak(this.x, this.y - 30, this.armorType);
          this.armorType = null;
        }
      }

      if (remaining > 0) {
        this.hp -= remaining;
      }

      if (game && game.sound && !burnDeath && !swallowed) {
        game.sound.hit(hitArmorType);
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        game.onZombieDefeated(this, Boolean(burnDeath), Boolean(mowedDeath), Boolean(swallowed));
      }
    }

    update(dt, game) {
      if (this.dead) return;
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.chillTimer > 0) this.chillTimer = Math.max(0, this.chillTimer - dt);

      const speedFactor = this.chillTimer > 0 ? 0.55 : 1.0;
      this.animTime += dt * speedFactor;

      const plant = game.findPlantBlockingZombie(this);
      if (plant) {
        this.eating = true;
        plant.takeDamage(this.getCurrentBiteDps() * dt);
        game.sound.chomp();
        return;
      }

      this.eating = false;
      // Stepped shambling cadence so feet feel planted on the grass like real PvZ
      const strideWave = 0.62 + 0.38 * Math.sin(this.animTime * Math.PI * 1.15);
      this.x -= this.getCurrentSpeed() * strideWave * dt;
    }
  }

  class Projectile {
    constructor(x, y, row, damage, isFrozen) {
      this.x = x;
      this.y = y;
      this.row = row;
      this.damage = damage;
      this.isFrozen = Boolean(isFrozen);
      this.speed = 390;
      this.dead = false;
    }

    update(dt, game) {
      this.x += this.speed * dt;
      if (this.x > PvZ.GRID.CANVAS_W + 30) {
        this.dead = true;
        return;
      }

      const target = game.findZombieHitByProjectile(this);
      if (target) {
        target.takeDamage(this.damage, this.isFrozen, game, false);
        game.spawnPeaSplash(this.x, this.y, this.isFrozen);
        this.dead = true;
      }
    }
  }

  class Sun {
    constructor(startX, startY, targetX, targetY, value, fromSky) {
      this.id = nextEntityId++;
      this.x = startX;
      this.y = startY;
      this.startX = startX;
      this.startY = startY;
      this.targetX = targetX;
      this.targetY = targetY;
      this.value = value || 25;
      this.fromSky = Boolean(fromSky);
      this.age = 0;
      this.maxLife = 10.5;
      this.arcTime = 0;
      this.landed = false;
      this.collecting = false;
      this.dead = false;
      this.radius = 30;
    }

    collect() {
      if (this.collecting) return false;
      this.collecting = true;
      return true;
    }

    update(dt, game) {
      this.age += dt;

      if (this.collecting) {
        const destX = 56;
        const destY = 24;
        const dx = destX - this.x;
        const dy = destY - this.y;
        const dist = Math.hypot(dx, dy);
        const speed = 820;
        if (dist <= speed * dt + 12) {
          this.dead = true;
          game.addSun(this.value);
        } else {
          this.x += (dx / dist) * speed * dt;
          this.y += (dy / dist) * speed * dt;
        }
        return;
      }

      if (this.fromSky) {
        if (!this.landed) {
          this.y += 60 * dt;
          if (this.y >= this.targetY) {
            this.y = this.targetY;
            this.landed = true;
          }
        }
      } else if (!this.landed) {
        this.arcTime += dt / 0.55;
        if (this.arcTime >= 1) {
          this.x = this.targetX;
          this.y = this.targetY;
          this.landed = true;
        } else {
          const t = this.arcTime;
          this.x = this.startX + (this.targetX - this.startX) * t;
          this.y = this.startY + (this.targetY - this.startY) * t - Math.sin(t * Math.PI) * 40;
        }
      }

      if (this.landed && this.age > this.maxLife) {
        this.dead = true;
      }
    }
  }

  class Lawnmower {
    constructor(row) {
      const pos = PvZ.gridToPixel(row, 0);
      this.row = row;
      this.x = PvZ.GRID.LEFT - 36;
      this.y = pos.y + 16;
      this.active = false;
      this.spent = false;
      this.animTime = 0;
      this.speed = 490;
    }

    activate(game) {
      if (this.active || this.spent) return;
      this.active = true;
      game.sound.lawnmower();
      game.triggerShake(5, 0.25);
    }

    update(dt, game) {
      if (!this.active || this.spent) return;
      this.animTime += dt;
      this.x += this.speed * dt;

      if (Math.random() < 0.7) {
        game.particles.push(
          new Particle(this.x - 24, this.y + 12, -90 - Math.random() * 60, -40 - Math.random() * 60, 4, "#67bd3a", 0.35)
        );
      }

      for (let i = 0; i < game.zombies.length; i++) {
        const z = game.zombies[i];
        if (!z.dead && z.row === this.row && Math.abs(z.x - this.x) < 42) {
          z.armor = 0;
          z.takeDamage(9999, false, game, false, true);
        }
      }

      if (this.x > PvZ.GRID.CANVAS_W + 70) {
        this.active = false;
        this.spent = true;
      }
    }
  }

  class Particle {
    constructor(x, y, vx, vy, size, color, life, gravity) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.size = size;
      this.color = color;
      this.life = life;
      this.maxLife = life;
      this.gravity = gravity !== undefined ? gravity : 280;
    }

    update(dt) {
      this.life -= dt;
      this.vy += this.gravity * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }
  }

  class FloatingText {
    constructor(x, y, text, color) {
      this.x = x;
      this.y = y;
      this.text = text;
      this.color = color || "#fff3a1";
      this.life = 0.95;
      this.maxLife = 0.95;
    }

    update(dt) {
      this.life -= dt;
      this.y -= 36 * dt;
    }
  }

  PvZ.SpriteEffect = SpriteEffect;
  PvZ.ZombieDeathEffect = ZombieDeathEffect;
  PvZ.Plant = Plant;
  PvZ.Zombie = Zombie;
  PvZ.Projectile = Projectile;
  PvZ.Sun = Sun;
  PvZ.Lawnmower = Lawnmower;
  PvZ.Particle = Particle;
  PvZ.FloatingText = FloatingText;
})(window);
