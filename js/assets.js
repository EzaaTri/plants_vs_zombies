(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});

  class AssetManager {
    constructor() {
      this.images = {};
      this.animations = {};
      this.total = 0;
      this.loaded = 0;
      this.ready = false;
      this.onProgress = null;
      this.onReady = null;
    }

    loadAll() {
      const staticImages = {
        lawn_day: "assets/images/bg/lawn.png",
        lawn_night: "assets/images/bg/lawn_night.png",
        sun: "assets/images/items/Sun.png",
        pea: "assets/images/items/Pea.png",
        snowpea: "assets/images/items/SnowPea.png",
        shovel: "assets/images/items/Shovel.png",
        lawnmower_idle: "assets/images/items/lawnMower_Idle.png"
      };

      const manifest = PvZ.SPRITE_MANIFEST || {};
      const tasks = [];

      Object.keys(staticImages).forEach((key) => {
        tasks.push({ kind: "static", key: key, src: staticImages[key] });
      });

      Object.keys(manifest).forEach((animKey) => {
        const entry = manifest[animKey];
        const frames = Array.isArray(entry.frames) ? entry.frames : [];
        this.animations[animKey] = {
          fps: entry.fps || 10,
          loop: entry.loop !== false,
          frames: new Array(frames.length)
        };
        frames.forEach((src, idx) => {
          tasks.push({ kind: "frame", key: animKey, index: idx, src: src });
        });
      });

      this.total = tasks.length;
      this.loaded = 0;

      if (this.total === 0) {
        this.ready = true;
        if (this.onReady) this.onReady();
        return;
      }

      const markDone = () => {
        this.loaded++;
        if (this.onProgress) {
          this.onProgress(this.loaded / this.total, this.loaded, this.total);
        }
        if (this.loaded >= this.total && !this.ready) {
          this.ready = true;
          if (this.onReady) this.onReady();
        }
      };

      tasks.forEach((task) => {
        const img = new Image();
        img.onload = () => {
          if (task.kind === "static") {
            this.images[task.key] = img;
          } else {
            this.animations[task.key].frames[task.index] = img;
          }
          markDone();
        };
        img.onerror = () => {
          markDone();
        };
        img.src = task.src;
      });
    }

    getImage(key) {
      return this.images[key] || null;
    }

    getFrame(animKey, timeSeconds, speedMultiplier) {
      const anim = this.animations[animKey];
      if (!anim || !anim.frames || anim.frames.length === 0) return null;
      const fps = anim.fps * (speedMultiplier || 1);
      const rawIndex = Math.floor(Math.max(0, timeSeconds) * fps);
      const idx = anim.loop
        ? rawIndex % anim.frames.length
        : Math.min(anim.frames.length - 1, rawIndex);
      return anim.frames[idx] || anim.frames[0] || null;
    }

    getAnimDuration(animKey) {
      const anim = this.animations[animKey];
      if (!anim || !anim.frames || anim.frames.length === 0) return 0.8;
      return anim.frames.length / Math.max(1, anim.fps);
    }
  }

  PvZ.AssetManager = AssetManager;
})(window);
