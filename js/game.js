import { GAME_CONFIG } from "./config.js";
import { HERO_ROSTER } from "./heroes.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WORLD = { w: 2000, h: 1400 };
const LANES = ["top", "mid", "bot"];

// Classic MOBA circuit waypoints (Pandava bottom-left -> Kaurava top-right)
const LANE_PATHS = {
  mid: [
    { x: 260, y: 1140 },
    { x: 1000, y: 700 },
    { x: 1740, y: 260 }
  ],
  bot: [
    { x: 260, y: 1140 },
    { x: 1000, y: 1210 },
    { x: 1740, y: 1140 },
    { x: 1740, y: 260 }
  ],
  top: [
    { x: 260, y: 1140 },
    { x: 260, y: 420 },
    { x: 860, y: 210 },
    { x: 1740, y: 260 }
  ]
};

const BOSS_ALCOVES = {
  airavat: { x: 430, y: 245, r: 96, label: "AIRAVAT" },
  kaaliya: { x: 520, y: 1225, r: 96, label: "KAALIYA" }
};

const state = {
  started: false,
  gameOver: null,
  selectedHero: HERO_ROSTER[0],
  playerSide: "pandava",
  timeSec: 0,
  pausedForChoice: false,
  choiceTimer: 0,
  bannerText: "",
  bannerTimer: 0,
  player: null,
  bots: [],
  units: [],
  projectiles: [],
  effects: [],
  snakes: [],
  kaaliyaSiege: null,
  airavat: { alive: true, hp: 1600, maxHp: 1600, respawnTimer: 0, x: BOSS_ALCOVES.airavat.x, y: BOSS_ALCOVES.airavat.y },
  kaaliya: { alive: true, hp: 1800, maxHp: 1800, respawnTimer: 0, x: BOSS_ALCOVES.kaaliya.x, y: BOSS_ALCOVES.kaaliya.y },
  buffs: {
    pandava: { trueDmgTimer: 0, shield: 0 },
    kaurava: { trueDmgTimer: 0, shield: 0 }
  },
  cores: {
    pandava: { side: "pandava", x: 260, y: 1140, hp: 5000, maxHp: 5000, cd: 0 },
    kaurava: { side: "kaurava", x: 1740, y: 260, hp: 5000, maxHp: 5000, cd: 0 }
  },
  bushes: [
    // Inner lane & river bushes
    { x: 760, y: 840, r: 58 },
    { x: 1240, y: 560, r: 58 },
    { x: 1000, y: 430, r: 62 },
    { x: 1000, y: 980, r: 62 },
    // Dota-style outer border bushes before the stone wall
    { x: 160, y: 780, r: 52 },
    { x: 640, y: 140, r: 52 },
    { x: 1320, y: 145, r: 52 },
    { x: 1850, y: 660, r: 52 },
    { x: 1840, y: 1060, r: 52 },
    { x: 1260, y: 1275, r: 52 }
  ],
  waveTimer: 2,
  keys: {},
  joy: { active: false, id: null, bx: 0, by: 0, dx: 0, dy: 0 },
  cds: { atk: 0, s1: 0, s2: 0, s3: 0 },
  maxCds: { atk: 0.65, s1: 5, s2: 7, s3: 14 },
  ui: null,
  miniCanvas: null,
  miniCtx: null,
  vw: window.innerWidth,
  vh: window.innerHeight
};

function setBanner(text, sec = 4) {
  state.bannerText = text;
  state.bannerTimer = sec;
}

