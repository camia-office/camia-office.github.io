const PEOPLE = [
  { id: "tiesuan", name: "鐵算盤", role: "金流紀錄", x: 11.0, y: 64.0 },
  { id: "fabao", name: "法寶", role: "法律整理", x: 21.5, y: 56.5 },
  { id: "tingyu", name: "聽語秘書", role: "語音協助", x: 30.0, y: 49.6 },
  { id: "douhua", name: "豆花", role: "甜點支援", x: 38.5, y: 47.0 },
  { id: "camia", name: "總裁 Camia", role: "總裁", x: 48.0, y: 66.5 },
  { id: "grok", name: "執行長", role: "團隊目標", x: 59.1, y: 42.3 },
  { id: "jianjian", name: "剪剪", role: "剪片師", x: 70.6, y: 48.4 },
  { id: "wenwen", name: "文文", role: "社群文案與排程", x: 85.0, y: 56.5 },
  { id: "shanshan", name: "閃閃", role: "動態字幕／開頭鉤子", x: 92.0, y: 62.5 },
];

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

let tasks = [];
let openId = null;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function clampProgress(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function normStatus(s) {
  const v = String(s || "ok").toLowerCase();
  return STATUS_LABEL[v] ? v : "ok";
}

function placeHotspots() {
  hotspots.replaceChildren();
  for (const person of PEOPLE) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "name-pill";
    btn.dataset.id = person.id;
    btn.style.left = person.x + "%";
    btn.style.top = person.y + "%";
    btn.textContent = person.name;
    btn.setAttribute("aria-label", person.name + "，" + person.role);
    btn.addEventListener("click", () => openPerson(person.id));
    hotspots.append(btn);
  }
}

function openPerson(id) {
  const person = PEOPLE.find((p) => p.id === id);
  if (!person) return;
  openId = id;
  card.hidden = false;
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
    if (openId) openPerson(openId);
  } catch {
    tasks = [];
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

// Center curtains stay above every head and fade out by y=33%.
// Only the empty far edges may carry a lower ribbon.
const CURTAINS = [
  { x: 0.305, y: 0.00, w: 0.055, h: 0.33, fade: true },
  { x: 0.455, y: 0.00, w: 0.055, h: 0.33, fade: true },
  { x: 0.615, y: 0.00, w: 0.045, h: 0.33, fade: true },
  { x: 0.755, y: 0.00, w: 0.040, h: 0.33, fade: true },
  { x: 0.900, y: 0.00, w: 0.055, h: 0.33, fade: true },
  { x: 0.000, y: 0.33, w: 0.028, h: 0.22, fade: false },
  { x: 0.972, y: 0.33, w: 0.028, h: 0.18, fade: false },
];

const motes = Array.from({ length: 28 }, (_, i) => ({
  x: 0.34 + (i * 0.019) % 0.58,
  y: 0.03 + (i * 0.037) % 0.24,
  r: 0.6 + (i % 4) * 0.3,
  s: 0.01 + (i % 5) * 0.003,
  p: i * 0.7,
}));

function curtainFade(yFrac, fade) {
  if (!fade) return 1;
  if (yFrac <= 0.30) return 1;
  if (yFrac >= 0.33) return 0;
  return 1 - (yFrac - 0.30) / 0.03;
}

function drawAtmosphere(now) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const t = reduceMotion ? 0 : now / 1000;

  // Warm sunbeams stay in the upper windows and fade out before any head.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h * 0.33);
  ctx.clip();
  for (let i = 0; i < 4; i++) {
    const sway = reduceMotion ? 0 : Math.sin(t * 0.35 + i) * 0.012;
    const alpha = 0.05 + (reduceMotion ? 0.02 : (Math.sin(t * 0.6 + i * 1.3) + 1) * 0.025);
    const x0 = w * (0.50 + i * 0.11 + sway);
    const grad = ctx.createLinearGradient(x0, 0, x0 - w * 0.08, h * 0.33);
    grad.addColorStop(0, "rgba(255, 214, 140, " + alpha + ")");
    grad.addColorStop(0.72, "rgba(255, 214, 140, " + (alpha * 0.35) + ")");
    grad.addColorStop(1, "rgba(255, 214, 140, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w * 0.06, 0);
    ctx.lineTo(x0 - w * 0.04, h * 0.33);
    ctx.lineTo(x0 - w * 0.12, h * 0.33);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  for (const zone of CURTAINS) {
    const x = zone.x * w;
    const y = zone.y * h;
    const zw = zone.w * w;
    const zh = zone.h * h;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, zw, zh);
    ctx.clip();
    for (let band = 0; band < 4; band++) {
      for (let py = 0; py < zh; py += 4) {
        const y0 = y + py;
        const y1 = Math.min(y + zh, y0 + 4);
        const fade = curtainFade(y0 / h, zone.fade);
        if (fade <= 0) continue;
        const wave0 = reduceMotion ? 0 : Math.sin(y0 * 0.045 + t * 1.15 + band * 0.8) * (2.4 + band * 0.3);
        const wave1 = reduceMotion ? 0 : Math.sin(y1 * 0.045 + t * 1.15 + band * 0.8) * (2.4 + band * 0.3);
        const px = x + zw * (0.2 + band * 0.18);
        ctx.beginPath();
        ctx.moveTo(px + wave0, y0);
        ctx.lineTo(px + wave1, y1);
        ctx.strokeStyle = "rgba(255, 248, 236, " + ((0.14 + band * 0.025) * fade) + ")";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  for (const mote of motes) {
    const drift = reduceMotion ? 0 : (t * mote.s) % 0.22;
    const mx = (mote.x + Math.sin(t * 0.4 + mote.p) * 0.008) * w;
    const my = Math.min(0.28, mote.y + drift) * h;
    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 220, 150, 0.32)";
    ctx.arc(mx, my, mote.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reduceMotion) requestAnimationFrame(drawAtmosphere);
}

placeHotspots();
bindPanel("skills-panel", "skills-pill");
bindPanel("browser-panel", "browser-pill");

badgeToggle.addEventListener("click", () => {
  const hidden = document.body.classList.toggle("badges-hidden");
  badgeToggle.textContent = hidden ? "顯示名牌" : "隱藏名牌";
  badgeToggle.setAttribute("aria-pressed", hidden ? "true" : "false");
});
document.getElementById("card-close").addEventListener("click", () => {
  card.hidden = true;
  openId = null;
});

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

loadTasks();
loadLiveBoards();
setInterval(loadTasks, refreshMs);
setInterval(loadLiveBoards, refreshMs);

window.CAMIA = {
  people: PEOPLE.map((p) => p.id),
  open: openPerson,
  badgesHidden: () => document.body.classList.contains("badges-hidden"),
};
