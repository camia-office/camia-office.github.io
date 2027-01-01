const PEOPLE = [
  { id: "tiesuan", name: "鐵算盤", role: "金流紀錄", x: 11.0, y: 64.0, bx: 15.6, by: 57.4, gx: 8.4, gy: 57.2, hx: 1.5, hy: 40.0, hw: 13.5, hh: 34.0, fallback: "核對帳目中", pulse: 2.7, delay: 0.15 },
  { id: "fabao", name: "法寶", role: "法律整理", x: 21.5, y: 56.5, bx: 26.4, by: 53.6, gx: 19.8, gy: 51.4, hx: 15.4, hy: 36.0, hw: 8.2, hh: 24.0, fallback: "整理法務重點", pulse: 3.4, delay: 0.85 },
  { id: "tingyu", name: "聽語秘書", role: "語音協助", x: 30.0, y: 49.6, bx: 32.2, by: 55.0, gx: 29.2, gy: 45.6, hx: 24.0, hy: 34.0, hw: 8.0, hh: 22.0, fallback: "巡檢晨間雷達", pulse: 2.9, delay: 1.45 },
  { id: "douhua", name: "豆花", role: "甜點支援", x: 38.5, y: 47.0, bx: 35.4, by: 52.2, gx: 38.0, gy: 43.6, hx: 33.0, hy: 30.0, hw: 8.0, hh: 22.0, fallback: "回覆甜點客人", pulse: 3.8, delay: 0.35 },
  { id: "camia", name: "總裁 Camia", role: "總裁", x: 48.0, y: 66.5, bx: 40.6, by: 61.8, gx: 54.6, gy: 56.8, hx: 42.5, hy: 30.0, hw: 12.5, hh: 62.0, fallback: "審閱今日重點", pulse: 4.1, delay: 1.95 },
  { id: "grok", name: "執行長", role: "團隊目標", x: 59.1, y: 42.3, bx: 62.8, by: 54.2, gx: 60.4, gy: 45.8, hx: 55.4, hy: 30.0, hw: 8.2, hh: 24.0, fallback: "統籌團隊進度", pulse: 3.1, delay: 2.25 },
  { id: "jianjian", name: "剪剪", role: "剪片師", x: 70.6, y: 48.4, bx: 75.4, by: 54.0, gx: 73.0, gy: 45.4, hx: 66.0, hy: 30.0, hw: 10.0, hh: 26.0, fallback: "剪輯短片中", pulse: 2.5, delay: 0.65 },
  { id: "wenwen", name: "文文", role: "社群文案與排程", x: 85.0, y: 56.5, bx: 80.4, by: 57.4, gx: 86.4, gy: 51.2, hx: 81.5, hy: 34.0, hw: 8.5, hh: 26.0, fallback: "撰寫雙語貼文", pulse: 3.6, delay: 1.15 },
  { id: "shanshan", name: "閃閃", role: "動態字幕／開頭鉤子", x: 92.0, y: 62.5, bx: 93.0, by: 61.2, gx: 93.4, gy: 55.4, hx: 90.4, hy: 38.0, hw: 9.2, hh: 36.0, fallback: "精修畫面中", pulse: 4.4, delay: 2.75 },
];
const CLIP_VERSION = "20270101-v9";
const CAMIA_CLIP_VERSION = "20270101-v9";
const BGM_TARGET = 0.55;
const DOOR_MS = 1100;

const STATUS_LABEL = { ok: "順利", stuck: "卡住", overdue: "逾期" };
const config = window.CAMIA_CONFIG || { refreshMs: 60000 };
const refreshMs = Number(config.refreshMs) || 60000;