function resize() {
  state.vw = window.innerWidth;
  state.vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${state.vw}px`;
  canvas.style.height = `${state.vh}px`;
  canvas.width = Math.round(state.vw * dpr);
  canvas.height = Math.round(state.vh * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
}
window.addEventListener("resize", resize);
resize();

function roleStats(role) {
  switch (role) {
    case "MM": return { hp: 980, spd: 245, atk: 90, range: 320 };
    case "Warrior": return { hp: 1280, spd: 235, atk: 78, range: 145 };
    case "Tank": return { hp: 1700, spd: 215, atk: 60, range: 130 };
    case "Assassin": return { hp: 1040, spd: 265, atk: 98, range: 140 };
    case "Mage": return { hp: 960, spd: 230, atk: 84, range: 280 };
    default: return { hp: 1120, spd: 235, atk: 76, range: 200 };
  }
}

function createUI() {
  const old = document.getElementById("mobaUI");
  if (old) old.remove();

  const wrap = document.createElement("div");
  wrap.id = "mobaUI";
  wrap.style.cssText = `
    position:fixed; inset:0; pointer-events:none; z-index:16; display:none;
    font-family:system-ui,-apple-system,sans-serif; color:#f5ecd7;
  `;
  wrap.innerHTML = `
    <div id="topBar" style="position:fixed;top:10px;left:50%;transform:translateX(-50%);
      background:rgba(12,15,24,.9);border:1px solid rgba(212,160,23,.72);padding:6px 14px;
      border-radius:999px;font-size:12px;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.45);">
      <span id="clock">00:00</span> · Blue <span id="pCore">5000</span> | Red <span id="kCore">5000</span>
      <span id="buffBadge" style="margin-left:8px;color:#7ef9ff;"></span>
      <span id="coreMode" style="margin-left:8px;color:#ffd166;"></span>
    </div>
    <canvas id="miniMap" width="176" height="120" style="position:fixed;top:10px;right:14px;
      width:176px;height:120px;background:rgba(11,18,16,.92);border:1.5px solid rgba(212,160,23,.8);
      border-radius:8px;pointer-events:auto;box-shadow:0 4px 14px rgba(0,0,0,.55);"></canvas>
    <div id="banner" style="position:fixed;top:46px;left:50%;transform:translateX(-50%);
      background:rgba(24,18,8,.94);border:1px solid #d4a017;padding:6px 16px;border-radius:8px;
      font-size:12px;display:none;text-align:center;max-width:62vw;"></div>
    <div id="lanePicker" style="position:fixed;inset:0;background:rgba(0,0,0,.76);
      display:none;align-items:center;justify-content:center;pointer-events:auto;">
      <div style="background:#121622;border:1.5px solid #d4a017;padding:18px;border-radius:12px;text-align:center;">
        <div style="margin-bottom:12px;font-weight:700;">Kaaliya Naag Defeated! Choose Siege Lane (<span id="choiceSec">5</span>s)</div>
        <button data-lane="top" class="laneBtn" style="padding:10px 16px;margin:0 6px;border-radius:8px;border:0;background:#d4a017;color:#0b0d14;font-weight:700;">TOP</button>
        <button data-lane="mid" class="laneBtn" style="padding:10px 16px;margin:0 6px;border-radius:8px;border:0;background:#d4a017;color:#0b0d14;font-weight:700;">MID</button>
        <button data-lane="bot" class="laneBtn" style="padding:10px 16px;margin:0 6px;border-radius:8px;border:0;background:#d4a017;color:#0b0d14;font-weight:700;">BOT</button>
      </div>
    </div>
    <div id="endModal" style="position:fixed;inset:0;background:rgba(0,0,0,.84);
      display:none;align-items:center;justify-content:center;pointer-events:auto;">
      <div style="background:#121622;border:1.5px solid #d4a017;padding:22px 28px;border-radius:14px;text-align:center;">
        <h2 id="endTitle" style="margin:0 0 8px;">Timeline Complete</h2>
        <p id="endSub" style="margin:0 0 16px;color:#d8cfa8;"></p>
        <button id="rematchBtn" style="padding:10px 22px;border-radius:8px;border:0;background:#d4a017;color:#0b0d14;font-weight:800;">PLAY AGAIN</button>
      </div>
    </div>
    <div id="joyZone" style="position:fixed;left:20px;bottom:20px;width:132px;height:132px;
      border-radius:50%;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.28);
      pointer-events:auto;">
      <div id="joyKnob" style="position:absolute;left:42px;top:42px;width:48px;height:48px;
        border-radius:50%;background:rgba(212,160,23,.72);border:2px solid #ffe58f;transform:translate(0,0);"></div>
    </div>
    <div id="skills" style="position:fixed;right:20px;bottom:20px;display:grid;
      grid-template-columns:repeat(2,62px);gap:10px;pointer-events:auto;">
      <button id="btnS1" style="height:62px;border-radius:50%;border:2px solid #d4a017;background:#162033;color:#fff;font-weight:700;font-size:12px;">S1</button>
      <button id="btnS2" style="height:62px;border-radius:50%;border:2px solid #d4a017;background:#162033;color:#fff;font-weight:700;font-size:12px;">S2</button>
      <button id="btnS3" style="height:62px;border-radius:50%;border:2px solid #ff7b54;background:#2e1619;color:#fff;font-weight:700;font-size:12px;">S3</button>
      <button id="btnAtk" style="height:70px;border-radius:50%;border:2px solid #ffe58f;background:#8a5a0d;color:#fff;font-weight:800;font-size:13px;">ATK</button>
    </div>
  `;
  document.body.appendChild(wrap);
  state.ui = wrap;
  state.miniCanvas = document.getElementById("miniMap");
  state.miniCtx = state.miniCanvas.getContext("2d");

  state.miniCanvas.addEventListener("click", () => {
    const aStatus = state.airavat.alive ? "UP" : `${Math.ceil(state.airavat.respawnTimer)}s`;
    const kStatus = state.kaaliya.alive ? "UP" : `${Math.ceil(state.kaaliya.respawnTimer)}s`;
    setBanner(`Alcoves — Airavat (Top-Left): ${aStatus} · Kaaliya (Bottom-Left): ${kStatus}`, 3.5);
  });

  wrap.querySelectorAll(".laneBtn").forEach((btn) => {
    btn.addEventListener("click", () => triggerKaaliyaSiege(btn.dataset.lane));
  });
  document.getElementById("rematchBtn").addEventListener("click", () => location.reload());
  document.getElementById("btnAtk").addEventListener("click", () => useAttack());
  document.getElementById("btnS1").addEventListener("click", () => useSkill("s1", state.maxCds.s1));
  document.getElementById("btnS2").addEventListener("click", () => useSkill("s2", state.maxCds.s2));
  document.getElementById("btnS3").addEventListener("click", () => useSkill("s3", state.maxCds.s3));

  const joy = document.getElementById("joyZone");
  const knob = document.getElementById("joyKnob");
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx * 38}px, ${dy * 38}px)`; };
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
      const clamped = Math.min(len, 44);
      state.joy.dx = (dx / len) * (clamped / 44);
      state.joy.dy = (dy / len) * (clamped / 44);
      setKnob(state.joy.dx, state.joy.dy);
    }
  }, { passive: true });
  const endJoy = () => { state.joy.active = false; state.joy.dx = 0; state.joy.dy = 0; setKnob(0, 0); };
  joy.addEventListener("touchend", endJoy);
  joy.addEventListener("touchcancel", endJoy);
}

