const games = {
  euromillions: {
    label: "EuroMillions",
    subtitle: "5 numéros + 2 étoiles",
    main: { count: 5, min: 1, max: 50, label: "Numéros" },
    bonus: { count: 2, min: 1, max: 12, label: "Étoiles", type: "star" },
    verifyUrl: "https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/resultats",
    next: "Mardi et vendredi soir",
    drawCalculator: nextEuroMillionsDate,
  },
  loto: {
    label: "Loto",
    subtitle: "5 numéros + Chance",
    main: { count: 5, min: 1, max: 49, label: "Numéros" },
    bonus: { count: 1, min: 1, max: 10, label: "Chance", type: "bonus" },
    verifyUrl: "https://www.fdj.fr/jeux-de-tirage/loto/resultats",
    next: "Lundi, mercredi et samedi soir",
    drawCalculator: nextLotoDate,
  },
  crescendo: {
    label: "Crescendo",
    subtitle: "10 numéros + lettre",
    main: { count: 10, min: 1, max: 25, label: "Numéros" },
    letter: { values: ["S", "A", "M", "E", "D", "I"], label: "Lettre" },
    verifyUrl: "https://www.fdj.fr/jeux-de-tirage/crescendo/resultats",
    next: "Samedi de 13h à 19h",
    drawCalculator: nextCrescendoDate,
  },
  amigo: {
    label: "Amigo",
    subtitle: "7 numéros parmi 28",
    main: { count: 7, min: 1, max: 28, label: "Numéros" },
    verifyUrl: "https://www.fdj.fr/jeux-de-tirage/amigo/resultats",
    next: "Tous les jours, tirages fréquents",
    drawCalculator: nextAmigoDate,
  },
};

const STORAGE_KEY = "loto-prisma-history-v130";
const LEGACY_STORAGE_KEY = "loto-prisma-history-v120";

const state = {
  currentGame: "euromillions",
  lastGenerated: [],
  deferredInstallPrompt: null,
};

const $ = (id) => document.getElementById(id);

const gameTabs = $("gameTabs");
const generateBtn = $("generateBtn");
const randomGameBtn = $("randomGameBtn");
const gridCount = $("gridCount");
const modeSelect = $("modeSelect");
const resultList = $("resultList");
const gameMeta = $("gameMeta");
const resultGameLabel = $("resultGameLabel");
const generatedTime = $("generatedTime");
const copyBtn = $("copyBtn");
const shareBtn = $("shareBtn");
const verifyLink = $("verifyLink");
const historyList = $("historyList");
const historyCount = $("historyCount");
const clearHistoryBtn = $("clearHistoryBtn");
const toast = $("toast");
const nextDrawLabel = $("nextDrawLabel");
const countdownText = $("countdownText");
const installBtn = $("installBtn");
const liveStatus = $("liveStatus");

const specialControls = {
  crescendo: [$("crescendoDrawWrap"), $("crescendoWeeksWrap")],
  amigo: [$("amigoStakeWrap"), $("amigoDrawsWrap")],
};

function init() {
  renderTabs();
  bindEvents();
  migrateHistory();
  setGame("euromillions");
  renderHistory();
  startCountdown();
  registerServiceWorker();
}

function bindEvents() {
  generateBtn.addEventListener("click", generateGrids);
  randomGameBtn.addEventListener("click", pickRandomGame);
  copyBtn.addEventListener("click", copyGenerated);
  shareBtn.addEventListener("click", shareWhatsApp);
  clearHistoryBtn.addEventListener("click", clearHistory);

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    installBtn.classList.remove("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });
}

function renderTabs() {
  gameTabs.innerHTML = Object.entries(games)
    .map(([key, game]) => `
      <button class="tab" type="button" role="tab" aria-selected="false" data-game="${key}">
        ${game.label}
      </button>
    `)
    .join("");

  gameTabs.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => setGame(tab.dataset.game));
  });
}

function setGame(key) {
  state.currentGame = key;
  const game = games[key];

  gameTabs.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.game === key;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  Object.values(specialControls).flat().forEach((el) => el.classList.add("hidden"));
  if (specialControls[key]) {
    specialControls[key].forEach((el) => el.classList.remove("hidden"));
  }

  gameMeta.textContent = `${game.label} • ${game.subtitle}`;
  resultGameLabel.textContent = game.label;
  verifyLink.href = game.verifyUrl;
  verifyLink.setAttribute("aria-label", `Vérifier ${game.label} sur FDJ`);
  updateCountdownNow();
}

function pickRandomGame() {
  const keys = Object.keys(games);
  const next = keys[Math.floor(Math.random() * keys.length)];
  setGame(next);
  showToast(`${games[next].label} sélectionné.`);
}

