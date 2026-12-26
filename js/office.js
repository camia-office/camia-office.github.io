const PEOPLE = [
  { id: "tiesuan", name: "鐵算盤", role: "金流紀錄", x: 11.5, y: 74 },
  { id: "fabao", name: "法寶", role: "法律整理", x: 20.5, y: 66 },
  { id: "tingyu", name: "聽語秘書", role: "語音協助", x: 28.2, y: 64 },
  { id: "grok", name: "執行長", role: "團隊目標", x: 37.2, y: 53 },
  { id: "camia", name: "總裁 Camia", role: "總裁", x: 49.2, y: 72 },
  { id: "douhua", name: "豆花", role: "甜點支援", x: 57.4, y: 56 },
  { id: "jianjian", name: "剪剪", role: "剪片師", x: 70.2, y: 62 },
  { id: "wenwen", name: "文文", role: "社群文案與排程", x: 84.2, y: 66 },
  { id: "shanshan", name: "閃閃", role: "動態字幕／開頭鉤子", x: 91.5, y: 72 },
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

// Curtain zones stay on the sheer fabric beside the windows, above or beside faces.
const CURTAINS = [
  { x: 0.305, y: 0.02, w: 0.055, h: 0.40 },
  { x: 0.455, y: 0.00, w: 0.055, h: 0.46 },
  { x: 0.615, y: 0.00, w: 0.045, h: 0.42 },
  { x: 0.755, y: 0.00, w: 0.040, h: 0.40 },
  { x: 0.900, y: 0.00, w: 0.070, h: 0.36 },
];

const motes = Array.from({ length: 36 }, (_, i) => ({
  x: 0.32 + (i * 0.017) % 0.62,
  y: 0.08 + (i * 0.053) % 0.55,
  r: 0.6 + (i % 4) * 0.35,
  s: 0.012 + (i % 5) * 0.004,
  p: i * 0.7,
}));

function drawAtmosphere(now) {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  ctx.clearRect(0, 0, w, h);
  const t = reduceMotion ? 0 : now / 1000;

  // Warm sunbeams breathing in from the right windows.
  for (let i = 0; i < 4; i++) {
    const sway = reduceMotion ? 0 : Math.sin(t * 0.35 + i) * 0.012;
    const alpha = 0.05 + (reduceMotion ? 0.02 : (Math.sin(t * 0.6 + i * 1.3) + 1) * 0.025);
    const x0 = w * (0.50 + i * 0.11 + sway);
    const grad = ctx.createLinearGradient(x0, 0, x0 - w * 0.18, h * 0.72);
    grad.addColorStop(0, "rgba(255, 214, 140, " + alpha + ")");
    grad.addColorStop(1, "rgba(255, 214, 140, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w * 0.07, 0);
    ctx.lineTo(x0 - w * 0.10, h * 0.78);
    ctx.lineTo(x0 - w * 0.20, h * 0.78);
    ctx.closePath();
    ctx.fill();
  }

  for (const zone of CURTAINS) {
    const x = zone.x * w;
    const y = zone.y * h;
    const zw = zone.w * w;
    const zh = zone.h * h;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, zw, zh);
    ctx.clip();
    for (let band = 0; band < 5; band++) {
      ctx.beginPath();
      for (let py = 0; py <= zh; py += 4) {
        const wave = reduceMotion ? 0 : Math.sin(py * 0.045 + t * 1.15 + band * 0.8) * (3.2 + band * 0.4);
        const px = x + zw * (0.18 + band * 0.16) + wave;
        if (py === 0) ctx.moveTo(px, y + py);
        else ctx.lineTo(px, y + py);
      }
      ctx.strokeStyle = "rgba(255, 248, 236, " + (0.16 + band * 0.03) + ")";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const mote of motes) {
    const drift = reduceMotion ? 0 : (t * mote.s) % 1;
    const mx = ((mote.x + Math.sin(t * 0.4 + mote.p) * 0.01) % 1) * w;
    const my = ((mote.y + drift) % 0.7) * h;
    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 220, 150, 0.35)";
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
