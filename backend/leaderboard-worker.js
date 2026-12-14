// ============================================================
// Cloudflare Worker — Dead Floors Global Leaderboard API (v2)
// ============================================================
// Hem "En Hızlı Bitirenler" (GET/POST /) hem de
// "En Yüksek Kata Çıkanlar & Skorlar" (GET/POST /scores) destekler!

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-DeadFloors-Api',
    'X-DeadFloors-Api': 'v2',
    'Content-Type': 'application/json; charset=utf-8'
};

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: CORS_HEADERS });
        }

        const url = new URL(request.url);
        const isScoresBoard = url.pathname.endsWith('/scores') || url.searchParams.get('board') === 'scores';
        const key = isScoresBoard ? 'scores_v1' : 'fastest_v1';

        if (request.method === 'GET') {
            const raw = await env.DEAD_FLOORS_KV.get(key);
            const list = raw ? JSON.parse(raw) : [];
            return new Response(JSON.stringify(list), { headers: CORS_HEADERS });
        }

        if (request.method === 'POST') {
            let body;
            try { body = await request.json(); } catch {
                return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers: CORS_HEADERS });
            }

            const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 22);
            const durationMs = Math.max(0, Math.round(Number(body.durationMs) || 0));
            const score = Math.max(0, Math.round(Number(body.score) || 0));
            const floor = Math.max(1, Math.round(Number(body.floor) || 1));
            const kills = Math.max(0, Math.round(Number(body.kills) || 0));

            if (!name) {
                return new Response(JSON.stringify({ error: 'Invalid name' }), { status: 400, headers: CORS_HEADERS });
            }

            if (isScoresBoard) {
                if (score <= 0 && floor <= 1) {
                    return new Response(JSON.stringify({ ok: true, skipped: true }), { headers: CORS_HEADERS });
                }
                const raw = await env.DEAD_FLOORS_KV.get(key);
                const list = raw ? JSON.parse(raw) : [];
                list.push({
                    name,
                    score,
                    floor,
                    kills,
                    durationMs,
                    date: new Date().toLocaleDateString('tr-TR')
                });
                list.sort((a, b) => (b.floor - a.floor) || (b.score - a.score));
                if (list.length > 25) list.length = 25;
                await env.DEAD_FLOORS_KV.put(key, JSON.stringify(list));
                return new Response(JSON.stringify({ ok: true, top: list.slice(0, 15) }), { headers: CORS_HEADERS });
            }

            // En Hızlı Bitirenler (100. kat zaferi — en az 10 sn anti-cheat)
            if (durationMs < 10000 || durationMs > 86400000) {
                return new Response(JSON.stringify({ error: 'Invalid duration' }), { status: 400, headers: CORS_HEADERS });
            }

            const raw = await env.DEAD_FLOORS_KV.get(key);
            const list = raw ? JSON.parse(raw) : [];
            list.push({
                name,
                durationMs,
                score,
                kills,
                date: new Date().toLocaleDateString('tr-TR')
            });
            list.sort((a, b) => a.durationMs - b.durationMs);
            if (list.length > 25) list.length = 25;

            await env.DEAD_FLOORS_KV.put(key, JSON.stringify(list));
            return new Response(JSON.stringify({ ok: true, top: list.slice(0, 15) }), { headers: CORS_HEADERS });
        }

        return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: CORS_HEADERS });
    }
};