function showHeroPicker() {
  const picker = document.createElement("div");
  picker.id = "heroPicker";
  picker.style.cssText = `
    position:fixed; inset:0; z-index:25; background:radial-gradient(circle at top,#1c253b,#090c14);
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px;
    padding:14px; color:#f5ecd7; font-family:system-ui,sans-serif;
  `;
  const cards = HERO_ROSTER.map((h, i) => `
    <button data-idx="${i}" class="hpCard" style="padding:9px 11px;border-radius:10px;
      border:1px solid ${i === 0 ? "#ffd166" : "#3a455c"};background:#141b2c;color:#fff;
      text-align:left;min-width:136px;">
      <div style="font-weight:700;">${h.name}</div>
      <div style="font-size:11px;color:#d4a017;">${h.role}</div>
    </button>
  `).join("");
  picker.innerHTML = `
    <div style="font-size:17px;font-weight:700;">5v5 Timeline Draft — Any Hero, Any Side</div>
    <div style="display:flex;gap:8px;align-items:center;">
      <button id="sideBlue" style="padding:6px 14px;border-radius:999px;border:1.5px solid #60a5fa;background:#1d4ed8;color:#fff;font-weight:700;">BLUE SIDE</button>
      <button id="sideRed" style="padding:6px 14px;border-radius:999px;border:1.5px solid #555;background:#1a1e2b;color:#fff;font-weight:700;">RED SIDE</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;max-width:780px;justify-content:center;">${cards}</div>
    <button id="startMatchBtn" style="padding:11px 28px;border:0;border-radius:8px;
      background:#d4a017;color:#0b0d14;font-weight:800;font-size:15px;">ENTER KURUKSHETRA</button>
  `;
  document.body.appendChild(picker);

  const blueBtn = document.getElementById("sideBlue");
  const redBtn = document.getElementById("sideRed");
  const syncSide = (s) => {
    state.playerSide = s;
    blueBtn.style.borderColor = s === "pandava" ? "#60a5fa" : "#555";
    blueBtn.style.background = s === "pandava" ? "#1d4ed8" : "#1a1e2b";
    redBtn.style.borderColor = s === "kaurava" ? "#f87171" : "#555";
    redBtn.style.background = s === "kaurava" ? "#b91c1c" : "#1a1e2b";
  };
  blueBtn.addEventListener("click", () => syncSide("pandava"));
  redBtn.addEventListener("click", () => syncSide("kaurava"));

  picker.querySelectorAll(".hpCard").forEach((el) => {
    el.addEventListener("click", () => {
      picker.querySelectorAll(".hpCard").forEach((c) => (c.style.borderColor = "#3a455c"));
      el.style.borderColor = "#ffd166";
      state.selectedHero = HERO_ROSTER[Number(el.dataset.idx)];
    });
  });

  document.getElementById("startMatchBtn").addEventListener("click", () => {
    picker.remove();
    startMatch();
  });
}

function makeHeroEntity(hero, side, x, y, lane) {
  const st = roleStats(hero.role);
  return {
    ...hero, side, lane, x, y,
    hp: st.hp, maxHp: st.hp, spd: st.spd, atk: st.atk, range: st.range,
    facingX: side === "pandava" ? 0.8 : -0.8, facingY: side === "pandava" ? -0.6 : 0.6,
    respawn: 0, atkCd: 0, ichchaReady: hero.id === "bhishma"
  };
}

