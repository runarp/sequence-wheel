const FAMILY = [
  { name: "Luke", selected: true, family: true },
  { name: "Axel", selected: true, family: true },
  { name: "Neo", selected: true, family: true },
  { name: "Sol", selected: false, family: true, optional: true },
];
const STORAGE_KEY = "sequence-wheel.names.v2";
const HISTORY_KEY = "sequence-wheel.history.v1";
const COLORS = [
  "#c45c26",
  "#2f6f6a",
  "#3d4f8a",
  "#b0892e",
  "#7a3e5c",
  "#3f6b3a",
  "#8a4b2f",
  "#355c7d",
  "#9a6230",
  "#4d6b58",
  "#5c4d7a",
  "#8a3f3f",
];
const MAX_NAMES = 24;

const canvas = document.getElementById("wheel");
const ctx = canvas.getContext("2d");
const nameListEl = document.getElementById("name-list");
const orderListEl = document.getElementById("order-list");
const statusEl = document.getElementById("status");
const nowEl = document.getElementById("now");
const hintEl = document.getElementById("hint");
const generateBtn = document.getElementById("generate-btn");
const spinBtn = document.getElementById("spin-btn");
const resetBtn = document.getElementById("reset-btn");
const copyBtn = document.getElementById("copy-btn");
const presetBtn = document.getElementById("preset-btn");
const addForm = document.getElementById("add-form");
const nameInput = document.getElementById("name-input");
const pasteInput = document.getElementById("paste-input");
const pasteBtn = document.getElementById("paste-btn");
const historyWrap = document.getElementById("history-wrap");
const historyList = document.getElementById("history-list");
const rosterEl = document.getElementById("round-roster");

const state = {
  names: loadNames(),
  remaining: [],
  wheelNames: [],
  sequence: [],
  rotation: 0,
  spinning: false,
  auto: false,
  highlight: null,
  done: false,
};

function familyDefaults() {
  return FAMILY.map((item) => ({ ...item }));
}

function loadNames() {
  const roster = familyDefaults();
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!Array.isArray(raw) || !raw.length) return roster;
    const byKey = new Map(
      raw
        .filter((item) => item && typeof item.name === "string")
        .map((item) => [nameKey(item.name), item]),
    );
    for (const person of roster) {
      const saved = byKey.get(nameKey(person.name));
      if (saved) person.selected = saved.selected !== false;
    }
    for (const item of raw) {
      if (!item || typeof item.name !== "string") continue;
      const key = nameKey(item.name);
      if (roster.some((person) => nameKey(person.name) === key)) continue;
      roster.push({
        name: normalizeName(item.name),
        selected: item.selected !== false,
        family: false,
      });
    }
    return roster;
  } catch {
    return familyDefaults();
  }
}

function saveNames() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.names));
}

function selectedNames() {
  return state.names.filter((item) => item.selected).map((item) => item.name);
}

function startedRound() {
  return state.sequence.length > 0 || state.spinning || state.auto;
}

function colorFor(name) {
  const index = Math.max(0, state.names.findIndex((item) => item.name === name));
  return COLORS[index % COLORS.length];
}

function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function normalizeName(value) {
  return value.replace(/\s+/g, " ").trim();
}

function nameKey(value) {
  return normalizeName(value).toLowerCase();
}

function renderNames() {
  nameListEl.replaceChildren();
  if (!state.names.length) {
    const empty = document.createElement("li");
    empty.className = "hint";
    empty.textContent = "Add names to get started.";
    nameListEl.append(empty);
  }
  state.names.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "name-item" + (item.selected ? "" : " off");

    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = item.selected;
    box.disabled = startedRound();
    box.addEventListener("change", () => {
      item.selected = box.checked;
      saveNames();
      resetWheel(false);
    });
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = COLORS[index % COLORS.length];
    const text = document.createElement("span");
    text.textContent = item.name;
    label.append(box, swatch, text);
    if (item.optional) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = "Optional";
      label.append(tag);
    }

    if (item.family) {
      li.append(label);
    } else {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.setAttribute("aria-label", `Remove ${item.name}`);
      remove.textContent = "×";
      remove.disabled = startedRound();
      remove.addEventListener("click", () => {
        state.names.splice(index, 1);
        saveNames();
        resetWheel(false);
      });
      li.append(label, remove);
    }
    nameListEl.append(li);
  });
  updateControls();
}

