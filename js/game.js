import { GAME_CONFIG } from "./config.js";
import { HERO_ROSTER } from "./heroes.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WORLD = { w: 2200, h: 1300 };
const LANES = ["top", "mid", "bot"];

const state = {
  started: false,
  selectedHero: HERO_ROSTER[0],
  timeSec: 0,
  pausedForChoice: false,
  choiceTimer: 0,
  bannerText: "",
  bannerTimer: 0,
  player: null,
  units: [],
  projectiles: [],
  snakes: [],
  kaaliyaSiege: null,
  airavat: { alive: true, hp: 1600, maxHp: 1600, respawnTimer: 0, x: 1100, y: 360 },
  kaaliya: { alive: true, hp: 1800, maxHp: 1800, respawnTimer: 0, x: 1100, y: 940 },
  buffs: {
    pandava: { trueDmgTimer: 0, shield: 0 },
    kaurava: { trueDmgTimer: 0, shield: 0 }
  },
  cores: {
    pandava: { side: "pandava", x: 240, y: 650, hp: 5000, maxHp: 5000, cd: 0 },
    kaurava: { side: "kaurava", x: 1960, y: 650, hp: 5000, maxHp: 5000, cd: 0 }
  },
  bushes: [
    { x: 760, y: 340, r: 95 },
    { x: 1440, y: 960, r: 95 },
    { x: 1100, y: 650, r: 105 },
    { x: 860, y: 860, r: 85 },
    { x: 1340, y: 440, r: 85 }
  ],
  waveTimer: 2,
  keys: {},
  joy: { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0 },
  cds: { atk: 0, s1: 0, s2: 0, s3: 0 },
  ui: null
};

function setBanner(text, sec = 4) {
  state.bannerText = text;
  state.bannerTimer = sec;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

function createUI() {
  const wrap = document.createElement("div");
  wrap.id = "mobaUI";
  wrap.style.cssText = `
    position:fixed; inset:0; pointer-events:none; z-index:12; display:none;
    font-family:system-ui,sans-serif; color:#f5ecd7;
  `;
  wrap.innerHTML = `
    <div id="topBar" style="position:absolute;top:10px;left:50%;transform:translateX(-50%);
      background:rgba(11,13,20,.82);border:1px solid rgba(212,160,23,.5);padding:6px 14px;
      border-radius:999px;font-size:13px;white-space:nowrap;">
      <span id="clock">00:00</span> · Pandava <span id="pCore">5000</span> | Kaurava <span id="kCore">5000</span>
      <span id="coreMode" style="margin-left:8px;color:#ffd166;"></span>
    </div>
    <div id="banner" style="position:absolute;top:48px;left:50%;transform:translateX(-50%);
      background:rgba(24,18,8,.9);border:1px solid #d4a017;padding:6px 16px;border-radius:8px;
      font-size:13px;display:none;text-align:center;"></div>
    <div id="lanePicker" style="position:fixed;inset:0;background:rgba(0,0,0,.72);
      display:none;align-items:center;justify-content:center;gap:14px;pointer-events:auto;">
      <div style="background:#121622;border:1px solid #d4a017;padding:18px;border-radius:12px;text-align:center;">
        <div style="margin-bottom:12px;font-weight:700;">Kaaliya Naag Defeated! Choose Siege Lane</div>
        <button data-lane="top" class="laneBtn" style="padding:10px 16px;margin:0 6px;">TOP</button>
        <button data-lane="mid" class="laneBtn" style="padding:10px 16px;margin:0 6px;">MID</button>
        <button data-lane="bot" class="laneBtn" style="padding:10px 16px;margin:0 6px;">BOT</button>
      </div>
    </div>
    <div id="joyZone" style="position:absolute;left:18px;bottom:18px;width:140px;height:140px;
      border-radius:50%;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);
      pointer-events:auto;"></div>
    <div id="skills" style="position:absolute;right:20px;bottom:22px;display:grid;
      grid-template-columns:repeat(2,64px);gap:10px;pointer-events:auto;">
      <button id="btnS1" style="height:64px;border-radius:50%;border:2px solid #d4a017;background:#1a2234;color:#fff;font-weight:700;">S1</button>
      <button id="btnS2" style="height:64px;border-radius:50%;border:2px solid #d4a017;background:#1a2234;color:#fff;font-weight:700;">S2</button>
      <button id="btnS3" style="height:64px;border-radius:50%;border:2px solid #ff7b54;background:#2b1818;color:#fff;font-weight:700;">S3</button>
      <button id="btnAtk" style="height:74px;border-radius:50%;border:2px solid #ffd166;background:#7c5310;color:#fff;font-weight:800;">ATK</button>
    </div>
  `;
  document.body.appendChild(wrap);
  state.ui = wrap;

  wrap.querySelectorAll(".laneBtn").forEach((btn) => {
    btn.addEventListener("click", () => triggerKaaliyaSiege(btn.dataset.lane));
  });
  document.getElementById("btnAtk").addEventListener("click", () => useAttack());
  document.getElementById("btnS1").addEventListener("click", () => useSkill("s1", 5));
  document.getElementById("btnS2").addEventListener("click", () => useSkill("s2", 7));
  document.getElementById("btnS3").addEventListener("click", () => useSkill("s3", 14));

  const joy = document.getElementById("joyZone");
  joy.addEventListener("touchstart", (e) => {
    const t = e.changedTouches[0];
    const r = joy.getBoundingClientRect();
    state.joy = { active: true, id: t.identifier, bx: r.left + r.width / 2, by: r.top + r.height / 2, dx: 0, dy: 0 };
  }, { passive: true });
  joy.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== state.joy.id) continue;
      const dx = t.clientX - state.joy.bx;
      const dy = t.clientY - state.joy.by;
      const len = Math.hypot(dx, dy) || 1;
      const clamped = Math.min(len, 52);
      state.joy.dx = (dx / len) * (clamped / 52);
      state.joy.dy = (dy / len) * (clamped / 52);
    }
  }, { passive: true });
  const endJoy = () => { state.joy.active = false; state.joy.dx = 0; state.joy.dy = 0; };
  joy.addEventListener("touchend", endJoy);
  joy.addEventListener("touchcancel", endJoy);
}