function startMatch() {
  createUI();
  state.ui.style.display = "block";
  const side = state.playerSide;
  const enemySide = side === "pandava" ? "kaurava" : "pandava";
  const startPos = side === "pandava" ? { x: 330, y: 1090 } : { x: 1670, y: 310 };
  state.player = makeHeroEntity(state.selectedHero, side, startPos.x, startPos.y, "mid");

  // 5v5 draft: 4 allies + 5 enemies (any hero on any side)
  const pool = HERO_ROSTER.filter((h) => h.id !== state.selectedHero.id);
  const slots = [
    { side, lane: "top" }, { side, lane: "bot" }, { side, lane: "mid" }, { side, lane: "top" },
    { side: enemySide, lane: "mid" }, { side: enemySide, lane: "top" }, { side: enemySide, lane: "bot" },
    { side: enemySide, lane: "mid" }, { side: enemySide, lane: "bot" }
  ];
  state.bots = slots.map((slot, idx) => {
    const h = pool[idx % pool.length];
    const base = slot.side === "pandava" ? { x: 330, y: 1120 } : { x: 1670, y: 280 };
    return makeHeroEntity(h, slot.side, base.x, base.y, slot.lane);
  });

  spawnWave();
  setBanner("Kakabhushundi: All timelines canon. Airavat top-left · Kaaliya bottom-left.");
  state.started = true;
}

function spawnWave() {
  for (const lane of LANES) {
    const path = LANE_PATHS[lane];
    const pStart = path[0];
    const kStart = path[path.length - 1];
    for (let i = 0; i < 3; i++) {
      state.units.push({ side: "pandava", type: "minion", lane, wp: 1, x: pStart.x - i * 18, y: pStart.y + i * 14, hp: 230, maxHp: 230, spd: 118, dmg: 20, atkCd: 0 });
      state.units.push({ side: "kaurava", type: "minion", lane, wp: path.length - 2, x: kStart.x + i * 18, y: kStart.y - i * 14, hp: 230, maxHp: 230, spd: 118, dmg: 20, atkCd: 0 });
    }
  }
}

function triggerKaaliyaSiege(chosenLane) {
  const lane = LANES.includes(chosenLane) ? chosenLane : "mid";
  document.getElementById("lanePicker").style.display = "none";
  state.pausedForChoice = false;
  const side = state.player.side;
  const path = LANE_PATHS[lane];
  state.kaaliyaSiege = { side, lane, wp: 1, x: path[0].x, y: path[0].y, hp: 1600, maxHp: 1600, spd: 140, dmg: 65 };
  for (const other of LANES.filter((l) => l !== lane)) {
    const op = LANE_PATHS[other];
    for (let i = 0; i < GAME_CONFIG.bosses.kaaliyaNaag.secondaryLaneSnakeCount; i++) {
      state.snakes.push({ side, lane: other, wp: 1, x: op[0].x - i * 16, y: op[0].y + i * 12, hp: 280, maxHp: 280, spd: 150, dmg: 28 });
    }
  }
  setBanner(`Kaaliya Naag marches ${lane.toUpperCase()}! 3 snakes push the other two lanes.`, 5);
}

function stepAlongPath(ent, path, reverse = false) {
  const idx = Math.max(0, Math.min(path.length - 1, ent.wp));
  const pt = path[idx];
  const dx = pt.x - ent.x;
  const dy = pt.y - ent.y;
  const d = Math.hypot(dx, dy);
  if (d < 28) {
    ent.wp += reverse ? -1 : 1;
    return false;
  }
  ent.x += (dx / d) * ent.spd * state.lastDt;
  ent.y += (dy / d) * ent.spd * state.lastDt;
  return true;
}

function applyDamage(target, amount, attackerSide, isTrue = false) {
  if (!target || target.hp <= 0) return;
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
  if (target.id === "bhishma" && target.ichchaReady && target.hp <= 0) {
    target.ichchaReady = false;
    target.hp = Math.round(target.maxHp * 0.35);
    state.effects.push({ x: target.x, y: target.y, r: 16, maxR: 78, color: "#7ef9ff", life: 0.45 });
    setBanner("Bhishma invokes Ichcha Mrityu — cheating death!", 3);
  }
}

