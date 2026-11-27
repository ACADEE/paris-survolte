export function createSoundtrack(frame, script) {
  let widget;
  let ready = false;
  let enabled = true;
  let hasPlayed = false;
  let playRequested = true;
  let retryTimer;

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
    function markReady() {
      if (ready) return;
      ready = true;
      applyPlayback();
    }
    widget.bind(Widget.Events.PLAY, () => {
      if (!enabled) widget.pause();
    });
    widget.bind(Widget.Events.PLAY_PROGRESS, ({ currentPosition }) => {
      if (enabled && currentPosition > 0) {
        hasPlayed = true;
        playRequested = false;
        clearTimeout(retryTimer);
      }
    });
    widget.bind(Widget.Events.READY, markReady);
    // The eager iframe can be ready before the widget API connects.
    widget.isPaused(markReady);
  }

  script.addEventListener('load', connect, { once: true });
  connect();

  return {
    retryAutoplay() {
      if (!enabled || hasPlayed) return;
      playRequested = true;
      applyPlayback();
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => {
        if (!enabled || hasPlayed) return;
        playRequested = true;
        applyPlayback();
      }, 900);
    },
    set(on) {
      enabled = on;
      clearTimeout(retryTimer);
      playRequested = on;
      applyPlayback();
    },
  };
}