function generateGrids() {
  const game = games[state.currentGame];
  const count = Number(gridCount.value);
  const mode = modeSelect.value;
  const generated = [];

  for (let i = 0; i < count; i += 1) {
    generated.push(createGrid(game, mode, i + 1));
  }

  state.lastGenerated = generated;
  renderGenerated(generated);
  saveHistory(generated);
  renderHistory();
  copyBtn.disabled = false;
  shareBtn.disabled = false;
  liveStatus.textContent = "Généré";
  showToast(`${count} grille${count > 1 ? "s" : ""} ${game.label} générée${count > 1 ? "s" : ""}.`);
}

function createGrid(game, mode, index) {
  const mainNumbers = mode === "balanced"
    ? generateBalancedNumbers(game.main.count, game.main.min, game.main.max)
    : pickUniqueNumbers(game.main.count, game.main.min, game.main.max);

  const grid = {
    id: cryptoRandomId(),
    gameKey: state.currentGame,
    gameLabel: game.label,
    index,
    mode,
    mainNumbers,
    bonusNumbers: [],
    letter: null,
    options: getGameOptions(state.currentGame),
    createdAt: new Date().toISOString(),
  };

  if (game.bonus) {
    grid.bonusNumbers = pickUniqueNumbers(game.bonus.count, game.bonus.min, game.bonus.max);
  }

  if (game.letter) {
    grid.letter = game.letter.values[Math.floor(Math.random() * game.letter.values.length)];
  }

  return grid;
}

function getGameOptions(key) {
  if (key === "crescendo") {
    return {
      tirage: $("crescendoDraw").value,
      samedis: $("crescendoWeeks").value,
    };
  }
  if (key === "amigo") {
    return {
      mise: `${$("amigoStake").value} €`,
      tirages: $("amigoDraws").value,
    };
  }
  return {};
}

function pickUniqueNumbers(count, min, max) {
  const pool = Array.from({ length: max - min + 1 }, (_, i) => i + min);
  shuffle(pool);
  return pool.slice(0, count).sort((a, b) => a - b);
}

function generateBalancedNumbers(count, min, max) {
  const lowMax = Math.floor((min + max) / 2);
  const lowTarget = Math.floor(count / 2);
  const highTarget = count - lowTarget;
  const candidates = [
    ...pickUniqueNumbers(lowTarget, min, lowMax),
    ...pickUniqueNumbers(highTarget, lowMax + 1, max),
  ];

  if (hasBalancedParity(candidates)) return candidates.sort((a, b) => a - b);

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const retry = pickUniqueNumbers(count, min, max);
    if (hasBalancedParity(retry)) return retry;
  }

  return candidates.sort((a, b) => a - b);
}