function showHeroPicker() {
  const picker = document.createElement("div");
  picker.id = "heroPicker";
  picker.style.cssText = `
    position:fixed; inset:0; z-index:25; background:rgba(9,11,16,.96);
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px;
    padding:16px; color:#f5ecd7; font-family:system-ui,sans-serif;
  `;
  const cards = HERO_ROSTER.map((h, i) => `
    <button data-idx="${i}" class="hpCard" style="padding:10px 12px;border-radius:10px;
      border:1px solid ${i === 0 ? "#ffd166" : "#444"};background:#141a28;color:#fff;
      text-align:left;min-width:145px;">
      <div style="font-weight:700;">${h.name}</div>
      <div style="font-size:12px;color:#d4a017;">${h.role} · ${h.side}</div>
    </button>
  `).join("");
  picker.innerHTML = `
    <div style="font-size:18px;font-weight:700;">Choose Your Hero (Kakabhushundi's Timeline)</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;max-width:780px;justify-content:center;">${cards}</div>
    <button id="startMatchBtn" style="padding:12px 28px;border:0;border-radius:8px;
      background:#d4a017;color:#0b0d14;font-weight:800;font-size:15px;">ENTER KURUKSHETRA</button>
  `;
  document.body.appendChild(picker);

  picker.querySelectorAll(".hpCard").forEach((el) => {
    el.addEventListener("click", () => {
      picker.querySelectorAll(".hpCard").forEach((c) => (c.style.borderColor = "#444"));
      el.style.borderColor = "#ffd166";
      state.selectedHero = HERO_ROSTER[Number(el.dataset.idx)];
    });
  });

  document.getElementById("startMatchBtn").addEventListener("click", () => {
    picker.remove();
    startMatch();
  });
}

