import { formatScore, isScore, NAME_LIMIT, normalizeName, qualifies, rankScores } from './scores.js';

const endpoint = '/api/leaderboard';
const storageKey = 'paris-overdrive-local-scores-v1';

export function createLeaderboard(replayButton) {
  const boards = document.querySelectorAll('[data-leaderboard]');
  const form = document.getElementById('score-form');
  const name = document.getElementById('score-name');
  const saveButton = form.querySelector('button');
  const message = document.getElementById('score-message');
  name.maxLength = NAME_LIMIT;
  let local = location.protocol === 'file:';
  let localScores = [];
  let storageWritable = true;
  let scores = [];
  let loading = true;
  let unavailable = false;
  let requestNumber = 0;
  let result = null;

  function readLocal() {
    if (!storageWritable) return localScores;
    try {
      const value = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(value)) {
        localScores = rankScores(value.filter((item) => item && isScore(item.time) && normalizeName(item.name)));
      }
    } catch { /* Keep the current tab's scores. */ }
    return localScores;
  }

  function saveLocal(entry) {
    const current = readLocal();
    if (!qualifies(entry.time, current)) return { scores: current, saved: false };
    localScores = rankScores([...current, entry]);
    try {
      localStorage.setItem(storageKey, JSON.stringify(localScores));
    } catch {
      storageWritable = false;
    }
    return { scores: localScores, saved: true };
  }

  function render() {
    for (const board of boards) {
      const table = board.querySelector('table');
      table.hidden = scores.length === 0;
      table.tBodies[0].replaceChildren(...scores.map((entry, index) => {
        const row = document.createElement('tr');
        row.classList.toggle('own-score', Boolean(result?.saved && entry.id === result.id));
        row.insertCell().textContent = index + 1;
        const driver = row.insertCell();
        driver.dir = 'auto';
        driver.textContent = entry.name;
        row.insertCell().textContent = formatScore(entry.time);
        return row;
      }));
      const status = board.querySelector('.score-status');
      status.textContent = unavailable ? 'Scores temporarily unavailable.'
        : loading && !scores.length ? 'Loading scores…'
        : !scores.length ? 'No scores yet.' : '';
      status.hidden = !status.textContent;
      board.querySelector('.score-scope').hidden = !local;
    }
    form.hidden = !result || result.saved || result.rejected || loading || unavailable || !qualifies(result.time, scores);
    saveButton.disabled = Boolean(result?.saving);
  }

  function notice(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  async function readScores() {
    if (local) return readLocal();
    const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(6500) });
    if (response.status === 404 || (response.ok && !response.headers.get('content-type')?.includes('application/json'))) {
      local = true;
      return readLocal();
    }
    if (!response.ok) throw new Error('Unable to load high scores.');
    return rankScores((await response.json()).scores);
  }

  async function refresh() {
    const request = ++requestNumber;
    loading = true;
    render();
    try {
      const next = await readScores();
      if (request !== requestNumber) return;
      scores = next;
      unavailable = false;
    } catch {
      if (request !== requestNumber) return;
      unavailable = true;
    }
    loading = false;
    render();
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!result || result.saving || form.hidden) return;
    const normalized = normalizeName(name.value);
    if (!normalized) {
      notice('Enter a name using up to 24 letters, numbers, spaces or basic punctuation.');
      name.focus();
      return;
    }
    const run = result;
    run.saving = true;
    const entry = { id: run.id, name: normalized, time: run.time };
    notice('Saving score…');
    render();
    try {
      let saved;
      if (local) {
        saved = saveLocal(entry);
      } else {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok && response.status !== 409) throw new Error('Unable to save high score.');
        saved = await response.json();
      }
      if (result !== run) {
        void refresh();
        return;
      }
      scores = rankScores(saved.scores);
      run.saved = saved.saved === true;
      run.rejected = !run.saved;
      notice(run.saved ? 'Score saved.' : 'The top 5 changed. Beat the new cutoff to qualify.');
      if (form.contains(document.activeElement) || document.activeElement === document.body) replayButton.focus();
    } catch {
      if (result === run) notice('Score could not be saved. Try again.');
    } finally {
      run.saving = false;
      render();
    }
  });

  return {
    refresh,
    showResult(time) {
      const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, '0')).join('');
      result = { id, time };
      form.reset();
      notice('');
      void refresh();
    },
    clearResult() {
      result = null;
      notice('');
      render();
    },
  };
}
