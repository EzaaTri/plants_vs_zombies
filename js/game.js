(function (global) {
  "use strict";

  const PvZ = (global.PvZ = global.PvZ || {});
  const HIGHSCORE_KEY = "pvz_kebun_endless_highscore";
  const PLAYER_NAME_KEY = "pvz_kebun_player_name";
  const UNLOCKED_STAGE_KEY = "pvz_kebun_unlocked_stage";
  const CURRENT_STAGE_KEY = "pvz_kebun_current_stage";

  class GameEngine {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.boardContainer = document.getElementById("board-container");

      this.assets = new PvZ.AssetManager();
      this.assets.loadAll();

      this.renderer = new PvZ.Renderer(this.canvas, this.assets);
      this.sound = new PvZ.SoundEngine();

      // In-game overlaid HUD refs
      this.elHudTop = document.getElementById("pvz-hud-top");
      this.elCornerControls = document.getElementById("pvz-corner-controls");
      this.elBottomHud = document.getElementById("pvz-bottom-hud");
      this.elSunCount = document.getElementById("sun-count");
      this.elSeedPackets = document.getElementById("seed-packets");
      this.elShovel = document.getElementById("btn-shovel");
      this.elLevelReadout = document.getElementById("level-readout");
      this.elWaveBanner = document.getElementById("wave-banner");
      this.elWaveBannerText = document.getElementById("wave-banner-text");
      this.elReadyBanner = document.getElementById("ready-banner");
      this.elReadyBannerText = document.getElementById("ready-banner-text");
      this.elDragGhost = document.getElementById("drag-ghost");
      this.elDragGhostImg = document.getElementById("drag-ghost-img");

      this.elProgressShell = document.getElementById("progress-shell");
      this.elProgressFill = document.getElementById("progress-fill");
      this.elProgressFlags = document.getElementById("progress-flags");
      this.elProgressHead = document.getElementById("progress-head");
      this.elScoreBox = document.getElementById("score-box");
      this.elScoreValue = document.getElementById("score-value");
      this.elEndlessWave = document.getElementById("endless-wave");
      this.elPlayerNameDisplay = document.getElementById("player-name-display");
      this.elBtnPlayPrefix = document.getElementById("btn-play-prefix");
      this.elBtnPlayStage = document.getElementById("btn-play-stage");
      this.elStagesGrid = document.getElementById("stages-grid");
      this.elStageProgressNote = document.getElementById("stage-progress-note");

      this.elOverlayMenu = document.getElementById("overlay-menu");
      this.elOverlayLevels = document.getElementById("overlay-levels");
      this.elOverlayOptions = document.getElementById("overlay-options");
      this.elOverlayRename = document.getElementById("overlay-rename");
      this.elInputPlayerName = document.getElementById("input-player-name");
      this.elOverlayPause = document.getElementById("overlay-pause");
      this.elOverlayResult = document.getElementById("overlay-result");
      this.elOverlayAlmanac = document.getElementById("overlay-almanac");
      this.elResultPanel = document.getElementById("result-panel");
      this.elResultTitle = document.getElementById("result-title");
      this.elResultDesc = document.getElementById("result-desc");
      this.elResultStats = document.getElementById("result-stats");
      this.elBtnResultPrimary = document.getElementById("btn-result-primary");
      this.elAlmanacBody = document.getElementById("almanac-body");

      this.btnPause = document.getElementById("btn-pause");
      this.btnSound = document.getElementById("btn-sound");
      this.btnSpeed = document.getElementById("btn-speed");
      this.btnOptSound = document.getElementById("btn-opt-sound");
      this.btnOptSpeed = document.getElementById("btn-opt-speed");
      this.btnOptFullscreen = document.getElementById("btn-opt-fullscreen");
      this.btnFullscreenMenu = document.getElementById("btn-fullscreen-menu");
      this.btnFullscreenGame = document.getElementById("btn-fullscreen-game");

      // Core state
      this.state = "menu";
      this.stateBeforeAlmanac = null;
      this.unlockedStage = this.loadUnlockedStage();
      this.adventureLevelIndex = this.loadCurrentStage();
      this.currentLevelIndex = this.adventureLevelIndex;
      this.speedMultiplier = 1;
      this.highScore = this.loadHighScore();
      this.playerName = this.loadPlayerName();

      this.sun = 150;
      this.score = 0;
      this.zombiesDefeated = 0;
      this.plantsPlanted = 0;
      this.elapsedTime = 0;

      // Selection & Drag-and-drop state
      this.selectedPlant = null;
      this.shovelActive = false;
      this.hoverCell = null;
      this.hoveringSun = false;
      this.dragState = {
        active: false,
        kind: null, // "plant" | "shovel"
        plantId: null,
        startX: 0,
        startY: 0,
        moved: false,
        wasSelectedBefore: false
      };

      this.plants = [];
      this.zombies = [];
      this.projectiles = [];
      this.suns = [];
      this.lawnmowers = [];
      this.effects = [];
      this.deathEffects = [];
      this.particles = [];
      this.floatingTexts = [];
      this.cooldowns = {};
      this.seedCardEls = {};

      // Wave scheduling
      this.waveIndex = 0;
      this.waveTimer = 0;
      this.pendingVictory = false;
      this.victoryDelayTimer = 0;
      this.spawnQueue = [];
      this.totalPlannedZombies = 0;
      this.spawnedZombies = 0;
      this.endlessWaveNum = 0;
      this.skySunTimer = 5;

      // Screen shake & banners
      this.shakeTime = 0;
      this.shakeDuration = 0.25;
      this.shakeIntensity = 0;
      this.bannerTimer = 0;
      this.readySequenceTimer = 0;
      this.readyStep = -1;

      this.lastFrameTime = 0;

      this.buildSeedBank();
      this.bindUI();
      this.resetEntitiesForPreview();
      this.updateHighScoreDisplay();
      this.renderAlmanac("plants");

      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    loadHighScore() {
      try {
        const raw = localStorage.getItem(HIGHSCORE_KEY);
        return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
      } catch (err) {
        return 0;
      }
    }

    saveHighScore(val) {
      if (val <= this.highScore) return;
      this.highScore = val;
      try {
        localStorage.setItem(HIGHSCORE_KEY, String(val));
      } catch (err) {
        // Ignore storage errors
      }
      this.updateHighScoreDisplay();
    }

    sanitizePlayerName(raw) {
      const cleaned = String(raw || "")
        .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 16);
      return cleaned || "Pemain";
    }

    loadPlayerName() {
      try {
        const raw = localStorage.getItem(PLAYER_NAME_KEY);
        return this.sanitizePlayerName(raw);
      } catch (err) {
        return "Pemain";
      }
    }

    savePlayerName(name) {
      const cleaned = this.sanitizePlayerName(name);
      this.playerName = cleaned;
      try {
        localStorage.setItem(PLAYER_NAME_KEY, cleaned);
      } catch (err) {
        // Ignore storage errors
      }
      this.updateHighScoreDisplay();
    }

    loadUnlockedStage() {
      try {
        const raw = localStorage.getItem(UNLOCKED_STAGE_KEY);
        const val = raw ? parseInt(raw, 10) : 0;
        const maxIdx = Math.max(0, PvZ.STAGES.length - 1);
        return Number.isFinite(val) ? Math.min(maxIdx, Math.max(0, val)) : 0;
      } catch (err) {
        return 0;
      }
    }

    loadCurrentStage() {
      try {
        const raw = localStorage.getItem(CURRENT_STAGE_KEY);
        const val = raw ? parseInt(raw, 10) : 0;
        const maxAllowed = this.loadUnlockedStage();
        return Number.isFinite(val) ? Math.min(maxAllowed, Math.max(0, val)) : 0;
      } catch (err) {
        return 0;
      }
    }

    saveStageProgress(currentIdx, unlockedIdx) {
      const maxIdx = Math.max(0, PvZ.STAGES.length - 1);
      this.unlockedStage = Math.min(maxIdx, Math.max(this.unlockedStage, unlockedIdx));
      this.adventureLevelIndex = Math.min(this.unlockedStage, Math.max(0, currentIdx));
      try {
        localStorage.setItem(UNLOCKED_STAGE_KEY, String(this.unlockedStage));
        localStorage.setItem(CURRENT_STAGE_KEY, String(this.adventureLevelIndex));
      } catch (err) {
        // Ignore storage errors
      }
      this.updateHighScoreDisplay();
    }

    resetStageProgress() {
      this.unlockedStage = 0;
      this.adventureLevelIndex = 0;
      try {
        localStorage.setItem(UNLOCKED_STAGE_KEY, "0");
        localStorage.setItem(CURRENT_STAGE_KEY, "0");
      } catch (err) {
        // Ignore storage errors
      }
      this.updateHighScoreDisplay();
    }

    renderStagesGrid() {
      if (!this.elStagesGrid) return;
      this.elStagesGrid.replaceChildren();

      if (this.elStageProgressNote) {
        this.elStageProgressNote.textContent =
          "Terbuka " + (this.unlockedStage + 1) + " dari " + PvZ.STAGES.length + " stage.";
      }

      PvZ.STAGES.forEach((stg, idx) => {
        const unlocked = idx <= this.unlockedStage;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pvz-stage-btn";
        if (idx === this.adventureLevelIndex) btn.classList.add("is-current");
        if (!unlocked) btn.classList.add("is-locked");
        btn.disabled = !unlocked;

        const themeLabel = stg.theme === "night" ? "Malam" : "Siang";
        const metaText = unlocked ? themeLabel : "Terkunci";

        const titleSpan = document.createElement("span");
        titleSpan.textContent = "STAGE " + stg.stageNum;
        const metaSpan = document.createElement("span");
        metaSpan.className = "pvz-stage-btn-meta";
        metaSpan.textContent = metaText;
        btn.appendChild(titleSpan);
        btn.appendChild(metaSpan);

        btn.addEventListener("click", () => {
          if (!unlocked) return;
          this.sound.ensureContext();
          this.saveStageProgress(idx, this.unlockedStage);
          this.elOverlayLevels.hidden = true;
          this.startLevel(idx);
        });

        this.elStagesGrid.appendChild(btn);
      });
    }

    updateHighScoreDisplay() {
      if (this.elPlayerNameDisplay) {
        this.elPlayerNameDisplay.textContent = this.playerName + "!";
      }
      if (this.elBtnPlayPrefix) {
        this.elBtnPlayPrefix.textContent = this.adventureLevelIndex > 0 ? "LANJUT" : "MULAI";
      }
      if (this.elBtnPlayStage) {
        this.elBtnPlayStage.textContent = "STAGE " + (this.adventureLevelIndex + 1);
      }
      this.renderStagesGrid();
    }

    getPlantPreviewSrc(plantId) {
      const animKey =
        plantId === "wallnut"
          ? "wallnut_full"
          : plantId === "chomper"
            ? "chomper_idle"
            : plantId;
      return this.getFirstFrameSrc(animKey) || (PvZ.PLANT_MAP[plantId] ? PvZ.PLANT_MAP[plantId].card : "");
    }

    buildSeedBank() {
      this.elSeedPackets.replaceChildren();
      this.seedCardEls = {};

      PvZ.PLANTS.forEach((plant) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "seed-card";
        btn.dataset.plantId = plant.id;
        btn.setAttribute("aria-label", plant.fullName + " " + plant.cost + " matahari");
        btn.title = plant.fullName + " (" + plant.cost + " matahari, klik atau seret)";

        const keyBadge = document.createElement("span");
        keyBadge.className = "seed-key";
        keyBadge.textContent = plant.key;

        const img = document.createElement("img");
        img.className = "seed-card-img";
        img.src = plant.card;
        img.alt = plant.fullName;
        img.draggable = false;

        const cooldownEl = document.createElement("span");
        cooldownEl.className = "seed-cooldown";

        btn.appendChild(keyBadge);
        btn.appendChild(img);
        btn.appendChild(cooldownEl);

        // Support BOTH drag-and-drop AND click-to-plant
        btn.addEventListener("pointerdown", (e) => {
          if (e.button !== 0 || this.state !== "playing") return;
          if (!this.canAffordAndReady(plant.id)) return;
          e.preventDefault();
          this.sound.ensureContext();
          const wasSame = this.selectedPlant === plant.id;
          this.selectedPlant = plant.id;
          this.shovelActive = false;
          this.dragState = {
            active: true,
            kind: "plant",
            plantId: plant.id,
            startX: e.clientX,
            startY: e.clientY,
            moved: false,
            wasSelectedBefore: wasSame
          };
          this.showDragGhost(this.getPlantPreviewSrc(plant.id), false, e.clientX, e.clientY);
          this.syncHud();
          this.syncCursorClass();
        });

        this.elSeedPackets.appendChild(btn);
        this.seedCardEls[plant.id] = { btn: btn, cooldownEl: cooldownEl };
      });
    }

    bindUI() {
      // Tombstone 3 Slabs: MULAI STAGE, PILIH STAGE, PENGATURAN
      document.getElementById("btn-play-adventure").addEventListener("click", () => {
        this.sound.ensureContext();
        this.startLevel(this.adventureLevelIndex);
      });

      document.getElementById("btn-open-levels").addEventListener("click", () => {
        this.renderStagesGrid();
        this.elOverlayLevels.hidden = false;
      });
      document.getElementById("btn-close-levels").addEventListener("click", () => {
        this.elOverlayLevels.hidden = true;
      });

      // Pengaturan Slab & Gravestone Dialog
      document.getElementById("btn-options").addEventListener("click", () => {
        this.syncOptionButtons();
        this.elOverlayOptions.hidden = false;
      });
      document.getElementById("btn-close-options").addEventListener("click", () => {
        this.elOverlayOptions.hidden = true;
      });
      const btnReset = document.getElementById("btn-reset-progress");
      if (btnReset) {
        btnReset.addEventListener("click", () => {
          this.resetStageProgress();
          this.elOverlayOptions.hidden = true;
        });
      }

      // Hanging Sign Player Rename Dialog
      document.getElementById("btn-rename-player").addEventListener("click", () => {
        this.elInputPlayerName.value = this.playerName;
        this.elOverlayRename.hidden = false;
        this.elInputPlayerName.focus();
        this.elInputPlayerName.select();
      });
      document.getElementById("btn-save-name").addEventListener("click", () => {
        this.savePlayerName(this.elInputPlayerName.value);
        this.elOverlayRename.hidden = true;
      });
      document.getElementById("btn-cancel-name").addEventListener("click", () => {
        this.elOverlayRename.hidden = true;
      });
      this.elInputPlayerName.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          this.savePlayerName(this.elInputPlayerName.value);
          this.elOverlayRename.hidden = true;
        } else if (e.key === "Escape") {
          this.elOverlayRename.hidden = true;
        }
      });

      // Shovel supports BOTH drag-and-drop AND click-to-dig
      this.elShovel.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || this.state !== "playing") return;
        e.preventDefault();
        this.sound.ensureContext();
        const wasActive = this.shovelActive;
        this.shovelActive = true;
        this.selectedPlant = null;
        this.dragState = {
          active: true,
          kind: "shovel",
          plantId: null,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
          wasSelectedBefore: wasActive
        };
        this.showDragGhost("assets/images/items/Shovel.png", true, e.clientX, e.clientY);
        this.syncHud();
        this.syncCursorClass();
      });

      // Global pointermove & pointerup for silky drag-and-drop across the entire stage
      window.addEventListener("pointermove", (e) => this.handleGlobalPointerMove(e));
      window.addEventListener("pointerup", (e) => this.handleGlobalPointerUp(e));
      window.addEventListener("pointercancel", () => this.cancelDrag());

      // Top-right carved stone controls
      this.btnPause.addEventListener("click", () => {
        if (this.state === "playing") this.pauseGame();
        else if (this.state === "paused") this.resumeGame();
      });

      const toggleSpeed = () => {
        this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
        this.syncOptionButtons();
      };
      this.btnSpeed.addEventListener("click", toggleSpeed);
      this.btnOptSpeed.addEventListener("click", toggleSpeed);

      const toggleSound = () => {
        this.sound.toggle();
        this.syncOptionButtons();
      };
      this.btnSound.addEventListener("click", toggleSound);
      this.btnOptSound.addEventListener("click", toggleSound);

      // Fullscreen toggle (Menu button, In-game button, Pengaturan button, and F shortcut)
      const toggleFullscreen = () => this.toggleFullscreen();
      if (this.btnFullscreenMenu) this.btnFullscreenMenu.addEventListener("click", toggleFullscreen);
      if (this.btnFullscreenGame) this.btnFullscreenGame.addEventListener("click", toggleFullscreen);
      if (this.btnOptFullscreen) this.btnOptFullscreen.addEventListener("click", toggleFullscreen);
      document.addEventListener("fullscreenchange", () => this.syncOptionButtons());
      document.addEventListener("webkitfullscreenchange", () => this.syncOptionButtons());

      // Pause & Result dialog buttons
      document.getElementById("btn-resume").addEventListener("click", () => this.resumeGame());
      document.getElementById("btn-restart-pause").addEventListener("click", () => {
        this.startLevel(this.currentLevelIndex);
      });
      document.getElementById("btn-almanac-pause").addEventListener("click", () => this.openAlmanac());
      document.getElementById("btn-menu").addEventListener("click", () => this.showMenu());
      document.getElementById("btn-result-menu").addEventListener("click", () => this.showMenu());

      this.elBtnResultPrimary.addEventListener("click", () => {
        const maxStageIdx = PvZ.STAGES.length - 1;
        if (this.state === "victory") {
          if (this.currentLevelIndex < maxStageIdx) {
            const nextIdx = this.currentLevelIndex + 1;
            this.saveStageProgress(nextIdx, nextIdx);
            this.startLevel(nextIdx);
          } else {
            this.saveStageProgress(0, this.unlockedStage);
            this.startLevel(0);
          }
        } else {
          this.startLevel(this.currentLevelIndex);
        }
      });

      // Almanac modal
      document.getElementById("btn-almanac").addEventListener("click", () => this.openAlmanac());
      document.getElementById("btn-close-almanac").addEventListener("click", () => this.closeAlmanac());

      const tabs = [
        { id: "tab-plants", mode: "plants" },
        { id: "tab-zombies", mode: "zombies" },
        { id: "tab-controls", mode: "controls" }
      ];
      tabs.forEach((tab) => {
        const el = document.getElementById(tab.id);
        el.addEventListener("click", () => {
          tabs.forEach((t) => {
            const btn = document.getElementById(t.id);
            const active = t.id === tab.id;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", String(active));
          });
          this.renderAlmanac(tab.mode);
        });
      });

      // Canvas click (for collecting sun or click-then-click planting) & right-click cancel
      this.canvas.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || this.state !== "playing") return;
        this.handleCanvasTap(e);
      });

      this.boardContainer.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this.clearSelection();
      });

      this.boardContainer.addEventListener("pointerleave", () => {
        if (!this.dragState.active) {
          this.hoverCell = null;
          this.hoveringSun = false;
          this.elDragGhost.hidden = true;
          this.syncCursorClass();
        }
      });

      // Keyboard shortcuts
      window.addEventListener("keydown", (e) => {
        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea") return;

        if (!this.elOverlayRename.hidden) {
          if (e.key === "Escape") this.elOverlayRename.hidden = true;
          return;
        }

        if (e.key.toLowerCase() === "f") {
          e.preventDefault();
          this.toggleFullscreen();
          return;
        }

        if (!this.elOverlayAlmanac.hidden) {
          if (e.key === "Escape") this.closeAlmanac();
          return;
        }
        if (!this.elOverlayOptions.hidden) {
          if (e.key === "Escape") this.elOverlayOptions.hidden = true;
          return;
        }
        if (this.elOverlayLevels && !this.elOverlayLevels.hidden) {
          if (e.key === "Escape") this.elOverlayLevels.hidden = true;
          return;
        }
        if (this.state !== "playing" && this.state !== "paused") return;

        if (e.key === " " || e.key.toLowerCase() === "p") {
          e.preventDefault();
          if (this.state === "playing") this.pauseGame();
          else if (this.state === "paused") this.resumeGame();
          return;
        }

        if (this.state !== "playing") return;

        if (e.key === "Escape") {
          this.clearSelection();
        } else if (e.key.toLowerCase() === "s") {
          this.toggleShovel();
        } else if (e.key >= "1" && e.key <= String(PvZ.PLANTS.length)) {
          const idx = parseInt(e.key, 10) - 1;
          this.selectPlant(PvZ.PLANTS[idx].id);
        }
      });
    }

    showDragGhost(src, isShovel, clientX, clientY) {
      if (!src) return;
      this.elDragGhostImg.src = src;
      this.elDragGhost.classList.toggle("is-shovel", Boolean(isShovel));
      this.positionDragGhost(clientX, clientY);
      this.elDragGhost.hidden = false;
    }

    positionDragGhost(clientX, clientY) {
      const rect = this.boardContainer.getBoundingClientRect();
      this.elDragGhost.style.left = clientX - rect.left + "px";
      this.elDragGhost.style.top = clientY - rect.top + "px";
    }

    handleGlobalPointerMove(e) {
      if (this.state !== "playing") return;

      const pt = this.getCanvasPoint(e);
      const insideBoard =
        pt.x >= 0 && pt.x <= PvZ.GRID.CANVAS_W && pt.y >= 0 && pt.y <= PvZ.GRID.CANVAS_H;

      if (this.dragState.active) {
        if (!this.dragState.moved) {
          const dist = Math.hypot(e.clientX - this.dragState.startX, e.clientY - this.dragState.startY);
          if (dist > 10) this.dragState.moved = true;
        }
        this.positionDragGhost(e.clientX, e.clientY);
        this.hoverCell = insideBoard ? PvZ.pixelToGrid(pt.x, pt.y) : null;
        this.hoveringSun = false;
        this.syncCursorClass();
        return;
      }

      if (insideBoard) {
        this.hoveringSun = !this.selectedPlant && !this.shovelActive && Boolean(this.findSunAt(pt.x, pt.y));
        this.hoverCell = PvZ.pixelToGrid(pt.x, pt.y);

        if (this.selectedPlant || this.shovelActive) {
          this.positionDragGhost(e.clientX, e.clientY);
          this.elDragGhost.hidden = false;
        } else {
          this.elDragGhost.hidden = true;
        }
        this.syncCursorClass();
      }
    }

    handleGlobalPointerUp(e) {
      if (!this.dragState.active) return;

      const drag = this.dragState;
      this.dragState = {
        active: false,
        kind: null,
        plantId: null,
        startX: 0,
        startY: 0,
        moved: false,
        wasSelectedBefore: false
      };

      if (this.state !== "playing") {
        this.clearSelection();
        return;
      }

      // Case 1: User dragged from Seed Bank or Shovel onto the lawn -> Drop to plant/dig!
      if (drag.moved) {
        const pt = this.getCanvasPoint(e);
        const cell = PvZ.pixelToGrid(pt.x, pt.y);
        if (cell) {
          if (drag.kind === "plant" && drag.plantId) {
            this.tryPlantAt(drag.plantId, cell.row, cell.col);
          } else if (drag.kind === "shovel") {
            this.tryDigAt(cell.row, cell.col);
          }
        }
        this.clearSelection();
        return;
      }

      // Case 2: User simply clicked the card or shovel -> toggle click-to-plant mode
      if (drag.wasSelectedBefore) {
        this.clearSelection();
      } else {
        this.syncHud();
        this.syncCursorClass();
      }
    }

    cancelDrag() {
      if (this.dragState.active) {
        this.dragState.active = false;
        this.clearSelection();
      }
    }

    isFullscreenActive() {
      return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    toggleFullscreen() {
      const target = document.documentElement;
      if (this.isFullscreenActive()) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) {
          Promise.resolve(exitFn.call(document)).catch(function () {});
        }
      } else {
        const reqFn = target.requestFullscreen || target.webkitRequestFullscreen;
        if (reqFn) {
          Promise.resolve(reqFn.call(target)).catch(function () {});
        }
      }
    }

    syncOptionButtons() {
      const soundOn = this.sound.enabled;
      const fsActive = this.isFullscreenActive();

      this.btnSpeed.textContent = this.speedMultiplier + "x";
      this.btnSpeed.classList.toggle("is-active", this.speedMultiplier === 2);
      this.btnOptSpeed.textContent = "TEMPO: " + this.speedMultiplier + "x";

      this.btnSound.textContent = soundOn ? "Suara" : "Senyap";
      this.btnSound.setAttribute("aria-pressed", String(soundOn));
      this.btnSound.classList.toggle("is-muted", !soundOn);
      this.btnOptSound.textContent = soundOn ? "SUARA: HIDUP" : "SUARA: MATI";

      const fsShort = fsActive ? "Keluar Penuh" : "Layar Penuh";
      if (this.btnFullscreenMenu) {
        this.btnFullscreenMenu.textContent = fsShort;
        this.btnFullscreenMenu.setAttribute("aria-pressed", String(fsActive));
        this.btnFullscreenMenu.classList.toggle("is-active", fsActive);
      }
      if (this.btnFullscreenGame) {
        this.btnFullscreenGame.textContent = fsShort;
        this.btnFullscreenGame.setAttribute("aria-pressed", String(fsActive));
        this.btnFullscreenGame.classList.toggle("is-active", fsActive);
      }
      if (this.btnOptFullscreen) {
        this.btnOptFullscreen.textContent = fsActive ? "LAYAR PENUH: AKTIF" : "LAYAR PENUH: MATI";
      }
    }

    tryPlantAt(plantId, row, col) {
      const occupied = this.getPlantAt(row, col);
      if (occupied || !this.canAffordAndReady(plantId)) return false;

      const def = PvZ.PLANT_MAP[plantId];
      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      const cdScale = (lvl && lvl.cooldownScale) || 1;
      this.sun -= def.cost;
      this.cooldowns[def.id] = def.cooldown * cdScale;
      const plant = new PvZ.Plant(def.id, row, col);
      this.plants.push(plant);
      this.plantsPlanted++;
      this.sound.plantPlace();
      this.spawnDirtBurst(plant.x, plant.y + 24, 9);
      this.syncHud();
      return true;
    }

    tryDigAt(row, col) {
      const existing = this.getPlantAt(row, col);
      if (!existing) return false;
      existing.dead = true;
      this.sound.shovelDig();
      this.spawnDirtBurst(existing.x, existing.y + 18, 12);
      return true;
    }

    handleCanvasTap(e) {
      this.sound.ensureContext();
      const pt = this.getCanvasPoint(e);

      // Priority 1: Collect sun (even if carrying a plant, clicking a sun collects it cleanly!)
      const sun = this.findSunAt(pt.x, pt.y);
      if (sun && sun.collect()) {
        this.sound.sunCollect();
        this.spawnFloatingText(sun.x, sun.y - 16, "+" + sun.value, "#ffe854");
        return;
      }

      const cell = PvZ.pixelToGrid(pt.x, pt.y);
      if (!cell) {
        this.clearSelection();
        return;
      }

      if (this.shovelActive) {
        this.tryDigAt(cell.row, cell.col);
        this.clearSelection();
        return;
      }

      if (this.selectedPlant) {
        if (this.tryPlantAt(this.selectedPlant, cell.row, cell.col)) {
          this.clearSelection();
        }
      }
    }

    resetEntitiesForPreview() {
      this.plants = [];
      this.zombies = [];
      this.projectiles = [];
      this.suns = [];
      this.effects = [];
      this.deathEffects = [];
      this.particles = [];
      this.floatingTexts = [];
      this.lawnmowers = [];
      for (let r = 0; r < PvZ.GRID.ROWS; r++) {
        this.lawnmowers.push(new PvZ.Lawnmower(r));
      }
      this.cooldowns = {};
      PvZ.PLANTS.forEach((p) => {
        this.cooldowns[p.id] = 0;
      });
      this.syncHud();
    }

    setInGameHudVisible(visible) {
      this.elHudTop.hidden = !visible;
      this.elCornerControls.hidden = !visible;
      this.elBottomHud.hidden = !visible;
    }

    startLevel(levelIndex) {
      const maxIdx = Math.max(0, PvZ.LEVELS.length - 1);
      const safeIndex = Math.min(maxIdx, Math.max(0, Number(levelIndex) || 0));
      this.currentLevelIndex = safeIndex;
      const lvl = PvZ.LEVELS[safeIndex];

      this.resetEntitiesForPreview();
      this.state = "playing";
      this.sun = lvl.startSun;
      this.score = 0;
      this.zombiesDefeated = 0;
      this.plantsPlanted = 0;
      this.elapsedTime = 0;
      this.skySunTimer = lvl.theme === "night" ? 9.5 : 4.5;
      this.selectedPlant = null;
      this.shovelActive = false;
      this.hoverCell = null;
      this.elDragGhost.hidden = true;
      this.bannerTimer = 0;
      this.elWaveBanner.hidden = true;

      // Kick off classic "SIAP... SEDIA... TANAM!" banner
      this.readySequenceTimer = 2.1;
      this.readyStep = -1;
      this.updateReadySequence(0);

      this.waveIndex = 0;
      this.spawnQueue = [];
      this.spawnedZombies = 0;
      this.endlessWaveNum = 0;
      this.pendingVictory = false;
      this.victoryDelayTimer = 0;

      if (lvl.endless) {
        this.totalPlannedZombies = 0;
        this.waveTimer = 6.5;
        this.elProgressShell.hidden = true;
        this.elScoreBox.hidden = false;
        this.elScoreValue.textContent = "0";
        this.elEndlessWave.textContent = "1";
      } else {
        this.totalPlannedZombies = lvl.waves.reduce((sum, w) => {
          return sum + w.entries.reduce((s, e) => s + e.count, 0);
        }, 0);
        this.waveTimer = lvl.waves[0].delay;
        this.elProgressShell.hidden = false;
        this.elScoreBox.hidden = true;
        this.buildProgressFlags(lvl.flags || []);
        this.updateProgressBar();
      }

      this.elLevelReadout.textContent = lvl.name;
      this.elOverlayMenu.hidden = true;
      if (this.elOverlayLevels) this.elOverlayLevels.hidden = true;
      this.elOverlayOptions.hidden = true;
      this.elOverlayRename.hidden = true;
      this.elOverlayPause.hidden = true;
      this.elOverlayResult.hidden = true;
      this.elResultPanel.classList.remove("is-defeat");
      this.setInGameHudVisible(true);

      this.sound.waveHorn();
      this.syncHud();
      this.syncCursorClass();
    }

    updateReadySequence(dt) {
      if (this.readySequenceTimer <= 0) {
        this.elReadyBanner.hidden = true;
        return;
      }
      this.readySequenceTimer -= dt;
      const elapsed = 2.1 - this.readySequenceTimer;
      const step = elapsed < 0.7 ? 0 : elapsed < 1.4 ? 1 : 2;
      if (step !== this.readyStep) {
        this.readyStep = step;
        const labels = ["SIAP...", "SEDIA...", "TANAM!"];
        this.elReadyBannerText.textContent = labels[step];
        // Retrigger crisp pop animation
        this.elReadyBannerText.style.animation = "none";
        void this.elReadyBannerText.offsetWidth;
        this.elReadyBannerText.style.animation = "";
        this.elReadyBanner.hidden = false;
      }
      if (this.readySequenceTimer <= 0) {
        this.elReadyBanner.hidden = true;
      }
    }

    buildProgressFlags(flags) {
      this.elProgressFlags.replaceChildren();
      flags.forEach((ratio) => {
        const flag = document.createElement("span");
        flag.className = "progress-flag";
        flag.style.right = Math.round(ratio * 100) + "%";
        this.elProgressFlags.appendChild(flag);
      });
    }

    updateProgressBar() {
      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      if (!lvl || lvl.endless) return;
      const total = Math.max(1, this.totalPlannedZombies);
      const progress = Math.min(1, (this.spawnedZombies * 0.65 + this.zombiesDefeated * 0.35) / total);
      const pct = Math.round(progress * 100);
      this.elProgressFill.style.width = pct + "%";
      this.elProgressHead.style.right = pct + "%";
    }

    showMenu() {
      this.state = "menu";
      this.pendingVictory = false;
      this.victoryDelayTimer = 0;
      this.clearSelection();
      this.setInGameHudVisible(false);
      this.elWaveBanner.hidden = true;
      this.elReadyBanner.hidden = true;
      this.elOverlayPause.hidden = true;
      this.elOverlayResult.hidden = true;
      this.elOverlayAlmanac.hidden = true;
      if (this.elOverlayLevels) this.elOverlayLevels.hidden = true;
      this.elOverlayOptions.hidden = true;
      this.elOverlayRename.hidden = true;
      this.elOverlayMenu.hidden = false;
      this.updateHighScoreDisplay();
    }

    pauseGame() {
      if (this.state !== "playing") return;
      this.clearSelection();
      this.state = "paused";
      this.elOverlayPause.hidden = false;
    }

    resumeGame() {
      if (this.state !== "paused") return;
      this.state = "playing";
      this.elOverlayPause.hidden = true;
      this.lastFrameTime = performance.now();
    }

    openAlmanac() {
      if (!this.elOverlayAlmanac.hidden) return;
      this.stateBeforeAlmanac = this.state;
      if (this.state === "playing") {
        this.state = "paused";
      }
      this.elOverlayAlmanac.hidden = false;
    }

    closeAlmanac() {
      this.elOverlayAlmanac.hidden = true;
      if (this.stateBeforeAlmanac === "playing") {
        this.state = "playing";
        this.lastFrameTime = performance.now();
      }
      this.stateBeforeAlmanac = null;
    }

    getFirstFrameSrc(animKey) {
      const entry = PvZ.SPRITE_MANIFEST && PvZ.SPRITE_MANIFEST[animKey];
      return entry && entry.frames && entry.frames[0] ? entry.frames[0] : "";
    }

    renderAlmanac(mode) {
      this.elAlmanacBody.replaceChildren();

      if (mode === "controls") {
        const list = document.createElement("ul");
        list.className = "controls-list";
        const items = [
          "Seret kartu benih langsung ke petak rumput untuk menanam, atau klik kartu lalu klik petak rumput.",
          "Seret atau klik Sekop di sebelah kanan bank benih untuk mencabut tanaman yang ingin diganti.",
          "Klik matahari yang jatuh dari langit atau dari Bunga Matahari untuk menambah energi.",
          "Gunakan angka 1 sampai 9 untuk memilih benih cepat, tombol S untuk sekop, tombol F untuk layar penuh, dan klik kanan atau Escape untuk batal.",
          "Tekan Spasi atau klik tombol Menu di pojok kanan atas untuk menjeda permainan."
        ];
        items.forEach((text) => {
          const li = document.createElement("li");
          li.textContent = text;
          list.appendChild(li);
        });
        this.elAlmanacBody.appendChild(list);
        return;
      }

      const grid = document.createElement("div");
      grid.className = "almanac-grid";

      if (mode === "plants") {
        PvZ.PLANTS.forEach((p) => {
          const row = document.createElement("div");
          row.className = "almanac-row";

          const img = document.createElement("img");
          img.className = "almanac-thumb";
          img.src = this.getPlantPreviewSrc(p.id);
          img.alt = p.fullName;

          const info = document.createElement("div");
          info.className = "almanac-info";

          const h3 = document.createElement("h3");
          h3.textContent = p.fullName;
          const meta = document.createElement("p");
          meta.className = "almanac-meta";
          meta.textContent = "Biaya: " + p.cost + " matahari";
          const desc = document.createElement("p");
          desc.className = "almanac-desc";
          desc.textContent = p.desc;

          info.appendChild(h3);
          info.appendChild(meta);
          info.appendChild(desc);

          row.appendChild(img);
          row.appendChild(info);
          grid.appendChild(row);
        });
      } else {
        PvZ.ZOMBIE_LIST.forEach((z) => {
          const row = document.createElement("div");
          row.className = "almanac-row";

          const img = document.createElement("img");
          img.className = "almanac-thumb";
          img.src = this.getFirstFrameSrc(z.animWalk);
          img.alt = z.name;

          const info = document.createElement("div");
          info.className = "almanac-info";

          const h3 = document.createElement("h3");
          h3.textContent = z.name;
          const meta = document.createElement("p");
          meta.className = "almanac-meta";
          meta.textContent = "Skor: " + z.score;
          const desc = document.createElement("p");
          desc.className = "almanac-desc";
          desc.textContent = z.desc;

          info.appendChild(h3);
          info.appendChild(meta);
          info.appendChild(desc);

          row.appendChild(img);
          row.appendChild(info);
          grid.appendChild(row);
        });
      }

      this.elAlmanacBody.appendChild(grid);
    }

    isPlantLocked(plantId) {
      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      return Boolean(lvl && Array.isArray(lvl.disabledPlants) && lvl.disabledPlants.indexOf(plantId) !== -1);
    }

    canAffordAndReady(plantId) {
      const def = PvZ.PLANT_MAP[plantId];
      if (!def || this.isPlantLocked(plantId)) return false;
      return this.sun >= def.cost && (this.cooldowns[plantId] || 0) <= 0;
    }

    selectPlant(plantId) {
      if (this.selectedPlant === plantId) {
        this.clearSelection();
      } else if (this.canAffordAndReady(plantId)) {
        this.selectedPlant = plantId;
        this.shovelActive = false;
        this.elDragGhostImg.src = this.getPlantPreviewSrc(plantId);
        this.elDragGhost.classList.remove("is-shovel");
        this.syncHud();
        this.syncCursorClass();
      }
    }

    toggleShovel() {
      if (this.shovelActive) {
        this.clearSelection();
      } else {
        this.shovelActive = true;
        this.selectedPlant = null;
        this.elDragGhostImg.src = "assets/images/items/Shovel.png";
        this.elDragGhost.classList.add("is-shovel");
        this.syncHud();
        this.syncCursorClass();
      }
    }

    clearSelection() {
      this.selectedPlant = null;
      this.shovelActive = false;
      this.dragState = {
        active: false,
        kind: null,
        plantId: null,
        startX: 0,
        startY: 0,
        moved: false,
        wasSelectedBefore: false
      };
      this.elDragGhost.hidden = true;
      this.syncHud();
      this.syncCursorClass();
    }

    syncCursorClass() {
      this.boardContainer.classList.remove("cursor-plant", "cursor-shovel", "cursor-pointer");
      if (this.state !== "playing") return;
      if (this.shovelActive) {
        this.boardContainer.classList.add("cursor-shovel");
      } else if (this.selectedPlant) {
        this.boardContainer.classList.add("cursor-plant");
      } else if (this.hoveringSun) {
        this.boardContainer.classList.add("cursor-pointer");
      }
    }

    getCanvasPoint(e) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = PvZ.GRID.CANVAS_W / Math.max(1, rect.width);
      const scaleY = PvZ.GRID.CANVAS_H / Math.max(1, rect.height);
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }

    findSunAt(x, y) {
      for (let i = this.suns.length - 1; i >= 0; i--) {
        const s = this.suns[i];
        if (!s.dead && !s.collecting && Math.hypot(s.x - x, s.y - y) <= s.radius + 14) {
          return s;
        }
      }
      return null;
    }

    addSun(amount) {
      this.sun += amount;
      this.syncHud();
    }

    getPlantAt(row, col) {
      for (let i = 0; i < this.plants.length; i++) {
        const p = this.plants[i];
        if (!p.dead && p.row === row && p.col === col) return p;
      }
      return null;
    }

    hasZombieAhead(row, x) {
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && z.row === row && z.x > x && z.x < PvZ.GRID.CANVAS_W + 24) {
          return true;
        }
      }
      return false;
    }

    findPlantBlockingZombie(z) {
      for (let i = 0; i < this.plants.length; i++) {
        const p = this.plants[i];
        if (p.dead || p.row !== z.row) continue;
        if (z.x >= p.x - 16 && z.x <= p.x + 36) {
          return p;
        }
      }
      return null;
    }

    findZombieInCell(row, x, radius) {
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && z.row === row && Math.abs(z.x - x) <= radius) {
          return z;
        }
      }
      return null;
    }

    findZombieForChomper(chomper) {
      let best = null;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && z.row === chomper.row && z.x >= chomper.x - 18 && z.x <= chomper.x + 96) {
          if (!best || z.x < best.x) best = z;
        }
      }
      return best;
    }

    findZombieHitByProjectile(proj) {
      let best = null;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dead || z.row !== proj.row) continue;
        if (proj.x >= z.x - 22 && proj.x <= z.x + 24) {
          if (!best || z.x < best.x) best = z;
        }
      }
      return best;
    }

    spawnProjectile(x, y, row, damage, isFrozen) {
      this.projectiles.push(new PvZ.Projectile(x, y, row, damage, isFrozen));
    }

    spawnSun(startX, startY, targetX, targetY, value, fromSky) {
      this.suns.push(new PvZ.Sun(startX, startY, targetX, targetY, value, fromSky));
    }

    spawnSkySun() {
      const g = PvZ.GRID;
      const x = g.LEFT + 55 + Math.random() * (g.COLS * g.CELL_W - 110);
      const targetY = g.TOP + 85 + Math.random() * (g.ROWS * g.CELL_H - 140);
      this.spawnSun(x, -24, x, targetY, 25, true);
    }

    detonatePotatoMine(mine) {
      mine.dead = true;
      this.sound.explosion();
      this.triggerShake(9, 0.32);
      this.effects.push(
        new PvZ.SpriteEffect("powie", mine.x, mine.y + 6, 136, 136, false, this.assets.getAnimDuration("powie"))
      );
      this.spawnExplosionParticles(mine.x, mine.y, 20, "#e87e24");

      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && z.row === mine.row && Math.abs(z.x - mine.x) <= PvZ.GRID.CELL_W * 0.85) {
          z.armor = 0;
          z.takeDamage(mine.def.damage, false, this, true);
        }
      }
    }

    detonateCherryBomb(bomb) {
      bomb.dead = true;
      this.sound.explosion();
      this.triggerShake(13, 0.42);
      this.effects.push(
        new PvZ.SpriteEffect("powie", bomb.x, bomb.y, 200, 200, false, this.assets.getAnimDuration("powie"))
      );
      this.spawnExplosionParticles(bomb.x, bomb.y, 38, "#ff4d2e");

      const maxDx = PvZ.GRID.CELL_W * 1.65;
      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && Math.abs(z.row - bomb.row) <= 1 && Math.abs(z.x - bomb.x) <= maxDx) {
          z.armor = 0;
          z.takeDamage(bomb.def.damage, false, this, true);
        }
      }
    }

    detonateJalapeno(jalapeno) {
      jalapeno.dead = true;
      this.sound.jalapeno();
      this.triggerShake(11, 0.4);
      const fireDur = this.assets.getAnimDuration("jalapeno_fire");
      const g = PvZ.GRID;

      for (let c = 0; c < g.COLS; c++) {
        const cellPos = PvZ.gridToPixel(jalapeno.row, c);
        this.effects.push(
          new PvZ.SpriteEffect("jalapeno_fire", cellPos.x, cellPos.y + 38, g.CELL_W + 10, 114, true, fireDur)
        );
      }

      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (!z.dead && z.row === jalapeno.row) {
          z.armor = 0;
          z.takeDamage(jalapeno.def.damage, false, this, true);
        }
      }
    }

    onZombieDefeated(z, burnDeath, mowedDeath, swallowed) {
      this.zombiesDefeated++;
      this.score += z.def.score || 100;
      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      if (lvl && lvl.endless) {
        this.elScoreValue.textContent = String(this.score);
        this.saveHighScore(this.score);
      } else {
        this.updateProgressBar();
      }

      if (swallowed) return;

      if (burnDeath) {
        this.effects.push(
          new PvZ.SpriteEffect(
            "zombie_burnt",
            z.x,
            z.y + 40,
            0,
            132,
            true,
            this.assets.getAnimDuration("zombie_burnt")
          )
        );
      } else {
        if (typeof PvZ.ZombieDeathEffect === "function") {
          this.deathEffects.push(new PvZ.ZombieDeathEffect(z, mowedDeath));
        }
        this.spawnDirtBurst(z.x, z.y - 26, 7, "#7da158");
      }
    }

    triggerShake(intensity, duration) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }

    showWaveBanner(text) {
      this.elWaveBannerText.textContent = text.toUpperCase() + "!";
      this.elWaveBanner.hidden = false;
      this.bannerTimer = 3.2;
      this.sound.waveHorn();
    }

    spawnPeaSplash(x, y, isFrozen) {
      const color = isFrozen ? "#8ae8ff" : "#7ee640";
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 90;
        this.particles.push(new PvZ.Particle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd - 30, 3.2, color, 0.28, 260));
      }
    }

    spawnDirtBurst(x, y, count, colorOverride) {
      const color = colorOverride || "#7a512a";
      for (let i = 0; i < count; i++) {
        const vx = (Math.random() - 0.5) * 140;
        const vy = -60 - Math.random() * 110;
        this.particles.push(new PvZ.Particle(x, y, vx, vy, 3 + Math.random() * 2.5, color, 0.42, 340));
      }
    }

    spawnArmorBreak(x, y, armorType) {
      const color = armorType === "cone" ? "#f27413" : "#b5bec7";
      for (let i = 0; i < 10; i++) {
        const vx = (Math.random() - 0.5) * 180;
        const vy = -80 - Math.random() * 120;
        this.particles.push(new PvZ.Particle(x, y, vx, vy, 4.2, color, 0.55, 360));
      }
    }

    spawnExplosionParticles(x, y, count, primaryColor) {
      const colors = [primaryColor, "#ffae24", "#fff07c", "#52463d"];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 250;
        const col = colors[i % colors.length];
        this.particles.push(
          new PvZ.Particle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, 4 + Math.random() * 5, col, 0.45 + Math.random() * 0.3, 180)
        );
      }
    }

    spawnFloatingText(x, y, text, color) {
      this.floatingTexts.push(new PvZ.FloatingText(x, y, text, color));
    }

    pickBalancedRow() {
      const counts = [0, 0, 0, 0, 0];
      for (let i = 0; i < this.zombies.length; i++) {
        if (!this.zombies[i].dead) counts[this.zombies[i].row]++;
      }
      const min = Math.min.apply(null, counts);
      const candidates = [];
      for (let r = 0; r < PvZ.GRID.ROWS; r++) {
        if (counts[r] <= min + 1) candidates.push(r);
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    enqueueWaveEntries(entries, spreadSeconds) {
      const flat = [];
      entries.forEach((entry) => {
        for (let i = 0; i < entry.count; i++) {
          flat.push(entry.type);
        }
      });

      const flags = flat.filter(function (t) { return t === "flag"; });
      const others = flat.filter(function (t) { return t !== "flag"; });
      for (let i = others.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = others[i];
        others[i] = others[j];
        others[j] = tmp;
      }
      const ordered = flags.concat(others);

      const step = spreadSeconds / Math.max(1, ordered.length);
      ordered.forEach((type, idx) => {
        this.spawnQueue.push({
          type: type,
          delay: idx * step + Math.random() * 0.3
        });
      });
    }

    generateEndlessWave(waveNum) {
      const entries = [];
      if (waveNum % 3 === 0) {
        entries.push({ type: "flag", count: 1 });
      }
      const total = 4 + Math.floor(waveNum * 2.1);
      for (let i = 0; i < total; i++) {
        const r = Math.random();
        let type = "normal";
        if (waveNum >= 3 && r < 0.24) type = "bucket";
        else if (r < 0.62) type = "cone";
        entries.push({ type: type, count: 1 });
      }
      return entries;
    }

    updateWaves(dt) {
      const lvl = PvZ.LEVELS[this.currentLevelIndex];

      for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
        this.spawnQueue[i].delay -= dt;
        if (this.spawnQueue[i].delay <= 0) {
          const item = this.spawnQueue.splice(i, 1)[0];
          const row = this.pickBalancedRow();
          const spawnX = PvZ.GRID.CANVAS_W + 22 + Math.random() * 24;
          this.zombies.push(new PvZ.Zombie(item.type, row, spawnX));
          this.spawnedZombies++;
          if (Math.random() < 0.25) {
            this.sound.groan();
          }
          if (!lvl.endless) this.updateProgressBar();
        }
      }

      if (lvl.endless) {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0 && this.spawnQueue.length === 0) {
          this.endlessWaveNum++;
          this.elEndlessWave.textContent = String(this.endlessWaveNum);
          if (this.endlessWaveNum > 1 && this.endlessWaveNum % 3 === 0) {
            this.showWaveBanner("Gelombang besar ke " + this.endlessWaveNum + " mendekat");
          }
          const entries = this.generateEndlessWave(this.endlessWaveNum);
          this.enqueueWaveEntries(entries, Math.max(4, 9 - this.endlessWaveNum * 0.25));
          this.waveTimer = Math.max(10, 17 - this.endlessWaveNum * 0.4);
        }
        return;
      }

      if (this.waveIndex < lvl.waves.length) {
        this.waveTimer -= dt;
        if (this.waveTimer <= 0) {
          const batch = lvl.waves[this.waveIndex];
          if (batch.banner) {
            this.showWaveBanner(batch.banner);
          }
          this.enqueueWaveEntries(batch.entries, batch.banner ? 5.5 : 3.2);
          this.waveIndex++;
          if (this.waveIndex < lvl.waves.length) {
            this.waveTimer = lvl.waves[this.waveIndex].delay;
          }
        }
      } else if (this.spawnQueue.length === 0 && this.zombies.length === 0) {
        if (!this.pendingVictory) {
          this.pendingVictory = true;
          this.victoryDelayTimer = 2.0;
        }
      }
    }

    triggerVictory() {
      this.pendingVictory = false;
      this.victoryDelayTimer = 0;
      this.state = "victory";
      this.clearSelection();
      this.sound.victory();
      this.elWaveBanner.hidden = true;

      const maxStageIdx = PvZ.STAGES.length - 1;
      const isFinalStage = this.currentLevelIndex >= maxStageIdx;
      const stageNum = this.currentLevelIndex + 1;

      if (!isFinalStage) {
        this.saveStageProgress(this.currentLevelIndex + 1, this.currentLevelIndex + 1);
      }

      this.elResultPanel.classList.remove("is-defeat");
      this.elResultTitle.textContent = isFinalStage
        ? "SEMUA STAGE SELESAI!"
        : "STAGE " + stageNum + " SELESAI!";
      this.elResultDesc.textContent = isFinalStage
        ? "Luar biasa! Kamu berhasil menyelesaikan seluruh 10 stage dan melindungi halaman rumah."
        : "Semua zombie dikalahkan. Stage " + (stageNum + 1) + " kini terbuka dengan tantangan lebih berat.";
      this.elBtnResultPrimary.textContent = isFinalStage ? "MAIN DARI STAGE 1" : "STAGE BERIKUTNYA";

      this.renderResultStats();
      this.elOverlayResult.hidden = false;
    }

    triggerDefeat() {
      this.pendingVictory = false;
      this.victoryDelayTimer = 0;
      this.state = "defeat";
      this.clearSelection();
      this.sound.defeat();
      this.elWaveBanner.hidden = true;

      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      if (lvl && lvl.endless) {
        this.saveHighScore(this.score);
      }

      this.elResultPanel.classList.add("is-defeat");
      this.elResultTitle.textContent = "ZOMBIE MEMAKAN OTAKMU!";
      this.elResultDesc.textContent = "Salah satu jalur berhasil ditembus. Susun ulang pertahananmu.";
      this.elBtnResultPrimary.textContent = "COBA LAGI";

      this.renderResultStats();
      this.elOverlayResult.hidden = false;
    }

    renderResultStats() {
      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      const stats = [
        { label: "Zombie dikalahkan", value: String(this.zombiesDefeated) },
        { label: "Tanaman ditanam", value: String(this.plantsPlanted) },
        { label: "Skor akhir", value: String(this.score) },
        {
          label: lvl.endless ? "Gelombang tercapai" : "Sisa matahari",
          value: lvl.endless ? String(this.endlessWaveNum) : String(this.sun)
        }
      ];

      this.elResultStats.replaceChildren();
      stats.forEach((s) => {
        const item = document.createElement("div");
        item.className = "stat-item";
        const labelEl = document.createElement("span");
        labelEl.className = "stat-item-label";
        labelEl.textContent = s.label;
        const valEl = document.createElement("span");
        valEl.className = "stat-item-value";
        valEl.textContent = s.value;
        item.appendChild(labelEl);
        item.appendChild(valEl);
        this.elResultStats.appendChild(item);
      });
    }

    syncHud() {
      this.elSunCount.textContent = String(this.sun);
      this.elShovel.classList.toggle("is-active", this.shovelActive);
      this.elShovel.setAttribute("aria-pressed", String(this.shovelActive));

      PvZ.PLANTS.forEach((plant) => {
        const refs = this.seedCardEls[plant.id];
        if (!refs) return;
        const lvl = PvZ.LEVELS[this.currentLevelIndex];
        const cdScale = (lvl && lvl.cooldownScale) || 1;
        const maxCd = Math.max(0.1, plant.cooldown * cdScale);
        const cd = this.cooldowns[plant.id] || 0;
        const cooling = cd > 0;
        const locked = this.isPlantLocked(plant.id);
        const unaffordable = this.sun < plant.cost;

        refs.btn.classList.toggle("is-selected", this.selectedPlant === plant.id);
        refs.btn.classList.toggle("is-cooling", cooling);
        refs.btn.classList.toggle("is-locked", locked);
        refs.btn.classList.toggle("is-unaffordable", unaffordable);
        refs.btn.disabled = cooling || unaffordable || locked;
        refs.cooldownEl.style.transform = "scaleY(" + (cooling ? Math.min(1, cd / maxCd) : 0) + ")";
      });
    }

    update(dt, rawDt) {
      const realDt = rawDt !== undefined ? rawDt : dt;
      this.elapsedTime += dt;
      this.updateReadySequence(dt);

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) {
          this.elWaveBanner.hidden = true;
        }
      }

      let cooldownChanged = false;
      for (const id in this.cooldowns) {
        if (this.cooldowns[id] > 0) {
          this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
          cooldownChanged = true;
        }
      }
      if (cooldownChanged) {
        this.syncHud();
      }

      const lvl = PvZ.LEVELS[this.currentLevelIndex];
      if (!this.pendingVictory && (!lvl || !lvl.noSkySun)) {
        this.skySunTimer -= dt;
        if (this.skySunTimer <= 0) {
          this.spawnSkySun();
          this.skySunTimer = (lvl && lvl.skySunInterval) || 8.5;
        }
      }

      this.updateWaves(dt);

      for (let i = 0; i < this.plants.length; i++) {
        if (!this.plants[i].dead) this.plants[i].update(dt, this);
      }

      for (let i = 0; i < this.projectiles.length; i++) {
        if (!this.projectiles[i].dead) this.projectiles[i].update(dt, this);
      }

      for (let i = 0; i < this.zombies.length; i++) {
        const z = this.zombies[i];
        if (z.dead) continue;
        z.update(dt, this);

        if (z.x <= PvZ.GRID.LEFT - 12) {
          const mower = this.lawnmowers[z.row];
          if (mower && !mower.active && !mower.spent) {
            mower.activate(this);
          } else if (
            z.x <= PvZ.GRID.LEFT - 56 &&
            (!mower || mower.spent || (mower.active && mower.x > z.x + 50))
          ) {
            this.triggerDefeat();
            return;
          }
        }
      }

      for (let i = 0; i < this.lawnmowers.length; i++) {
        this.lawnmowers[i].update(dt, this);
      }

      for (let i = 0; i < this.suns.length; i++) {
        if (!this.suns[i].dead) this.suns[i].update(dt, this);
      }

      for (let i = 0; i < this.effects.length; i++) {
        if (!this.effects[i].dead) this.effects[i].update(dt);
      }

      for (let i = 0; i < this.deathEffects.length; i++) {
        if (!this.deathEffects[i].dead) this.deathEffects[i].update(dt, this);
      }

      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].update(dt);
      }
      for (let i = 0; i < this.floatingTexts.length; i++) {
        this.floatingTexts[i].update(dt);
      }

      this.plants = this.plants.filter(function (p) { return !p.dead; });
      this.zombies = this.zombies.filter(function (z) { return !z.dead; });
      this.projectiles = this.projectiles.filter(function (pr) { return !pr.dead; });
      this.suns = this.suns.filter(function (s) { return !s.dead; });
      this.effects = this.effects.filter(function (fx) { return !fx.dead; });
      this.deathEffects = this.deathEffects.filter(function (de) { return !de.dead; });
      this.particles = this.particles.filter(function (pt) { return pt.life > 0; });
      this.floatingTexts = this.floatingTexts.filter(function (ft) { return ft.life > 0; });

      if (this.pendingVictory) {
        this.victoryDelayTimer -= realDt;
        if (
          this.victoryDelayTimer <= 0 &&
          this.deathEffects.length === 0 &&
          this.effects.length === 0
        ) {
          this.triggerVictory();
          return;
        }
      }
    }

    loop(timestamp) {
      if (!this.lastFrameTime) this.lastFrameTime = timestamp;
      const rawDt = Math.min(0.05, Math.max(0, (timestamp - this.lastFrameTime) / 1000));
      this.lastFrameTime = timestamp;

      if (this.state === "playing") {
        this.update(rawDt * this.speedMultiplier, rawDt);
      }

      this.renderer.render(this);
      requestAnimationFrame(this.loop);
    }
  }

  window.addEventListener("DOMContentLoaded", function () {
    PvZ.game = new GameEngine();
  });
})(window);
