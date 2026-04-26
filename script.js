const appRegistry = [
  {
    id: "timer",
    label: "Timer",
    icon: "TM",
    description: "Countdown blocks with presets and progress ring.",
    glow: "rgba(249, 115, 82, 0.34)"
  },
  {
    id: "stopwatch",
    label: "Stopwatch",
    icon: "SW",
    description: "Track elapsed time, pause, and save lap splits.",
    glow: "rgba(57, 194, 176, 0.32)"
  },
  {
    id: "calculator",
    label: "Calculator",
    icon: "CL",
    description: "Fast arithmetic for quick phone-side checks.",
    glow: "rgba(243, 201, 139, 0.28)"
  }
];

const STORAGE_KEYS = {
  timer: "pocketToolSuite.timerSessions.v1",
  stopwatch: "pocketToolSuite.stopwatchSessions.v1"
};
const HISTORY_LIMIT = 50;

const views = [...document.querySelectorAll(".view")];
const dockButtons = [...document.querySelectorAll(".dock-button")];
const appGrid = document.getElementById("app-grid");
const appCount = document.getElementById("app-count");
const statusTime = document.getElementById("status-time");

renderAppGrid();
bindShellEvents();
startStatusClock();
initTimer();
initStopwatch();
initCalculator();
openView(readInitialView(), false);

function renderAppGrid() {
  appGrid.innerHTML = "";
  appRegistry.forEach((app) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "app-card";
    card.dataset.openApp = app.id;
    card.style.setProperty("--app-glow", app.glow);
    card.innerHTML = `
      <span class="app-card__icon">${app.icon}</span>
      <span class="app-card__title">${app.label}</span>
      <span class="app-card__copy">${app.description}</span>
    `;
    appGrid.appendChild(card);
  });

  appCount.textContent = `${String(appRegistry.length).padStart(2, "0")} apps`;
}

function bindShellEvents() {
  document.addEventListener("click", (event) => {
    const appButton = event.target.closest("[data-open-app]");
    if (appButton) {
      openView(appButton.dataset.openApp);
      return;
    }

    const viewButton = event.target.closest("[data-target-view]");
    if (viewButton) {
      openView(viewButton.dataset.targetView);
    }
  });

  window.addEventListener("hashchange", () => {
    openView(readInitialView(), false);
  });
}

function openView(viewName, syncHash = true) {
  const nextView = views.find((view) => view.dataset.view === viewName) ? viewName : "home";

  views.forEach((view) => {
    view.classList.toggle("is-active", view.dataset.view === nextView);
  });

  dockButtons.forEach((button) => {
    const target = button.dataset.targetView || button.dataset.openApp;
    button.classList.toggle("is-active", target === nextView);
  });

  document.title = nextView === "home"
    ? "Pocket Tool Suite"
    : `${capitalize(nextView)} | Pocket Tool Suite`;

  if (syncHash) {
    const hash = nextView === "home" ? "" : `#${nextView}`;
    if (window.location.hash !== hash) {
      window.history.replaceState(
        {},
        "",
        hash || `${window.location.pathname}${window.location.search}`
      );
    }
  }
}

function readInitialView() {
  const viewFromHash = window.location.hash.replace("#", "");
  return appRegistry.some((app) => app.id === viewFromHash) ? viewFromHash : "home";
}

function startStatusClock() {
  updateStatusClock();
  window.setInterval(updateStatusClock, 1000);
}

function updateStatusClock() {
  const now = new Date();
  statusTime.textContent = now.toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
}