function nearestEnemy(actor, maxDist = 420) {
  let best = null, bestD = maxDist;
  for (const u of state.units) if (u.side !== actor.side && u.hp > 0) {
    const d = Math.hypot(u.x - actor.x, u.y - actor.y);
    if (d < bestD) { bestD = d; best = u; }
  }
  for (const b of state.bots) if (b.side !== actor.side && b.respawn <= 0 && b.hp > 0) {
    const d = Math.hypot(b.x - actor.x, b.y - actor.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

function useAttack() {
  const p = state.player;
  if (!p || p.respawn > 0 || state.cds.atk > 0) return;
  state.cds.atk = state.maxCds.atk;
  const target = nearestEnemy(p, p.range + 60);
  let dx = p.facingX, dy = p.facingY;
  if (target) {
    const len = Math.hypot(target.x - p.x, target.y - p.y) || 1;
    dx = (target.x - p.x) / len; dy = (target.y - p.y) / len;
  }
  if (p.range <= 160) {
    state.effects.push({ x: p.x + dx * 45, y: p.y + dy * 45, r: 12, maxR: 62, color: "#ffd166", life: 0.22 });
    for (const u of state.units) if (u.side !== p.side && Math.hypot(u.x - p.x, u.y - p.y) < 110) applyDamage(u, p.atk, p.side);
    for (const b of state.bots) if (b.side !== p.side && b.respawn <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < 110) applyDamage(b, p.atk, p.side);
  } else {
    state.projectiles.push({ side: p.side, x: p.x, y: p.y, vx: dx * 560, vy: dy * 560, dmg: p.atk, life: 0.65, color: "#ffd166" });
  }
}

function useSkill(key, cd) {
  const p = state.player;
  if (!p || p.respawn > 0 || state.cds[key] > 0) return;
  state.cds[key] = cd;
  if (key === "s2") {
    const dash = p.role === "Assassin" ? 210 : 165;
    p.x = Math.max(80, Math.min(WORLD.w - 80, p.x + p.facingX * dash));
    p.y = Math.max(80, Math.min(WORLD.h - 80, p.y + p.facingY * dash));
    state.effects.push({ x: p.x, y: p.y, r: 10, maxR: 65, color: "#7ef9ff", life: 0.3 });
    return;
  }
  if (key === "s1") {
    for (const spread of [-0.18, 0, 0.18]) {
      const ang = Math.atan2(p.facingY, p.facingX) + spread;
      state.projectiles.push({ side: p.side, x: p.x, y: p.y, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, dmg: p.atk * 1.35, life: 0.72, color: "#ff9f43" });
    }
    return;
  }
  state.effects.push({ x: p.x + p.facingX * 120, y: p.y + p.facingY * 120, r: 24, maxR: 135, color: "#ff5959", life: 0.45 });
  state.projectiles.push({ side: p.side, x: p.x, y: p.y, vx: p.facingX * 720, vy: p.facingY * 720, dmg: p.atk * 2.7, life: 1.05, color: "#ff4d6d" });
}

function update(dt) {
  state.lastDt = dt;
  if (!state.started || state.gameOver) return;
  if (state.pausedForChoice) {
    state.choiceTimer -= dt;
    const el = document.getElementById("choiceSec");
    if (el) el.textContent = String(Math.max(1, Math.ceil(state.choiceTimer)));
    if (state.choiceTimer <= 0) triggerKaaliyaSiege(state.player.lane || "mid");
    return;
  }
  state.timeSec += dt;
  state.waveTimer -= dt;
  if (state.waveTimer <= 0) { spawnWave(); state.waveTimer = 22; }
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  for (const k of Object.keys(state.cds)) state.cds[k] = Math.max(0, state.cds[k] - dt);
  for (const side of ["pandava", "kaurava"]) state.buffs[side].trueDmgTimer = Math.max(0, state.buffs[side].trueDmgTimer - dt);
  if (!state.airavat.alive && (state.airavat.respawnTimer -= dt) <= 0) { state.airavat.alive = true; state.airavat.hp = state.airavat.maxHp; }
  if (!state.kaaliya.alive && (state.kaaliya.respawnTimer -= dt) <= 0) { state.kaaliya.alive = true; state.kaaliya.hp = state.kaaliya.maxHp; }

  const p = state.player;
  if (p.respawn > 0) {
    if ((p.respawn -= dt) <= 0) {
      p.hp = p.maxHp;
      p.x = p.side === "pandava" ? 330 : 1670;
      p.y = p.side === "pandava" ? 1090 : 310;
    }
  } else {
    let mx = state.joy.dx, my = state.joy.dy;
    if (state.keys["KeyW"] || state.keys["ArrowUp"]) my -= 1;
    if (state.keys["KeyS"] || state.keys["ArrowDown"]) my += 1;
    if (state.keys["KeyA"] || state.keys["ArrowLeft"]) mx -= 1;
    if (state.keys["KeyD"] || state.keys["ArrowRight"]) mx += 1;
    const mLen = Math.hypot(mx, my);
    if (mLen > 0.05) {
      const nx = mx / Math.max(1, mLen), ny = my / Math.max(1, mLen);
      p.x = Math.max(70, Math.min(WORLD.w - 70, p.x + nx * p.spd * dt));
      p.y = Math.max(70, Math.min(WORLD.h - 70, p.y + ny * p.spd * dt));
      p.facingX = nx; p.facingY = ny;
    }
  }

  for (const b of state.bots) {
    if (b.respawn > 0) {
      if ((b.respawn -= dt) <= 0) { b.hp = b.maxHp; b.x = b.side === "pandava" ? 330 : 1670; b.y = b.side === "pandava" ? 1120 : 280; }
      continue;
    }
    if (b.hp <= 0) { b.respawn = 8; continue; }
    const target = nearestEnemy(b, b.range + 40);
    const goal = b.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
    const dx = (target ? target.x : goal.x) - b.x;
    const dy = (target ? target.y : goal.y) - b.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > b.range * 0.75) { b.x += (dx / dist) * b.spd * 0.72 * dt; b.y += (dy / dist) * b.spd * 0.72 * dt; }
    b.atkCd = Math.max(0, b.atkCd - dt);
    if (target && dist <= b.range + 30 && b.atkCd === 0) { applyDamage(target, b.atk * 0.55, b.side); b.atkCd = 1.25; }
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    let hit = false;
    if (state.airavat.alive && Math.hypot(pr.x - state.airavat.x, pr.y - state.airavat.y) < 52) {
      applyDamage(state.airavat, pr.dmg, pr.side); hit = true;
      if (state.airavat.hp <= 0) {
        state.airavat.alive = false; state.airavat.respawnTimer = 90;
        state.buffs[pr.side].trueDmgTimer = GAME_CONFIG.bosses.airavat.buffDurationSec;
        state.buffs[pr.side].shield += 650;
        setBanner(`Airavat slain! ${pr.side.toUpperCase()} gains 3m True Damage + True Shield.`, 5);
      }
    }
    if (!hit && state.kaaliya.alive && Math.hypot(pr.x - state.kaaliya.x, pr.y - state.kaaliya.y) < 52) {
      applyDamage(state.kaaliya, pr.dmg, pr.side); hit = true;
      if (state.kaaliya.hp <= 0) {
        state.kaaliya.alive = false; state.kaaliya.respawnTimer = 90;
        state.pausedForChoice = true; state.choiceTimer = GAME_CONFIG.bosses.kaaliyaNaag.laneSelectTimeoutSec;
        document.getElementById("lanePicker").style.display = "flex";
      }
    }
    for (const b of state.bots) if (!hit && b.respawn <= 0 && b.side !== pr.side && Math.hypot(pr.x - b.x, pr.y - b.y) < 26) { applyDamage(b, pr.dmg, pr.side); hit = true; break; }
    for (const u of state.units) if (!hit && u.hp > 0 && u.side !== pr.side && Math.hypot(pr.x - u.x, pr.y - u.y) < 24) { applyDamage(u, pr.dmg, pr.side); hit = true; break; }
    for (const side of ["pandava", "kaurava"]) {
      const c = state.cores[side];
      if (!hit && side !== pr.side && c.hp > 0 && Math.hypot(pr.x - c.x, pr.y - c.y) < 62) { applyDamage(c, pr.dmg, pr.side); hit = true; }
    }
    if (hit || pr.life <= 0) state.projectiles.splice(i, 1);
  }

  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i];
    if (u.hp <= 0) { state.units.splice(i, 1); continue; }
    u.atkCd = Math.max(0, u.atkCd - dt);
    const foe = state.units.find((o) => o.side !== u.side && o.hp > 0 && Math.hypot(o.x - u.x, o.y - u.y) < 95);
    if (foe) {
      if (u.atkCd === 0) { applyDamage(foe, u.dmg, u.side); u.atkCd = 1.05; }
    } else {
      const path = LANE_PATHS[u.lane];
      const rev = u.side === "kaurava";
      const moved = stepAlongPath(u, path, rev);
      if (!moved) {
        const enemyCore = u.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
        if (Math.hypot(enemyCore.x - u.x, enemyCore.y - u.y) < 120 && u.atkCd === 0) {
          applyDamage(enemyCore, u.dmg, u.side);
          u.atkCd = 1.2;
        }
      }
    }
  }

  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    const k = state.kaaliyaSiege;
    const path = LANE_PATHS[k.lane];
    const moved = stepAlongPath(k, path, k.side === "kaurava");
    if (!moved) {
      const enemyCore = k.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
      applyDamage(enemyCore, k.dmg * dt, k.side, true);
    }
  }
  for (let i = state.snakes.length - 1; i >= 0; i--) {
    const s = state.snakes[i];
    const path = LANE_PATHS[s.lane];
    if (!stepAlongPath(s, path, s.side === "kaurava")) state.snakes.splice(i, 1);
  }

  const multiActive = state.timeSec >= GAME_CONFIG.coreMultiTargetSec;
  for (const side of ["pandava", "kaurava"]) {
    const c = state.cores[side];
    c.cd = Math.max(0, c.cd - dt);
    if (c.cd === 0) {
      const targets = state.units.filter((u) => u.side !== side && Math.hypot(u.x - c.x, u.y - c.y) < 270);
      for (const t of targets.slice(0, multiActive ? GAME_CONFIG.coreMultiTargetCount : 1)) applyDamage(t, 48, side);
      if (targets.length) c.cd = 1.35;
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    const ef = state.effects[i];
    ef.life -= dt; ef.r += (ef.maxR - ef.r) * Math.min(1, dt * 10);
    if (ef.life <= 0) state.effects.splice(i, 1);
  }

  if (state.cores.pandava.hp <= 0 || state.cores.kaurava.hp <= 0) {
    const winner = state.cores.pandava.hp > 0 ? "Blue (Pandava)" : "Red (Kaurava)";
    state.gameOver = winner;
    document.getElementById("endTitle").textContent = `${winner} Castle Prevails`;
    document.getElementById("endSub").textContent = "Kakabhushundi records this timeline as canon.";
    document.getElementById("endModal").style.display = "flex";
  }

  const mm = String(Math.floor(state.timeSec / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.timeSec % 60)).padStart(2, "0");
  document.getElementById("clock").textContent = `${mm}:${ss}`;
  document.getElementById("pCore").textContent = Math.max(0, Math.round(state.cores.pandava.hp));
  document.getElementById("kCore").textContent = Math.max(0, Math.round(state.cores.kaurava.hp));
  const buff = state.buffs[p.side];
  document.getElementById("buffBadge").textContent = buff.trueDmgTimer > 0 ? `AIRAVAT ${Math.ceil(buff.trueDmgTimer)}s · SHD ${Math.round(buff.shield)}` : "";
  document.getElementById("coreMode").textContent = multiActive ? "CORE MULTI-TARGET" : "";
  const banner = document.getElementById("banner");
  banner.style.display = state.bannerTimer > 0 ? "block" : "none";
  banner.textContent = state.bannerText;

  for (const [key, id] of [["atk", "btnAtk"], ["s1", "btnS1"], ["s2", "btnS2"], ["s3", "btnS3"]]) {
    const btn = document.getElementById(id);
    const cd = state.cds[key];
    btn.textContent = cd > 0.1 ? cd.toFixed(1) : key.toUpperCase();
    btn.style.opacity = cd > 0.1 ? "0.6" : "1";
  }
}

