let currentAudio = null;

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "OFFSCREEN_PLAY") {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
    currentAudio = new Audio(msg.audioDataUrl);
    currentAudio.play();
  } else if (msg.type === "OFFSCREEN_STOP") {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
  }
});