function initTimer() {
  const display = document.getElementById("timer-display");
  const status = document.getElementById("timer-status");
  const ring = document.getElementById("timer-ring");
  const minutesInput = document.getElementById("timer-minutes");
  const secondsInput = document.getElementById("timer-seconds");
  const toggleButton = document.getElementById("timer-toggle");
  const resetButton = document.getElementById("timer-reset");
  const presetButtons = [...document.querySelectorAll("[data-preset-minutes]")];
  const savePanel = document.getElementById("timer-save-panel");
  const saveSummary = document.getElementById("timer-save-summary");
  const memoInput = document.getElementById("timer-memo");
  const saveButton = document.getElementById("timer-save");
  const skipSaveButton = document.getElementById("timer-skip-save");
  const historyList = document.getElementById("timer-history");
  const historyCount = document.getElementById("timer-history-count");

  const timerState = {
    durationMs: 25 * 60 * 1000,
    remainingMs: 25 * 60 * 1000,
    endTime: null,
    intervalId: null,
    running: false
  };
  let pendingTimerSession = null;

  const syncInputs = () => {
    const totalSeconds = Math.max(0, Math.round(timerState.durationMs / 1000));
    minutesInput.value = String(Math.floor(totalSeconds / 60));
    secondsInput.value = String(totalSeconds % 60);
  };

  const applyDurationFromInputs = () => {
    const minutes = clampNumber(parseInt(minutesInput.value, 10), 0, 180);
    const seconds = clampNumber(parseInt(secondsInput.value, 10), 0, 59);
    timerState.durationMs = (minutes * 60 + seconds) * 1000;
    if (!timerState.running) {
      timerState.remainingMs = timerState.durationMs;
    }
    updateTimerUi();
  };

  const stopTimer = () => {
    if (timerState.intervalId) {
      window.clearInterval(timerState.intervalId);
    }
    timerState.intervalId = null;
    timerState.running = false;
    timerState.endTime = null;
  };

  const finishTimer = () => {
    stopTimer();
    timerState.remainingMs = 0;
    updateTimerUi("Finished.");
    ring.classList.add("is-finished");
    showTimerSavePanel();
  };

  const tickTimer = () => {
    if (!timerState.endTime) {
      return;
    }

    timerState.remainingMs = Math.max(0, timerState.endTime - Date.now());
    if (timerState.remainingMs <= 0) {
      finishTimer();
      return;
    }
    updateTimerUi("Counting down...");
  };

  const startTimer = () => {
    if (timerState.durationMs <= 0 && timerState.remainingMs <= 0) {
      status.textContent = "Set a duration before starting.";
      return;
    }

    hideTimerSavePanel();
    if (timerState.remainingMs <= 0) {
      timerState.remainingMs = timerState.durationMs;
    }

    ring.classList.remove("is-finished");
    timerState.running = true;
    timerState.endTime = Date.now() + timerState.remainingMs;
    timerState.intervalId = window.setInterval(tickTimer, 250);
    updateTimerUi("Counting down...");
  };

  const pauseTimer = () => {
    if (timerState.endTime) {
      timerState.remainingMs = Math.max(0, timerState.endTime - Date.now());
    }
    stopTimer();
    updateTimerUi("Paused.");
    if (getTimerElapsed() > 0) {
      showTimerSavePanel();
    }
  };

  const resetTimer = () => {
    stopTimer();
    timerState.remainingMs = timerState.durationMs;
    ring.classList.remove("is-finished");
    hideTimerSavePanel();
    updateTimerUi("Ready for your next focus block.");
  };

  const updateTimerUi = (message = "Ready for your next focus block.") => {
    display.textContent = formatCountdown(timerState.remainingMs);
    status.textContent = message;
    toggleButton.textContent = timerState.running ? "Pause" : "Start";
    toggleButton.disabled = timerState.durationMs <= 0 && timerState.remainingMs <= 0;
    const progress = timerState.durationMs > 0
      ? Math.max(0, Math.min(1, 1 - timerState.remainingMs / timerState.durationMs))
      : 0;
    ring.style.setProperty("--progress", progress.toFixed(4));
  };

  const getTimerElapsed = () => Math.max(0, timerState.durationMs - timerState.remainingMs);

  const buildTimerSession = () => ({
    id: createSessionId("timer"),
    savedAt: new Date().toISOString(),
    durationMs: timerState.durationMs,
    elapsedMs: getTimerElapsed(),
    remainingMs: timerState.remainingMs,
    completed: timerState.durationMs > 0 && timerState.remainingMs <= 0,
    note: ""
  });

  const showTimerSavePanel = () => {
    pendingTimerSession = buildTimerSession();
    saveSummary.textContent = `${pendingTimerSession.completed ? "Completed" : "Stopped"} ${formatCountdown(pendingTimerSession.elapsedMs)} / ${formatCountdown(pendingTimerSession.durationMs)}`;
    memoInput.value = "";
    savePanel.hidden = false;
    savePanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const hideTimerSavePanel = () => {
    pendingTimerSession = null;
    memoInput.value = "";
    savePanel.hidden = true;
  };

  const saveTimerSession = () => {
    const session = pendingTimerSession || buildTimerSession();
    session.note = memoInput.value.trim();

    if (!addStoredSession("timer", session)) {
      status.textContent = "Could not save in this browser.";
      return;
    }

    renderSessionList("timer", historyList, historyCount);
    resetTimer();
    updateTimerUi("Saved. Ready for your next focus block.");
  };

  minutesInput.addEventListener("input", () => {
    if (!timerState.running) {
      applyDurationFromInputs();
    }
  });

  secondsInput.addEventListener("input", () => {
    if (!timerState.running) {
      applyDurationFromInputs();
    }
  });

  presetButtons.forEach((button) => {
    button.addEventListener("click", () => {
      stopTimer();
      ring.classList.remove("is-finished");
      hideTimerSavePanel();
      minutesInput.value = button.dataset.presetMinutes;
      secondsInput.value = "0";
      applyDurationFromInputs();
      updateTimerUi("Preset loaded.");
    });
  });

  toggleButton.addEventListener("click", () => {
    if (timerState.running) {
      pauseTimer();
      return;
    }
    startTimer();
  });

  resetButton.addEventListener("click", () => {
    resetTimer();
  });

  saveButton.addEventListener("click", () => {
    saveTimerSession();
  });

  skipSaveButton.addEventListener("click", () => {
    resetTimer();
  });

  syncInputs();
  renderSessionList("timer", historyList, historyCount);
  updateTimerUi();
}

function initStopwatch() {
  const display = document.getElementById("stopwatch-display");
  const toggleButton = document.getElementById("stopwatch-toggle");
  const lapButton = document.getElementById("stopwatch-lap");
  const resetButton = document.getElementById("stopwatch-reset");
  const lapList = document.getElementById("lap-list");
  const savePanel = document.getElementById("stopwatch-save-panel");
  const saveSummary = document.getElementById("stopwatch-save-summary");
  const memoInput = document.getElementById("stopwatch-memo");
  const saveButton = document.getElementById("stopwatch-save");
  const skipSaveButton = document.getElementById("stopwatch-skip-save");
  const historyList = document.getElementById("stopwatch-history");
  const historyCount = document.getElementById("stopwatch-history-count");

  const stopwatchState = {
    elapsedMs: 0,
    startedAt: 0,
    running: false,
    laps: [],
    rafId: null
  };
  let pendingStopwatchSession = null;

  const getElapsed = () => (
    stopwatchState.running
      ? performance.now() - stopwatchState.startedAt
      : stopwatchState.elapsedMs
  );

  const updateStopwatchUi = () => {
    display.textContent = formatStopwatch(getElapsed());
    toggleButton.textContent = stopwatchState.running ? "Stop" : "Start";
    lapButton.disabled = !stopwatchState.running;
    resetButton.disabled = stopwatchState.running || getElapsed() <= 0;
  };

  const renderLaps = () => {
    if (!stopwatchState.laps.length) {
      lapList.innerHTML = `<li class="lap-list__empty">Start the stopwatch to record laps.</li>`;
      return;
    }

    lapList.innerHTML = stopwatchState.laps
      .slice()
      .reverse()
      .map((lap, index, reversed) => {
        const lapNumber = stopwatchState.laps.length - index;
        return `
          <li class="lap-row">
            <span>Lap ${String(lapNumber).padStart(2, "0")}</span>
            <strong>${formatStopwatch(lap.totalMs)}</strong>
            <em>Split ${formatStopwatch(lap.splitMs)}</em>
          </li>
        `;
      })
      .join("");
  };

  const frame = () => {
    updateStopwatchUi();
    if (stopwatchState.running) {
      stopwatchState.rafId = window.requestAnimationFrame(frame);
    }
  };

  const buildStopwatchSession = () => ({
    id: createSessionId("stopwatch"),
    savedAt: new Date().toISOString(),
    elapsedMs: getElapsed(),
    laps: stopwatchState.laps.map((lap) => ({ ...lap })),
    note: ""
  });

  const showStopwatchSavePanel = () => {
    pendingStopwatchSession = buildStopwatchSession();
    saveSummary.textContent = `${formatStopwatch(pendingStopwatchSession.elapsedMs)} elapsed`;
    memoInput.value = "";
    savePanel.hidden = false;
    savePanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  const hideStopwatchSavePanel = () => {
    pendingStopwatchSession = null;
    memoInput.value = "";
    savePanel.hidden = true;
  };

  const resetStopwatchSession = () => {
    stopwatchState.elapsedMs = 0;
    stopwatchState.startedAt = 0;
    stopwatchState.running = false;
    stopwatchState.laps = [];
    if (stopwatchState.rafId) {
      window.cancelAnimationFrame(stopwatchState.rafId);
      stopwatchState.rafId = null;
    }
    hideStopwatchSavePanel();
    renderLaps();
    updateStopwatchUi();
  };

  const saveStopwatchSession = () => {
    const session = pendingStopwatchSession || buildStopwatchSession();
    session.note = memoInput.value.trim();

    if (!addStoredSession("stopwatch", session)) {
      saveSummary.textContent = "Could not save in this browser.";
      return;
    }

    renderSessionList("stopwatch", historyList, historyCount);
    resetStopwatchSession();
  };

  toggleButton.addEventListener("click", () => {
    if (stopwatchState.running) {
      stopwatchState.elapsedMs = getElapsed();
      stopwatchState.running = false;
      if (stopwatchState.rafId) {
        window.cancelAnimationFrame(stopwatchState.rafId);
        stopwatchState.rafId = null;
      }
      updateStopwatchUi();
      if (stopwatchState.elapsedMs > 0) {
        showStopwatchSavePanel();
      }
      return;
    }

    hideStopwatchSavePanel();
    stopwatchState.startedAt = performance.now() - stopwatchState.elapsedMs;
    stopwatchState.running = true;
    stopwatchState.rafId = window.requestAnimationFrame(frame);
    updateStopwatchUi();
  });

  lapButton.addEventListener("click", () => {
    if (!stopwatchState.running) {
      return;
    }

    const totalMs = getElapsed();
    const previousTotal = stopwatchState.laps.length
      ? stopwatchState.laps[stopwatchState.laps.length - 1].totalMs
      : 0;

    stopwatchState.laps.push({
      totalMs,
      splitMs: totalMs - previousTotal
    });
    renderLaps();
    updateStopwatchUi();
  });

  resetButton.addEventListener("click", () => {
    resetStopwatchSession();
  });

  saveButton.addEventListener("click", () => {
    saveStopwatchSession();
  });

  skipSaveButton.addEventListener("click", () => {
    resetStopwatchSession();
  });

  renderLaps();
  renderSessionList("stopwatch", historyList, historyCount);
  updateStopwatchUi();
}

function initCalculator() {
  const display = document.getElementById("calculator-display");
  const expression = document.getElementById("calculator-expression");
  const grid = document.getElementById("calculator-grid");
  const operatorButtons = [...grid.querySelectorAll("[data-operator]")];

  const calculatorState = {
    displayValue: "0",
    firstValue: null,
    operator: null,
    waitingForSecondValue: false
  };

  const updateCalculatorUi = () => {
    display.textContent = calculatorState.displayValue;

    if (calculatorState.operator && calculatorState.firstValue !== null) {
      expression.textContent = `${calculatorState.firstValue} ${prettyOperator(calculatorState.operator)}`;
    } else if (calculatorState.firstValue !== null && calculatorState.waitingForSecondValue) {
      expression.textContent = `${calculatorState.firstValue}`;
    } else {
      expression.textContent = "Ready";
    }

    operatorButtons.forEach((button) => {
      button.classList.toggle("is-armed", button.dataset.operator === calculatorState.operator);
    });
  };

  const inputDigit = (digit) => {
    if (calculatorState.displayValue === "Error") {
      calculatorState.displayValue = digit;
      calculatorState.waitingForSecondValue = false;
      updateCalculatorUi();
      return;
    }

    if (calculatorState.waitingForSecondValue) {
      calculatorState.displayValue = digit;
      calculatorState.waitingForSecondValue = false;
    } else {
      calculatorState.displayValue = calculatorState.displayValue === "0"
        ? digit
        : calculatorState.displayValue + digit;
    }
    updateCalculatorUi();
  };

  const inputDecimal = () => {
    if (calculatorState.waitingForSecondValue) {
      calculatorState.displayValue = "0.";
      calculatorState.waitingForSecondValue = false;
      updateCalculatorUi();
      return;
    }

    if (!calculatorState.displayValue.includes(".")) {
      calculatorState.displayValue += ".";
      updateCalculatorUi();
    }
  };

  const resetCalculator = () => {
    calculatorState.displayValue = "0";
    calculatorState.firstValue = null;
    calculatorState.operator = null;
    calculatorState.waitingForSecondValue = false;
    updateCalculatorUi();
  };

  const applyPercent = () => {
    const value = Number.parseFloat(calculatorState.displayValue);
    if (Number.isNaN(value)) {
      return;
    }
    calculatorState.displayValue = cleanNumber(value / 100);
    updateCalculatorUi();
  };

  const toggleSign = () => {
    const value = Number.parseFloat(calculatorState.displayValue);
    if (Number.isNaN(value) || value === 0) {
      return;
    }
    calculatorState.displayValue = cleanNumber(value * -1);
    updateCalculatorUi();
  };

  const handleOperator = (nextOperator) => {
    const inputValue = Number.parseFloat(calculatorState.displayValue);

    if (Number.isNaN(inputValue)) {
      resetCalculator();
      return;
    }

    if (calculatorState.operator && calculatorState.waitingForSecondValue) {
      calculatorState.operator = nextOperator === "=" ? null : nextOperator;
      updateCalculatorUi();
      return;
    }

    if (calculatorState.firstValue === null) {
      calculatorState.firstValue = inputValue;
    } else if (calculatorState.operator) {
      const result = runCalculation(
        calculatorState.firstValue,
        inputValue,
        calculatorState.operator
      );

      calculatorState.displayValue = cleanNumber(result);
      calculatorState.firstValue = calculatorState.displayValue === "Error"
        ? null
        : Number.parseFloat(calculatorState.displayValue);
    }

    calculatorState.waitingForSecondValue = true;
    calculatorState.operator = nextOperator === "=" ? null : nextOperator;
    updateCalculatorUi();
  };

  grid.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) {
      return;
    }

    if (button.dataset.digit) {
      inputDigit(button.dataset.digit);
      return;
    }

    if (button.dataset.operator) {
      handleOperator(button.dataset.operator);
      return;
    }

    switch (button.dataset.action) {
      case "decimal":
        inputDecimal();
        break;
      case "clear":
        resetCalculator();
        break;
      case "percent":
        applyPercent();
        break;
      case "sign":
        toggleSign();
        break;
      default:
        break;
    }
  });

  window.addEventListener("keydown", (event) => {
    if (event.target.matches("input, textarea")) {
      return;
    }

    if (/^\d$/.test(event.key)) {
      inputDigit(event.key);
      return;
    }

    if (event.key === ".") {
      inputDecimal();
      return;
    }

    if (["+", "-", "*", "/"].includes(event.key)) {
      handleOperator(event.key);
      return;
    }

    if (event.key === "Enter" || event.key === "=") {
      event.preventDefault();
      handleOperator("=");
      return;
    }

    if (event.key === "Escape") {
      resetCalculator();
      return;
    }

    if (event.key === "Backspace" && !calculatorState.waitingForSecondValue) {
      calculatorState.displayValue = calculatorState.displayValue.length > 1
        ? calculatorState.displayValue.slice(0, -1)
        : "0";
      updateCalculatorUi();
    }
  });

  updateCalculatorUi();
}