function renderOrder() {
  orderListEl.replaceChildren();
  if (!state.sequence.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "The order appears here as the wheel stops.";
    orderListEl.append(empty);
    copyBtn.disabled = true;
    return;
  }
  state.sequence.forEach((name, index) => {
    const li = document.createElement("li");
    const rank = document.createElement("span");
    rank.className = "rank";
    rank.textContent = String(index + 1);
    const label = document.createElement("span");
    label.textContent = name;
    li.append(rank, label);
    orderListEl.append(li);
  });
  copyBtn.disabled = false;
}

function loadHistory() {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveHistory(sequence) {
  const history = loadHistory();
  history.unshift({
    at: new Date().toISOString(),
    order: sequence.slice(),
  });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 8)));
  renderHistory();
}

function renderHistory() {
  const history = loadHistory();
  historyList.replaceChildren();
  historyWrap.hidden = history.length === 0;
  history.forEach((entry) => {
    const li = document.createElement("li");
    li.textContent = entry.order.join(" → ");
    historyList.append(li);
  });
}

function updateRoundUi() {
  const started = state.sequence.length > 0 || state.spinning || state.auto;
  document.body.classList.toggle("round-started", started);
  if (rosterEl) {
    const picked = selectedNames();
    rosterEl.textContent = picked.length ? `This round: ${picked.join(", ")}` : "";
    rosterEl.hidden = !started;
  }
}

function updateControls() {
  const selected = selectedNames();
  const busy = state.spinning || state.auto;
  const started = state.sequence.length > 0 || busy;
  updateRoundUi();
  const canStart = selected.length >= 2 && !busy;
  generateBtn.disabled = !canStart || (state.sequence.length > 0 && !state.done && state.remaining.length > 0);
  spinBtn.disabled = busy || selected.length < 2 || state.done || (state.remaining.length === 0 && state.sequence.length > 0);
  if (state.sequence.length && !state.done && state.remaining.length) {
    spinBtn.disabled = busy;
    generateBtn.disabled = true;
  }
  resetBtn.disabled = busy;
  presetBtn.disabled = busy || started;
  pasteBtn.disabled = busy || started;
  nameInput.disabled = busy || started;
  addForm.querySelector("button").disabled = busy || started;
  canvas.classList.toggle("busy", busy);
  canvas.setAttribute("aria-disabled", busy ? "true" : "false");

  if (selected.length < 2) {
    hintEl.textContent = "Select at least two names.";
  } else if (state.done) {
    hintEl.textContent = "Order complete. Reset the wheel to pick again.";
  } else {
    hintEl.textContent = `${selected.length} names selected.`;
  }
}

function slicePool() {
  if (state.wheelNames.length) return state.wheelNames;
  if (state.remaining.length) return state.remaining;
  return selectedNames();
}

function restRotation(count) {
  if (count < 1) return 0;
  const slice = 360 / count;
  return -slice / 2;
}

function nameAtPointer(rotation, names) {
  const n = names.length;
  if (!n) return null;
  const slice = 360 / n;
  let local = ((-rotation % 360) + 360) % 360;
  if (local >= 360 - 1e-9) local = 0;
  const idx = Math.min(Math.floor(local / slice), n - 1);
  return names[idx];
}