function drawHpBar(x, y, w, ratio, color, shield = 0) {
  ctx.fillStyle = "rgba(8,10,16,.85)";
  ctx.fillRect(x - w / 2, y, w, 6);
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, Math.min(1, ratio)), 4);
  if (shield > 0) {
    ctx.fillStyle = "#7ef9ff";
    ctx.fillRect(x - w / 2, y + 7, w * Math.min(1, shield / 700), 3);
  }
}

function drawMiniMap() {
  if (!state.miniCtx) return;
  const m = state.miniCtx, mw = state.miniCanvas.width, mh = state.miniCanvas.height;
  m.clearRect(0, 0, mw, mh);
  m.fillStyle = "#15231c";
  m.fillRect(0, 0, mw, mh);

  // Lanes on minimap
  m.strokeStyle = "rgba(212,160,23,.6)";
  m.lineWidth = 2;
  for (const path of Object.values(LANE_PATHS)) {
    m.beginPath();
    path.forEach((pt, idx) => {
      const mx = (pt.x / WORLD.w) * mw;
      const my = (pt.y / WORLD.h) * mh;
      if (idx === 0) m.moveTo(mx, my); else m.lineTo(mx, my);
    });
    m.stroke();
  }

  const dot = (wx, wy, r, col) => { m.fillStyle = col; m.beginPath(); m.arc((wx / WORLD.w) * mw, (wy / WORLD.h) * mh, r, 0, Math.PI * 2); m.fill(); };
  dot(state.cores.pandava.x, state.cores.pandava.y, 5, "#3b82f6");
  dot(state.cores.kaurava.x, state.cores.kaurava.y, 5, "#ef4444");
  if (state.airavat.alive) dot(state.airavat.x, state.airavat.y, 4, "#fff1a8");
  if (state.kaaliya.alive) dot(state.kaaliya.x, state.kaaliya.y, 4, "#b565ff");
  dot(state.player.x, state.player.y, 4.5, "#ffd166");
}

