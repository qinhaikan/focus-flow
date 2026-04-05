const STORAGE_KEY = "focus-flow-dashboard-v1";

const defaultState = {
  settings: {
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
  },
  tasks: [
    {
      id: crypto.randomUUID(),
      title: "完成產品首頁線框",
      priority: "high",
      category: "work",
      date: getDateKey(new Date()),
      estimate: 90,
      note: "先把手機版資訊排序排好。",
      completed: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      title: "整理會議紀錄",
      priority: "medium",
      category: "study",
      date: getDateKey(new Date(Date.now() + 86400000)),
      estimate: 30,
      note: "補上待確認事項。",
      completed: false,
      createdAt: new Date().toISOString(),
    },
  ],
  sessions: [
    {
      id: crypto.randomUUID(),
      taskId: null,
      taskTitle: "完成產品首頁線框",
      mode: "focus",
      minutes: 25,
      loggedAt: new Date().toISOString(),
    },
  ],
};

const modeLabels = {
  focus: "專注模式",
  shortBreak: "短休息",
  longBreak: "長休息",
};

const priorityLabels = {
  high: "高優先",
  medium: "中優先",
  low: "低優先",
};

const categoryLabels = {
  work: "工作",
  home: "居家",
  event: "活動",
  study: "學習",
  other: "其他",
};

const form = document.querySelector("#task-form");
const taskList = document.querySelector("#task-list");
const taskCountLabel = document.querySelector("#task-count-label");
const taskFilter = document.querySelector("#task-filter");
const statsGrid = document.querySelector("#stats-grid");
const sessionList = document.querySelector("#session-list");
const emptyCardTemplate = document.querySelector("#empty-card-template");
const modeChips = document.querySelector("#mode-chips");
const timerDisplay = document.querySelector("#timer-display");
const timerModeLabel = document.querySelector("#timer-mode-label");
const timerTaskLabel = document.querySelector("#timer-task-label");
const startPauseBtn = document.querySelector("#start-pause-btn");
const resetBtn = document.querySelector("#reset-btn");
const logSessionBtn = document.querySelector("#log-session-btn");
const focusMinutesInput = document.querySelector("#focus-minutes");
const shortBreakMinutesInput = document.querySelector("#short-break-minutes");
const longBreakMinutesInput = document.querySelector("#long-break-minutes");
const todayLabel = document.querySelector("#today-label");
const todayFocusTotal = document.querySelector("#today-focus-total");
const calendarTitle = document.querySelector("#calendar-title");
const calendarGrid = document.querySelector("#calendar-grid");
const agendaTitle = document.querySelector("#agenda-title");
const agendaCount = document.querySelector("#agenda-count");
const agendaList = document.querySelector("#agenda-list");
const prevMonthBtn = document.querySelector("#prev-month-btn");
const nextMonthBtn = document.querySelector("#next-month-btn");

let state = loadState();
let selectedTaskId = state.tasks.find((task) => !task.completed)?.id || null;
let currentMode = "focus";
let remainingSeconds = state.settings.focus * 60;
let timerId = null;
let calendarCursor = new Date();
let selectedDate = getDateKey(new Date());

function getDateKey(date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
    return structuredClone(defaultState);
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      settings: {
        ...defaultState.settings,
        ...parsed.settings,
      },
      tasks: Array.isArray(parsed.tasks)
        ? parsed.tasks.map((task) => ({
            category: "other",
            ...task,
          }))
        : defaultState.tasks,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : defaultState.sessions,
    };
  } catch (error) {
    console.error("資料讀取失敗，改用預設值。", error);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultState));
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getDurationByMode(mode) {
  return state.settings[mode] * 60;
}

