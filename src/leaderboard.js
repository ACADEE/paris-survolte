import { formatScore, isScore, NAME_LIMIT, normalizeName, qualifies, rankScores } from './scores.js';

const endpoint = '/api/leaderboard';

async function readLeaderboard(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The shared leaderboard did not return JSON.');
  }
  const payload = await response.json();
  if (!Array.isArray(payload?.scores) || !payload.scores.every((entry) =>
    entry && typeof entry.id === 'string' && isScore(entry.time) && normalizeName(entry.name))) {
    throw new Error('Invalid shared leaderboard.');
  }
  return { scores: rankScores(payload.scores), saved: payload.saved };
}

export function createLeaderboard(replayButton) {
  const boards = document.querySelectorAll('[data-leaderboard]');
  const form = document.getElementById('score-form');
  const name = document.getElementById('score-name');
  const saveButton = form.querySelector('button');
  const message = document.getElementById('score-message');
  name.maxLength = NAME_LIMIT;
  let scores = [];
  let loading = true;
  let unavailable = false;
  let requestNumber = 0;
  let result = null;

  function render() {
    for (const board of boards) {
      const table = board.querySelector('table');
      table.hidden = unavailable || scores.length === 0;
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
      status.textContent = unavailable ? 'The shared leaderboard is temporarily unavailable.'
        : loading && !scores.length ? 'Loading shared scores…'
        : !scores.length ? 'No scores yet.' : '';
      status.hidden = !status.textContent;
    }
    form.hidden = !result || result.saved || result.rejected || loading || unavailable || !qualifies(result.time, scores);
    saveButton.disabled = Boolean(result?.saving);
  }

  function notice(text) {
    message.textContent = text;
    message.hidden = !text;
  }

  async function refresh() {
    const request = ++requestNumber;
    loading = true;
    render();
    try {
      const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(6500) });
      if (!response.ok) throw new Error('Unable to load shared high scores.');
      const snapshot = await readLeaderboard(response);
      if (request !== requestNumber) return;
      scores = snapshot.scores;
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
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok && response.status !== 409) throw new Error('Unable to save high score.');
      const saved = await readLeaderboard(response);
      if (saved.saved !== response.ok) throw new Error('Invalid shared leaderboard response.');
      if (result !== run) {
        void refresh();
        return;
      }
      scores = saved.scores;
      run.saved = saved.saved;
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
