let floatingBtn = null;

function removeButton() {
  if (floatingBtn) {
    floatingBtn.remove();
    floatingBtn = null;
  }
}

document.addEventListener("mouseup", (e) => {
  if (floatingBtn && floatingBtn.contains(e.target)) return;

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