function getSelectedTask() {
  return state.tasks.find((task) => task.id === selectedTaskId) || null;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatMinutes(minutes) {
  return `${minutes} 分鐘`;
}

function formatDateLabel(dateKey) {
  const date = new Date(`${dateKey}T00:00:00`);
  return new Intl.DateTimeFormat("zh-TW", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
}

function isToday(dateKey) {
  return dateKey === getDateKey(new Date());
}

function getFilteredTasks() {
  const filter = taskFilter.value;
  return [...state.tasks]
    .sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      if (a.completed !== b.completed) {
        return Number(a.completed) - Number(b.completed);
      }
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      return a.date.localeCompare(b.date);
    })
    .filter((task) => {
      if (filter === "today") return task.date === getDateKey(new Date());
      if (filter === "open") return !task.completed;
      if (filter === "done") return task.completed;
      return true;
    });
}

function createEmptyCard(message, hint) {
  const fragment = emptyCardTemplate.content.cloneNode(true);
  fragment.querySelector("p").textContent = message;
  fragment.querySelector("span").textContent = hint;
  return fragment;
}

function renderTimer() {
  timerDisplay.textContent = formatTime(remainingSeconds);
  timerModeLabel.textContent = modeLabels[currentMode];
  const task = getSelectedTask();
  timerTaskLabel.textContent = task ? `目前任務：${task.title}` : "目前未選擇任務";
  startPauseBtn.textContent = timerId ? "暫停" : "開始";

  [...modeChips.querySelectorAll(".mode-chip")].forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.mode === currentMode);
  });
}

function renderStats() {
  const todayKey = getDateKey(new Date());
  const todaySessions = state.sessions.filter((session) => getDateKey(new Date(session.loggedAt)) === todayKey);
  const focusMinutes = todaySessions
    .filter((session) => session.mode === "focus")
    .reduce((sum, session) => sum + session.minutes, 0);
  const completedTasks = state.tasks.filter((task) => task.completed).length;
  const highPriorityOpen = state.tasks.filter((task) => task.priority === "high" && !task.completed).length;
  const scheduledToday = state.tasks.filter((task) => task.date === todayKey).length;

  todayFocusTotal.textContent = formatMinutes(focusMinutes);

  const stats = [
    { label: "今天專注", value: formatMinutes(focusMinutes), hint: "已記錄的專注總時長" },
    { label: "今日安排", value: `${scheduledToday} 件`, hint: "排在今天的任務" },
    { label: "高優先未完成", value: `${highPriorityOpen} 件`, hint: "先處理最重要的事" },
    { label: "完成任務", value: `${completedTasks} 件`, hint: "所有已完成待辦數" },
  ];

  statsGrid.innerHTML = stats
    .map(
      (stat) => `
        <article class="stat-card">
          <p>${stat.label}</p>
          <strong>${stat.value}</strong>
          <small>${stat.hint}</small>
        </article>
      `
    )
    .join("");
}

