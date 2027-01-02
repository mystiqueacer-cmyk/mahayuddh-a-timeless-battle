import { GAME_CONFIG } from "./config.js";
import { HERO_ROSTER } from "./heroes.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WORLD = { w: 3200, h: 2000 };
const LANES = ["top", "mid", "bot"];

const ASSET_PATHS = {
  map: "./assets/maps/kurukshetra_iso.png",
  portraits: {
    arjuna: "./assets/portraits/arjun.png",
    arjun: "./assets/portraits/arjun.png",
    bheema: "./assets/portraits/bheema.png",
    bhishma: "./assets/portraits/bhishma.png",
    abhimanyu: "./assets/portraits/abhimanyu.png",
    puravi: "./assets/portraits/puravi.png",
    pauravi: "./assets/portraits/puravi.png",
    karna: "./assets/portraits/karna.png",
    duryodhana: "./assets/portraits/duryodhana.png",
    dushashana: "./assets/portraits/duhshashana.png",
    dussashan: "./assets/portraits/duhshashana.png",
    duhshashana: "./assets/portraits/duhshashana.png",
    shakuni: "./assets/portraits/shakuni.png",
    holika: "./assets/portraits/holika.png"
  },
  sprites: {
    pandava_tower: "./assets/sprites/pandav_tower.png",
    kaurava_tower: "./assets/sprites/kaurav_tower.png",
    pandava_core: "./assets/sprites/pandav_core.png",
    kaurava_core: "./assets/sprites/kaurav_core.png",
    blue_buff: "./assets/sprites/blue_buff.png",
    red_buff: "./assets/sprites/red_buff.png",
    pandava_minion: "./assets/sprites/human_minion.png",
    kaurava_minion: "./assets/sprites/narayani_minion.png"
  }
};

const assetCache = new Map();
function loadAsset(src, onDone) {
  if (!src) {
    onDone?.();
    return null;
  }
  if (assetCache.has(src)) {
    const existing = assetCache.get(src);
    if (existing.ready || existing.failed) onDone?.();
    return existing;
  }
  const img = new Image();
  img.decoding = "async";
  const entry = { img, ready: false, failed: false };
  const finish = (ok) => {
    entry.ready = ok;
    entry.failed = !ok;
    onDone?.();
  };
  img.onload = () => finish(true);
  img.onerror = () => finish(false);
  img.src = src;
  assetCache.set(src, entry);
  return entry;
}

function getReadyImage(src) {
  const entry = loadAsset(src);
  return entry && entry.ready && !entry.failed ? entry.img : null;
}

function preloadAssets(onProgress) {
  const uniqueUrls = Array.from(new Set([
    ASSET_PATHS.map,
    ...Object.values(ASSET_PATHS.portraits),
    ...Object.values(ASSET_PATHS.sprites)
  ]));
  let done = 0;
  const total = uniqueUrls.length || 1;
  onProgress?.(0, total);
  uniqueUrls.forEach((src) => {
    loadAsset(src, () => {
      done += 1;
      onProgress?.(done, total);
    });
  });
}

function portraitForHero(hero) {
  if (hero?.portrait) return hero.portrait;
  const key = String(hero?.id || hero?.name || "").toLowerCase();
  if (ASSET_PATHS.portraits[key]) return ASSET_PATHS.portraits[key];
  const first = key.split(/\s+/)[0];
  return ASSET_PATHS.portraits[first] || null;
}

const LANE_PATHS = {
  mid: [
    { x: 360, y: 1640 },
    { x: 1405, y: 1158 },
    { x: 1606, y: 1059 },
    { x: 1790, y: 956 },
    { x: 2840, y: 360 }
  ],
  top: [
    { x: 360, y: 1640 },
    { x: 251, y: 1408 },
    { x: 225, y: 1063 },
    { x: 257, y: 785 },
    { x: 444, y: 332 },
    { x: 613, y: 522 },
    { x: 1003, y: 222 },
    { x: 1730, y: 208 },
    { x: 2368, y: 266 },
    { x: 2840, y: 360 }
  ],
  bot: [
    { x: 360, y: 1640 },
    { x: 820, y: 1847 },
    { x: 1599, y: 1847 },
    { x: 1966, y: 1860 },
    { x: 2419, y: 1773 },
    { x: 2856, y: 1464 },
    { x: 2957, y: 1065 },
    { x: 2944, y: 717 },
    { x: 2840, y: 360 }
  ]
};

const BOSS_ALCOVES = {
  airavat: { x: 260, y: 240, rx: 145, ry: 95, label: "AIRAVAT" },
  kaaliya: { x: 2940, y: 1760, rx: 145, ry: 95, label: "KAALIYA" }
};

const RIVER_WISP_SPOTS = {
  left: { x: 1260, y: 800 },
  right: { x: 1940, y: 1200 }
};

const BUFF_TEMPLATES = {
  blue: { kind: "blue_buff", name: "Nila Wyrm", color: "#38bdf8", hp: 780, dmg: 34, atkRate: 1.35, range: 125 },
  red: { kind: "red_buff", name: "Agni Boar", color: "#fb7185", hp: 840, dmg: 40, atkRate: 1.25, range: 120 }
};

const MINOR_BEAST_POOL = [
  { kind: "wolf", name: "Vana Hound", color: "#cbd5e1", hp: 540, dmg: 26, atkRate: 1.05, range: 110 },
  { kind: "sprite", name: "Aranya Drake", color: "#a3e635", hp: 620, dmg: 30, atkRate: 1.45, range: 195 }
];

function buildTowers() {
  const specs = [
    // Pandava (Blue) — Top
    { id: "p_top_3", side: "pandava", lane: "top", x: 251, y: 1408 },
    { id: "p_top_2", side: "pandava", lane: "top", x: 225, y: 1063 },
    { id: "p_top_1", side: "pandava", lane: "top", x: 257, y: 785 },
    // Pandava (Blue) — Mid
    { id: "p_mid_3", side: "pandava", lane: "mid", x: 655, y: 1543 },
    { id: "p_mid_2", side: "pandava", lane: "mid", x: 1030, y: 1294 },
    { id: "p_mid_1", side: "pandava", lane: "mid", x: 1405, y: 1158 },
    // Pandava (Blue) — Bot
    { id: "p_bot_3", side: "pandava", lane: "bot", x: 820, y: 1847 },
    { id: "p_bot_2", side: "pandava", lane: "bot", x: 1599, y: 1847 },
    { id: "p_bot_1", side: "pandava", lane: "bot", x: 2419, y: 1773 },

    // Kaurava (Red) — Top
    { id: "k_top_3", side: "kaurava", lane: "top", x: 2368, y: 266 },
    { id: "k_top_2", side: "kaurava", lane: "top", x: 1730, y: 208 },
    { id: "k_top_1", side: "kaurava", lane: "top", x: 1003, y: 222 },
    // Kaurava (Red) — Mid
    { id: "k_mid_3", side: "kaurava", lane: "mid", x: 2566, y: 558 },
    { id: "k_mid_2", side: "kaurava", lane: "mid", x: 2208, y: 754 },
    { id: "k_mid_1", side: "kaurava", lane: "mid", x: 1790, y: 956 },
    // Kaurava (Red) — Bot
    { id: "k_bot_3", side: "kaurava", lane: "bot", x: 2944, y: 717 },
    { id: "k_bot_2", side: "kaurava", lane: "bot", x: 2957, y: 1065 },
    { id: "k_bot_1", side: "kaurava", lane: "bot", x: 2856, y: 1464 }
  ];
  return specs.map((t) => ({ ...t, hp: 1600, maxHp: 1600, range: 260, dmg: 75, cd: 0 }));
}

function makeBeast(id, zone, tpl, anchor, isBuff) {
  return {
    id, zone, isBuff, ...tpl,
    homeX: anchor.x, homeY: anchor.y, x: anchor.x, y: anchor.y,
    maxHp: tpl.hp, alive: true, respawn: 0, atkCd: 0, leashRadius: 240, aggroTarget: null
  };
}

