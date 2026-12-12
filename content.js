let floatingBtn = null;
let readerBar = null;

function removeButton() {
  if (floatingBtn) {
    floatingBtn.remove();
    floatingBtn = null;
  }
}

document.addEventListener("mouseup", (e) => {
  if (floatingBtn && floatingBtn.contains(e.target)) return;
  if (readerBar && readerBar.contains(e.target)) return;

  setTimeout(() => {
    const selection = window.getSelection();
    const text = selection.toString().trim();

    if (!text) {
      removeButton();
      return;
    }

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    removeButton();
    floatingBtn = document.createElement("button");
    floatingBtn.textContent = "🔊 Read";
    Object.assign(floatingBtn.style, {
      position: "fixed",
      top: `${Math.max(8, rect.top - 36)}px`,
      left: `${Math.min(window.innerWidth - 90, rect.left)}px`,
      zIndex: "2147483647",
      padding: "5px 10px",
      background: "#111827",
      color: "#ffffff",
      border: "1px solid #374151",
      borderRadius: "6px",
      fontSize: "12px",
      fontFamily: "system-ui, sans-serif",
      cursor: "pointer",
      boxShadow: "0 4px 12px rgba(0,0,0,0.25)"
    });

    floatingBtn.addEventListener("click", () => {
      floatingBtn.textContent = "⏳...";
      chrome.runtime.sendMessage({ type: "SPEAK_TEXT", text }, (res) => {
        if (res && !res.ok) {
          alert(`Pocket TTS Error: ${res.error}`);
        }
        removeButton();
      });
    });

    document.body.appendChild(floatingBtn);
  }, 10);
});

document.addEventListener("mousedown", (e) => {
  if (floatingBtn && !floatingBtn.contains(e.target)) {
    removeButton();
  }
});

function updatePageReaderBar(state) {
  if (!state || state.status === "idle" || !state.text) {
    if (readerBar) {
      readerBar.remove();
      readerBar = null;
    }
    return;
  }

  if (!readerBar) {
    readerBar = document.createElement("div");
    Object.assign(readerBar.style, {
      position: "fixed",
      bottom: "16px",
      right: "16px",
      width: "300px",
      zIndex: "2147483647",
      background: "#0f172a",
      color: "#f8fafc",
      border: "1px solid #3b82f6",
      borderRadius: "8px",
      padding: "10px 12px",
      fontFamily: "system-ui, sans-serif",
      fontSize: "12px",
      boxShadow: "0 8px 24px rgba(0,0,0,0.35)"
    });
    document.body.appendChild(readerBar);
  }

  const label = state.status === "loading" ? "⏳ Generating..." : "🔊 Reading...";
  const snippet = state.text.length > 140 ? `${state.text.slice(0, 140)}…` : state.text;

  readerBar.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <strong style="color:#93c5fd;">${label}</strong>
      <button id="pocket-tts-stop-btn" style="background:#ef4444;color:#fff;border:none;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;">■ Stop</button>
    </div>
    <div style="color:#e2e8f0;line-height:1.4;max-height:60px;overflow-y:auto;"></div>
  `;
  readerBar.querySelector("div:last-child").textContent = snippet;
  readerBar.querySelector("#pocket-tts-stop-btn").addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "STOP_AUDIO" });
  });
}

chrome.storage.local.get(["playbackState"], ({ playbackState }) => {
  updatePageReaderBar(playbackState);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.playbackState) {
    updatePageReaderBar(changes.playbackState.newValue);
  }
});
