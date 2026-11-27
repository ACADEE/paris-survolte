export function createSoundtrack(frame, script) {
  let widget;
  let ready = false;
  let enabled = true;
  let hasPlayed = false;
  let playRequested = true;

  function applyPlayback() {
    if (!ready) return;
    if (!enabled) {
      widget.pause();
    } else if (playRequested) {
      playRequested = false;
      widget.play();
    }
  }

  function connect() {
    const Widget = window.SC?.Widget;
    if (!Widget || widget) return;
    widget = Widget(frame);
    widget.bind(Widget.Events.READY, () => {
      ready = true;
      applyPlayback();
    });
    widget.bind(Widget.Events.PLAY, () => {
      if (enabled) {
        hasPlayed = true;
        playRequested = false;
      } else {
        widget.pause();
      }
    });
  }

  script.addEventListener('load', connect, { once: true });
  connect();

  return {
    retryAutoplay() {
      if (!enabled || hasPlayed) return;
      playRequested = true;
      applyPlayback();
    },
    set(on) {
      enabled = on;
      playRequested = on;
      applyPlayback();
    },
  };
}