function startMatch() {
  createUI();
  state.ui.style.display = "block";
  const side = state.selectedHero.side === "kaurava" ? "kaurava" : "pandava";
  state.player = {
    ...state.selectedHero,
    side,
    x: side === "pandava" ? 360 : 1840,
    y: 650,
    hp: 1100,
    maxHp: 1100,
    spd: 230,
    facingX: side === "pandava" ? 1 : -1,
    facingY: 0,
    ichchaReady: true
  };
  spawnWave();
  setBanner("Kakabhushundi: All outcomes are canon. Claim Airavat or Kaaliya Naag!");
  state.started = true;
}

function spawnWave() {
  for (const lane of LANES) {
    const y = lane === "top" ? 260 : lane === "bot" ? 1040 : 650;
    for (let i = 0; i < 3; i++) {
      state.units.push({ side: "pandava", type: "minion", lane, x: 300 - i * 26, y, hp: 220, maxHp: 220, spd: 115, dmg: 18, atkCd: 0 });
      state.units.push({ side: "kaurava", type: "minion", lane, x: 1900 + i * 26, y, hp: 220, maxHp: 220, spd: 115, dmg: 18, atkCd: 0 });
    }
  }
}

function triggerKaaliyaSiege(chosenLane) {
  const lane = LANES.includes(chosenLane) ? chosenLane : "mid";
  document.getElementById("lanePicker").style.display = "none";
  state.pausedForChoice = false;
  const side = state.player.side;
  const yMap = { top: 260, mid: 650, bot: 1040 };
  state.kaaliyaSiege = { side, lane, x: side === "pandava" ? 340 : 1860, y: yMap[lane], hp: 1600, spd: 135, dmg: 65 };
  for (const other of LANES.filter((l) => l !== lane)) {
    for (let i = 0; i < GAME_CONFIG.bosses.kaaliyaNaag.secondaryLaneSnakeCount; i++) {
      state.snakes.push({ side, lane: other, x: side === "pandava" ? 320 - i * 24 : 1880 + i * 24, y: yMap[other], hp: 260, spd: 145, dmg: 26 });
    }
  }
  setBanner(`Kaaliya Naag marches ${lane.toUpperCase()}! 3 snakes slither down the other lanes.`, 5);
}

function applyDamage(target, amount, attackerSide, isTrue = false) {
  if (!target) return;
  let dmg = amount;
  if (!isTrue && target.side && state.buffs[target.side]?.shield > 0) {
    const absorbed = Math.min(state.buffs[target.side].shield, dmg);
    state.buffs[target.side].shield -= absorbed;
    dmg -= absorbed;
  }
  target.hp -= dmg;
  if (attackerSide && state.buffs[attackerSide]?.trueDmgTimer > 0 && !isTrue) {
    target.hp -= Math.round(amount * 0.15);
  }
}

function useAttack() {
  if (!state.player || state.cds.atk > 0) return;
  state.cds.atk = 0.65;
  const p = state.player;
  state.projectiles.push({ side: p.side, x: p.x, y: p.y, vx: p.facingX * 520, vy: p.facingY * 520, dmg: 85, life: 0.7 });
}

function useSkill(key, cd) {
  if (!state.player || state.cds[key] > 0) return;
  state.cds[key] = cd;
  const p = state.player;
  if (key === "s2") {
    p.x = Math.max(80, Math.min(WORLD.w - 80, p.x + p.facingX * 170));
    p.y = Math.max(80, Math.min(WORLD.h - 80, p.y + p.facingY * 170));
    return;
  }
  const dmg = key === "s3" ? 260 : 140;
  const speed = key === "s3" ? 680 : 540;
  state.projectiles.push({ side: p.side, x: p.x, y: p.y, vx: p.facingX * speed, vy: p.facingY * speed, dmg, life: key === "s3" ? 1.1 : 0.75 });
}

