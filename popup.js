const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".panel");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    panels.forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});

const pgVoice = document.getElementById("pg-voice");
const defaultVoiceSelect = document.getElementById("default-voice");
const serverUrlInput = document.getElementById("server-url");
const voiceListDiv = document.getElementById("voice-list");
const pgStatus = document.getElementById("pg-status");
const pgAudio = document.getElementById("pg-audio");

const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const checkServerBtn = document.getElementById("check-server-btn");

const nowReadingEl = document.getElementById("now-reading");
const nrLabel = document.getElementById("nr-label");
const nrText = document.getElementById("nr-text");
const nrStop = document.getElementById("nr-stop");

function normalizeServerUrl(raw) {
  let url = (raw || "").trim();
  if (!url) return "http://localhost:8000";
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  return url.replace(/\/+$/, "");
}

async function checkServerStatus(urlOverride = null) {
  const { serverUrl = "http://localhost:8000" } = await chrome.storage.local.get(["serverUrl"]);
  const baseUrl = normalizeServerUrl(urlOverride || serverUrl);

  try {
    new URL(baseUrl);
  } catch {
    statusDot.className = "dot offline";
    statusText.textContent = "Invalid server URL";
    return;
  }

  statusDot.className = "dot checking";
  statusText.textContent = `Checking ${baseUrl}...`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    let res = await fetch(`${baseUrl}/health`, { method: "GET", signal: controller.signal });
    if (res.status === 404) {
      res = await fetch(`${baseUrl}/`, { method: "GET", signal: controller.signal });
    }
    clearTimeout(timeout);

    if (res.ok) {
      statusDot.className = "dot online";
      statusText.textContent = `Online (${baseUrl})`;
    } else {
      statusDot.className = "dot offline";
      statusText.textContent = `Error ${res.status} (${baseUrl})`;
    }
  } catch {
    clearTimeout(timeout);
    statusDot.className = "dot offline";
    statusText.textContent = `Offline (${baseUrl})`;
  }
}

checkServerBtn.addEventListener("click", () => checkServerStatus());

function renderPlaybackState(state) {
  if (!state || state.status === "idle" || !state.text) {
    nowReadingEl.classList.remove("active");
    nrText.textContent = "";
    return;
  }
  nowReadingEl.classList.add("active");
  nrLabel.textContent = state.status === "loading" ? "⏳ Generating audio..." : "🔊 Reading now";
  nrText.textContent = state.text;
}

nrStop.addEventListener("click", () => {
  pgAudio.pause();
  chrome.runtime.sendMessage({ type: "STOP_AUDIO" });
});

chrome.storage.local.get(["playbackState"], ({ playbackState }) => {
  renderPlaybackState(playbackState);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.playbackState) {
    renderPlaybackState(changes.playbackState.newValue);
  }
});

async function loadState() {
  const { voices = [], defaultVoice = "alba", serverUrl = "http://localhost:8000" } =
    await chrome.storage.local.get(["voices", "defaultVoice", "serverUrl"]);

  serverUrlInput.value = serverUrl;
  pgVoice.innerHTML = "";
  defaultVoiceSelect.innerHTML = "";
  voiceListDiv.innerHTML = "";

  voices.forEach((v) => {
    const opt1 = new Option(v.name, v.id);
    const opt2 = new Option(v.name, v.id);
    pgVoice.add(opt1);
    defaultVoiceSelect.add(opt2);

    if (v.type !== "builtin") {
      const row = document.createElement("div");
      row.className = "voice-item";
      row.innerHTML = `<span>${v.name}</span><button data-id="${v.id}">Remove</button>`;
      row.querySelector("button").addEventListener("click", () => removeVoice(v.id));
      voiceListDiv.appendChild(row);
    }
  });

  pgVoice.value = defaultVoice;
  defaultVoiceSelect.value = defaultVoice;
}

defaultVoiceSelect.addEventListener("change", () => {
  chrome.storage.local.set({ defaultVoice: defaultVoiceSelect.value });
});

serverUrlInput.addEventListener("change", () => {
  const newUrl = normalizeServerUrl(serverUrlInput.value);
  serverUrlInput.value = newUrl;
  chrome.storage.local.set({ serverUrl: newUrl }, () => checkServerStatus(newUrl));
});

document.getElementById("add-voice-btn").addEventListener("click", async () => {
  const name = document.getElementById("new-voice-name").value.trim();
  const urlVal = document.getElementById("new-voice-url").value.trim();
  const fileInput = document.getElementById("new-voice-file");

  if (!name) return alert("Please enter a voice name.");
  if (!urlVal && !fileInput.files.length) return alert("Provide a URL/path or upload a WAV file.");

  const { voices = [] } = await chrome.storage.local.get(["voices"]);
  const id = `custom_${Date.now()}`;

  if (fileInput.files.length) {
    const file = fileInput.files[0];
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
    voices.push({ id, name, type: "file", dataUrl });
  } else {
    voices.push({ id, name, type: "url", value: urlVal });
  }

  await chrome.storage.local.set({ voices });
  document.getElementById("new-voice-name").value = "";
  document.getElementById("new-voice-url").value = "";
  fileInput.value = "";
  loadState();
});

async function removeVoice(id) {
  const { voices = [], defaultVoice } = await chrome.storage.local.get(["voices", "defaultVoice"]);
  const updated = voices.filter((v) => v.id !== id);
  const nextDefault = defaultVoice === id ? "alba" : defaultVoice;
  await chrome.storage.local.set({ voices: updated, defaultVoice: nextDefault });
  loadState();
}

// Isolated Playground Generation
document.getElementById("pg-generate").addEventListener("click", async () => {
  const text = document.getElementById("pg-text").value.trim();
  if (!text) return;

  pgStatus.textContent = "Generating audio locally...";
  try {
    const { voices = [], serverUrl = "http://localhost:8000" } =
      await chrome.storage.local.get(["voices", "serverUrl"]);
    const voiceObj = voices.find((v) => v.id === pgVoice.value) || voices[0];

    const formData = new FormData();
    formData.append("text", text);
    if (voiceObj.type === "file" && voiceObj.dataUrl) {
      const blob = await (await fetch(voiceObj.dataUrl)).blob();
      formData.append("voice_wav", blob, `${voiceObj.name}.wav`);
    } else {
      formData.append("voice_url", voiceObj.value);
    }

    const res = await fetch(`${normalizeServerUrl(serverUrl)}/tts`, {
      method: "POST",
      body: formData
    });

    if (!res.ok) throw new Error(`Server returned ${res.status}`);

    const blob = await res.blob();
    const audioUrl = URL.createObjectURL(blob);
    pgAudio.src = audioUrl;
    pgAudio.style.display = "block";
    pgAudio.play();
    pgStatus.textContent = "Done.";
  } catch (err) {
    pgStatus.textContent = `Error: ${err.message}`;
  }
});

document.getElementById("pg-stop").addEventListener("click", () => {
  pgAudio.pause();
  chrome.runtime.sendMessage({ type: "STOP_AUDIO" });
  pgStatus.textContent = "Stopped.";
});

loadState();
checkServerStatus();