const stage = document.getElementById("stage");
const scroller = document.getElementById("stage-scroll");
const canvas = document.getElementById("atmosphere");
const ctx = canvas.getContext("2d");
const hotspots = document.getElementById("hotspots");
const card = document.getElementById("person-card");
const cardTitle = document.getElementById("card-title");
const cardRole = document.getElementById("card-role");
const cardList = document.getElementById("card-list");
const badgeToggle = document.getElementById("badge-toggle");
const ambientVideo = document.getElementById("officeAmbientVideo");
const actionVideo = document.getElementById("officeActionVideo");
const roster = document.getElementById("character-roster");
const ambientPlay = document.getElementById("ambient-play");
const doorOverlay = document.getElementById("door-overlay");
const doorEnter = document.getElementById("door-enter");
const bgmAudio = document.getElementById("office-bgm");
const bgmToggle = document.getElementById("bgm-toggle");
let clipToken = 0;
let enteredOffice = false;
let openingOffice = false;
let bgmMuted = false;
let bgmContext = null;
let bgmGain = null;
let bgmSource = null;
let bgmFadeTimer = 0;

let tasks = [];
let openId = null;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const bubbleNodes = new Map();
const activeBubbles = new Map();
let bubbleTimer = 0;
let lastBubbleId = "";

function clampProgress(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function normStatus(s) {
  const v = String(s || "ok").toLowerCase();
  return STATUS_LABEL[v] ? v : "ok";
}

function clipBubble(text) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= 14) return clean;
  return clean.slice(0, 13) + "…";
}

function personTasks(id) {
  return tasks.filter((t) => t.character === id);
}

function bubbleText(person) {
  const list = personTasks(person.id);
  const current = list.find((t) => t.progress < 100) || list[0];
  if (current && current.text) return clipBubble(current.text);
  return person.fallback;
}

function clipUrl(id) {
  const version = id === "camia" ? CAMIA_CLIP_VERSION : CLIP_VERSION;
  return "./assets/clips/clip_" + id + ".mp4?v=" + version;
}

function focusClip(id) {
  if (window.innerWidth > 720) {
    scroller.scrollLeft = 0;
    return;
  }
  const focusX = {
    tiesuan: 0.18, fabao: 0.24, tingyu: 0.30, douhua: 0.36, camia: 0.492,
    grok: 0.58, jianjian: 0.66, wenwen: 0.72, shanshan: 0.84,
  };
  const walkX = focusX[id] || 0.492;
  const target = stage.offsetWidth * walkX - scroller.clientWidth / 2;
  scroller.scrollLeft = Math.max(0, Math.min(target, scroller.scrollWidth - scroller.clientWidth));
}

function activatePerson(id) {
  playCharacterClip(id);
  openPerson(id);
  focusClip(id);
}

function placeHotspots() {
  hotspots.replaceChildren();
  roster.replaceChildren();
  bubbleNodes.clear();
  for (const person of PEOPLE) {
    const glow = document.createElement("span");
    glow.className = "desk-glow";
    glow.dataset.id = person.id;
    glow.style.left = person.gx + "%";
    glow.style.top = person.gy + "%";
    glow.style.setProperty("--glow-period", person.pulse + 1.8 + "s");
    glow.style.setProperty("--glow-delay", person.delay + "s");
    glow.setAttribute("aria-hidden", "true");
    hotspots.append(glow);

    const scene = document.createElement("button");
    scene.type = "button";
    scene.className = "scene-hotspot";
    scene.dataset.id = person.id;
    scene.style.left = person.hx + "%";
    scene.style.top = person.hy + "%";
    scene.style.width = person.hw + "%";
    scene.style.height = person.hh + "%";
    scene.setAttribute("aria-label", person.name + "，" + person.role);
    scene.addEventListener("click", () => activatePerson(person.id));
    hotspots.append(scene);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "name-pill";
    btn.dataset.id = person.id;
    btn.style.left = person.x + "%";
    btn.style.top = person.y + "%";
    btn.style.setProperty("--pulse", person.pulse + "s");
    btn.style.setProperty("--delay", person.delay + "s");
    const dot = document.createElement("span");
    dot.className = "status-dot";
    dot.setAttribute("aria-hidden", "true");
    btn.append(dot, document.createTextNode(person.name));
    btn.setAttribute("aria-label", person.name + "，" + person.role);
    btn.addEventListener("click", () => activatePerson(person.id));
    hotspots.append(btn);

    const bubble = document.createElement("button");
    bubble.type = "button";
    bubble.className = "status-bubble";
    bubble.dataset.id = person.id;
    bubble.style.left = person.bx + "%";
    bubble.style.top = person.by + "%";
    bubble.hidden = true;
    bubble.addEventListener("click", () => activatePerson(person.id));
    hotspots.append(bubble);
    bubbleNodes.set(person.id, bubble);

    const rosterBtn = document.createElement("button");
    rosterBtn.type = "button";
    rosterBtn.className = "roster-pill";
    rosterBtn.dataset.id = person.id;
    rosterBtn.textContent = person.name;
    rosterBtn.setAttribute("aria-label", person.name + "，" + person.role);
    rosterBtn.addEventListener("click", () => activatePerson(person.id));
    roster.append(rosterBtn);
  }
}