function update(dt) {
  if (!state.started || state.pausedForChoice) return;
  state.timeSec += dt;
  state.waveTimer -= dt;
  if (state.waveTimer <= 0) {
    spawnWave();
    state.waveTimer = 22;
  }
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  for (const k of Object.keys(state.cds)) state.cds[k] = Math.max(0, state.cds[k] - dt);
  for (const side of ["pandava", "kaurava"]) {
    state.buffs[side].trueDmgTimer = Math.max(0, state.buffs[side].trueDmgTimer - dt);
  }

  // Player movement
  const p = state.player;
  let mx = state.joy.dx;
  let my = state.joy.dy;
  if (state.keys["KeyW"] || state.keys["ArrowUp"]) my -= 1;
  if (state.keys["KeyS"] || state.keys["ArrowDown"]) my += 1;
  if (state.keys["KeyA"] || state.keys["ArrowLeft"]) mx -= 1;
  if (state.keys["KeyD"] || state.keys["ArrowRight"]) mx += 1;
  const mLen = Math.hypot(mx, my);
  if (mLen > 0.05) {
    const nx = mx / Math.max(1, mLen);
    const ny = my / Math.max(1, mLen);
    p.x = Math.max(60, Math.min(WORLD.w - 60, p.x + nx * p.spd * dt));
    p.y = Math.max(60, Math.min(WORLD.h - 60, p.y + ny * p.spd * dt));
    p.facingX = nx;
    p.facingY = ny;
  }

  // Projectiles & bosses
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    let hit = false;

    if (state.airavat.alive && pr.side !== "neutral" && Math.hypot(pr.x - state.airavat.x, pr.y - state.airavat.y) < 48) {
      applyDamage(state.airavat, pr.dmg, pr.side);
      hit = true;
      if (state.airavat.hp <= 0) {
        state.airavat.alive = false;
        state.airavat.respawnTimer = 90;
        state.buffs[pr.side].trueDmgTimer = GAME_CONFIG.bosses.airavat.buffDurationSec;
        state.buffs[pr.side].shield += 650;
        setBanner(`Airavat slain! ${pr.side.toUpperCase()} gains 3m True Damage + True Shield.`, 5);
      }
    }
    if (!hit && state.kaaliya.alive && Math.hypot(pr.x - state.kaaliya.x, pr.y - state.kaaliya.y) < 48) {
      applyDamage(state.kaaliya, pr.dmg, pr.side);
      hit = true;
      if (state.kaaliya.hp <= 0) {
        state.kaaliya.alive = false;
        state.kaaliya.respawnTimer = 90;
        state.pausedForChoice = true;
        state.choiceTimer = GAME_CONFIG.bosses.kaaliyaNaag.laneSelectTimeoutSec;
        document.getElementById("lanePicker").style.display = "flex";
      }
    }
    for (const u of state.units) {
      if (!hit && u.hp > 0 && u.side !== pr.side && Math.hypot(pr.x - u.x, pr.y - u.y) < 24) {
        applyDamage(u, pr.dmg, pr.side);
        hit = true;
        break;
      }
    }
    for (const side of ["pandava", "kaurava"]) {
      const c = state.cores[side];
      if (!hit && side !== pr.side && c.hp > 0 && Math.hypot(pr.x - c.x, pr.y - c.y) < 62) {
        applyDamage(c, pr.dmg, pr.side);
        hit = true;
      }
    }
    if (hit || pr.life <= 0) state.projectiles.splice(i, 1);
  }

  // Minions
  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i];
    if (u.hp <= 0) { state.units.splice(i, 1); continue; }
    const dir = u.side === "pandava" ? 1 : -1;
    u.x += dir * u.spd * dt;
    const enemyCore = u.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
    if (Math.hypot(enemyCore.x - u.x, enemyCore.y - u.y) < 95) {
      u.atkCd -= dt;
      if (u.atkCd <= 0) { applyDamage(enemyCore, u.dmg, u.side); u.atkCd = 1.2; }
    }
  }

  // Kaaliya siege & snakes
  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    const k = state.kaaliyaSiege;
    k.x += (k.side === "pandava" ? 1 : -1) * k.spd * dt;
    const enemyCore = k.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
    if (Math.hypot(enemyCore.x - k.x, enemyCore.y - k.y) < 110) applyDamage(enemyCore, k.dmg * dt, k.side, true);
  }
  for (let i = state.snakes.length - 1; i >= 0; i--) {
    const s = state.snakes[i];
    s.x += (s.side === "pandava" ? 1 : -1) * s.spd * dt;
    if (s.x < 100 || s.x > WORLD.w - 100) state.snakes.splice(i, 1);
  }

  // Core 15:00 multi-target defense
  const multiActive = state.timeSec >= GAME_CONFIG.coreMultiTargetSec;
  for (const side of ["pandava", "kaurava"]) {
    const c = state.cores[side];
    c.cd = Math.max(0, c.cd - dt);
    if (c.cd === 0) {
      const targets = state.units.filter((u) => u.side !== side && Math.hypot(u.x - c.x, u.y - c.y) < 260);
      const count = multiActive ? GAME_CONFIG.coreMultiTargetCount : 1;
      for (const t of targets.slice(0, count)) applyDamage(t, 45, side);
      if (targets.length) c.cd = 1.4;
    }
  }

  // HUD updates
  const mm = String(Math.floor(state.timeSec / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.timeSec % 60)).padStart(2, "0");
  document.getElementById("clock").textContent = `${mm}:${ss}`;
  document.getElementById("pCore").textContent = Math.max(0, Math.round(state.cores.pandava.hp));
  document.getElementById("kCore").textContent = Math.max(0, Math.round(state.cores.kaurava.hp));
  document.getElementById("coreMode").textContent = multiActive ? "CORE MULTI-TARGET" : "";
  const banner = document.getElementById("banner");
  banner.style.display = state.bannerTimer > 0 ? "block" : "none";
  banner.textContent = state.bannerText;
}

