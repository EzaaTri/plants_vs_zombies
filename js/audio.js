(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.lastChompAt = 0;
      this.lastShootAt = 0;
      this.lastSplatAt = 0;
      this.lastGroanAt = 0;
      this.pools = {};
      this.preloadWavPools();
    }

    preloadWavPools() {
      const files = {
        plant: { src: "assets/sounds/plant.wav", size: 4, volume: 0.55 },
        splat: { src: "assets/sounds/splat3.wav", size: 5, volume: 0.42 },
        chomp: { src: "assets/sounds/chomp.wav", size: 3, volume: 0.48 },
        cherrybomb: { src: "assets/sounds/cherrybomb.wav", size: 2, volume: 0.7 },
        jalapeno: { src: "assets/sounds/jalapeno.wav", size: 2, volume: 0.7 },
        lawnmower: { src: "assets/sounds/lawnmower.wav", size: 2, volume: 0.6 },
        groan: { src: "assets/sounds/groan.wav", size: 2, volume: 0.45 },
        brainz: { src: "assets/sounds/brainz.wav", size: 1, volume: 0.7 },
        wave: { src: "assets/sounds/zombies_are_coming.wav", size: 1, volume: 0.65 },
        yuck: { src: "assets/sounds/yuck.wav", size: 2, volume: 0.55 }
      };

      Object.keys(files).forEach((key) => {
        const cfg = files[key];
        const items = [];
        for (let i = 0; i < cfg.size; i++) {
          const audio = new Audio();
          audio.preload = "none";
          audio.src = cfg.src;
          audio.volume = cfg.volume;
          items.push(audio);
        }
        this.pools[key] = { items: items, index: 0 };
      });
    }

    playWav(key) {
      if (!this.enabled) return false;
      const pool = this.pools[key];
      if (!pool || pool.items.length === 0) return false;
      const audio = pool.items[pool.index];
      pool.index = (pool.index + 1) % pool.items.length;
      try {
        audio.currentTime = 0;
        const p = audio.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () {});
        }
        return true;
      } catch (err) {
        return false;
      }
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(function () {});
      }
      return this.ctx;
    }

    toggle() {
      this.enabled = !this.enabled;
      if (!this.enabled) {
        Object.keys(this.pools).forEach((key) => {
          const pool = this.pools[key];
          if (!pool || !pool.items) return;
          for (let i = 0; i < pool.items.length; i++) {
            try {
              pool.items[i].pause();
              pool.items[i].currentTime = 0;
            } catch (err) {
              // Ignore media reset errors
            }
          }
        });
        if (this.ctx && this.ctx.state === "running") {
          this.ctx.suspend().catch(function () {});
        }
      } else if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(function () {});
      }
      return this.enabled;
    }

    playTone(opts) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + (opts.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(opts.freq, now);
      if (opts.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);
      }

      const vol = opts.volume || 0.12;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + opts.duration + 0.02);
    }

    sunCollect() {
      this.playTone({ type: "triangle", freq: 587, endFreq: 880, duration: 0.14, volume: 0.14 });
      this.playTone({ type: "sine", freq: 880, endFreq: 1175, duration: 0.16, delay: 0.06, volume: 0.12 });
    }

    plantPlace() {
      if (!this.playWav("plant")) {
        this.playTone({ type: "sine", freq: 180, endFreq: 310, duration: 0.1, volume: 0.15 });
      }
    }

    shovelDig() {
      this.playTone({ type: "sawtooth", freq: 240, endFreq: 110, duration: 0.12, volume: 0.09 });
    }

    shoot(isFrozen) {
      const now = performance.now();
      if (now - this.lastShootAt < 55) return;
      this.lastShootAt = now;
      if (isFrozen) {
        this.playTone({ type: "triangle", freq: 620, endFreq: 340, duration: 0.08, volume: 0.06 });
      } else {
        this.playTone({ type: "sine", freq: 440, endFreq: 210, duration: 0.07, volume: 0.06 });
      }
    }

    hit(armorType) {
      const now = performance.now();
      if (now - this.lastSplatAt < 70) return;
      this.lastSplatAt = now;
      if (armorType === "bucket") {
        this.playTone({ type: "square", freq: 720, endFreq: 490, duration: 0.07, volume: 0.07 });
      } else {
        this.playWav("splat");
      }
    }

    chomp() {
      const now = performance.now();
      if (now - this.lastChompAt < 650) return;
      this.lastChompAt = now;
      this.playWav("chomp");
    }

    gulp() {
      this.playWav("yuck");
    }

    groan() {
      const now = performance.now();
      if (now - this.lastGroanAt < 4500) return;
      this.lastGroanAt = now;
      this.playWav("groan");
    }

    explosion() {
      this.playWav("cherrybomb");
    }

    jalapeno() {
      this.playWav("jalapeno");
    }

    lawnmower() {
      this.playWav("lawnmower");
    }

    waveHorn() {
      this.playWav("wave");
    }

    victory() {
      const notes = [523, 659, 784, 1046];
      for (let i = 0; i < notes.length; i++) {
        this.playTone({
          type: "triangle",
          freq: notes[i],
          duration: i === notes.length - 1 ? 0.45 : 0.16,
          delay: i * 0.12,
          volume: 0.15
        });
      }
    }

    defeat() {
      this.playWav("brainz");
    }
  }

  PvZ.SoundEngine = SoundEngine;
})(window);
