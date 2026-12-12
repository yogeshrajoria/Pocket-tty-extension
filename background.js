const DEFAULT_VOICES = [
  { id: "alba", name: "Alba (Default)", type: "builtin", value: "alba" },
  { id: "marius", name: "Marius", type: "builtin", value: "marius" },
  { id: "javert", name: "Javert", type: "builtin", value: "javert" },
  { id: "jean", name: "Jean", type: "builtin", value: "jean" },
  { id: "fantine", name: "Fantine", type: "builtin", value: "fantine" },
  { id: "cosette", name: "Cosette", type: "builtin", value: "cosette" },
  { id: "eponine", name: "Eponine", type: "builtin", value: "eponine" },
  { id: "azelma", name: "Azelma", type: "builtin", value: "azelma" }
];

let activeAbortController = null;

function normalizeServerUrl(raw) {
  let url = (raw || "").trim();
  if (!url) return "http://localhost:8000";
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  return url.replace(/\/+$/, "");
}

async function setPlaybackState(status, text = "") {
  await chrome.storage.local.set({
    playbackState: { status, text, updatedAt: Date.now() }
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.create({
    id: "pocket-tts-read",
    title: "Read with Pocket TTS",
    contexts: ["selection"]
  });

  const data = await chrome.storage.local.get(["voices", "defaultVoice", "serverUrl"]);
  if (!data.voices) {
    await chrome.storage.local.set({
      voices: DEFAULT_VOICES,
      defaultVoice: "alba",
      serverUrl: "http://localhost:8000"
    });
  }
  await setPlaybackState("idle", "");
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "pocket-tts-read" && info.selectionText) {
    synthesizeAndPlay(info.selectionText);
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "SPEAK_TEXT") {
    synthesizeAndPlay(msg.text, msg.voiceId)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
  if (msg.type === "STOP_AUDIO") {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    chrome.runtime.sendMessage({ type: "OFFSCREEN_STOP" }).catch(() => {});
    setPlaybackState("idle", "");
    sendResponse({ ok: true });
  }
  if (msg.type === "OFFSCREEN_ENDED") {
    setPlaybackState("idle", "");
  }
});

async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });
  if (existing.length > 0) return;

  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["AUDIO_PLAYBACK"],
    justification: "Play local Pocket TTS audio in the background."
  });
}

async function synthesizeAndPlay(text, overrideVoiceId = null) {
  if (activeAbortController) activeAbortController.abort();
  activeAbortController = new AbortController();

  await setPlaybackState("loading", text);

  try {
    const { voices = DEFAULT_VOICES, defaultVoice = "alba", serverUrl = "http://localhost:8000" } =
      await chrome.storage.local.get(["voices", "defaultVoice", "serverUrl"]);

    const selectedId = overrideVoiceId || defaultVoice;
    const voiceObj = voices.find((v) => v.id === selectedId) || voices[0];

    const formData = new FormData();
    formData.append("text", text);

    if (voiceObj.type === "file" && voiceObj.dataUrl) {
      const res = await fetch(voiceObj.dataUrl);
      const blob = await res.blob();
      formData.append("voice_wav", blob, `${voiceObj.name}.wav`);
    } else {
      formData.append("voice_url", voiceObj.value);
    }

    const response = await fetch(`${normalizeServerUrl(serverUrl)}/tts`, {
      method: "POST",
      body: formData,
      signal: activeAbortController.signal
    });

    if (!response.ok) {
      throw new Error(`Pocket TTS server error (${response.status}).`);
    }

    const audioBlob = await response.blob();
    const reader = new FileReader();
    const base64Audio = await new Promise((resolve) => {
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(audioBlob);
    });

    await ensureOffscreenDocument();
    await setPlaybackState("playing", text);
    chrome.runtime.sendMessage({ type: "OFFSCREEN_PLAY", audioDataUrl: base64Audio });
  } catch (err) {
    await setPlaybackState("idle", "");
    if (err.name !== "AbortError") throw err;
  } finally {
    activeAbortController = null;
  }
}
