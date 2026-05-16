const TOOL_ID = "summarize_notes";
const TOOL_METHOD = "summarize_notes";
const STORAGE_KEY = "mini-notes:notes";

const els = {
  noteInput: document.getElementById("note-input"),
  saveBtn: document.getElementById("save-btn"),
  summarizeBtn: document.getElementById("primary-btn"),
  status: document.getElementById("status"),
  notesList: document.getElementById("notes-list"),
  notesCount: document.getElementById("notes-count"),
  notesEmpty: document.getElementById("notes-empty"),
};

const state = {
  anna: null,
  notes: [],
  connected: false,
};

function setStatus(message) {
  if (!els.status) return;
  els.status.textContent = message;
}

function setBusy(isBusy) {
  if (els.saveBtn) els.saveBtn.disabled = isBusy;
  if (els.summarizeBtn) els.summarizeBtn.disabled = isBusy;
}

function formatTime(value) {
  try {
    return new Date(value).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function normalizeNotes(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index) => {
      if (!item || typeof item !== "object") return null;
      const text = typeof item.text === "string" ? item.text.trim() : "";
      if (!text) return null;
      return {
        id: item.id || `note-${index + 1}`,
        text,
        createdAt: item.createdAt || new Date().toISOString(),
      };
    })
    .filter(Boolean);
}

function renderNotes() {
  if (!els.notesList || !els.notesCount || !els.notesEmpty) return;

  els.notesCount.textContent = `${state.notes.length} notes`;
  els.notesEmpty.hidden = state.notes.length > 0;
  els.notesList.innerHTML = "";

  state.notes.forEach((note, index) => {
    const li = document.createElement("li");
    li.className = "note-card";
    li.innerHTML = `
      <div class="note-card__top">
        <span class="note-order">#${index + 1}</span>
        <span class="note-time">${formatTime(note.createdAt)}</span>
      </div>
      <p class="note-text"></p>
    `;
    const text = li.querySelector(".note-text");
    if (text) text.textContent = note.text;
    els.notesList.appendChild(li);
  });
}

async function persistNotes() {
  if (state.connected && state.anna) {
    await state.anna.storage.set({ key: STORAGE_KEY, value: state.notes });
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes));
}

async function loadNotes() {
  if (state.connected && state.anna) {
    try {
      const result = await state.anna.storage.get({ key: STORAGE_KEY });
      state.notes = normalizeNotes(result?.value);
      return;
    } catch (error) {
      console.warn("[mini-notes] storage.get failed:", error);
    }
  }

  try {
    state.notes = normalizeNotes(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]"),
    );
  } catch {
    state.notes = [];
  }
}

async function connectAnna() {
  try {
    if (typeof AnnaAppRuntime === "undefined") {
      throw new Error("AnnaAppRuntime SDK not loaded");
    }
    state.anna = await AnnaAppRuntime.connect();
    state.connected = true;
    await state.anna.window.set_title({ title: "Mini Notes" });
    setStatus("Anna runtime 已连接，等待总结。");
  } catch (error) {
    state.anna = null;
    state.connected = false;
    setStatus("Standalone preview（未连接 Anna runtime）。可先本地保存笔记。");
  }
}

async function saveNote() {
  if (!els.noteInput) return;
  const text = els.noteInput.value.trim();
  if (!text) {
    setStatus("请输入一条笔记内容后再保存。");
    els.noteInput.focus();
    return;
  }

  state.notes.push({
    id: `note-${Date.now()}`,
    text,
    createdAt: new Date().toISOString(),
  });

  await persistNotes();
  renderNotes();
  els.noteInput.value = "";
  els.noteInput.focus();
  setStatus(`已保存 ${state.notes.length} 条笔记。`);
}

async function summarizeNotes() {
  if (!state.notes.length) {
    setStatus("暂无笔记可总结，请先保存至少一条。");
    return;
  }

  if (!state.connected || !state.anna) {
    setStatus("当前未连接 Anna runtime，无法调用本地 Executa。请使用 anna-app dev 运行。");
    return;
  }

  setStatus("正在通过 Anna tools.invoke 调用本地 Executa…");
  const payload = {
    notes: state.notes.map((note) => note.text),
  };

  const result = await state.anna.tools.invoke({
    tool_id: TOOL_ID,
    method: TOOL_METHOD,
    args: payload,
  });

  const summary =
    typeof result?.summary === "string"
      ? result.summary
      : typeof result?.data?.summary === "string"
        ? result.data.summary
        : JSON.stringify(result, null, 2);

  setStatus(summary);
}

function bindEvents() {
  els.saveBtn?.addEventListener("click", async () => {
    setBusy(true);
    try {
      await saveNote();
    } catch (error) {
      setStatus(`保存失败：${error?.message || error}`);
    } finally {
      setBusy(false);
    }
  });

  els.summarizeBtn?.addEventListener("click", async () => {
    setBusy(true);
    try {
      await summarizeNotes();
    } catch (error) {
      setStatus(`总结失败：${error?.message || error}`);
    } finally {
      setBusy(false);
    }
  });

  els.noteInput?.addEventListener("keydown", async (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      setBusy(true);
      try {
        await saveNote();
      } catch (error) {
        setStatus(`保存失败：${error?.message || error}`);
      } finally {
        setBusy(false);
      }
    }
  });
}

async function main() {
  bindEvents();
  await connectAnna();
  await loadNotes();
  renderNotes();
}

main();