function rollJungleBeasts() {
  return [
    makeBeast("p_blue", "left", BUFF_TEMPLATES.blue, { x: 774, y: 965 }, true),
    makeBeast("p_red", "left", BUFF_TEMPLATES.red, { x: 1081, y: 1620 }, true),
    makeBeast("k_blue", "right", BUFF_TEMPLATES.blue, { x: 2425, y: 1159 }, true),
    makeBeast("k_red", "right", BUFF_TEMPLATES.red, { x: 2098, y: 501 }, true),
    makeBeast("p_minor", "left", MINOR_BEAST_POOL[0], { x: 543, y: 1143 }, false),
    makeBeast("k_minor", "right", MINOR_BEAST_POOL[1], { x: 2674, y: 949 }, false)
  ];
}

const state = {
  started: false,
  debug: false,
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
  towers: buildTowers(),
  beasts: rollJungleBeasts(),
  wisp: {
    active: false, sideSpot: "left", nextSpawnSec: 180, spawnCount: 0,
    x: RIVER_WISP_SPOTS.left.x, y: RIVER_WISP_SPOTS.left.y, hp: 650, maxHp: 650
  },
  jungleVision: { pandava: { zone: null, timer: 0 }, kaurava: { zone: null, timer: 0 } },
  units: [],
  spawnQueue: [],
  projectiles: [],
  effects: [],
  popups: [],
  snakes: [],
  kaaliyaSiege: null,
  airavat: { alive: true, hp: 1900, maxHp: 1900, respawnTimer: 0, x: BOSS_ALCOVES.airavat.x, y: BOSS_ALCOVES.airavat.y },
  kaaliya: { alive: true, hp: 2100, maxHp: 2100, respawnTimer: 0, x: BOSS_ALCOVES.kaaliya.x, y: BOSS_ALCOVES.kaaliya.y },
  buffs: {
    pandava: { trueDmgTimer: 0, shield: 0, jungleBuff: null, jungleBuffTimer: 0 },
    kaurava: { trueDmgTimer: 0, shield: 0, jungleBuff: null, jungleBuffTimer: 0 }
  },
  cores: {
    pandava: { side: "pandava", x: 360, y: 1640, hp: 6000, maxHp: 6000, cd: 0 },
    kaurava: { side: "kaurava", x: 2840, y: 360, hp: 6000, maxHp: 6000, cd: 0 }
  },
  bushes: [
    // Batch 1 (10 spots)
    { x: 1140, y: 1474, r: 54 },
    { x: 1048, y: 1497, r: 54 },
    { x: 956, y: 1550, r: 54 },
    { x: 976, y: 1666, r: 54 },
    { x: 1321, y: 1574, r: 54 },
    { x: 1273, y: 1661, r: 54 },
    { x: 1237, y: 1723, r: 54 },
    { x: 1450, y: 1320, r: 54 },
    { x: 1933, y: 1396, r: 54 },
    { x: 1729, y: 1383, r: 54 },

    // Batch 2 (7 tapped spots)
    { x: 2465, y: 1884, r: 54 },
    { x: 2257, y: 1949, r: 54 },
    { x: 1842, y: 1956, r: 54 },
    { x: 1341, y: 1944, r: 54 },
    { x: 2417, y: 1617, r: 54 },
    { x: 2083, y: 1651, r: 54 },
    { x: 1944, y: 1485, r: 54 }
  ],
  waveTimer: 1.5,
  lastDt: 0.016,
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

function addPopup(x, y, text, color = "#fff3c4") {
  state.popups.push({ x, y, text, color, life: 0.75 });
}

function isInBush(ent) {
  if (!ent) return false;
  if ((ent.revealTimer || 0) > 0) return false;
  return state.bushes.some((b) => Math.hypot(ent.x - b.x, ent.y - b.y) < b.r);
}

function canSeeEntity(viewerSide, target) {
  if (!target || target.side === viewerSide) return true;
  if (!isInBush(target)) return true;
  const allies = [state.player, ...state.bots].filter((a) => a && a.side === viewerSide && a.respawn <= 0 && a.hp > 0);
  return allies.some((a) => Math.hypot(a.x - target.x, a.y - target.y) < 120);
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

function getZoom(vw, vh) {
  return Math.max(0.48, Math.min(0.76, Math.min(vw / 1650, vh / 980)));
}

function getCamera(p) {
  const zoom = getZoom(state.vw, state.vh);
  const viewW = state.vw / zoom;
  const viewH = state.vh / zoom;
  const camX = Math.max(0, Math.min(WORLD.w - viewW, p.x + p.facingX * 90 - viewW / 2));
  const camY = Math.max(0, Math.min(WORLD.h - viewH, p.y + p.facingY * 65 - viewH / 2));
  return { zoom, camX, camY };
}

function roleStats(role) {
  switch (role) {
    case "MM": return { hp: 1020, spd: 270, atk: 95, range: 350 };
    case "Warrior": return { hp: 1340, spd: 260, atk: 84, range: 155 };
    case "Tank": return { hp: 1780, spd: 240, atk: 65, range: 140 };
    case "Assassin": return { hp: 1080, spd: 290, atk: 104, range: 150 };
    case "Mage": return { hp: 1000, spd: 255, atk: 90, range: 310 };
    default: return { hp: 1160, spd: 260, atk: 80, range: 220 };
  }
}

function buildTeamRoles(playerRole) {
  const roles = ["top", "mid", "bot", "jungle", "roam"];
  const preferred =
    playerRole === "MM" ? "bot" :
    playerRole === "Assassin" ? "jungle" :
    playerRole === "Tank" ? "roam" :
    playerRole === "Mage" ? "mid" : "top";
  const idx = roles.indexOf(preferred);
  if (idx >= 0) roles.splice(idx, 1);
  return roles;
}

function syncDbgButtonStyles() {
  const color = state.debug ? "#4ade80" : "#d8cfa8";
  const border = state.debug ? "#4ade80" : "rgba(212,160,23,.65)";
  for (const id of ["btnDbg", "pickerDbg"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.style.borderColor = border;
    el.style.color = color;
    el.textContent = state.debug ? "DBG: ON" : "DBG";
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
    <button id="btnDbg" style="position:fixed;top:8px;left:12px;z-index:20;pointer-events:auto;
      padding:6px 12px;border-radius:999px;border:1px solid rgba(212,160,23,.65);
      background:rgba(12,15,24,.92);color:#d8cfa8;font-size:11px;font-weight:700;">DBG</button>
    <div id="topBar" style="position:fixed;top:8px;left:50%;transform:translateX(-50%);
      background:rgba(12,15,24,.9);border:1px solid rgba(212,160,23,.72);padding:5px 14px;
      border-radius:999px;font-size:12px;white-space:nowrap;box-shadow:0 4px 16px rgba(0,0,0,.45);">
      <span id="clock">00:00</span> · Blue <span id="pCore">6000</span> | Red <span id="kCore">6000</span>
      <span id="buffBadge" style="margin-left:8px;color:#7ef9ff;"></span>
      <span id="visionBadge" style="margin-left:8px;color:#a3e635;"></span>
      <span id="coreMode" style="margin-left:8px;color:#ffd166;"></span>
    </div>
    <canvas id="miniMap" width="192" height="120" style="position:fixed;top:8px;right:12px;
      width:192px;height:120px;background:rgba(11,18,16,.92);border:1.5px solid rgba(212,160,23,.8);
      border-radius:8px;pointer-events:auto;box-shadow:0 4px 14px rgba(0,0,0,.55);"></canvas>
    <div id="banner" style="position:fixed;top:40px;left:50%;transform:translateX(-50%);
      background:rgba(24,18,8,.92);border:1px solid #d4a017;padding:4px 12px;border-radius:8px;
      font-size:11px;display:none;text-align:center;max-width:56vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></div>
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

  const dbgBtn = document.getElementById("btnDbg");
  dbgBtn.addEventListener("click", () => {
    state.debug = !state.debug;
    syncDbgButtonStyles();
    setBanner(state.debug ? "DBG ON — tap map to read (x, y)" : "DBG OFF", 2.5);
  });
  syncDbgButtonStyles();

  state.miniCanvas.addEventListener("click", () => {
    const aStatus = state.airavat.alive ? "UP" : `${Math.ceil(state.airavat.respawnTimer)}s`;
    const kStatus = state.kaaliya.alive ? "UP" : `${Math.ceil(state.kaaliya.respawnTimer)}s`;
    const wStatus = state.wisp.active ? `${state.wisp.sideSpot.toUpperCase()} LIVE` : `next ${Math.max(0, Math.ceil(state.wisp.nextSpawnSec - state.timeSec))}s`;
    setBanner(`A: ${aStatus} · K: ${kStatus} · Wisp: ${wStatus}`, 3.8);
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

canvas.addEventListener("pointerdown", (e) => {
  if (!state.debug || !state.started || !state.player) return;
  const { zoom, camX, camY } = getCamera(state.player);
  const wx = Math.round(camX + e.clientX / zoom);
  const wy = Math.round(camY + e.clientY / zoom);
  setBanner(`TAP -> x: ${wx}, y: ${wy}`, 5);
});

function showHeroPicker() {
  if (document.getElementById("heroPicker")) return;
  const picker = document.createElement("div");
  picker.id = "heroPicker";
  picker.style.cssText = `
    position:fixed; inset:0; z-index:25; background:radial-gradient(circle at top,#1c253b,#090c14);
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px;
    padding:14px; color:#f5ecd7; font-family:system-ui,sans-serif;
  `;
  const cards = HERO_ROSTER.map((h, i) => {
    const pSrc = portraitForHero(h);
    return `
      <button data-idx="${i}" class="hpCard" style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;
        border:1px solid ${i === 0 ? "#ffd166" : "#3a455c"};background:#141b2c;color:#fff;
        text-align:left;min-width:152px;">
        ${pSrc ? `<img src="${pSrc}" alt="${h.name}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;border:1.5px solid #d4a017;flex-shrink:0;" onerror="this.style.display='none'">` : ""}
        <div>
          <div style="font-weight:700;font-size:13px;">${h.name}</div>
          <div style="font-size:11px;color:#d4a017;">${h.role}</div>
        </div>
      </button>
    `;
  }).join("");
  picker.innerHTML = `
    <button id="pickerDbg" style="position:fixed;top:12px;right:14px;padding:6px 12px;border-radius:999px;
      border:1px solid rgba(212,160,23,.65);background:#121622;color:#d8cfa8;font-size:11px;font-weight:700;">DBG</button>
    <div style="font-size:17px;font-weight:700;">5v5 Timeline Draft — Any Hero, Any Side</div>
    <div style="display:flex;gap:8px;align-items:center;">
      <button id="sideBlue" style="padding:6px 14px;border-radius:999px;border:1.5px solid #60a5fa;background:#1d4ed8;color:#fff;font-weight:700;">BLUE SIDE</button>
      <button id="sideRed" style="padding:6px 14px;border-radius:999px;border:1.5px solid #555;background:#1a1e2b;color:#fff;font-weight:700;">RED SIDE</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;max-width:820px;justify-content:center;">${cards}</div>
    <button id="startMatchBtn" style="padding:11px 28px;border:0;border-radius:8px;
      background:#d4a017;color:#0b0d14;font-weight:800;font-size:15px;">ENTER KURUKSHETRA</button>
  `;
  document.body.appendChild(picker);

  const pickerDbg = document.getElementById("pickerDbg");
  pickerDbg.addEventListener("click", () => {
    state.debug = !state.debug;
    syncDbgButtonStyles();
  });
  syncDbgButtonStyles();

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

async function enterFullscreenLandscape() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => document.documentElement.requestFullscreen());
    }
  } catch (_) {}
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock("landscape");
    }
  } catch (_) {}
}

function initSplashGate() {
  const splash = document.getElementById("splashScreen");
  const bar = document.getElementById("splashBar");
  const status = document.getElementById("splashStatus");
  const btn = document.getElementById("enterGameBtn");

  preloadAssets((done, total) => {
    const pct = Math.max(15, Math.round((done / total) * 100));
    if (bar) bar.style.width = `${pct}%`;
    if (status) {
      status.textContent = done >= total
        ? "Assets ready"
        : `Loading assets (${done}/${total})...`;
    }
  });

  if (!splash || !btn) {
    showHeroPicker();
    return;
  }

  btn.addEventListener("click", async () => {
    await enterFullscreenLandscape();
    resize();
    splash.remove();
    showHeroPicker();
  });
}

function makeHeroEntity(hero, side, x, y, roleSlot) {
  const st = roleStats(hero.role);
  const lane = roleSlot === "jungle" || roleSlot === "roam" ? "mid" : roleSlot;
  return {
    ...hero, side, lane, roleSlot, x, y, wp: 1,
    hp: st.hp, maxHp: st.hp, spd: st.spd, atk: st.atk, range: st.range,
    facingX: side === "pandava" ? 0.8 : -0.8, facingY: side === "pandava" ? -0.6 : 0.6,
    respawn: 0, atkCd: 0, departDelay: 0.6, revealTimer: 0, ichchaReady: hero.id === "bhishma"
  };
}

function startMatch() {
  createUI();
  state.ui.style.display = "block";
  const side = state.playerSide;
  const enemySide = side === "pandava" ? "kaurava" : "pandava";
  const pCore = state.cores[side];
  const eCore = state.cores[enemySide];

  const playerRoleSlot =
    state.selectedHero.role === "MM" ? "bot" :
    state.selectedHero.role === "Assassin" ? "jungle" :
    state.selectedHero.role === "Tank" ? "roam" :
    state.selectedHero.role === "Mage" ? "mid" : "top";

  state.player = makeHeroEntity(
    state.selectedHero, side,
    pCore.x + (side === "pandava" ? 55 : -55),
    pCore.y + (side === "pandava" ? -35 : 35),
    playerRoleSlot
  );
  state.player.departDelay = 0;

  const pool = HERO_ROSTER.filter((h) => h.id !== state.selectedHero.id);
  const allyRoles = buildTeamRoles(state.selectedHero.role);
  const enemyRoles = ["top", "mid", "bot", "jungle", "roam"];
  const bots = [];

  allyRoles.forEach((roleSlot, idx) => {
    const h = pool[idx % pool.length];
    const ang = (idx * Math.PI * 2) / 4;
    const b = makeHeroEntity(h, side, pCore.x + Math.cos(ang) * 42, pCore.y + Math.sin(ang) * 42, roleSlot);
    b.departDelay = 0.5 + idx * 0.2;
    bots.push(b);
  });

  enemyRoles.forEach((roleSlot, idx) => {
    const h = pool[(idx + 2) % pool.length];
    const ang = (idx * Math.PI * 2) / 5;
    const b = makeHeroEntity(h, enemySide, eCore.x + Math.cos(ang) * 42, eCore.y + Math.sin(ang) * 42, roleSlot);
    b.wp = LANE_PATHS[b.lane].length - 2;
    b.departDelay = 0.5 + idx * 0.2;
    bots.push(b);
  });

  state.bots = bots;
  queueWave();
  setBanner("5-role split active · Restricted bush stealth list applied.", 3.5);
  state.started = true;
}

function queueWave() {
  for (const lane of LANES) {
    const path = LANE_PATHS[lane];
    const pStart = path[0];
    const kStart = path[path.length - 1];
    for (let i = 0; i < 3; i++) {
      const ranged = i === 2;
      state.spawnQueue.push({
        delay: i * 0.32,
        unit: {
          side: "pandava", type: "minion", ranged, lane, wp: 1,
          x: pStart.x, y: pStart.y, hp: ranged ? 190 : 265, maxHp: ranged ? 190 : 265,
          spd: ranged ? 118 : 130, dmg: ranged ? 28 : 20, range: ranged ? 220 : 88,
          atkCd: 0, atkRate: ranged ? 1.35 : 1.0, aggroTarget: null, leashTimer: 0
        }
      });
      state.spawnQueue.push({
        delay: i * 0.32,
        unit: {
          side: "kaurava", type: "minion", ranged, lane, wp: path.length - 2,
          x: kStart.x, y: kStart.y, hp: ranged ? 190 : 265, maxHp: ranged ? 190 : 265,
          spd: ranged ? 118 : 130, dmg: ranged ? 28 : 20, range: ranged ? 220 : 88,
          atkCd: 0, atkRate: ranged ? 1.35 : 1.0, aggroTarget: null, leashTimer: 0
        }
      });
    }
  }
}

function spawnRiverWisp() {
  const spotKey = state.wisp.spawnCount % 2 === 0 ? "left" : "right";
  const spot = RIVER_WISP_SPOTS[spotKey];
  state.wisp.active = true;
  state.wisp.sideSpot = spotKey;
  state.wisp.x = spot.x;
  state.wisp.y = spot.y;
  state.wisp.hp = state.wisp.maxHp;
  state.wisp.spawnCount += 1;
  state.wisp.nextSpawnSec += 180;
  setBanner(`River Wisp appeared on the ${spotKey.toUpperCase()} river!`, 5);
}

function claimWispVision(killerSide) {
  const p = state.player;
  const zone = killerSide === "pandava" ? "right" : "left";
  state.jungleVision[killerSide] = { zone, timer: 45 };
  if (p.side === killerSide) {
    setBanner(`River Wisp claimed! Full vision on ${zone.toUpperCase()} jungle (45s).`, 5);
  }
}

function grantBeastBuff(beast, killerSide) {
  if (!state.buffs[killerSide]) return;
  if (beast.kind === "blue_buff") {
    state.buffs[killerSide].jungleBuff = "BLUE";
    state.buffs[killerSide].jungleBuffTimer = 75;
    if (state.player.side === killerSide) setBanner("Nila Wyrm slain: Blue Buff (faster cooldowns).", 3.5);
  } else if (beast.kind === "red_buff") {
    state.buffs[killerSide].jungleBuff = "RED";
    state.buffs[killerSide].jungleBuffTimer = 75;
    if (state.player.side === killerSide) setBanner("Agni Boar slain: Red Buff (bonus strike dmg).", 3.5);
  }
}

function triggerKaaliyaSiege(chosenLane) {
  const lane = LANES.includes(chosenLane) ? chosenLane : "mid";
  document.getElementById("lanePicker").style.display = "none";
  state.pausedForChoice = false;
  const side = state.player.side;
  const path = LANE_PATHS[lane];
  state.kaaliyaSiege = { side, lane, wp: 1, x: path[0].x, y: path[0].y, hp: 1800, maxHp: 1800, spd: 148, dmg: 70 };
  for (const other of LANES.filter((l) => l !== lane)) {
    const op = LANE_PATHS[other];
    for (let i = 0; i < GAME_CONFIG.bosses.kaaliyaNaag.secondaryLaneSnakeCount; i++) {
      state.snakes.push({ side, lane: other, wp: 1, x: op[0].x - i * 18, y: op[0].y + i * 14, hp: 300, maxHp: 300, spd: 158, dmg: 30 });
    }
  }
  setBanner(`Kaaliya Naag marches ${lane.toUpperCase()}! 3 snakes push the other two lanes.`, 5);
}

function stepAlongPath(ent, path, reverse = false) {
  const maxIdx = path.length - 1;
  ent.wp = Math.max(0, Math.min(maxIdx, ent.wp));
  const pt = path[ent.wp];
  const dx = pt.x - ent.x;
  const dy = pt.y - ent.y;
  const d = Math.hypot(dx, dy);
  if (d < 34) {
    const next = ent.wp + (reverse ? -1 : 1);
    if (next < 0 || next > maxIdx) return false;
    ent.wp = next;
    return true;
  }
  ent.x += (dx / d) * ent.spd * state.lastDt;
  ent.y += (dy / d) * ent.spd * state.lastDt;
  return true;
}

function callMinionAggro(side, x, y, attackerTarget) {
  for (const u of state.units) {
    if (u.side === side && u.hp > 0 && Math.hypot(u.x - x, u.y - y) < 260) {
      u.aggroTarget = attackerTarget;
      u.leashTimer = 2.4;
    }
  }
}

function applyDamage(target, amount, attackerSide, isTrue = false, attackerEntity = null) {
  if (!target || target.hp <= 0) return;
  if (attackerEntity && "revealTimer" in attackerEntity) attackerEntity.revealTimer = 2.5;
  let dmg = amount;
  if (attackerSide && state.buffs[attackerSide]?.jungleBuff === "RED" && !isTrue) {
    dmg += 14;
  }
  if (!isTrue && target.side && state.buffs[target.side]?.shield > 0) {
    const absorbed = Math.min(state.buffs[target.side].shield, dmg);
    state.buffs[target.side].shield -= absorbed;
    dmg -= absorbed;
  }
  target.hp -= dmg;
  if (attackerSide && state.buffs[attackerSide]?.trueDmgTimer > 0 && !isTrue) {
    const bonus = Math.round(amount * 0.15);
    target.hp -= bonus;
    addPopup(target.x, target.y - 24, `-${Math.round(dmg + bonus)}`, "#7ef9ff");
  } else {
    addPopup(target.x, target.y - 24, `-${Math.round(dmg)}`, "#fff3c4");
  }
  if (target.type === "minion" && attackerEntity) {
    callMinionAggro(target.side, target.x, target.y, attackerEntity);
  }
  if (target.kind && target.hp <= 0 && attackerSide && attackerSide !== "neutral") {
    grantBeastBuff(target, attackerSide);
  }
  if (target.id === "bhishma" && target.ichchaReady && target.hp <= 0) {
    target.ichchaReady = false;
    target.hp = Math.round(target.maxHp * 0.35);
    state.effects.push({ x: target.x, y: target.y, r: 16, maxR: 84, color: "#7ef9ff", life: 0.45 });
    setBanner("Bhishma invokes Ichcha Mrityu — cheating death!", 3);
  }
}

function nearestEnemyHero(actor, maxDist = 280) {
  let best = null, bestD = maxDist;
  const p = state.player;
  if (p && p.side !== actor.side && p.respawn <= 0 && p.hp > 0 && canSeeEntity(actor.side, p)) {
    const d = Math.hypot(p.x - actor.x, p.y - actor.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  for (const b of state.bots) {
    if (b.side !== actor.side && b.respawn <= 0 && b.hp > 0 && canSeeEntity(actor.side, b)) {
      const d = Math.hypot(b.x - actor.x, b.y - actor.y);
      if (d < bestD) { bestD = d; best = b; }
    }
  }
  return best;
}

function nearestEnemy(actor, maxDist = 450, includeJungle = false) {
  let best = null, bestD = maxDist;
  for (const u of state.units) if (u.side !== actor.side && u.hp > 0) {
    const d = Math.hypot(u.x - actor.x, u.y - actor.y);
    if (d < bestD) { bestD = d; best = u; }
  }
  for (const b of state.bots) if (b.side !== actor.side && b.respawn <= 0 && b.hp > 0 && canSeeEntity(actor.side, b)) {
    const d = Math.hypot(b.x - actor.x, b.y - actor.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  if (includeJungle) {
    for (const j of state.beasts) if (j.alive && j.hp > 0) {
      const d = Math.hypot(j.x - actor.x, j.y - actor.y);
      if (d < bestD) { bestD = d; best = j; }
    }
    if (state.wisp.active && state.wisp.hp > 0) {
      const d = Math.hypot(state.wisp.x - actor.x, state.wisp.y - actor.y);
      if (d < bestD) { bestD = d; best = state.wisp; }
    }
  }
  return best;
}

function useAttack() {
  const p = state.player;
  if (!p || p.respawn > 0 || state.cds.atk > 0) return;
  p.revealTimer = 2.5;
  const cdr = state.buffs[p.side]?.jungleBuff === "BLUE" ? 0.78 : 1;
  state.cds.atk = state.maxCds.atk * cdr;
  const target = nearestEnemy(p, p.range + 75, true);
  let dx = p.facingX, dy = p.facingY;
  if (target) {
    const len = Math.hypot(target.x - p.x, target.y - p.y) || 1;
    dx = (target.x - p.x) / len; dy = (target.y - p.y) / len;
  }
  if (p.range <= 170) {
    state.effects.push({ x: p.x + dx * 48, y: p.y + dy * 48, r: 12, maxR: 68, color: "#ffd166", life: 0.22 });
    for (const u of state.units) if (u.side !== p.side && Math.hypot(u.x - p.x, u.y - p.y) < 120) applyDamage(u, p.atk, p.side, false, p);
    for (const b of state.bots) if (b.side !== p.side && b.respawn <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < 120) applyDamage(b, p.atk, p.side, false, p);
    for (const j of state.beasts) if (j.alive && Math.hypot(j.x - p.x, j.y - p.y) < 130) { j.aggroTarget = p; applyDamage(j, p.atk, p.side, false, p); }
    if (state.wisp.active && Math.hypot(state.wisp.x - p.x, state.wisp.y - p.y) < 130) applyDamage(state.wisp, p.atk, p.side, false, p);
  } else {
    state.projectiles.push({ side: p.side, owner: p, x: p.x, y: p.y, vx: dx * 600, vy: dy * 600, dmg: p.atk, life: 0.72, color: "#ffd166" });
  }
}

function useSkill(key, cd) {
  const p = state.player;
  if (!p || p.respawn > 0 || state.cds[key] > 0) return;
  const cdr = state.buffs[p.side]?.jungleBuff === "BLUE" ? 0.78 : 1;
  state.cds[key] = cd * cdr;
  if (key === "s2") {
    const dash = p.role === "Assassin" ? 235 : 185;
    p.x = Math.max(90, Math.min(WORLD.w - 90, p.x + p.facingX * dash));
    p.y = Math.max(90, Math.min(WORLD.h - 90, p.y + p.facingY * dash));
    state.effects.push({ x: p.x, y: p.y, r: 10, maxR: 70, color: "#7ef9ff", life: 0.3 });
    return;
  }
  p.revealTimer = 2.5;
  if (key === "s1") {
    for (const spread of [-0.18, 0, 0.18]) {
      const ang = Math.atan2(p.facingY, p.facingX) + spread;
      state.projectiles.push({ side: p.side, owner: p, x: p.x, y: p.y, vx: Math.cos(ang) * 600, vy: Math.sin(ang) * 600, dmg: p.atk * 1.35, life: 0.78, color: "#ff9f43" });
    }
    return;
  }
  state.effects.push({ x: p.x + p.facingX * 130, y: p.y + p.facingY * 130, r: 24, maxR: 145, color: "#ff5959", life: 0.45 });
  const ang = Math.atan2(p.facingY, p.facingX);
  state.projectiles.push({ side: p.side, owner: p, x: p.x, y: p.y, vx: Math.cos(ang) * 760, vy: Math.sin(ang) * 760, dmg: p.atk * 2.7, life: 1.1, color: "#ff4d6d" });
}

function updateBotRole(b, dt) {
  const reverse = b.side === "kaurava";
  const path = LANE_PATHS[b.lane] || LANE_PATHS.mid;

  if (b.roleSlot === "jungle") {
    const threat = nearestEnemyHero(b, 220);
    if (threat && Math.hypot(threat.x - b.x, threat.y - b.y) < 190) {
      const dx = threat.x - b.x, dy = threat.y - b.y, d = Math.hypot(dx, dy) || 1;
      b.facingX = dx / d; b.facingY = dy / d;
      if (d > b.range * 0.85) { b.x += (dx / d) * b.spd * 0.72 * dt; b.y += (dy / d) * b.spd * 0.72 * dt; }
      else if (b.atkCd === 0) { applyDamage(threat, b.atk * 0.42, b.side, false, b); b.atkCd = 1.15; }
      return;
    }

    const prefix = b.side === "pandava" ? "p_" : "k_";
    const order = [`${prefix}blue`, `${prefix}red`, `${prefix}minor`];
    const camp = order.map((id) => state.beasts.find((j) => j.id === id && j.alive)).find(Boolean);
    if (camp) {
      const dx = camp.homeX - b.x, dy = camp.homeY - b.y, d = Math.hypot(dx, dy) || 1;
      b.facingX = dx / d; b.facingY = dy / d;
      if (d > b.range * 0.85) { b.x += (dx / d) * b.spd * 0.68 * dt; b.y += (dy / d) * b.spd * 0.68 * dt; }
      else if (b.atkCd === 0) { camp.aggroTarget = b; applyDamage(camp, b.atk * 0.35, b.side, false, b); b.atkCd = 1.25; }
      return;
    }
  }

  const target = nearestEnemy(b, b.range + 45, b.roleSlot === "jungle");
  if (target) {
    const dx = target.x - b.x, dy = target.y - b.y, d = Math.hypot(dx, dy) || 1;
    b.facingX = dx / d; b.facingY = dy / d;
    if (d > b.range * 0.82) { b.x += (dx / d) * b.spd * 0.62 * dt; b.y += (dy / d) * b.spd * 0.62 * dt; }
    else if (b.atkCd === 0) {
      if (target.kind) target.aggroTarget = b;
      applyDamage(target, b.atk * 0.3, b.side, false, b);
      b.atkCd = 1.4;
    }
    return;
  }

  if (b.roleSlot === "roam") {
    const midPt = LANE_PATHS.mid[1];
    const dx = midPt.x - b.x, dy = midPt.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (d > 140) { b.facingX = dx / d; b.facingY = dy / d; b.x += (dx / d) * b.spd * 0.72 * dt; b.y += (dy / d) * b.spd * 0.72 * dt; return; }
  }

  const wpPt = path[Math.max(0, Math.min(path.length - 1, b.wp))];
  const dx = wpPt.x - b.x, dy = wpPt.y - b.y, d = Math.hypot(dx, dy) || 1;
  if (d < 56) {
    const next = b.wp + (reverse ? -1 : 1);
    if (next >= 0 && next < path.length) b.wp = next;
  } else {
    b.facingX = dx / d; b.facingY = dy / d;
    b.x += (dx / d) * b.spd * 0.64 * dt;
    b.y += (dy / d) * b.spd * 0.64 * dt;
  }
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
  if (state.waveTimer <= 0) { queueWave(); state.waveTimer = 24; }
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  for (let i = state.spawnQueue.length - 1; i >= 0; i--) {
    const item = state.spawnQueue[i];
    item.delay -= dt;
    if (item.delay <= 0) { state.units.push(item.unit); state.spawnQueue.splice(i, 1); }
  }

  if (!state.wisp.active && state.timeSec >= state.wisp.nextSpawnSec) spawnRiverWisp();
  for (const side of ["pandava", "kaurava"]) {
    if (state.jungleVision[side].timer > 0) {
      state.jungleVision[side].timer = Math.max(0, state.jungleVision[side].timer - dt);
      if (state.jungleVision[side].timer === 0) state.jungleVision[side].zone = null;
    }
    const bf = state.buffs[side];
    bf.trueDmgTimer = Math.max(0, bf.trueDmgTimer - dt);
    if (bf.jungleBuffTimer > 0) {
      bf.jungleBuffTimer = Math.max(0, bf.jungleBuffTimer - dt);
      if (bf.jungleBuffTimer === 0) bf.jungleBuff = null;
    }
  }

  for (const k of Object.keys(state.cds)) state.cds[k] = Math.max(0, state.cds[k] - dt);
  if (!state.airavat.alive && (state.airavat.respawnTimer -= dt) <= 0) { state.airavat.alive = true; state.airavat.hp = state.airavat.maxHp; }
  if (!state.kaaliya.alive && (state.kaaliya.respawnTimer -= dt) <= 0) { state.kaaliya.alive = true; state.kaaliya.hp = state.kaaliya.maxHp; }

  const p = state.player;
  if (p.revealTimer > 0) p.revealTimer = Math.max(0, p.revealTimer - dt);
  if (p.respawn > 0) {
    if ((p.respawn -= dt) <= 0) {
      const c = state.cores[p.side];
      p.hp = p.maxHp;
      p.x = c.x + (p.side === "pandava" ? 55 : -55);
      p.y = c.y + (p.side === "pandava" ? -35 : 35);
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
      p.x = Math.max(80, Math.min(WORLD.w - 80, p.x + nx * p.spd * dt));
      p.y = Math.max(80, Math.min(WORLD.h - 80, p.y + ny * p.spd * dt));
      p.facingX = nx; p.facingY = ny;
    }
  }

  for (const j of state.beasts) {
    if (!j.alive) {
      j.respawn -= dt;
      if (j.respawn <= 0) { j.alive = true; j.hp = j.maxHp; j.x = j.homeX; j.y = j.homeY; j.aggroTarget = null; }
      continue;
    }
    if (j.hp <= 0) { j.alive = false; j.respawn = 55; continue; }
    j.atkCd = Math.max(0, j.atkCd - dt);
    const tgt = j.aggroTarget;
    const validTgt = tgt && tgt.hp > 0 && (tgt.respawn === undefined || tgt.respawn <= 0) && Math.hypot(tgt.x - j.homeX, tgt.y - j.homeY) < j.leashRadius;
    if (validTgt) {
      const dx = tgt.x - j.x, dy = tgt.y - j.y, d = Math.hypot(dx, dy) || 1;
      if (d > j.range * 0.8) { j.x += (dx / d) * 140 * dt; j.y += (dy / d) * 140 * dt; }
      else if (j.atkCd === 0) { applyDamage(tgt, j.dmg, "neutral", false, j); j.atkCd = j.atkRate; }
    } else {
      j.aggroTarget = null;
      const dx = j.homeX - j.x, dy = j.homeY - j.y, d = Math.hypot(dx, dy);
      if (d > 8) { j.x += (dx / d) * 160 * dt; j.y += (dy / d) * 160 * dt; }
      else j.hp = Math.min(j.maxHp, j.hp + 35 * dt);
    }
  }

  for (const b of state.bots) {
    if (b.revealTimer > 0) b.revealTimer = Math.max(0, b.revealTimer - dt);
    if (b.respawn > 0) {
      if ((b.respawn -= dt) <= 0) {
        const c = state.cores[b.side];
        b.hp = b.maxHp;
        b.x = c.x + (b.side === "pandava" ? 45 : -45);
        b.y = c.y + (b.side === "pandava" ? -30 : 30);
        b.wp = b.side === "pandava" ? 1 : LANE_PATHS[b.lane].length - 2;
        b.departDelay = 0.5;
      }
      continue;
    }
    if (b.hp <= 0) { b.respawn = 9; continue; }
    b.atkCd = Math.max(0, b.atkCd - dt);
    if (b.departDelay > 0) { b.departDelay -= dt; continue; }
    updateBotRole(b, dt);
  }

  for (const t of state.towers) {
    if (t.hp <= 0) continue;
    t.cd = Math.max(0, t.cd - dt);
    if (t.cd > 0) continue;
    const foeMinion = state.units.find((u) => u.side !== t.side && u.hp > 0 && Math.hypot(u.x - t.x, u.y - t.y) < t.range);
    const foeBot = state.bots.find((b) => b.side !== t.side && b.respawn <= 0 && b.hp > 0 && canSeeEntity(t.side, b) && Math.hypot(b.x - t.x, b.y - t.y) < t.range);
    const foePlayer = p.side !== t.side && p.respawn <= 0 && canSeeEntity(t.side, p) && Math.hypot(p.x - t.x, p.y - t.y) < t.range ? p : null;
    const target = foeMinion || foeBot || foePlayer;
    if (target) {
      applyDamage(target, t.dmg, t.side, false, t);
      state.effects.push({ x: target.x, y: target.y, r: 8, maxR: 26, color: t.side === "pandava" ? "#60a5fa" : "#f87171", life: 0.18 });
      t.cd = 1.3;
    }
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const pr = state.projectiles[i];
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    let hit = false;
    if (state.wisp.active && Math.hypot(pr.x - state.wisp.x, pr.y - state.wisp.y) < 38) {
      applyDamage(state.wisp, pr.dmg, pr.side, false, pr.owner); hit = true;
      if (state.wisp.hp <= 0) { state.wisp.active = false; claimWispVision(pr.side); }
    }
    if (!hit && state.airavat.alive && Math.hypot(pr.x - state.airavat.x, pr.y - state.airavat.y) < 62) {
      applyDamage(state.airavat, pr.dmg, pr.side, false, pr.owner); hit = true;
      if (state.airavat.hp <= 0) {
        state.airavat.alive = false; state.airavat.respawnTimer = 90;
        state.buffs[pr.side].trueDmgTimer = GAME_CONFIG.bosses.airavat.buffDurationSec;
        state.buffs[pr.side].shield += 650;
        setBanner(`Airavat slain! ${pr.side.toUpperCase()} gains 3m True Damage + True Shield.`, 5);
      }
    }
    if (!hit && state.kaaliya.alive && Math.hypot(pr.x - state.kaaliya.x, pr.y - state.kaaliya.y) < 62) {
      applyDamage(state.kaaliya, pr.dmg, pr.side, false, pr.owner); hit = true;
      if (state.kaaliya.hp <= 0) {
        state.kaaliya.alive = false; state.kaaliya.respawnTimer = 90;
        state.pausedForChoice = true; state.choiceTimer = GAME_CONFIG.bosses.kaaliyaNaag.laneSelectTimeoutSec;
        document.getElementById("lanePicker").style.display = "flex";
      }
    }
    for (const j of state.beasts) if (!hit && j.alive && Math.hypot(pr.x - j.x, pr.y - j.y) < 32) { j.aggroTarget = pr.owner; applyDamage(j, pr.dmg, pr.side, false, pr.owner); hit = true; break; }
    for (const t of state.towers) if (!hit && t.hp > 0 && t.side !== pr.side && Math.hypot(pr.x - t.x, pr.y - t.y) < 38) { applyDamage(t, pr.dmg, pr.side, false, pr.owner); hit = true; break; }
    for (const b of state.bots) if (!hit && b.respawn <= 0 && b.side !== pr.side && Math.hypot(pr.x - b.x, pr.y - b.y) < 28) { applyDamage(b, pr.dmg, pr.side, false, pr.owner); hit = true; break; }
    for (const u of state.units) if (!hit && u.hp > 0 && u.side !== pr.side && Math.hypot(pr.x - u.x, pr.y - u.y) < 24) { applyDamage(u, pr.dmg, pr.side, false, pr.owner); hit = true; break; }
    for (const side of ["pandava", "kaurava"]) {
      const c = state.cores[side];
      if (!hit && side !== pr.side && c.hp > 0 && Math.hypot(pr.x - c.x, pr.y - c.y) < 64) { applyDamage(c, pr.dmg, pr.side, false, pr.owner); hit = true; }
    }
    if (hit || pr.life <= 0) state.projectiles.splice(i, 1);
  }

  for (let i = state.units.length - 1; i >= 0; i--) {
    const u = state.units[i];
    if (u.hp <= 0) { state.units.splice(i, 1); continue; }
    u.atkCd = Math.max(0, u.atkCd - dt);
    if (u.leashTimer > 0) u.leashTimer -= dt;
    let target = u.aggroTarget && u.aggroTarget.hp > 0 && u.leashTimer > 0 ? u.aggroTarget : null;
    if (!target) {
      target = state.units.find((o) => o.side !== u.side && o.hp > 0 && Math.hypot(o.x - u.x, o.y - u.y) < 210)
        || state.bots.find((b) => b.side !== u.side && b.respawn <= 0 && b.hp > 0 && canSeeEntity(u.side, b) && Math.hypot(b.x - u.x, b.y - u.y) < 190)
        || (p.side !== u.side && p.respawn <= 0 && canSeeEntity(u.side, p) && Math.hypot(p.x - u.x, p.y - u.y) < 170 ? p : null)
        || state.towers.find((t) => t.side !== u.side && t.hp > 0 && Math.hypot(t.x - u.x, t.y - u.y) < 130);
    }
    if (target) {
      const dx = target.x - u.x, dy = target.y - u.y, d = Math.hypot(dx, dy) || 1;
      if (d > u.range) { u.x += (dx / d) * u.spd * 0.85 * dt; u.y += (dy / d) * u.spd * 0.85 * dt; }
      else if (u.atkCd === 0) {
        if (u.ranged) {
          state.projectiles.push({ side: u.side, owner: u, x: u.x, y: u.y, vx: (dx / d) * 440, vy: (dy / d) * 440, dmg: u.dmg, life: 0.65, color: u.side === "pandava" ? "#93c5fd" : "#fca5a5" });
        } else {
          applyDamage(target, u.dmg, u.side, false, u);
        }
        u.atkCd = u.atkRate;
      }
    } else {
      const moved = stepAlongPath(u, LANE_PATHS[u.lane], u.side === "kaurava");
      if (!moved) {
        const enemyCore = u.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
        if (Math.hypot(enemyCore.x - u.x, enemyCore.y - u.y) < 125 && u.atkCd === 0) { applyDamage(enemyCore, u.dmg, u.side, false, u); u.atkCd = 1.2; }
      }
    }
  }

  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    const k = state.kaaliyaSiege;
    const moved = stepAlongPath(k, LANE_PATHS[k.lane], k.side === "kaurava");
    if (!moved) {
      const enemyCore = k.side === "pandava" ? state.cores.kaurava : state.cores.pandava;
      applyDamage(enemyCore, k.dmg * dt, k.side, true);
    }
  }
  for (let i = state.snakes.length - 1; i >= 0; i--) {
    const s = state.snakes[i];
    if (!stepAlongPath(s, LANE_PATHS[s.lane], s.side === "kaurava")) state.snakes.splice(i, 1);
  }

  const multiActive = state.timeSec >= GAME_CONFIG.coreMultiTargetSec;
  for (const side of ["pandava", "kaurava"]) {
    const c = state.cores[side];
    c.cd = Math.max(0, c.cd - dt);
    if (c.cd === 0) {
      const targets = state.units.filter((u) => u.side !== side && Math.hypot(u.x - c.x, u.y - c.y) < 300);
      for (const t of targets.slice(0, multiActive ? GAME_CONFIG.coreMultiTargetCount : 1)) applyDamage(t, 52, side, false, c);
      if (targets.length) c.cd = 1.35;
    }
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    const ef = state.effects[i];
    ef.life -= dt; ef.r += (ef.maxR - ef.r) * Math.min(1, dt * 10);
    if (ef.life <= 0) state.effects.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.life -= dt; pop.y -= 28 * dt;
    if (pop.life <= 0) state.popups.splice(i, 1);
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
  const jBuffStr = buff.jungleBuff ? `${buff.jungleBuff} ${Math.ceil(buff.jungleBuffTimer)}s` : "";
  const aBuffStr = buff.trueDmgTimer > 0 ? `AIRAVAT ${Math.ceil(buff.trueDmgTimer)}s · SHD ${Math.round(buff.shield)}` : "";
  document.getElementById("buffBadge").textContent = [jBuffStr, aBuffStr].filter(Boolean).join(" · ");
  const vis = state.jungleVision[p.side];
  document.getElementById("visionBadge").textContent = vis.timer > 0 ? `VIS:${vis.zone.toUpperCase()} ${Math.ceil(vis.timer)}s` : "";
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

function drawCircularPortrait(entity, radius, ringColor, alpha = 1) {
  const img = getReadyImage(portraitForHero(entity));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(entity.x, entity.y, radius, 0, Math.PI * 2);
  ctx.closePath();
  if (img) {
    ctx.save();
    ctx.clip();
    const s = radius * 2.15;
    ctx.drawImage(img, entity.x - s / 2, entity.y - s / 2, s, s);
    ctx.restore();
  } else {
    ctx.fillStyle = entity.side === "pandava" ? "#2563eb" : "#dc2626";
    ctx.fill();
  }
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawSpriteOrCircle(img, x, y, size, fallbackColor, strokeColor) {
  if (img) {
    ctx.save();
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    ctx.restore();
    return;
  }
  ctx.fillStyle = fallbackColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawMiniMap() {
  if (!state.miniCtx) return;
  const m = state.miniCtx, mw = state.miniCanvas.width, mh = state.miniCanvas.height;
  m.clearRect(0, 0, mw, mh);
  const mapImg = getReadyImage(ASSET_PATHS.map);
  if (mapImg) {
    m.globalAlpha = 0.72;
    m.drawImage(mapImg, 0, 0, mw, mh);
    m.globalAlpha = 1;
  } else {
    m.fillStyle = "#15231c";
    m.fillRect(0, 0, mw, mh);
  }

  const vis = state.jungleVision[state.player.side];
  if (vis.timer > 0) {
    m.fillStyle = "rgba(163,230,53,.18)";
    m.fillRect(vis.zone === "left" ? 0 : mw * 0.5, 0, mw * 0.5, mh);
  }

  const dot = (wx, wy, r, col) => { m.fillStyle = col; m.beginPath(); m.arc((wx / WORLD.w) * mw, (wy / WORLD.h) * mh, r, 0, Math.PI * 2); m.fill(); };
  for (const j of state.beasts) if (j.alive) dot(j.x, j.y, j.isBuff ? 3.4 : 2.3, j.color);
  if (state.wisp.active) dot(state.wisp.x, state.wisp.y, 4.5, "#67e8f9");
  for (const t of state.towers) if (t.hp > 0) dot(t.x, t.y, 2.2, t.side === "pandava" ? "#93c5fd" : "#fca5a5");
  for (const b of state.bots) if (b.respawn <= 0 && canSeeEntity(state.player.side, b)) dot(b.x, b.y, 2.8, b.side === "pandava" ? "#60a5fa" : "#f87171");
  dot(state.cores.pandava.x, state.cores.pandava.y, 5, "#3b82f6");
  dot(state.cores.kaurava.x, state.cores.kaurava.y, 5, "#ef4444");
  dot(BOSS_ALCOVES.airavat.x, BOSS_ALCOVES.airavat.y, 4.2, "#4ade80");
  dot(BOSS_ALCOVES.kaaliya.x, BOSS_ALCOVES.kaaliya.y, 4.2, "#ef4444");
  dot(state.player.x, state.player.y, 4.6, "#ffd166");
}

function drawRockPocket(alc, fillColor, rimColor) {
  ctx.save();
  ctx.translate(alc.x, alc.y);
  ctx.fillStyle = fillColor; ctx.strokeStyle = rimColor; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, 0, alc.rx, alc.ry, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTower(t) {
  const isP = t.side === "pandava";
  const img = getReadyImage(isP ? ASSET_PATHS.sprites.pandava_tower : ASSET_PATHS.sprites.kaurava_tower);
  const nearPlayer = state.player && Math.hypot(state.player.x - t.x, state.player.y - t.y) < t.range + 220;
  ctx.save();
  ctx.strokeStyle = isP ? "rgba(96,165,250,.45)" : "rgba(248,113,113,.48)";
  ctx.lineWidth = nearPlayer ? 2.6 : 1.5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  drawSpriteOrCircle(img, t.x, t.y, 68, isP ? "#2563eb" : "#dc2626", "#fde68a");
  ctx.fillStyle = "#fff"; ctx.font = "bold 9px system-ui"; ctx.textAlign = "center";
  ctx.fillText(t.id.slice(-1) === "1" ? "T1" : t.id.slice(-1) === "2" ? "T2" : "T3", t.x, t.y + 30);
  ctx.restore();
  drawHpBar(t.x, t.y - 44, 48, t.hp / t.maxHp, isP ? "#60a5fa" : "#f87171");
}

function drawCastle(c) {
  const isP = c.side === "pandava";
  const img = getReadyImage(isP ? ASSET_PATHS.sprites.pandava_core : ASSET_PATHS.sprites.kaurava_core);
  drawSpriteOrCircle(img, c.x, c.y, 138, isP ? "#1d4ed8" : "#991b1b", "#ffd166");
  ctx.fillStyle = "#fff3c4"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
  ctx.fillText(isP ? "BLUE CORE" : "RED CORE", c.x, c.y + 62);
  drawHpBar(c.x, c.y - 78, 96, c.hp / c.maxHp, isP ? "#60a5fa" : "#f87171");
}

function drawDebugOverlay() {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,.22)";
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(WORLD.w / 2, 0); ctx.lineTo(WORLD.w / 2, WORLD.h);
  ctx.moveTo(0, WORLD.h / 2); ctx.lineTo(WORLD.w, WORLD.h / 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const b of state.bushes) {
    ctx.strokeStyle = "rgba(154,230,130,.65)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const j of state.beasts) {
    const src = j.kind === "blue_buff" ? ASSET_PATHS.sprites.blue_buff : j.kind === "red_buff" ? ASSET_PATHS.sprites.red_buff : null;
    const loaded = src ? Boolean(getReadyImage(src)) : true;
    ctx.fillStyle = loaded ? "#fde047" : "#f87171";
    ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
    ctx.fillText(`${j.id} (${j.zone})${loaded ? "" : " !IMG"}`, j.homeX, j.homeY + 38);
  }
  for (const b of state.bots) {
    if (b.respawn > 0) continue;
    ctx.fillStyle = "#7ef9ff"; ctx.font = "bold 10px monospace"; ctx.textAlign = "center";
    ctx.fillText(`[${b.roleSlot} wp:${b.wp}]`, b.x, b.y + 34);
  }
  ctx.restore();
}

function draw() {
  const { vw, vh } = state;
  ctx.fillStyle = "#17251d";
  ctx.fillRect(0, 0, vw, vh);
  if (!state.started) return;

  const p = state.player;
  const { zoom, camX, camY } = getCamera(p);

  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  const mapImg = getReadyImage(ASSET_PATHS.map);
  if (mapImg) {
    ctx.drawImage(mapImg, 0, 0, WORLD.w, WORLD.h);
  } else {
    ctx.strokeStyle = "#525c68"; ctx.lineWidth = 34; ctx.strokeRect(24, 24, WORLD.w - 48, WORLD.h - 48);
    ctx.strokeStyle = "rgba(56,174,224,.30)"; ctx.lineWidth = 220;
    ctx.beginPath(); ctx.moveTo(160, 160); ctx.lineTo(3040, 1840); ctx.stroke();
    for (const path of Object.values(LANE_PATHS)) {
      ctx.strokeStyle = "rgba(212,160,23,.48)"; ctx.lineWidth = 84; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      path.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = "#635237"; ctx.lineWidth = 66; ctx.stroke();
    }
    drawRockPocket(BOSS_ALCOVES.airavat, "rgba(34,48,40,.88)", "#4ade80");
    drawRockPocket(BOSS_ALCOVES.kaaliya, "rgba(52,26,28,.88)", "#ef4444");
  }

  const vis = state.jungleVision[p.side];
  if (vis.timer > 0) {
    ctx.fillStyle = "rgba(163,230,53,.11)";
    ctx.fillRect(vis.zone === "left" ? 0 : WORLD.w / 2, 0, WORLD.w / 2, WORLD.h);
  }

  for (const t of state.towers) if (t.hp > 0) drawTower(t);
  drawCastle(state.cores.pandava);
  drawCastle(state.cores.kaurava);

  for (const j of state.beasts) {
    ctx.strokeStyle = j.isBuff ? "rgba(253,224,71,.35)" : "rgba(255,255,255,.12)";
    ctx.lineWidth = j.isBuff ? 2.2 : 1.5;
    ctx.beginPath(); ctx.arc(j.homeX, j.homeY, 64, 0, Math.PI * 2); ctx.stroke();
    if (!j.alive) continue;
    const buffImg =
      j.kind === "blue_buff" ? getReadyImage(ASSET_PATHS.sprites.blue_buff) :
      j.kind === "red_buff" ? getReadyImage(ASSET_PATHS.sprites.red_buff) : null;
    drawSpriteOrCircle(buffImg, j.x, j.y, j.isBuff ? 68 : 40, j.color, "#0f172a");
    ctx.fillStyle = "#e2e8f0"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText(j.name, j.x, j.y - 42);
    drawHpBar(j.x, j.y - 36, 44, j.hp / j.maxHp, j.color);
  }

  if (state.wisp.active) {
    ctx.strokeStyle = "#67e8f9"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(state.wisp.x, state.wisp.y, 29, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath(); ctx.arc(state.wisp.x, state.wisp.y, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ecfeff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText("RIVER WISP", state.wisp.x, state.wisp.y - 38);
    drawHpBar(state.wisp.x, state.wisp.y - 32, 48, state.wisp.hp / state.wisp.maxHp, "#67e8f9");
  }

  if (state.airavat.alive) {
    ctx.fillStyle = "#fff1b8"; ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(state.airavat.x, state.airavat.y, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2b2106"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText("AIRAVAT", state.airavat.x, state.airavat.y + 3);
    drawHpBar(state.airavat.x, state.airavat.y - 54, 78, state.airavat.hp / state.airavat.maxHp, "#fde047");
  }
  if (state.kaaliya.alive) {
    ctx.fillStyle = "#6d28d9"; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(state.kaaliya.x, state.kaaliya.y, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#f5e8ff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
    ctx.fillText("KAALIYA", state.kaaliya.x, state.kaaliya.y + 3);
    drawHpBar(state.kaaliya.x, state.kaaliya.y - 54, 78, state.kaaliya.hp / state.kaaliya.maxHp, "#c084fc");
  }

  for (const u of state.units) {
    const isP = u.side === "pandava";
    const mImg = getReadyImage(isP ? ASSET_PATHS.sprites.pandava_minion : ASSET_PATHS.sprites.kaurava_minion);
    drawSpriteOrCircle(mImg, u.x, u.y, u.ranged ? 34 : 40, isP ? "#3b82f6" : "#ef4444", isP ? "#bfdbfe" : "#fecaca");
    drawHpBar(u.x, u.y - 26, 28, u.hp / u.maxHp, isP ? "#93c5fd" : "#fca5a5");
  }

  if (state.kaaliyaSiege && state.kaaliyaSiege.hp > 0) {
    ctx.fillStyle = "#9333ea"; ctx.strokeStyle = "#f0abfc"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(state.kaaliyaSiege.x, state.kaaliyaSiege.y, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  for (const s of state.snakes) {
    ctx.fillStyle = "#4ade80"; ctx.strokeStyle = "#14532d"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  for (const b of state.bots) {
    if (b.respawn > 0) continue;
    if (!canSeeEntity(p.side, b)) continue;
    const isP = b.side === "pandava";
    const hiddenAlpha = isInBush(b) ? 0.55 : 1;
    drawCircularPortrait(b, 22, isP ? "#60a5fa" : "#f87171", hiddenAlpha);
    ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(b.name, b.x, b.y - 36);
    drawHpBar(b.x, b.y - 30, 44, b.hp / b.maxHp, isP ? "#60a5fa" : "#f87171");
  }

  for (const ef of state.effects) {
    ctx.strokeStyle = ef.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color || "#ffd166";
    ctx.beginPath(); ctx.arc(pr.x, pr.y, 7.5, 0, Math.PI * 2); ctx.fill();
  }

  if (p.respawn <= 0) {
    const inBush = isInBush(p);
    if (state.buffs[p.side]?.trueDmgTimer > 0) {
      ctx.strokeStyle = "#7ef9ff"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 31, 0, Math.PI * 2); ctx.stroke();
    }
    drawCircularPortrait(p, 25, "#ffd166", inBush ? 0.55 : 1);
    ctx.beginPath();
    ctx.moveTo(p.x + p.facingX * 33, p.y + p.facingY * 33);
    ctx.lineTo(p.x + p.facingX * 21 - p.facingY * 8, p.y + p.facingY * 21 + p.facingX * 8);
    ctx.lineTo(p.x + p.facingX * 21 + p.facingY * 8, p.y + p.facingY * 21 - p.facingX * 8);
    ctx.closePath(); ctx.fillStyle = "#fffbeb"; ctx.fill();

    ctx.fillStyle = "#fff"; ctx.font = "bold 11px system-ui"; ctx.textAlign = "center";
    ctx.fillText(inBush ? `${p.name} (Stealth)` : p.name, p.x, p.y - 40);
    drawHpBar(p.x, p.y - 34, 52, p.hp / p.maxHp, "#4ade80", state.buffs[p.side]?.shield || 0);
  }

  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / 0.75);
    ctx.fillStyle = pop.color; ctx.font = "bold 13px system-ui"; ctx.textAlign = "center";
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  if (state.debug) drawDebugOverlay();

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
initSplashGate();