function drawAlcove(alc, color, stroke) {
  ctx.save();
  ctx.translate(alc.x, alc.y);
  ctx.fillStyle = color;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, alc.r, Math.PI * 0.85, Math.PI * 2.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCastle(c) {
  const isP = c.side === "pandava";
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = isP ? "#1d4ed8" : "#991b1b";
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    if (i === 0) ctx.moveTo(Math.cos(a) * 48, Math.sin(a) * 48);
    else ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff3c4"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
  ctx.fillText(isP ? "BLUE" : "RED", 0, 4);
  ctx.restore();
  drawHpBar(c.x, c.y - 64, 88, c.hp / c.maxHp, isP ? "#60a5fa" : "#f87171");
}

function draw() {
  const { vw, vh } = state;
  ctx.fillStyle = "#17251d";
  ctx.fillRect(0, 0, vw, vh);
  if (!state.started) return;

  const p = state.player;
  const camX = Math.max(0, Math.min(WORLD.w - vw, p.x - vw / 2));
  const camY = Math.max(0, Math.min(WORLD.h - vh, p.y - vh / 2));

  ctx.save();
  ctx.translate(-camX, -camY);

  // Border stone wall
  ctx.strokeStyle = "#6b7280";
  ctx.lineWidth = 28;
  ctx.strokeRect(20, 20, WORLD.w - 40, WORLD.h - 40);

  // Diagonal river band
  ctx.strokeStyle = "rgba(56,174,224,.34)";
  ctx.lineWidth = 190;
  ctx.beginPath();
  ctx.moveTo(150, 120);
  ctx.lineTo(1850, 1280);
  ctx.stroke();

  // 3 MOBA Lanes (Bottom+Right, Left+Top, Diagonal Mid)
  for (const path of Object.values(LANE_PATHS)) {
    ctx.strokeStyle = "rgba(212,160,23,.48)";
    ctx.lineWidth = 72;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    path.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.stroke();

    ctx.strokeStyle = "#635237";
    ctx.lineWidth = 56;
    ctx.stroke();
  }

  // Arched boss alcoves (Airavat top-left, Kaaliya bottom-left)
  drawAlcove(BOSS_ALCOVES.airavat, "rgba(255,241,184,.16)", "#eab308");
  drawAlcove(BOSS_ALCOVES.kaaliya, "rgba(109,40,217,.22)", "#a855f7");

  // Bushes (including Dota-style border bushes)
  for (const b of state.bushes) {
    ctx.fillStyle = "rgba(38,118,58,.78)";
    ctx.strokeStyle = "rgba(154,230,130,.6)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Castles
  drawCastle(state.cores.pandava);
  drawCastle(state.cores.kaurava);

  // Bosses
  if (state.airavat.alive) {
    ctx.fillStyle = "#fff1b8"; ctx.strokeStyle = "#d4a017"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(state.airavat.x, state.airavat.y, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b2106"; ctx.font = "bold 9px system-ui"; ctx.textAlign = "center";
    ctx.fillText("AIRAVAT", state.airavat.x, state.airavat.y + 3);
    drawHpBar(state.airavat.x, state.airavat.y - 48, 70, state.airavat.hp / state.airavat.maxHp, "#fde047");
  }
  if (state.kaaliya.alive) {
    ctx.fillStyle = "#6d28d9"; ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(state.kaaliya.x, state.kaaliya.y, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f5e8ff"; ctx.font = "bold 9px system-ui"; ctx.textAlign = "center";
    ctx.fillText("KAALIYA", state.kaaliya.x, state.kaaliya.y + 3);
    drawHpBar(state.kaaliya.x, state.kaaliya.y - 48, 70, state.kaaliya.hp / state.kaaliya.maxHp, "#c084fc");
  }

  // Minions
  for (const u of state.units) {
    const isP = u.side === "pandava";
    ctx.fillStyle = isP ? "#3b82f6" : "#ef4444";
    ctx.strokeStyle = isP ? "#bfdbfe" : "#fecaca";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(u.x, u.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawHpBar(u.x, u.y - 20, 26, u.hp / u.maxHp, isP ? "#93c5fd" : "#fca5a5");
  }

  // Kaaliya siege & snakes
  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    ctx.fillStyle = "#9333ea"; ctx.strokeStyle = "#f0abfc"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(state.kaaliyaSiege.x, state.kaaliyaSiege.y, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const s of state.snakes) {
    ctx.fillStyle = "#4ade80"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Bots (colored strictly by team side)
  for (const b of state.bots) {
    if (b.respawn > 0) continue;
    const isP = b.side === "pandava";
    ctx.fillStyle = isP ? "#2563eb" : "#dc2626";
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(b.x, b.y, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText(b.name, b.x, b.y - 32);
    drawHpBar(b.x, b.y - 26, 40, b.hp / b.maxHp, isP ? "#60a5fa" : "#f87171");
  }

  // Effects & projectiles
  for (const ef of state.effects) {
    ctx.strokeStyle = ef.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color || "#ffd166";
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Player (with bush stealth shimmer + true shield bar)
  if (p.respawn <= 0) {
    const inBush = state.bushes.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < b.r);
    ctx.save();
    if (inBush) ctx.globalAlpha = 0.55;
    if (state.buffs[p.side]?.trueDmgTimer > 0) {
      ctx.strokeStyle = "#7ef9ff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = p.side === "pandava" ? "#3b82f6" : "#ef4444";
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x + p.facingX * 26, p.y + p.facingY * 26);
    ctx.lineTo(p.x + p.facingX * 14 - p.facingY * 8, p.y + p.facingY * 14 + p.facingX * 8);
    ctx.lineTo(p.x + p.facingX * 14 + p.facingY * 8, p.y + p.facingY * 14 - p.facingX * 8);
    ctx.closePath(); ctx.fillStyle = "#fffbeb"; ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(inBush ? `${p.name} (Stealth)` : p.name, p.x, p.y - 35);
    drawHpBar(p.x, p.y - 29, 48, p.hp / p.maxHp, "#4ade80", state.buffs[p.side]?.shield || 0);
  }

  ctx.restore();
  drawMiniMap();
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