function renderTasks() {
  const tasks = getFilteredTasks();
  taskCountLabel.textContent = `${state.tasks.length} 件待辦`;

  if (!tasks.length) {
    taskList.innerHTML = "";
    taskList.appendChild(createEmptyCard("目前沒有符合條件的待辦", "可以新增一件今天最重要的事情。"));
    return;
  }

  taskList.innerHTML = tasks
    .map((task) => {
      const scheduledLabel = isToday(task.date) ? "今天" : formatDateLabel(task.date);
      const selectedClass = task.id === selectedTaskId ? " selected" : "";
      const completeClass = task.completed ? " completed" : "";
      return `
        <article class="task-card priority-${task.priority} category-${task.category}${selectedClass}${completeClass}">
          <div class="task-topline">
            <span class="priority-pill">${priorityLabels[task.priority]}</span>
            <span class="category-pill">${categoryLabels[task.category] || categoryLabels.other}</span>
            <span class="task-date">${scheduledLabel}</span>
          </div>
          <h3>${task.title}</h3>
          <p>${task.note || "沒有備註"}</p>
          <div class="task-meta">
            <span>預估 ${task.estimate ? `${task.estimate} 分鐘` : "未填寫"}</span>
            <span>${task.completed ? "已完成" : "進行中"}</span>
          </div>
          <div class="task-actions">
            <button class="ghost-btn" type="button" data-action="select-task" data-id="${task.id}">
              ${task.id === selectedTaskId ? "已選擇" : "設為目前任務"}
            </button>
            <button class="ghost-btn" type="button" data-action="toggle-task" data-id="${task.id}">
              ${task.completed ? "標示未完成" : "完成"}
            </button>
            <button class="danger-btn" type="button" data-action="delete-task" data-id="${task.id}">刪除</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderSessions() {
  const sessions = [...state.sessions].sort((a, b) => new Date(b.loggedAt) - new Date(a.loggedAt)).slice(0, 8);

  if (!sessions.length) {
    sessionList.innerHTML = "";
    sessionList.appendChild(createEmptyCard("還沒有任何時長紀錄", "開始一次番茄鐘，或手動記錄一段專注時間。"));
    return;
  }

  sessionList.innerHTML = sessions
    .map((session) => `
      <article class="session-card">
        <div>
          <p>${session.taskTitle || "未綁定任務"}</p>
          <strong>${formatMinutes(session.minutes)}</strong>
        </div>
        <div class="session-meta">
          <span>${modeLabels[session.mode]}</span>
          <span>${new Intl.DateTimeFormat("zh-TW", {
            month: "numeric",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(session.loggedAt))}</span>
        </div>
      </article>
    `)
    .join("");
}

function renderCalendar() {
  const year = calendarCursor.getFullYear();
  const month = calendarCursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingDays = firstDay;
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  calendarTitle.textContent = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "long",
  }).format(new Date(year, month, 1));

  const taskCountByDay = state.tasks.reduce((map, task) => {
    if (!map[task.date]) {
      map[task.date] = [];
    }
    map[task.date].push(task.category || "other");
    return map;
  }, {});

  calendarGrid.innerHTML = "";

  for (let cell = 0; cell < totalCells; cell += 1) {
    const dayNumber = cell - leadingDays + 1;
    const inMonth = dayNumber > 0 && dayNumber <= daysInMonth;
    const cellDate = new Date(year, month, dayNumber);
    const dateKey = inMonth ? getDateKey(cellDate) : "";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.disabled = !inMonth;

    if (inMonth) {
      if (dateKey === selectedDate) button.classList.add("selected");
      if (isToday(dateKey)) button.classList.add("today");
      const categories = taskCountByDay[dateKey] || [];
      if (categories.length) button.classList.add("busy");
      const dominantCategory = categories[0] || "";
      if (dominantCategory) button.classList.add(`calendar-${dominantCategory}`);
      button.dataset.date = dateKey;
      button.innerHTML = `
        <span>${dayNumber}</span>
        <small>${categories.length || ""}</small>
      `;
    } else {
      button.classList.add("muted");
      button.innerHTML = "<span></span>";
    }

    calendarGrid.appendChild(button);
  }

  renderAgenda();
}

function renderAgenda() {
  const items = state.tasks
    .filter((task) => task.date === selectedDate)
    .sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

  agendaTitle.textContent = `${formatDateLabel(selectedDate)} 的安排`;
  agendaCount.textContent = `${items.length} 件`;

  if (!items.length) {
    agendaList.innerHTML = "";
    agendaList.appendChild(createEmptyCard("這一天沒有排程", "可以在待辦區新增日期，就會同步出現在這裡。"));
    return;
  }

  agendaList.innerHTML = items
    .map((task) => `
      <article class="agenda-card priority-${task.priority} category-${task.category}">
        <div>
          <strong>${task.title}</strong>
          <p>${categoryLabels[task.category] || categoryLabels.other} ・ ${priorityLabels[task.priority]}${task.estimate ? ` ・ ${task.estimate} 分鐘` : ""}</p>
        </div>
        <span>${task.completed ? "已完成" : "未完成"}</span>
      </article>
    `)
    .join("");
}

function render() {
  todayLabel.textContent = new Intl.DateTimeFormat("zh-TW", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date());
  focusMinutesInput.value = state.settings.focus;
  shortBreakMinutesInput.value = state.settings.shortBreak;
  longBreakMinutesInput.value = state.settings.longBreak;

  renderTimer();
  renderStats();
  renderTasks();
  renderSessions();
  renderCalendar();
}

function switchMode(mode) {
  currentMode = mode;
  remainingSeconds = getDurationByMode(mode);
  stopTimer();
  renderTimer();
}

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function addSession(minutes = state.settings[currentMode]) {
  const task = getSelectedTask();
  state.sessions.unshift({
    id: crypto.randomUUID(),
    taskId: task?.id || null,
    taskTitle: task?.title || "未綁定任務",
    mode: currentMode,
    minutes,
    loggedAt: new Date().toISOString(),
  });
  saveState();
  renderStats();
  renderSessions();
}

function completeTimer() {
  stopTimer();
  addSession(state.settings[currentMode]);
  alert(`${modeLabels[currentMode]}已完成，已幫你記錄時長。`);
  remainingSeconds = getDurationByMode(currentMode);
  renderTimer();
}

function startTimer() {
  if (timerId) {
    stopTimer();
    renderTimer();
    return;
  }

  timerId = window.setInterval(() => {
    remainingSeconds -= 1;
    if (remainingSeconds <= 0) {
      remainingSeconds = 0;
      renderTimer();
      completeTimer();
      return;
    }
    renderTimer();
  }, 1000);

  renderTimer();
}

function syncSettings() {
  state.settings.focus = Number(focusMinutesInput.value) || 25;
  state.settings.shortBreak = Number(shortBreakMinutesInput.value) || 5;
  state.settings.longBreak = Number(longBreakMinutesInput.value) || 15;
  saveState();
  remainingSeconds = getDurationByMode(currentMode);
  renderTimer();
  renderStats();
}

modeChips.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button?.dataset.mode) return;
  switchMode(button.dataset.mode);
});

startPauseBtn.addEventListener("click", startTimer);

resetBtn.addEventListener("click", () => {
  stopTimer();
  remainingSeconds = getDurationByMode(currentMode);
  renderTimer();
});

logSessionBtn.addEventListener("click", () => {
  addSession(state.settings[currentMode]);
  remainingSeconds = getDurationByMode(currentMode);
  renderTimer();
});

[focusMinutesInput, shortBreakMinutesInput, longBreakMinutesInput].forEach((input) => {
  input.addEventListener("change", syncSettings);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(form);
  const task = {
    id: crypto.randomUUID(),
    title: String(formData.get("title")).trim(),
    priority: String(formData.get("priority")),
    category: String(formData.get("category") || "other"),
    date: String(formData.get("date")),
    estimate: Number(formData.get("estimate")) || 0,
    note: String(formData.get("note")).trim(),
    completed: false,
    createdAt: new Date().toISOString(),
  };

  state.tasks.unshift(task);
  selectedTaskId = task.id;
  saveState();
  form.reset();
  document.querySelector("#task-date").value = selectedDate;
  render();
});

taskFilter.addEventListener("change", renderTasks);

taskList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { action, id } = button.dataset;
  if (!id) return;

  if (action === "select-task") {
    selectedTaskId = id;
  }

  if (action === "toggle-task") {
    state.tasks = state.tasks.map((task) =>
      task.id === id ? { ...task, completed: !task.completed } : task
    );
  }

  if (action === "delete-task") {
    state.tasks = state.tasks.filter((task) => task.id !== id);
    if (selectedTaskId === id) {
      selectedTaskId = state.tasks.find((task) => !task.completed)?.id || null;
    }
  }

  saveState();
  render();
});

calendarGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".calendar-day");
  if (!button?.dataset.date) return;
  selectedDate = button.dataset.date;
  document.querySelector("#task-date").value = selectedDate;
  renderCalendar();
});

prevMonthBtn.addEventListener("click", () => {
  calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() - 1, 1);
  renderCalendar();
});

nextMonthBtn.addEventListener("click", () => {
  calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 1);
  renderCalendar();
});

document.querySelector("#task-date").value = selectedDate;
render();