function draw() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  ctx.fillStyle = "#141d17";
  ctx.fillRect(0, 0, vw, vh);
  if (!state.started) return;

  const camX = Math.max(0, Math.min(WORLD.w - vw, state.player.x - vw / 2));
  const camY = Math.max(0, Math.min(WORLD.h - vh, state.player.y - vh / 2));

  ctx.save();
  ctx.translate(-camX, -camY);

  // River
  ctx.fillStyle = "rgba(38, 132, 184, 0.35)";
  ctx.fillRect(WORLD.w / 2 - 90, 0, 180, WORLD.h);

  // Lanes
  ctx.strokeStyle = "rgba(212, 160, 23, 0.22)";
  ctx.lineWidth = 54;
  for (const y of [260, 650, 1040]) {
    ctx.beginPath(); ctx.moveTo(240, y); ctx.lineTo(1960, y); ctx.stroke();
  }

  // Bushes
  for (const b of state.bushes) {
    ctx.fillStyle = "rgba(42, 110, 56, 0.55)";
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }

  // Cores
  for (const [side, c] of Object.entries(state.cores)) {
    ctx.fillStyle = side === "pandava" ? "#2b7de9" : "#d94343";
    ctx.beginPath(); ctx.arc(c.x, c.y, 44, 0, Math.PI * 2); ctx.fill();
  }

  // Bosses
  if (state.airavat.alive) {
    ctx.fillStyle = "#f4e3a1";
    ctx.beginPath(); ctx.arc(state.airavat.x, state.airavat.y, 34, 0, Math.PI * 2); ctx.fill();
  }
  if (state.kaaliya.alive) {
    ctx.fillStyle = "#5d2b8a";
    ctx.beginPath(); ctx.arc(state.kaaliya.x, state.kaaliya.y, 34, 0, Math.PI * 2); ctx.fill();
  }

  // Minions
  for (const u of state.units) {
    ctx.fillStyle = u.side === "pandava" ? "#4da3ff" : "#ff5959";
    ctx.beginPath(); ctx.arc(u.x, u.y, 11, 0, Math.PI * 2); ctx.fill();
  }

  // Kaaliya siege & snakes
  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    ctx.fillStyle = "#9b4dff";
    ctx.beginPath(); ctx.arc(state.kaaliyaSiege.x, state.kaaliyaSiege.y, 24, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of state.snakes) {
    ctx.fillStyle = "#7be043";
    ctx.beginPath(); ctx.arc(s.x, s.y, 10, 0, Math.PI * 2); ctx.fill();
  }

  // Projectiles
  ctx.fillStyle = "#ffd166";
  for (const pr of state.projectiles) {
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Player
  const p = state.player;
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

window.addEventListener("keydown", (e) => (state.keys[e.code] = true));
window.addEventListener("keyup", (e) => (state.keys[e.code] = false));

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
showHeroPicker();
