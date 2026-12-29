(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const LOGICAL_WIDTH = 900;
  const LOGICAL_HEIGHT = 380;

  function setupHiDPICanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = LOGICAL_WIDTH * dpr;
    canvas.height = LOGICAL_HEIGHT * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setupHiDPICanvas();
  window.addEventListener("resize", setupHiDPICanvas);

  const scoreVal = document.getElementById("scoreVal");
  const comboVal = document.getElementById("comboVal");
  const bpmVal = document.getElementById("bpmVal");
  const accVal = document.getElementById("accVal");
  const bestVal = document.getElementById("bestVal");

  const overlay = document.getElementById("overlay");
  const overlayBadge = document.getElementById("overlayBadge");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const startBtn = document.getElementById("startBtn");
  const tutorialBtn = document.getElementById("tutorialBtn");
  const tutorialBanner = document.getElementById("tutorialBanner");
  const tutorialProgress = document.getElementById("tutorialProgress");
  const tutorialInstruction = document.getElementById("tutorialInstruction");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const headerInfoBtn = document.getElementById("headerInfoBtn");
  const instructionsModal = document.getElementById("instructionsModal");
  const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
  const gotItBtn = document.getElementById("gotItBtn");

  const pauseBtn = document.getElementById("pauseBtn");
  const resetBtn = document.getElementById("resetBtn");
  const soundToggle = document.getElementById("soundToggle");

  const modeArcadeBtn = document.getElementById("modeArcade");
  const modePracticeBtn = document.getElementById("modePractice");
  const levelOneBtn = document.getElementById("levelOne");
  const levelTwoBtn = document.getElementById("levelTwo");
  const bpmSlider = document.getElementById("bpmSlider");
  const sliderBpmLabel = document.getElementById("sliderBpmLabel");
  const livesBar = document.getElementById("livesBar");

  const STORAGE_KEY = "conduit_metronome_best_v1";
  const MAX_LIVES = 5;
  const PLAYER_MIN_X = 93;
  const PLAYER_MAX_X = LOGICAL_WIDTH - PLAYER_MIN_X;
  const PLAYER_MAX_SPEED = 360;
  const PLAYER_Y = 300;
  const PLAYER_RADIUS = 10;
  const PLAYER_GRAVITY = 1500;
  const PLAYER_JUMP_SPEED = 560;
  const PENDULUM_X = LOGICAL_WIDTH / 2;
  const PENDULUM_Y = 34;
  const PENDULUM_LENGTH = 78;
  const PENDULUM_SWING_ANGLE = 0.58;
  const SPOTLIGHT_RADIUS = 340;
  const SPOTLIGHT_HALF_ANGLE = 0.58;
  const platforms = [
    { baseX: 210, baseY: 252, width: 138, rangeX: 55, rangeY: 0, beatsPerCycleX: 4, beatsPerCycleY: 1, phaseBeatsX: 0, phaseBeatsY: 0, color: "#34d399" },
    { baseX: 450, baseY: 210, width: 146, rangeX: 0, rangeY: 8, beatsPerCycleX: 1, beatsPerCycleY: 2, phaseBeatsX: 0, phaseBeatsY: 0, color: "#22d3ee" },
    { baseX: 690, baseY: 168, width: 132, rangeX: 55, rangeY: 5, beatsPerCycleX: 4, beatsPerCycleY: 2, phaseBeatsX: 1, phaseBeatsY: 1, color: "#818cf8" },
    { baseX: 450, baseY: 126, width: 152, rangeX: 85, rangeY: 0, beatsPerCycleX: 8, beatsPerCycleY: 1, phaseBeatsX: 0, phaseBeatsY: 0, color: "#fbbf24" },
  ].map((platform, index) => ({
    ...platform,
    id: index,
    x: platform.baseX,
    y: platform.baseY,
    previousX: platform.baseX,
    previousY: platform.baseY,
    deltaX: 0,
    deltaY: 0,
  }));
  const surgeHazards = [
    { id: 0, platformId: 1, offsetX: 0, width: 18, height: 48, cycleBeats: 4, phaseBeats: 0, warningBeat: 2, activeBeat: 3, activeDuration: 0.75, lastHitCycle: -1 },
    { id: 1, platformId: 2, offsetX: 0, width: 18, height: 48, cycleBeats: 4, phaseBeats: 2, warningBeat: 2, activeBeat: 3, activeDuration: 0.75, lastHitCycle: -1 },
  ];
  const movementKeys = { left: false, right: false };

  const state = {
    running: false,
    paused: false,
    gameOver: false,
    mode: "arcade",
    level: 1,
    soundOn: true,
    bpm: 90,
    score: 0,
    combo: 0,
    best: Number(localStorage.getItem(STORAGE_KEY) || 0),
    lives: MAX_LIVES,
    hits: 0,
    attempts: 0,
    beatIndex: 0,
    beatPhase: 0,
    lastFrameTime: 0,
    beatScored: false,
    playerX: LOGICAL_WIDTH / 2,
    playerY: PLAYER_Y,
    playerVelocity: 0,
    playerVerticalVelocity: 0,
    playerPlatformId: null,
    tutorialStep: -1,
    tutorialDistance: 0,
    tutorialMovedLeft: false,
    tutorialMovedRight: false,
    tutorialWasAirborne: false,
    pendulumPhase: 0,
    spotlightAngle: -Math.PI / 2,
    gatePulse: 0,
    screenShake: 0,
    particles: [],
    popups: [],
  };

  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration, type = "sine", volume = 0.14) {
    if (!state.soundOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playTick(isAccent) {
    playTone(isAccent ? 880 : 660, 0.06, "triangle", isAccent ? 0.14 : 0.09);
  }

  function playHit(grade) {
    if (grade === "PERFECT") {
      playTone(587.33, 0.14, "sine", 0.16);
      setTimeout(() => playTone(880, 0.18, "sine", 0.12), 45);
    } else if (grade === "GREAT") {
      playTone(523.25, 0.14, "sine", 0.13);
    } else {
      playTone(392.0, 0.12, "triangle", 0.1);
    }
  }

  function playMiss() {
    playTone(170, 0.22, "sawtooth", 0.11);
  }

  function spawnParticles(x, y, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 70 + Math.random() * 170;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        radius: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  function spawnPopup(text, color) {
    state.popups.push({
      text,
      color,
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2 - 48,
      life: 1,
    });
  }

  function updateHud() {
    scoreVal.textContent = state.score.toLocaleString();
    comboVal.textContent = `${state.combo}x`;
    bpmVal.textContent = Math.round(state.bpm);
    const acc = state.attempts === 0 ? 100 : Math.round((state.hits / state.attempts) * 100);
    accVal.textContent = `${acc}%`;
    bestVal.textContent = state.best.toLocaleString();

    const lifeNodes = livesBar.querySelectorAll(".life");
    lifeNodes.forEach((node, idx) => {
      node.classList.toggle("active", idx < state.lives);
    });
  }

  function showOverlay(badge, titleHtml, textHtml, buttonText) {
    overlayBadge.textContent = badge;
    overlayTitle.innerHTML = titleHtml;
    overlayText.innerHTML = textHtml;
    startBtn.innerHTML = `<span class="play-icon" aria-hidden="true">&#9654;</span> ${buttonText}`;
    overlay.classList.remove("hidden");
  }

  function showMenuOverlay() {
    if (state.level === 2) {
      showOverlay(
        "Level 2 - Tempo Shift",
        "CONDUIT<br /><span>OVERCLOCKED</span>",
        "Start at 120 BPM. Platforms move faster, and every four successful hits raise the tempo.",
        "Play Level 2"
      );
    } else {
      showOverlay(
        "Rhythm Precision Game",
        "CONDUIT<br /><span>METRONOME</span>",
        "Lock into the pulse. Hit the center gate right on the beat to keep the conduit energized.",
        "Play"
      );
    }
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function openInstructions() {
    instructionsModal.classList.remove("hidden");
    if (state.running && !state.paused && !state.gameOver) {
      state.paused = true;
      pauseBtn.textContent = "Resume";
    }
  }

  function closeInstructions() {
    instructionsModal.classList.add("hidden");
    if (state.running && state.paused && overlay.classList.contains("hidden")) {
      state.paused = false;
      pauseBtn.textContent = "Pause";
      state.lastFrameTime = performance.now();
    }
  }

  function resetStats() {
    state.bpm = Number(bpmSlider.value);
    state.score = 0;
    state.combo = 0;
    state.lives = MAX_LIVES;
    state.hits = 0;
    state.attempts = 0;
    state.beatIndex = 0;
    state.beatPhase = 0;
    state.beatScored = false;
    state.playerX = LOGICAL_WIDTH / 2;
    state.playerY = PLAYER_Y;
    state.playerVelocity = 0;
    state.playerVerticalVelocity = 0;
    state.playerPlatformId = null;
    state.tutorialStep = -1;
    state.tutorialDistance = 0;
    state.tutorialMovedLeft = false;
    state.tutorialMovedRight = false;
    state.tutorialWasAirborne = false;
    tutorialBanner.classList.add("hidden");
    state.pendulumPhase = 0;
    state.spotlightAngle = -Math.PI / 2;
    surgeHazards.forEach((hazard) => {
      hazard.lastHitCycle = -1;
    });
    platforms.forEach((platform) => {
      platform.x = platform.baseX;
      platform.y = platform.baseY;
      platform.previousX = platform.baseX;
      platform.previousY = platform.baseY;
      platform.deltaX = 0;
      platform.deltaY = 0;
    });
    movementKeys.left = false;
    movementKeys.right = false;
    state.gatePulse = 0;
    state.screenShake = 0;
    state.gameOver = false;
    state.particles = [];
    state.popups = [];
    updateHud();
  }

  function startGame() {
    ensureAudio();
    resetStats();
    state.running = true;
    state.paused = false;
    pauseBtn.disabled = false;
    pauseBtn.textContent = "Pause";
    hideOverlay();
    instructionsModal.classList.add("hidden");
    state.lastFrameTime = performance.now();
    playTick(true);
  }

  function setTutorialStep(step) {
    const steps = [
      ["1 / 3 - MOVEMENT", "Move left and right with the arrow keys or A / D."],
      ["2 / 3 - JUMP", "Press Up or W to jump, then land safely."],
      ["3 / 3 - TIMING", "Watch the orb and pulse when it reaches the center ring."],
      ["TUTORIAL COMPLETE", "You are ready! Try Arcade, Practice, or the harder Level 2."],
    ];
    state.tutorialStep = step;
    state.tutorialDistance = 0;
    state.tutorialWasAirborne = false;
    tutorialProgress.textContent = steps[step][0];
    tutorialInstruction.textContent = steps[step][1];
    tutorialBanner.classList.remove("hidden");
  }

  function startTutorial() {
    state.mode = "tutorial";
    state.level = 1;
    modeArcadeBtn.classList.remove("active");
    modePracticeBtn.classList.remove("active");
    levelOneBtn.classList.add("active");
    levelTwoBtn.classList.remove("active");
    levelOneBtn.disabled = true;
    levelTwoBtn.disabled = true;
    bpmSlider.value = "60";
    sliderBpmLabel.textContent = "60 BPM";
    startGame();
    setTutorialStep(0);
  }

  function togglePause() {
    if (!state.running || state.gameOver) return;
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "Resume" : "Pause";
    if (state.paused) {
      showOverlay(
        "Paused",
        "TAKE A<br /><span>BREATH</span>",
        "Press <strong>P</strong> or click Resume to jump back onto the beat.",
        "Resume"
      );
    } else {
      hideOverlay();
      state.lastFrameTime = performance.now();
    }
  }

  function endGame() {
    state.running = false;
    state.gameOver = true;
    pauseBtn.disabled = true;
    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(STORAGE_KEY, String(state.best));
    }
    updateHud();
    showOverlay(
      "Run Complete",
      "CONDUIT<br /><span>OVERLOADED</span>",
      `Final Score: <strong>${state.score.toLocaleString()}</strong> &bull; Best: <strong>${state.best.toLocaleString()}</strong>`,
      "Play Again"
    );
  }

  function registerMiss(reason = "MISS") {
    state.attempts += 1;
    state.combo = 0;
    state.screenShake = 7;
    playMiss();
    spawnPopup(reason, "#fb7185");
    spawnParticles(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, "#fb7185", 12);

    if (state.mode === "arcade") {
      state.lives = Math.max(0, state.lives - 1);
      if (state.lives === 0) {
        endGame();
        return;
      }
    }
    updateHud();
  }

  function handlePulseInput() {
    if (!state.running || state.paused || state.gameOver) return;
    ensureAudio();

    if (state.beatScored) return;

    const dist = Math.abs(state.beatPhase - 0.5);
    const perfectWindow = 0.065;
    const greatWindow = 0.13;
    const goodWindow = 0.2;

    state.beatScored = true;
    state.gatePulse = 1;

    if (dist <= perfectWindow) {
      state.hits += 1;
      state.attempts += 1;
      state.combo += 1;
      const bonus = 100 + Math.min(state.combo * 10, 200);
      state.score += bonus;
      playHit("PERFECT");
      spawnPopup(`PERFECT +${bonus}`, "#22d3ee");
      spawnParticles(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, "#22d3ee", 22);
    } else if (dist <= greatWindow) {
      state.hits += 1;
      state.attempts += 1;
      state.combo += 1;
      const bonus = 60 + Math.min(state.combo * 5, 100);
      state.score += bonus;
      playHit("GREAT");
      spawnPopup(`GREAT +${bonus}`, "#34d399");
      spawnParticles(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, "#34d399", 14);
    } else if (dist <= goodWindow) {
      state.hits += 1;
      state.attempts += 1;
      state.combo += 1;
      state.score += 30;
      playHit("GOOD");
      spawnPopup("GOOD +30", "#fbbf24");
      spawnParticles(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, "#fbbf24", 10);
    } else {
      registerMiss(state.beatPhase < 0.5 ? "EARLY" : "LATE");
      return;
    }

    if (state.score > state.best) {
      state.best = state.score;
      localStorage.setItem(STORAGE_KEY, String(state.best));
    }

    if (state.mode === "tutorial" && state.tutorialStep === 2) {
      setTutorialStep(3);
    }

    if ((state.mode === "arcade" || state.level === 2) && state.combo > 0) {
      const rampInterval = state.level === 2 ? 4 : 8;
      const rampAmount = state.level === 2 ? 8 : 4;
      if (state.combo % rampInterval === 0) {
        state.bpm = Math.min(180, state.bpm + rampAmount);
      }
    }

    updateHud();
  }

  function update(dt) {
    state.gatePulse = Math.max(0, state.gatePulse - dt * 3.8);
    state.screenShake = Math.max(0, state.screenShake - dt * 28);

    if (!state.paused && !state.gameOver) {
      state.pendulumPhase += dt * state.bpm / 60;
      state.spotlightAngle += dt * state.bpm / 60 * (Math.PI / 2);
    }

    const isActive = state.running && !state.paused && !state.gameOver;
    if (isActive) {
      const beatPosition = getMetronomeBeat();
      platforms.forEach((platform) => {
        platform.previousX = platform.x;
        platform.previousY = platform.y;
        const xMotion = getBeatMotion(beatPosition, platform.beatsPerCycleX, platform.phaseBeatsX);
        const yMotion = getBeatMotion(beatPosition, platform.beatsPerCycleY, platform.phaseBeatsY);
        platform.x = platform.baseX + xMotion * platform.rangeX;
        platform.y = platform.baseY + yMotion * platform.rangeY;
        platform.deltaX = platform.x - platform.previousX;
        platform.deltaY = platform.y - platform.previousY;
      });
    }

    const moveDirection = state.running && !state.paused && !state.gameOver
      ? Number(movementKeys.right) - Number(movementKeys.left)
      : 0;
    const previousPlayerX = state.playerX;
    const targetVelocity = moveDirection * PLAYER_MAX_SPEED;
    state.playerVelocity += (targetVelocity - state.playerVelocity) * (1 - Math.exp(-12 * dt));
    state.playerX = Math.max(
      PLAYER_MIN_X,
      Math.min(PLAYER_MAX_X, state.playerX + state.playerVelocity * dt)
    );
    if (state.playerX === PLAYER_MIN_X || state.playerX === PLAYER_MAX_X) {
      state.playerVelocity = 0;
    }

    if (isActive && state.mode === "tutorial" && state.tutorialStep === 0) {
      state.tutorialDistance += Math.abs(state.playerX - previousPlayerX);
      if (state.tutorialMovedLeft && state.tutorialMovedRight && state.tutorialDistance >= 60) {
        setTutorialStep(1);
      }
    }

    if (isActive) {
      const support = platforms.find((platform) => platform.id === state.playerPlatformId);
      if (support && state.playerX + PLAYER_RADIUS > support.x - support.width / 2 &&
          state.playerX - PLAYER_RADIUS < support.x + support.width / 2) {
        state.playerX = Math.max(
          PLAYER_MIN_X,
          Math.min(PLAYER_MAX_X, state.playerX + support.deltaX)
        );
        state.playerY = support.y - PLAYER_RADIUS;
        state.playerVerticalVelocity = support.deltaY / Math.max(dt, 0.001);
      } else {
        state.playerPlatformId = null;
        const previousBottom = state.playerY + PLAYER_RADIUS;
        state.playerVerticalVelocity += PLAYER_GRAVITY * dt;
        state.playerY += state.playerVerticalVelocity * dt;
        const nextBottom = state.playerY + PLAYER_RADIUS;

        const landedOn = platforms.find((platform) => {
          const gapBefore = platform.previousY - previousBottom;
          const gapAfter = platform.y - nextBottom;
          if (gapBefore < 0 || gapAfter > 0 || gapBefore === gapAfter) return false;

          const impactTime = gapBefore / (gapBefore - gapAfter);
          const playerXAtImpact = previousPlayerX + (state.playerX - previousPlayerX) * impactTime;
          const platformXAtImpact = platform.previousX + platform.deltaX * impactTime;
          return playerXAtImpact + PLAYER_RADIUS > platformXAtImpact - platform.width / 2 &&
            playerXAtImpact - PLAYER_RADIUS < platformXAtImpact + platform.width / 2;
        });
        if (landedOn) {
          state.playerY = landedOn.y - PLAYER_RADIUS;
          state.playerVerticalVelocity = landedOn.deltaY / Math.max(dt, 0.001);
          state.playerPlatformId = landedOn.id;
          spawnParticles(state.playerX, landedOn.y, landedOn.color, 8);
        } else if (state.playerY >= PLAYER_Y) {
          state.playerY = PLAYER_Y;
          state.playerVerticalVelocity = 0;
          state.playerPlatformId = null;
        }
      }
    }

    if (isActive && state.mode === "tutorial" && state.tutorialStep === 1) {
      if (state.playerY < PLAYER_Y - 4) state.tutorialWasAirborne = true;
      const landed = state.playerPlatformId !== null ||
        (state.playerY === PLAYER_Y && state.playerVerticalVelocity === 0);
      if (state.tutorialWasAirborne && landed) setTutorialStep(2);
    }

    if (isActive && state.mode === "tutorial" && state.tutorialStep === 1) {
      if (state.playerY < PLAYER_Y - 4) state.tutorialWasAirborne = true;
      const landed = state.playerPlatformId !== null ||
        (state.playerY === PLAYER_Y && state.playerVerticalVelocity === 0);
      if (state.tutorialWasAirborne && landed) setTutorialStep(2);
    }

    if (isActive && state.mode !== "tutorial") {
      const beatPosition = getMetronomeBeat();
      for (const hazard of surgeHazards) {
        const surge = getSurgeStatus(hazard, beatPosition);
        if (surge.status !== "active" || hazard.lastHitCycle === surge.cycle) continue;

        const platform = platforms.find((item) => item.id === hazard.platformId);
        const hazardX = platform.x + hazard.offsetX;
        const beamTop = platform.y - hazard.height;
        const overlapsX = state.playerX + PLAYER_RADIUS > hazardX - hazard.width / 2 &&
          state.playerX - PLAYER_RADIUS < hazardX + hazard.width / 2;
        const overlapsY = state.playerY + PLAYER_RADIUS > beamTop &&
          state.playerY - PLAYER_RADIUS < platform.y + 7;

        if (overlapsX && overlapsY) {
          hazard.lastHitCycle = surge.cycle;
          registerMiss("SHOCK");
          break;
        }
      }
    }

    state.particles = state.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt * 1.9;
      return p.life > 0;
    });

    state.popups = state.popups.filter((p) => {
      p.y -= dt * 38;
      p.life -= dt * 1.4;
      return p.life > 0;
    });

    if (!state.running || state.paused || state.gameOver) return;

    const beatsPerSec = state.bpm / 60;
    state.beatPhase += dt * beatsPerSec;

    if (state.beatPhase >= 1) {
      if (!state.beatScored) {
        registerMiss("MISS");
        if (state.gameOver) return;
      }
      state.beatPhase -= 1;
      state.beatIndex += 1;
      state.beatScored = false;
      playTick(state.beatIndex % 4 === 0);
    }
  }

  function getOrbX() {
    const pad = 80;
    const width = LOGICAL_WIDTH - pad * 2;
    const dir = state.beatIndex % 2 === 0 ? state.beatPhase : 1 - state.beatPhase;
    return pad + dir * width;
  }

  function getMetronomeBeat() {
    return state.beatIndex + state.beatPhase;
  }

  function getBeatMotion(beatPosition, beatsPerCycle, phaseBeats) {
    const cycleBeat = (beatPosition + phaseBeats) % beatsPerCycle;
    const step = Math.floor(cycleBeat);
    const progress = cycleBeat - step;
    const easedProgress = progress * progress * (3 - 2 * progress);
    const from = Math.cos((Math.PI * 2 * step) / beatsPerCycle);
    const to = Math.cos((Math.PI * 2 * (step + 1)) / beatsPerCycle);
    return from + (to - from) * easedProgress;
  }

  function getSurgeStatus(hazard, beatPosition = getMetronomeBeat()) {
    const hazardBeat = beatPosition + hazard.phaseBeats;
    const cycle = Math.floor(hazardBeat / hazard.cycleBeats);
    const cyclePosition = hazardBeat % hazard.cycleBeats;
    if (cyclePosition >= hazard.activeBeat &&
        cyclePosition < hazard.activeBeat + hazard.activeDuration) {
      return { status: "active", cycle };
    }
    if (cyclePosition >= hazard.warningBeat && cyclePosition < hazard.activeBeat) {
      return { status: "warning", cycle };
    }
    return { status: "idle", cycle };
  }

  function drawBackground() {
    const w = LOGICAL_WIDTH;
    const h = LOGICAL_HEIGHT;
    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(34, 211, 238, 0.06)";
    ctx.lineWidth = 1;
    const step = 45;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  function drawConduit() {
    const w = LOGICAL_WIDTH;
    const h = LOGICAL_HEIGHT;
    const cy = h / 2;
    const pad = 80;

    ctx.save();
    ctx.strokeStyle = "rgba(34, 211, 238, 0.22)";
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pad, cy);
    ctx.lineTo(w - pad, cy);
    ctx.stroke();

    ctx.strokeStyle = "#14223a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(pad, cy);
    ctx.lineTo(w - pad, cy);
    ctx.stroke();

    [pad, w - pad].forEach((nx) => {
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "rgba(34, 211, 238, 0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(nx, cy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    const trackLen = w - pad * 2;
    const drawZone = (halfPhase, color) => {
      ctx.fillStyle = color;
      const zw = halfPhase * 2 * trackLen;
      ctx.fillRect(w / 2 - zw / 2, cy - 12, zw, 24);
    };
    drawZone(0.2, "rgba(251, 191, 36, 0.08)");
    drawZone(0.13, "rgba(52, 211, 153, 0.12)");
    drawZone(0.065, "rgba(34, 211, 238, 0.22)");

    const gateR = 32 + state.gatePulse * 14;
    ctx.strokeStyle = state.gatePulse > 0.1 ? "#22d3ee" : "rgba(129, 140, 248, 0.85)";
    ctx.lineWidth = 4 + state.gatePulse * 2;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 12 + state.gatePulse * 18;
    ctx.beginPath();
    ctx.arc(w / 2, cy, gateR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w / 2, cy - 58);
    ctx.lineTo(w / 2, cy - 38);
    ctx.moveTo(w / 2, cy + 38);
    ctx.lineTo(w / 2, cy + 58);
    ctx.stroke();
    ctx.restore();
  }

  function drawOrb() {
    const x = getOrbX();
    const y = LOGICAL_HEIGHT / 2;
    const isAccent = state.beatIndex % 4 === 0;
    const color = isAccent ? "#22d3ee" : "#818cf8";

    const w = LOGICAL_WIDTH;
    ctx.fillStyle = "rgba(148, 163, 184, 0.15)";
    ctx.fillRect(w / 2 - 90, y + 95, 180, 4);
    ctx.fillStyle = color;
    ctx.fillRect(w / 2 - 90, y + 95, 180 * state.beatPhase, 4);

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function getPendulumBob(phase) {
    const angle = PENDULUM_SWING_ANGLE * Math.cos(Math.PI * phase);
    return {
      x: PENDULUM_X + Math.sin(angle) * PENDULUM_LENGTH,
      y: PENDULUM_Y + Math.cos(angle) * PENDULUM_LENGTH,
    };
  }

  function drawPendulum() {
    for (let trail = 3; trail > 0; trail--) {
      const bob = getPendulumBob(state.pendulumPhase - trail * 0.045);
      ctx.save();
      ctx.globalAlpha = 0.045 * (4 - trail);
      ctx.fillStyle = "#67e8f9";
      ctx.beginPath();
      ctx.arc(bob.x, bob.y, 5 - trail * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const bob = getPendulumBob(state.pendulumPhase);
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.72)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PENDULUM_X, PENDULUM_Y);
    ctx.lineTo(bob.x, bob.y);
    ctx.stroke();

    ctx.strokeStyle = "rgba(103, 232, 249, 0.72)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PENDULUM_X, PENDULUM_Y);
    ctx.lineTo(bob.x, bob.y);
    ctx.stroke();

    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#16223a";
    ctx.beginPath();
    ctx.arc(PENDULUM_X, PENDULUM_Y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#67e8f9";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(bob.x, bob.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(bob.x - 3, bob.y - 3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    ctx.save();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PLAYER_MIN_X, PLAYER_Y);
    ctx.lineTo(PLAYER_MAX_X, PLAYER_Y);
    ctx.stroke();

    const heightAboveGround = PLAYER_Y - state.playerY;
    ctx.globalAlpha = Math.max(0.18, 1 - heightAboveGround / 180);
    ctx.fillStyle = "rgba(2, 6, 23, 0.8)";
    ctx.beginPath();
    ctx.ellipse(state.playerX, PLAYER_Y + 13, 14 - Math.min(7, heightAboveGround / 18), 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.shadowColor = "#34d399";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(state.playerX, state.playerY, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ecfdf5";
    ctx.beginPath();
    ctx.arc(state.playerX, state.playerY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlatforms() {
    platforms.forEach((platform) => {
      const left = platform.x - platform.width / 2;
      ctx.save();
      ctx.shadowColor = platform.color;
      ctx.shadowBlur = state.playerPlatformId === platform.id ? 16 : 8;
      ctx.fillStyle = platform.color;
      ctx.fillRect(left, platform.y, platform.width, 7);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(248, 250, 252, 0.78)";
      ctx.fillRect(left + 8, platform.y + 2, platform.width - 16, 2);
      ctx.restore();
    });
  }

  function drawPlasmaConduits() {
    ctx.save();
    ctx.lineCap = "round";

    for (let i = 0; i < platforms.length - 1; i++) {
      const first = platforms[i];
      const second = platforms[i + 1];
      const firstIsLeft = first.x <= second.x;
      const startX = first.x + (firstIsLeft ? first.width : -first.width) / 2;
      const endX = second.x + (firstIsLeft ? -second.width : second.width) / 2;
      const startY = first.y + 3;
      const endY = second.y + 3;

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.2)";
      ctx.lineWidth = 8;
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 16;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(103, 232, 249, 0.72)";
      ctx.lineWidth = 2;
      ctx.stroke();

      for (let bead = 0; bead < 3; bead++) {
        const progress = (getMetronomeBeat() * 0.7 + i * 0.23 + bead / 3) % 1;
        const x = startX + (endX - startX) * progress;
        const y = startY + (endY - startY) * progress;
        ctx.shadowColor = "#67e8f9";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#cffafe";
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawSurgeHazards() {
    if (state.mode === "tutorial") return;

    const beatPosition = getMetronomeBeat();
    surgeHazards.forEach((hazard) => {
      const platform = platforms.find((item) => item.id === hazard.platformId);
      const surge = getSurgeStatus(hazard, beatPosition);
      if (surge.status === "idle") return;

      const x = platform.x + hazard.offsetX;
      const topY = platform.y - hazard.height;
      if (surge.status === "warning") {
        const pulse = 0.55 + 0.45 * Math.sin(beatPosition * Math.PI * 2);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = "#fbbf24";
        ctx.fillStyle = "rgba(251, 191, 36, 0.18)";
        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, platform.y);
        ctx.lineTo(x, topY + 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, topY, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fef3c7";
        ctx.font = "700 12px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", x, topY + 4);
        ctx.restore();
        return;
      }

      const flicker = 0.78 + 0.22 * Math.sin(beatPosition * Math.PI * 14 + hazard.id);
      const drawBolt = () => {
        ctx.beginPath();
        ctx.moveTo(x, platform.y);
        for (let segment = 1; segment <= 6; segment++) {
          const progress = segment / 6;
          const zigzag = segment === 6
            ? 0
            : Math.sin(beatPosition * Math.PI * 12 + segment * 2.4 + hazard.id) * 8;
          ctx.lineTo(x + zigzag, platform.y - hazard.height * progress);
        }
        ctx.stroke();
      };

      ctx.save();
      ctx.globalAlpha = flicker;
      ctx.lineCap = "round";
      ctx.shadowColor = "#22d3ee";
      ctx.shadowBlur = 22;
      ctx.strokeStyle = "rgba(34, 211, 238, 0.35)";
      ctx.lineWidth = 10;
      drawBolt();
      ctx.shadowBlur = 10;
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 4;
      drawBolt();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ecfeff";
      ctx.lineWidth = 1.5;
      drawBolt();
      ctx.restore();
    });
  }

  function drawEffects() {
    state.particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    state.popups.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.restore();
  }

  function drawSpotlight() {
    const x = state.playerX;
    const y = state.playerY;
    const startAngle = state.spotlightAngle - SPOTLIGHT_HALF_ANGLE;
    const endAngle = state.spotlightAngle + SPOTLIGHT_HALF_ANGLE;

    ctx.save();
    ctx.fillStyle = "rgba(2, 6, 23, 0.86)";
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.moveTo(x, y);
    ctx.arc(x, y, SPOTLIGHT_RADIUS, startAngle, endAngle);
    ctx.closePath();
    ctx.fill("evenodd");
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, SPOTLIGHT_RADIUS, startAngle, endAngle);
    ctx.closePath();
    ctx.clip();
    const glow = ctx.createRadialGradient(x, y, 0, x, y, SPOTLIGHT_RADIUS);
    glow.addColorStop(0, "rgba(34, 211, 238, 0.14)");
    glow.addColorStop(0.72, "rgba(34, 211, 238, 0.04)");
    glow.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(103, 232, 249, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(startAngle) * SPOTLIGHT_RADIUS, y + Math.sin(startAngle) * SPOTLIGHT_RADIUS);
    ctx.arc(x, y, SPOTLIGHT_RADIUS, startAngle, endAngle);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (state.screenShake > 0.2) {
      const dx = (Math.random() - 0.5) * state.screenShake * 2;
      const dy = (Math.random() - 0.5) * state.screenShake * 2;
      ctx.translate(dx, dy);
    }
    drawBackground();
    drawConduit();
    drawOrb();
    drawPendulum();
    drawPlasmaConduits();
    drawSurgeHazards();
    drawPlatforms();
    drawPlayer();
    drawEffects();
    drawSpotlight();
    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - (state.lastFrameTime || now)) / 1000);
    state.lastFrameTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  startBtn.addEventListener("click", () => {
    if (state.paused) {
      togglePause();
    } else if (state.mode === "tutorial") {
      startTutorial();
    } else {
      startGame();
    }
  });

  tutorialBtn.addEventListener("click", startTutorial);
  instructionsBtn.addEventListener("click", openInstructions);
  headerInfoBtn.addEventListener("click", openInstructions);
  closeInstructionsBtn.addEventListener("click", closeInstructions);
  gotItBtn.addEventListener("click", closeInstructions);

  pauseBtn.addEventListener("click", togglePause);

  resetBtn.addEventListener("click", () => {
    state.running = false;
    state.paused = false;
    state.mode = "arcade";
    pauseBtn.disabled = true;
    pauseBtn.textContent = "Pause";
    instructionsModal.classList.add("hidden");
    resetStats();
    levelOneBtn.disabled = false;
    levelTwoBtn.disabled = false;
    modeArcadeBtn.classList.add("active");
    modePracticeBtn.classList.remove("active");
    showMenuOverlay();
  });

  soundToggle.addEventListener("click", () => {
    state.soundOn = !state.soundOn;
    soundToggle.textContent = `Sound: ${state.soundOn ? "ON" : "OFF"}`;
  });

  [modeArcadeBtn, modePracticeBtn].forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      state.tutorialStep = -1;
      modeArcadeBtn.classList.toggle("active", state.mode === "arcade");
      modePracticeBtn.classList.toggle("active", state.mode === "practice");
      levelOneBtn.disabled = false;
      levelTwoBtn.disabled = false;
      tutorialBanner.classList.add("hidden");
    });
  });

  [levelOneBtn, levelTwoBtn].forEach((btn) => {
    btn.addEventListener("click", () => {
      state.level = Number(btn.dataset.level);
      levelOneBtn.classList.toggle("active", state.level === 1);
      levelTwoBtn.classList.toggle("active", state.level === 2);
      if (state.level === 2) {
        state.bpm = Math.max(120, Number(bpmSlider.value));
        bpmSlider.value = String(state.bpm);
        sliderBpmLabel.textContent = `${state.bpm} BPM`;
        updateHud();
      }
      if (!state.running) showMenuOverlay();
    });
  });

  bpmSlider.addEventListener("input", () => {
    let val = Number(bpmSlider.value);
    if (state.level === 2 && val < 120) {
      val = 120;
      bpmSlider.value = "120";
    }
    sliderBpmLabel.textContent = `${val} BPM`;
    state.bpm = val;
    updateHud();
  });

  canvas.addEventListener("pointerdown", () => {
    handlePulseInput();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !instructionsModal.classList.contains("hidden")) {
      closeInstructions();
      return;
    }
    if (state.running && !state.paused && !state.gameOver && document.activeElement.tagName !== "INPUT") {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        e.preventDefault();
        movementKeys.left = true;
        if (state.mode === "tutorial" && state.tutorialStep === 0) {
          state.tutorialMovedLeft = true;
        }
        return;
      }
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        e.preventDefault();
        movementKeys.right = true;
        if (state.mode === "tutorial" && state.tutorialStep === 0) {
          state.tutorialMovedRight = true;
        }
        return;
      }
      if (e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (!e.repeat && (state.playerY === PLAYER_Y || state.playerPlatformId !== null)) {
          state.playerVerticalVelocity = -PLAYER_JUMP_SPEED;
          state.playerPlatformId = null;
        }
        return;
      }
    }
    if (e.code === "Space" || e.code === "Enter") {
      if (state.running && !state.paused && !state.gameOver) {
        e.preventDefault();
        handlePulseInput();
      }
    } else if (e.key === "p" || e.key === "P") {
      togglePause();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
      movementKeys.left = false;
    } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
      movementKeys.right = false;
    }
  });

  window.addEventListener("blur", () => {
    movementKeys.left = false;
    movementKeys.right = false;
  });

  updateHud();
  requestAnimationFrame(loop);
})();
