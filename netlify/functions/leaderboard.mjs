import { getStore } from '@netlify/blobs';
import { isScore, normalizeName, qualifies, rankScores } from '../../src/scores.js';

const key = 'top-five';
const respond = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export const config = { path: '/api/leaderboard' };

export function createLeaderboardHandler(openStore) {
  return async (request) => {
    if (request.method !== 'GET' && request.method !== 'POST') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, POST' } });
    }

    let entry;
    if (request.method === 'POST') {
      try {
        const body = await request.text();
        if (body.length > 1024) return respond({ error: 'Score submission is too large.' }, 413);
        const { id, name, time } = JSON.parse(body);
        const normalized = normalizeName(name);
        if (!normalized || !isScore(time) || typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) {
          return respond({ error: 'Invalid name or time.' }, 400);
        }
        entry = { id, name: normalized, time };
      } catch {
        return respond({ error: 'Invalid score submission.' }, 400);
      }
    }

    try {
      const store = openStore();
      for (let attempt = 0; attempt < 6; attempt++) {
        const snapshot = await store.getWithMetadata(key, { type: 'json' });
        const scores = rankScores(snapshot?.data ?? []);
        if (!entry) return respond({ scores });
        if (scores.some(({ id }) => id === entry.id)) return respond({ scores, saved: true });
        if (!qualifies(entry.time, scores)) return respond({ scores, saved: false }, 409);

        const next = rankScores([...scores, entry]);
        const guard = snapshot ? { onlyIfMatch: snapshot.etag } : { onlyIfNew: true };
        if ((await store.setJSON(key, next, guard)).modified) return respond({ scores: next, saved: true });
      }
      return respond({ error: 'The leaderboard is busy. Try saving again.' }, 503);
    } catch (error) {
      console.error('Leaderboard storage error', error);
      return respond({ error: 'The leaderboard is temporarily unavailable.' }, 503);
    }
  };
}

export default createLeaderboardHandler(() => getStore({ name: 'paris-overdrive-scores', consistency: 'strong' }));