function runCalculation(firstValue, secondValue, operator) {
  switch (operator) {
    case "+":
      return firstValue + secondValue;
    case "-":
      return firstValue - secondValue;
    case "*":
      return firstValue * secondValue;
    case "/":
      return secondValue === 0 ? Number.NaN : firstValue / secondValue;
    default:
      return secondValue;
  }
}

function cleanNumber(value) {
  if (!Number.isFinite(value)) {
    return "Error";
  }

  const rounded = Math.round((value + Number.EPSILON) * 1000000000) / 1000000000;
  return `${rounded}`;
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatStopwatch(milliseconds) {
  const totalCentiseconds = Math.floor(Math.max(0, milliseconds) / 10);
  const hours = Math.floor(totalCentiseconds / 360000);
  const minutes = Math.floor((totalCentiseconds % 360000) / 6000);
  const seconds = Math.floor((totalCentiseconds % 6000) / 100);
  const centiseconds = totalCentiseconds % 100;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function prettyOperator(operator) {
  return operator === "*" ? "x" : operator;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function clampNumber(value, minimum, maximum) {
  if (Number.isNaN(value)) {
    return minimum;
  }
  return Math.min(maximum, Math.max(minimum, value));
}

function createSessionId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readStoredSessions(kind) {
  try {
    const sessions = JSON.parse(window.localStorage.getItem(STORAGE_KEYS[kind]) || "[]");
    return Array.isArray(sessions) ? sessions : [];
  } catch (error) {
    return [];
  }
}

function addStoredSession(kind, session) {
  try {
    const sessions = [session, ...readStoredSessions(kind)].slice(0, HISTORY_LIMIT);
    window.localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(sessions));
    return true;
  } catch (error) {
    return false;
  }
}

function renderSessionList(kind, listElement, countElement) {
  const sessions = readStoredSessions(kind);
  countElement.textContent = `${String(sessions.length).padStart(2, "0")} logs`;

  if (!sessions.length) {
    listElement.innerHTML = `<li class="session-empty">No saved sessions yet.</li>`;
    return;
  }

  listElement.innerHTML = sessions
    .map((session) => {
      const note = session.note
        ? `<p class="session-note">${escapeHtml(session.note)}</p>`
        : "";
      const savedAt = formatSavedAt(session.savedAt);
      const title = kind === "timer"
        ? `${session.completed ? "Completed" : "Stopped"} timer`
        : formatStopwatch(session.elapsedMs);
      const detail = kind === "timer"
        ? `${formatCountdown(session.elapsedMs)} / ${formatCountdown(session.durationMs)}`
        : `${session.laps?.length || 0} laps`;

      return `
        <li class="session-row">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <span>${escapeHtml(savedAt)}</span>
          </div>
          <em>${escapeHtml(detail)}</em>
          ${note}
        </li>
      `;
    })
    .join("");
}

function formatSavedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Saved";
  }

  return date.toLocaleString("ja-JP", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeHtml(value) {
  return `${value}`.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}