function refreshBubbleCopy() {
  for (const person of PEOPLE) {
    const bubble = bubbleNodes.get(person.id);
    if (!bubble) continue;
    const text = bubbleText(person);
    bubble.textContent = text;
    bubble.setAttribute("aria-label", person.name + "，" + text);
  }
}

function hideBubble(id, immediate) {
  const bubble = bubbleNodes.get(id);
  const state = activeBubbles.get(id);
  if (state) {
    clearTimeout(state.timer);
    activeBubbles.delete(id);
  }
  if (!bubble) return;
  bubble.classList.remove("is-visible");
  if (immediate || reduceMotion) {
    bubble.hidden = true;
    return;
  }
  window.setTimeout(() => {
    if (!activeBubbles.has(id)) bubble.hidden = true;
  }, 420);
}

function hideAllBubbles(immediate) {
  for (const id of [...activeBubbles.keys()]) hideBubble(id, immediate);
  for (const bubble of bubbleNodes.values()) {
    bubble.classList.remove("is-visible");
    bubble.hidden = true;
  }
}

function bubbleTooClose(person) {
  for (const id of activeBubbles.keys()) {
    const other = PEOPLE.find((p) => p.id === id);
    if (!other) continue;
    const dx = person.bx - other.bx;
    const dy = person.by - other.by;
    if (Math.hypot(dx, dy) < 14) return true;
  }
  return false;
}

function pickBubblePerson() {
  const pool = PEOPLE.filter((p) => p.id !== lastBubbleId && !activeBubbles.has(p.id) && !bubbleTooClose(p));
  const choices = pool.length ? pool : PEOPLE.filter((p) => !activeBubbles.has(p.id));
  if (!choices.length) return null;
  return choices[Math.floor(Math.random() * choices.length)];
}

function showBubble(person) {
  if (!person || document.body.classList.contains("badges-hidden")) return;
  if (activeBubbles.size >= 2 || activeBubbles.has(person.id)) return;
  const bubble = bubbleNodes.get(person.id);
  if (!bubble) return;
  refreshBubbleCopy();
  bubble.hidden = false;
  bubble.classList.add("is-visible");
  lastBubbleId = person.id;
  const hold = reduceMotion ? 5200 : 4000 + Math.random() * 1000;
  const timer = window.setTimeout(() => hideBubble(person.id, false), hold);
  activeBubbles.set(person.id, { timer });
}

function scheduleBubbles() {
  clearTimeout(bubbleTimer);
  const rest = reduceMotion ? 2800 : 2000 + Math.random() * 2000;
  const extra = activeBubbles.size === 0 ? 280 + Math.random() * 700 : 700 + Math.random() * 1400;
  bubbleTimer = window.setTimeout(() => {
    if (!document.body.classList.contains("badges-hidden") && activeBubbles.size < 2) {
      const wantSecond = activeBubbles.size === 1 && Math.random() < 0.46;
      if (activeBubbles.size === 0 || wantSecond) showBubble(pickBubblePerson());
    }
    scheduleBubbles();
  }, rest + extra);
}

