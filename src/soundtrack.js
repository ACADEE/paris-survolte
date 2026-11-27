export function createSoundtrack(frame, script) {
  let widget;
  let ready = false;
  let enabled = true;
  let hasPlayed = false;
  let playRequested = true;
  let retryTimer;
  let playableTracks = [];
  let remaining = [];
  let lastTrack = null;

  function playNextTrack() {
    if (!remaining.length) {
      remaining = [...playableTracks];
      for (let index = remaining.length - 1; index > 0; index--) {
        const pick = Math.floor(Math.random() * (index + 1));
        [remaining[index], remaining[pick]] = [remaining[pick], remaining[index]];
      }
      if (remaining.at(-1) === (lastTrack ?? 0)) {
        const end = remaining.length - 1;
        const pick = Math.floor(Math.random() * end);
        [remaining[pick], remaining[end]] = [remaining[end], remaining[pick]];
      }
    }
    lastTrack = remaining.pop();
    widget.skip(lastTrack);
    widget.play();
  }

  function applyPlayback() {
    if (!ready) return;
    if (!enabled) {
      widget.pause();
    } else if (playRequested) {
      playRequested = false;
      widget.play();
    }
  }

  function startShuffle() {
    if (enabled && hasPlayed && playableTracks.length > 1 && lastTrack === null) playNextTrack();
  }

  function rememberTracks(sounds) {
    if (!Array.isArray(sounds)) return;
    // SoundCloud returns placeholders for tracks whose playback data is still loading.
    playableTracks = sounds.flatMap((sound, index) =>
      sound?.duration > 0 && sound.playable !== false && sound.streamable !== false ? [index] : []);
    startShuffle();
  }

  function connect() {
    const Widget = window.SC?.Widget;
    if (!Widget || widget) return;
    widget = Widget(frame);
    function markReady() {
      if (ready) return;
      ready = true;
      widget.getSounds(rememberTracks);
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
        startShuffle();
      }
    });
    widget.bind(Widget.Events.FINISH, () => {
      if (enabled && playableTracks.length > 1) playNextTrack();
      widget.getSounds(rememberTracks);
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