function drawWheel() {
  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const r = size * 0.38;
  const names = slicePool();
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((state.rotation * Math.PI) / 180);

  if (!names.length) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#2a261f";
    ctx.fill();
  } else {
    const slice = (Math.PI * 2) / names.length;
    names.forEach((name, i) => {
      const start = -Math.PI / 2 + i * slice;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, start + slice);
      ctx.closePath();
      ctx.fillStyle = colorFor(name);
      ctx.fill();
      ctx.lineWidth = name === state.highlight ? 8 : 3;
      ctx.strokeStyle = name === state.highlight ? "#f4efe4" : "#12100d";
      ctx.stroke();

      ctx.save();
      ctx.rotate(start + slice / 2);
      ctx.fillStyle = "#fffaf2";
      ctx.font = `700 ${names.length > 10 ? 18 : 26}px "Avenir Next", "Segoe UI", sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const label = name.length > 14 ? `${name.slice(0, 13)}…` : name;
      ctx.fillText(label, r - 22, 0);
      ctx.restore();
    });
  }

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#f4efe4";
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fillStyle = "#f4efe4";
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(cx - 16, cy - r - 28);
  ctx.lineTo(cx + 16, cy - r - 28);
  ctx.lineTo(cx, cy - r + 8);
  ctx.closePath();
  ctx.fillStyle = "#e8c36a";
  ctx.fill();
  ctx.strokeStyle = "#12100d";
  ctx.lineWidth = 3;
  ctx.stroke();
}

function setBusyUi() {
  renderNames();
  updateControls();
}

function resetWheel(clearStatus = true) {
  if (state.spinning) return;
  state.remaining = selectedNames();
  state.wheelNames = state.remaining.slice();
  state.sequence = [];
  state.rotation = restRotation(state.remaining.length);
  state.highlight = null;
  state.done = false;
  state.auto = false;
  nowEl.textContent = "";
  if (clearStatus) statusEl.textContent = state.remaining.length >= 2 ? "Ready to pick 1st" : "Select names to begin";
  else statusEl.textContent = state.remaining.length >= 2 ? "Ready to pick 1st" : "Select names to begin";
  renderNames();
  renderOrder();
  drawWheel();
}

function prepareRound() {
  if (!state.sequence.length && !state.remaining.length) {
    state.remaining = selectedNames();
  }
  if (!state.remaining.length) state.remaining = selectedNames();
  if (!state.wheelNames.length) state.wheelNames = state.remaining.slice();
}

function targetRotation(winnerIndex, count) {
  const slice = 360 / count;
  const jitter = (Math.random() - 0.5) * slice * 0.4;
  const center = winnerIndex * slice + slice / 2 + jitter;
  const desired = ((-center % 360) + 360) % 360;
  const current = ((state.rotation % 360) + 360) % 360;
  const delta = (desired - current + 360) % 360;
  const extra = (5 + Math.random() * 3) * 360;
  return state.rotation + extra + delta;
}

function easeOut(t) {
  return 1 - (1 - t) ** 3;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function placeLast(resolve) {
  const winner = state.remaining[0];
  state.spinning = true;
  state.wheelNames = [winner];
  state.highlight = winner;
  state.sequence.push(winner);
  state.remaining = [];
  nowEl.textContent = winner;
  statusEl.textContent = `${ordinal(state.sequence.length)}: ${winner}`;
  renderOrder();
  drawWheel();
  setBusyUi();
  window.setTimeout(() => {
    state.highlight = null;
    state.spinning = false;
    state.done = true;
    statusEl.textContent = "Order complete";
    saveHistory(state.sequence);
    drawWheel();
    setBusyUi();
    resolve(winner);
  }, prefersReducedMotion() ? 200 : 750);
}

function spinOnce() {
  return new Promise((resolve) => {
    prepareRound();
    if (state.spinning || state.remaining.length === 0) {
      resolve(null);
      return;
    }
    if (state.remaining.length === 1 && state.sequence.length === 0) {
      resolve(null);
      return;
    }
    if (state.remaining.length === 1) {
      placeLast(resolve);
      return;
    }

    state.spinning = true;
    state.highlight = null;
    const place = state.sequence.length + 1;
    statusEl.textContent = `Spinning for ${ordinal(place)}…`;
    nowEl.textContent = "";
    setBusyUi();

    state.wheelNames = state.remaining.slice();
    const names = state.wheelNames;
    const winnerIndex = Math.floor(Math.random() * names.length);
    const start = state.rotation;
    const end = targetRotation(winnerIndex, names.length);
    const duration = prefersReducedMotion() ? 350 : 2800;
    const t0 = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - t0) / duration);
      state.rotation = start + (end - start) * easeOut(t);
      drawWheel();
      if (t < 1) {
        requestAnimationFrame(frame);
        return;
      }
      state.rotation = end;
      const winner = nameAtPointer(state.rotation, state.wheelNames);
      state.highlight = winner;
      state.sequence.push(winner);
      state.remaining = state.remaining.filter((name) => name !== winner);
      nowEl.textContent = winner;
      statusEl.textContent = `${ordinal(state.sequence.length)}: ${winner}`;
      renderOrder();
      drawWheel();
      window.setTimeout(() => {
        state.highlight = null;
        if (state.remaining.length === 1) {
          placeLast(resolve);
          return;
        }
        state.spinning = false;
        if (state.remaining.length === 0) {
          state.done = true;
          statusEl.textContent = "Order complete";
          saveHistory(state.sequence);
        } else {
          state.wheelNames = state.remaining.slice();
          state.rotation = restRotation(state.wheelNames.length);
          statusEl.textContent = `Ready to pick ${ordinal(state.sequence.length + 1)}`;
        }
        drawWheel();
        setBusyUi();
        resolve(winner);
      }, prefersReducedMotion() ? 200 : 750);
    }

    requestAnimationFrame(frame);
  });
}

async function generateOrder() {
  if (state.spinning || state.auto) return;
  resetWheel();
  if (selectedNames().length < 2) return;
  state.auto = true;
  setBusyUi();
  while (state.remaining.length > 0) {
    await spinOnce();
  }
  state.auto = false;
  setBusyUi();
}

function addName(raw) {
  const name = normalizeName(raw);
  if (!name) return false;
  if (state.names.length >= MAX_NAMES) {
    hintEl.textContent = `Up to ${MAX_NAMES} names.`;
    return false;
  }
  if (state.names.some((item) => nameKey(item.name) === nameKey(name))) {
    hintEl.textContent = `${name} is already on the list.`;
    return false;
  }
  state.names.push({ name, selected: true, family: false });
  saveNames();
  resetWheel(false);
  return true;
}

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (addName(nameInput.value)) nameInput.value = "";
  nameInput.focus();
});

pasteBtn.addEventListener("click", () => {
  const parts = pasteInput.value
    .split(/[\n,]/)
    .map(normalizeName)
    .filter(Boolean);
  if (!parts.length) return;
  const next = [];
  const seen = new Set();
  for (const name of parts) {
    const key = nameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    const family = FAMILY.find((person) => nameKey(person.name) === nameKey(name));
    next.push(
      family
        ? { ...family, name: family.name, selected: true }
        : { name, selected: true, family: false },
    );
    if (next.length >= MAX_NAMES) break;
  }
  for (const person of FAMILY) {
    if (!next.some((item) => nameKey(item.name) === nameKey(person.name))) {
      next.push({ ...person, selected: false });
    }
  }
  state.names = next;
  saveNames();
  pasteInput.value = "";
  resetWheel(false);
});

presetBtn.addEventListener("click", () => {
  state.names = familyDefaults();
  saveNames();
  resetWheel();
});

generateBtn.addEventListener("click", () => {
  generateOrder();
});

async function spinFromControl() {
  if (state.spinning || state.auto) return;
  if (state.done) resetWheel();
  if (selectedNames().length < 2) return;
  if (!state.sequence.length) {
    state.remaining = selectedNames();
    state.wheelNames = state.remaining.slice();
    state.done = false;
  }
  await spinOnce();
}

spinBtn.addEventListener("click", () => {
  spinFromControl();
});

canvas.addEventListener("click", () => {
  spinFromControl();
});

canvas.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    spinFromControl();
  }
});

resetBtn.addEventListener("click", () => resetWheel());

copyBtn.addEventListener("click", async () => {
  const text = state.sequence.map((name, i) => `${i + 1}. ${name}`).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.textContent = "Copied";
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1200);
  } catch {
    copyBtn.textContent = "Copy failed";
  }
});

renderHistory();
resetWheel();
window.addEventListener("resize", drawWheel);

// Exposed for browser verification of pointer alignment.
window.__sequenceWheel = {
  nameAtPointer,
  getState: () => state,
};