function openPerson(id) {
  const person = PEOPLE.find((p) => p.id === id);
  if (!person) return;
  openId = id;
  card.hidden = false;
  card.classList.toggle("dock-left", ["grok", "jianjian", "wenwen", "shanshan"].includes(id));
  cardTitle.textContent = person.name;
  cardRole.textContent = person.role;
  cardList.replaceChildren();
  if (id === "camia") {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "總裁的辦公桌。點其他夥伴可以看他們的任務。";
    cardList.append(p);
    return;
  }
  const list = tasks.filter((t) => t.character === id);
  if (!list.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = "目前沒有任務。";
    cardList.append(p);
    return;
  }
  for (const task of list) {
    const row = document.createElement("article");
    const pending = task.status === "stuck" || task.status === "overdue";
    row.className = "task-row" + (pending ? " is-pending" : "");
    const head = document.createElement("div");
    head.className = "task-head";
    const label = document.createElement("span");
    label.className = "status-label";
    label.textContent = STATUS_LABEL[task.status];
    head.append(label);
    if (pending) {
      const tag = document.createElement("span");
      tag.className = "need-ceo";
      tag.textContent = "需要總裁";
      head.append(tag);
    }
    const text = document.createElement("p");
    text.className = "task-text";
    text.textContent = task.text;
    const track = document.createElement("div");
    track.className = "track";
    const fill = document.createElement("div");
    fill.className = "fill";
    fill.dataset.status = task.status;
    fill.style.width = task.progress + "%";
    track.append(fill);
    const pct = document.createElement("span");
    pct.className = "pct";
    pct.textContent = task.progress + "%";
    row.append(head, text, track, pct);
    cardList.append(row);
  }
}

async function loadTasks() {
  try {
    const url = new URL("tasks.json", location.href);
    url.searchParams.set("v", String(Date.now()));
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("tasks.json");
    const data = await res.json();
    tasks = (data.tasks || []).map((raw) => ({
      character: String(raw.character || "").trim().toLowerCase(),
      text: String(raw.text || "").trim() || "未命名的任務",
      progress: clampProgress(raw.progress),
      status: normStatus(raw.status),
    }));
    refreshBubbleCopy();
    if (openId) openPerson(openId);
  } catch {
    tasks = [];
    refreshBubbleCopy();
  }
}

const STAGE_CLASS = {
  已完成: "is-done",
  等打碼: "is-wait",
  等定價: "is-wait",
  製作中: "is-work",
  未確認: "is-unknown",
};

function showLiveLoading(el) {
  el.replaceChildren();
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = "資料讀取中";
  el.append(p);
}

function stageClass(stageName) {
  return STAGE_CLASS[String(stageName || "").trim()] || "is-unknown";
}

function renderSkills(data) {
  const el = document.getElementById("skills-body");
  el.replaceChildren();
  const updated = document.createElement("p");
  updated.className = "live-meta";
  updated.textContent = data.updated ? "更新 " + data.updated : "";
  const next = document.createElement("p");
  next.className = "live-next";
  next.textContent = "下一個最接近能賣的：" + (data.next_to_sell || "……");
  el.append(updated, next);
  for (const skill of data.skills || []) {
    const row = document.createElement("article");
    row.className = "skill-row";
    const head = document.createElement("div");
    head.className = "skill-head";
    const day = document.createElement("span");
    day.className = "skill-day";
    day.textContent = "第" + (skill.day ?? "?") + "天";
    const title = document.createElement("strong");
    title.className = "skill-title";
    title.textContent = skill.title || "";
    const chip = document.createElement("span");
    chip.className = "stage-chip " + stageClass(skill.stage);
    chip.textContent = skill.stage || "未確認";
    head.append(day, title, chip);
    if (skill.ready_to_sell) {
      const badge = document.createElement("span");
      badge.className = "sell-badge";
      badge.textContent = "可以賣了";
      head.append(badge);
    }
    const note = document.createElement("p");
    note.className = "skill-note";
    note.textContent = skill.note || "";
    row.append(head, note);
    el.append(row);
  }
}

