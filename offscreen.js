let currentAudio = null;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "OFFSCREEN_PLAY") {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    currentAudio = new Audio(msg.audioDataUrl);
    currentAudio.onended = () => {
      currentAudio = null;
      chrome.runtime.sendMessage({ type: "OFFSCREEN_ENDED" }).catch(() => {});
    };
    currentAudio.onerror = () => {
      currentAudio = null;
      chrome.runtime.sendMessage({ type: "OFFSCREEN_ENDED" }).catch(() => {});
    };
    currentAudio.play();
  } else if (msg.type === "OFFSCREEN_STOP") {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
  }
});
