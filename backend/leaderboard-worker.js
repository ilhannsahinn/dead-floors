// ============================================================
// Cloudflare Worker — Dead Floors Global Fastest Finishers API
// ============================================================
// Kurulum (ücretsiz):
// 1. Cloudflare Dashboard -> Workers & Pages -> Create Worker
// 2. KV Namespace oluştur: DEAD_FLOORS_KV (Worker Settings -> Variables -> KV Bindings)
// 3. Bu kodu yapıştır ve Deploy et.
// 4. Worker URL'ini src/leaderboard-config.js -> DEAD_FLOORS_LEADERBOARD_API alanına yaz.

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8'
};

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: CORS_HEADERS });
        }

        const key = 'fastest_v1';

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

            const name = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
            const durationMs = Math.round(Number(body.durationMs) || 0);
            const score = Math.max(0, Math.round(Number(body.score) || 0));
            const kills = Math.max(0, Math.round(Number(body.kills) || 0));

            // Temel anti-cheat doğrulaması (en az 10 sn)
            if (!name || durationMs < 10000 || durationMs > 86400000) {
                return new Response(JSON.stringify({ error: 'Invalid entry' }), { status: 400, headers: CORS_HEADERS });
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