function renderBrowser(data) {
  const el = document.getElementById("browser-body");
  el.replaceChildren();
  if (data.needs_approval) {
    const banner = document.createElement("p");
    banner.className = "approval-banner";
    banner.textContent = "需要總裁按允許：" + (data.approval_note || "");
    el.append(banner);
  }
  const title = document.createElement("p");
  title.className = "browser-title";
  title.textContent = data.title || "";
  el.append(title);
  if (data.active) {
    const list = document.createElement("ol");
    list.className = "step-list";
    for (const step of data.steps || []) {
      const state = step.state === "done" || step.state === "doing" ? step.state : "todo";
      const li = document.createElement("li");
      li.className = "step step-" + state;
      const mark = document.createElement("span");
      mark.className = "step-mark";
      mark.textContent = state === "done" ? "✓" : state === "doing" ? "▶" : "○";
      const text = document.createElement("span");
      text.textContent = step.text || "";
      li.append(mark, text);
      list.append(li);
    }
    el.append(list);
  } else {
    const done = data.last_done || {};
    const doneTitle = document.createElement("p");
    doneTitle.className = "last-done-title";
    doneTitle.textContent = done.title || "";
    const result = document.createElement("p");
    result.className = "last-done-result";
    result.textContent = done.result || "";
    el.append(doneTitle, result);
  }
  if (data.updated) {
    const updated = document.createElement("p");
    updated.className = "live-meta";
    updated.textContent = "更新 " + data.updated;
    el.append(updated);
  }
}

async function loadLiveJson(file) {
  const url = new URL(file, location.href);
  url.searchParams.set("v", String(Date.now()));
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(file);
  return res.json();
}

function loadLiveBoards() {
  loadLiveJson("skills_progress.json").then(renderSkills).catch(() => showLiveLoading(document.getElementById("skills-body")));
  loadLiveJson("browser_task.json").then(renderBrowser).catch(() => showLiveLoading(document.getElementById("browser-body")));
}

function bindPanel(panelId, pillId) {
  const panel = document.getElementById(panelId);
  const pill = document.getElementById(pillId);
  pill.addEventListener("click", () => {
    const open = panel.classList.contains("is-collapsed");
    panel.classList.toggle("is-collapsed", !open);
    pill.setAttribute("aria-expanded", open ? "true" : "false");
  });
  panel.addEventListener("click", (ev) => {
    if (ev.target.closest(".live-pill")) return;
    panel.classList.add("is-collapsed");
    pill.setAttribute("aria-expanded", "false");
  });
}

function centerOnCamia() {
  if (window.innerWidth > 720) {
    scroller.scrollLeft = 0;
    return;
  }
  const target = stage.offsetWidth * 0.492 - scroller.clientWidth / 2;
  scroller.scrollLeft = Math.max(0, Math.min(target, scroller.scrollWidth - scroller.clientWidth));
}

function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const SUNBEAMS = [
  { x: 0.355, period: 8.1, phase: 0.4, width: 0.055 },
  { x: 0.530, period: 10.6, phase: 1.7, width: 0.062 },
  { x: 0.790, period: 12.4, phase: 2.8, width: 0.058 },
  { x: 0.455, period: 9.3, phase: 0.9, width: 0.040 },
];

const motes = Array.from({ length: 42 }, (_, i) => ({
  x: 0.30 + ((i * 0.047) % 0.64),
  y: 0.035 + ((i * 0.029) % 0.24),
  r: 0.7 + (i % 5) * 0.38,
  sx: 0.006 + (i % 7) * 0.0017,
  sy: 0.004 + (i % 5) * 0.0013,
  px: i * 0.73,
  py: i * 1.17,
  period: 7.1 + (i % 9) * 0.83,
}));