function hasBalancedParity(numbers) {
  const even = numbers.filter((n) => n % 2 === 0).length;
  const odd = numbers.length - even;
  return Math.abs(even - odd) <= 2;
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function cryptoRandomId() {
  if (window.crypto?.getRandomValues) {
    const array = new Uint32Array(2);
    window.crypto.getRandomValues(array);
    return Array.from(array).map((n) => n.toString(36)).join("");
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function renderGenerated(grids) {
  if (!grids.length) return;
  resultList.classList.remove("empty-state");
  resultList.innerHTML = grids.map(renderGridCard).join("");
  generatedTime.textContent = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

function renderGridCard(grid) {
  const game = games[grid.gameKey];
  const modeLabel = grid.mode === "balanced" ? "Équilibré" : "Classique";
  const bonus = grid.bonusNumbers.length
    ? `<span class="balls-divider" aria-hidden="true"></span>${grid.bonusNumbers.map((n) => `<span class="ball ${game.bonus?.type || "bonus"}">${padNumber(n)}</span>`).join("")}`
    : "";
  const letter = grid.letter ? `<span class="balls-divider" aria-hidden="true"></span><span class="ball letter">${grid.letter}</span>` : "";

  return `
    <article class="grid-card">
      <div class="grid-card-header">
        <span>${grid.gameLabel}${grid.index > 1 ? ` • ${grid.index}` : ""}</span>
        <span>${modeLabel}${renderOptionText(grid)}</span>
      </div>
      <div class="balls" aria-label="${grid.gameLabel} grille ${grid.index}">
        ${grid.mainNumbers.map((n) => `<span class="ball">${padNumber(n)}</span>`).join("")}
        ${bonus}
        ${letter}
      </div>
    </article>
  `;
}

function padNumber(number) {
  return String(number).padStart(2, "0");
}

function renderOptionText(grid) {
  const opts = grid.options || {};
  if (grid.gameKey === "crescendo") return ` • ${opts.tirage} • ${opts.samedis} samedi${Number(opts.samedis) > 1 ? "s" : ""}`;
  if (grid.gameKey === "amigo") return ` • ${opts.mise} • ${opts.tirages} tirage${Number(opts.tirages) > 1 ? "s" : ""}`;
  return "";
}

function formatGridText(grid) {
  const parts = [`${grid.gameLabel} - Grille ${grid.index}`];
  parts.push(`Numéros : ${grid.mainNumbers.map(padNumber).join(" - ")}`);

  if (grid.bonusNumbers.length) {
    const bonusLabel = grid.gameKey === "euromillions" ? "Étoiles" : "Chance";
    parts.push(`${bonusLabel} : ${grid.bonusNumbers.map(padNumber).join(" - ")}`);
  }

  if (grid.letter) parts.push(`Lettre : ${grid.letter}`);
  if (grid.gameKey === "crescendo") parts.push(`Tirage : ${grid.options.tirage}, ${grid.options.samedis} samedi(s)`);
  if (grid.gameKey === "amigo") parts.push(`Mise indicative : ${grid.options.mise}, ${grid.options.tirages} tirage(s)`);
  return parts.join("\n");
}

function getGeneratedText() {
  if (!state.lastGenerated.length) return "";
  return `Loto Prisma\n\n${state.lastGenerated.map(formatGridText).join("\n\n")}\n\nÀ vérifier sur FDJ. Jeu responsable.`;
}

async function copyGenerated() {
  const text = getGeneratedText();
  if (!text) return;

  try {
    await navigator.clipboard.writeText(text);
    showToast("Grilles copiées.");
  } catch {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
  showToast("Grilles copiées.");
}

function shareWhatsApp() {
  const text = encodeURIComponent(getGeneratedText());
  if (!text) return;
  window.open(`https://wa.me/?text=${text}`, "_blank", "noopener");
}

function migrateHistory() {
  if (localStorage.getItem(STORAGE_KEY)) return;
  const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (legacy) localStorage.setItem(STORAGE_KEY, legacy);
}

function saveHistory(grids) {
  const history = getHistory();
  const next = [...grids, ...history].slice(0, 80);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const history = getHistory();
  historyCount.textContent = String(history.length);

  if (!history.length) {
    historyList.innerHTML = `<p>Aucune grille enregistrée pour le moment.</p>`;
    return;
  }

  historyList.innerHTML = history.slice(0, 10).map((grid) => `
    <article class="history-item">
      <strong>${grid.gameLabel} • ${formatDate(grid.createdAt)}</strong>
      <span>${grid.mainNumbers.map(padNumber).join(" - ")}${grid.bonusNumbers?.length ? ` • ${grid.bonusNumbers.map(padNumber).join(" - ")}` : ""}${grid.letter ? ` • ${grid.letter}` : ""}</span>
      <small>${grid.mode === "balanced" ? "Mode équilibré" : "Mode classique"}${renderOptionText(grid)}</small>
    </article>
  `).join("");
}

function formatDate(value) {
  return new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function clearHistory() {
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
  showToast("Historique vidé.");
}

function startCountdown() {
  updateCountdownNow();
  setInterval(updateCountdownNow, 1000);
}

function updateCountdownNow() {
  const game = games[state.currentGame];
  const nextDate = game.drawCalculator();
  nextDrawLabel.textContent = `${game.label} • ${game.next}`;

  if (!nextDate) {
    countdownText.textContent = "Vérifiez l’horaire précis sur FDJ.";
    return;
  }

  const diff = nextDate.getTime() - Date.now();
  if (diff <= 0) {
    countdownText.textContent = "Tirage proche ou en cours. Vérifiez sur FDJ.";
    return;
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const dateLabel = nextDate.toLocaleString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  countdownText.textContent = `${dateLabel} • ${days}j ${hours}h ${minutes}m ${seconds}s`;
}

function nextWeekdayAt(weekdays, hour, minute = 0) {
  const now = new Date();
  for (let add = 0; add <= 8; add += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() + add);
    d.setHours(hour, minute, 0, 0);
    if (weekdays.includes(d.getDay()) && d > now) return d;
  }
  return null;
}

function nextEuroMillionsDate() {
  return nextWeekdayAt([2, 5], 20, 20);
}

function nextLotoDate() {
  return nextWeekdayAt([1, 3, 6], 20, 20);
}

function nextCrescendoDate() {
  const now = new Date();
  const hours = [13, 14, 15, 16, 17, 18, 19];

  for (let add = 0; add <= 8; add += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() + add);
    if (d.getDay() !== 6) continue;

    for (const h of hours) {
      const candidate = new Date(d);
      candidate.setHours(h, 0, 0, 0);
      if (candidate > now) return candidate;
    }
  }

  return null;
}

function nextAmigoDate() {
  const now = new Date();
  const next = new Date(now);
  const minutes = now.getMinutes();
  const nextFive = Math.ceil((minutes + 1) / 5) * 5;
  next.setMinutes(nextFive, 0, 0);

  if (next.getMinutes() === 60) {
    next.setHours(next.getHours() + 1, 0, 0, 0);
  }

  if (next.getHours() < 6) next.setHours(6, 0, 0, 0);
  if (next.getHours() >= 21) {
    next.setDate(next.getDate() + 1);
    next.setHours(6, 0, 0, 0);
  }

  return next;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 2300);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
}

init();