function drawAtmosphere(now) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const t = reduceMotion ? 0 : now / 1000;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h * 0.33);
  ctx.clip();
  for (const beam of SUNBEAMS) {
    const sway = reduceMotion ? 0 : Math.sin((t * Math.PI * 2) / beam.period + beam.phase) * 0.014;
    const pulse = reduceMotion ? 0.03 : (Math.sin((t * Math.PI * 2) / (beam.period * 0.73) + beam.phase) + 1) * 0.028;
    const alpha = 0.055 + pulse;
    const x0 = w * (beam.x + sway);
    const grad = ctx.createLinearGradient(x0, 0, x0 - w * 0.07, h * 0.33);
    grad.addColorStop(0, "rgba(255, 214, 140, " + alpha + ")");
    grad.addColorStop(0.7, "rgba(255, 214, 140, " + (alpha * 0.38) + ")");
    grad.addColorStop(1, "rgba(255, 214, 140, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w * beam.width, 0);
    ctx.lineTo(x0 - w * 0.035, h * 0.33);
    ctx.lineTo(x0 - w * 0.11, h * 0.33);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h * 0.32);
  ctx.clip();
  for (const mote of motes) {
    const driftX = reduceMotion ? 0 : Math.sin((t * Math.PI * 2) / mote.period + mote.px) * 0.012;
    const driftY = reduceMotion ? 0 : ((t * mote.sy) % 0.18);
    const mx = (mote.x + driftX + Math.sin(t * mote.sx * 8 + mote.py) * 0.006) * w;
    const my = Math.min(0.30, mote.y + driftY) * h;
    const glow = ctx.createRadialGradient(mx, my, 0, mx, my, mote.r * 2.4);
    glow.addColorStop(0, "rgba(255, 236, 196, 0.42)");
    glow.addColorStop(0.45, "rgba(255, 220, 150, 0.18)");
    glow.addColorStop(1, "rgba(255, 220, 150, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, mote.r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (!reduceMotion) requestAnimationFrame(drawAtmosphere);
}

placeHotspots();
refreshBubbleCopy();
bindPanel("skills-panel", "skills-pill");
bindPanel("browser-panel", "browser-pill");

badgeToggle.addEventListener("click", () => {
  const hidden = document.body.classList.toggle("badges-hidden");
  badgeToggle.textContent = hidden ? "顯示名牌" : "隱藏名牌";
  badgeToggle.setAttribute("aria-pressed", hidden ? "true" : "false");
  if (hidden) hideAllBubbles(true);
});
document.getElementById("card-close").addEventListener("click", () => {
  card.hidden = true;
  openId = null;
  returnToAmbient();
});

function prepareVideo(video) {
  if (!video) return;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
}

function showAmbientPlayFallback(show) {
  if (!ambientPlay) return;
  ambientPlay.hidden = !show;
}

function tryPlayAmbient() {
  if (!ambientVideo || reduceMotion) return;
  prepareVideo(ambientVideo);
  const playPromise = ambientVideo.play();
  if (playPromise && typeof playPromise.then === "function") {
    playPromise.then(() => showAmbientPlayFallback(false)).catch(() => showAmbientPlayFallback(true));
  }
}

function holdStaticPoster() {
  if (ambientVideo) {
    ambientVideo.pause();
    ambientVideo.removeAttribute("autoplay");
    ambientVideo.hidden = true;
  }
  if (actionVideo) {
    actionVideo.pause();
    actionVideo.hidden = true;
  }
}

function revealActionClip(token) {
  if (token !== clipToken || !actionVideo) return;
  actionVideo.classList.add("is-visible");
  document.body.classList.add("clip-playing");
}

let clearCharacterClipListeners = () => {};

function playCharacterClip(id) {
  if (reduceMotion || !actionVideo || !id) return;
  const token = ++clipToken;
  clearCharacterClipListeners();
  prepareVideo(actionVideo);
  actionVideo.preload = "auto";
  actionVideo.muted = true;
  actionVideo.playsInline = true;
  actionVideo.classList.remove("is-visible");

  const onCanPlay = () => {
    if (token !== clipToken) return;
    actionVideo.play().catch(() => {});
  };
  const onPlaying = () => {
    if (token !== clipToken) return;
    if (actionVideo.paused || actionVideo.ended || actionVideo.readyState < 2) return;
    revealActionClip(token);
  };
  clearCharacterClipListeners = () => {
    actionVideo.removeEventListener("canplay", onCanPlay);
    actionVideo.removeEventListener("playing", onPlaying);
  };
  actionVideo.addEventListener("canplay", onCanPlay);
  actionVideo.addEventListener("playing", onPlaying);

  actionVideo.src = clipUrl(id);
  actionVideo.load();
  actionVideo.play().catch(() => {});
}

function returnToAmbient() {
  clipToken += 1;
  clearCharacterClipListeners();
  document.body.classList.remove("clip-playing");
  if (actionVideo) {
    actionVideo.classList.remove("is-visible");
    actionVideo.pause();
  }
  tryPlayAmbient();
  centerOnCamia();
}

function preloadClips() {
  // Disabled: do not preload all 9 character clips on entry.
}

if (actionVideo) {
  prepareVideo(actionVideo);
  actionVideo.addEventListener("ended", () => returnToAmbient());
}

if (ambientPlay) {
  ambientPlay.addEventListener("click", () => tryPlayAmbient());
}

if (reduceMotion) {
  holdStaticPoster();
} else if (ambientVideo) {
  prepareVideo(ambientVideo);
  ambientVideo.addEventListener("loadeddata", tryPlayAmbient);
  ambientVideo.addEventListener("playing", () => showAmbientPlayFallback(false));
  tryPlayAmbient();
  const unlockAmbient = () => {
    tryPlayAmbient();
    window.removeEventListener("touchstart", unlockAmbient);
    window.removeEventListener("pointerdown", unlockAmbient);
    window.removeEventListener("click", unlockAmbient);
  };
  window.addEventListener("touchstart", unlockAmbient, { passive: true });
  window.addEventListener("pointerdown", unlockAmbient);
  window.addEventListener("click", unlockAmbient);
  window.setTimeout(preloadClips, 600);
}

function onResize() {
  resizeCanvas();
  centerOnCamia();
  requestAnimationFrame(centerOnCamia);
  if (reduceMotion) drawAtmosphere(0);
}
window.addEventListener("resize", onResize);
document.getElementById("office-photo").addEventListener("load", onResize);
onResize();
if (!reduceMotion) requestAnimationFrame(drawAtmosphere);

loadTasks().then(() => {
  window.setTimeout(() => {
    showBubble(pickBubblePerson());
    scheduleBubbles();
  }, reduceMotion ? 400 : 900 + Math.random() * 800);
});
loadLiveBoards();
setInterval(loadTasks, refreshMs);
setInterval(loadLiveBoards, refreshMs);

function setBgmToggleUi() {
  if (!bgmToggle) return;
  bgmToggle.hidden = !enteredOffice;
  bgmToggle.textContent = bgmMuted || (bgmAudio && bgmAudio.paused) ? "播放音樂" : "靜音";
  bgmToggle.setAttribute("aria-pressed", bgmMuted ? "true" : "false");
  bgmToggle.setAttribute("aria-label", bgmMuted ? "播放音樂" : "靜音");
}

function applyBgmLevel(level, fadeMs) {
  const target = Math.max(0, Math.min(1, level));
  if (bgmGain && bgmContext) {
    const now = bgmContext.currentTime;
    try {
      bgmGain.gain.cancelScheduledValues(now);
      bgmGain.gain.setValueAtTime(bgmGain.gain.value, now);
      if (fadeMs > 0) bgmGain.gain.linearRampToValueAtTime(target, now + fadeMs / 1000);
      else bgmGain.gain.setValueAtTime(target, now);
      return;
    } catch {}
  }
  if (!bgmAudio) return;
  clearInterval(bgmFadeTimer);
  if (fadeMs <= 0) {
    try { bgmAudio.volume = target; } catch {}
    return;
  }
  const start = Number(bgmAudio.volume) || 0;
  const started = performance.now();
  bgmFadeTimer = window.setInterval(() => {
    const t = Math.min(1, (performance.now() - started) / fadeMs);
    try { bgmAudio.volume = start + (target - start) * t; } catch {
      clearInterval(bgmFadeTimer);
    }
    if (t >= 1) clearInterval(bgmFadeTimer);
  }, 40);
}

function setupBgmGraph() {
  if (!bgmAudio || bgmSource) return Boolean(bgmGain);
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try {
    bgmContext = bgmContext || new AC();
    bgmSource = bgmContext.createMediaElementSource(bgmAudio);
    bgmGain = bgmContext.createGain();
    bgmGain.gain.value = 0;
    bgmSource.connect(bgmGain);
    bgmGain.connect(bgmContext.destination);
    try { bgmAudio.volume = 1; } catch {}
    return true;
  } catch {
    bgmSource = null;
    bgmGain = null;
    return false;
  }
}

function startBgmFromGesture() {
  if (!bgmAudio) return;
  bgmAudio.loop = true;
  bgmMuted = false;
  const usedGraph = setupBgmGraph();
  if (bgmContext && bgmContext.state === "suspended") {
    const resumePromise = bgmContext.resume();
    if (resumePromise && typeof resumePromise.catch === "function") resumePromise.catch(() => {});
  }
  if (usedGraph) applyBgmLevel(0, 0);
  else {
    try { bgmAudio.volume = 0; } catch {}
  }
  const playPromise = bgmAudio.play();
  const fadeIn = () => applyBgmLevel(BGM_TARGET, DOOR_MS);
  if (playPromise && typeof playPromise.then === "function") {
    playPromise.then(fadeIn).catch(() => {
      try { bgmAudio.volume = BGM_TARGET; } catch {}
      setBgmToggleUi();
    });
  } else {
    fadeIn();
  }
}

function hideDoorOverlay() {
  if (!doorOverlay) return;
  doorOverlay.classList.add("is-gone");
  doorOverlay.hidden = true;
  doorOverlay.style.display = "none";
  doorOverlay.style.pointerEvents = "none";
  document.body.classList.remove("doors-closed");
  document.body.classList.add("office-entered");
  enteredOffice = true;
  setBgmToggleUi();
  window.dispatchEvent(new Event("camia-office-entered"));
}

function enterOffice() {
  if (enteredOffice || openingOffice || !doorOverlay) return;
  openingOffice = true;
  startBgmFromGesture();
  doorOverlay.classList.add("is-open");
  const finish = () => hideDoorOverlay();
  if (reduceMotion) {
    finish();
    return;
  }
  window.setTimeout(finish, DOOR_MS + 40);
}

function toggleBgm() {
  if (!bgmAudio) return;
  if (bgmContext && bgmContext.state === "suspended") {
    const resumePromise = bgmContext.resume();
    if (resumePromise && typeof resumePromise.catch === "function") resumePromise.catch(() => {});
  }
  if (bgmAudio.paused || bgmMuted) {
    bgmMuted = false;
    bgmAudio.muted = false;
    const playPromise = bgmAudio.play();
    applyBgmLevel(BGM_TARGET, 280);
    if (playPromise && typeof playPromise.catch === "function") playPromise.catch(() => {});
  } else {
    bgmMuted = true;
    applyBgmLevel(0, 180);
    window.setTimeout(() => {
      if (bgmMuted && bgmAudio) bgmAudio.muted = true;
    }, 200);
  }
  setBgmToggleUi();
}

if (doorEnter) {
  doorEnter.addEventListener("click", (ev) => {
    ev.preventDefault();
    enterOffice();
  });
}
if (doorOverlay) {
  doorOverlay.addEventListener("click", () => enterOffice());
}
if (bgmToggle) {
  bgmToggle.addEventListener("click", () => toggleBgm());
}

window.CAMIA = {
  people: PEOPLE.map((p) => p.id),
  open: activatePerson,
  badgesHidden: () => document.body.classList.contains("badges-hidden"),
  visibleBubbles: () => [...activeBubbles.keys()],
  showBubble: (id) => showBubble(PEOPLE.find((p) => p.id === id)),
  clipPlaying: () => document.body.classList.contains("clip-playing"),
  entered: () => enteredOffice,
  bgmPlaying: () => Boolean(bgmAudio && !bgmAudio.paused && !bgmMuted),
  enter: enterOffice,
};
