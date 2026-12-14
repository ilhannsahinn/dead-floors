// ============================================================
// LeaderboardManager.js — En Hızlı Bitirenler + Skor Tablosu
// ============================================================
// localStorage ile anında çalışır; web'de global senkronizasyon için
// opsiyonel window.DEAD_FLOORS_LEADERBOARD_API (GET/POST JSON) destekler.

class LeaderboardManager {
    constructor() {
        this.STORAGE_KEY = 'deadfloors_leaderboard';
        this.FASTEST_KEY = 'deadfloors_fastest_finishers';
        this.HISTORY_KEY = 'deadfloors_history';
        this.PLAYER_NAME_KEY = 'deadfloors_player_name';
        this.MAX_SCORES = 15;
        this.MAX_FASTEST = 15;
        this.MAX_HISTORY = 25;
        this._remoteFastest = null;
        this._remoteScores = null;
        this._workerSupportsV2 = false;
    }

    static formatDuration(ms) {
        if (!Number.isFinite(ms) || ms < 0) return '--:--.-';
        const totalTenths = Math.floor(ms / 100);
        const tenths = totalTenths % 10;
        const totalSec = Math.floor(totalTenths / 10);
        const secs = totalSec % 60;
        const mins = Math.floor(totalSec / 60);
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
    }

    _escapeHtml(str) {
        return String(str || 'İsimsiz')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    sanitizePlayerName(raw) {
        const cleaned = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 16);
        return cleaned;
    }

    getSavedPlayerName() {
        try {
            return this.sanitizePlayerName(localStorage.getItem(this.PLAYER_NAME_KEY) || '');
        } catch { return ''; }
    }

    savePlayerName(name) {
        const clean = this.sanitizePlayerName(name);
        if (!clean) return '';
        try {
            localStorage.setItem(this.PLAYER_NAME_KEY, clean);
        } catch (e) { /* ignore storage errors */ }
        return clean;
    }

    getScores() {
        if (Array.isArray(this._remoteScores) && this._remoteScores.length > 0) {
            return this._remoteScores;
        }
        try {
            return JSON.parse(localStorage.getItem(this.STORAGE_KEY)) || [];
        } catch { return []; }
    }

    getFastestFinishers() {
        if (Array.isArray(this._remoteFastest) && this._remoteFastest.length > 0) {
            return this._remoteFastest;
        }
        try {
            return JSON.parse(localStorage.getItem(this.FASTEST_KEY)) || [];
        } catch { return []; }
    }

    addScore(score, floor, kills, perks = {}, playerName = 'İsimsiz', durationMs = 0) {
        const scores = this.getScores();
        const name = this.sanitizePlayerName(playerName) || 'İsimsiz';
        const entry = {
            name,
            score,
            floor,
            kills,
            durationMs: Math.max(0, Math.round(durationMs || 0)),
            perks: Object.keys(perks || {}).length,
            date: new Date().toLocaleDateString('tr-TR'),
            time: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        };

        scores.push(entry);
        scores.sort((a, b) => (b.floor - a.floor) || (b.score - a.score));
        if (scores.length > this.MAX_SCORES) scores.length = this.MAX_SCORES;

        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(scores));
        } catch (e) { /* ignore storage errors */ }
        this._addToHistory(entry);

        // Worker v2 destekliyorsa global "En Yüksek Kat & Skor" tablosuna da gönder
        if (this._workerSupportsV2 && (floor > 1 || score > 0)) {
            this._syncRemoteScores(entry);
        }

        return scores[0] === entry;
    }

    /**
     * 100. katı tamamlayan oyuncuyu "En Hızlı Bitirenler" tablosuna ekler (en kısa süre üstte)
     */
    addFastestFinisher(playerName, durationMs, score = 0, kills = 0) {
        const name = this.sanitizePlayerName(playerName) || 'İsimsiz';
        const ms = Math.max(100, Math.round(durationMs || 0));
        const list = this.getFastestFinishers().slice();
        const entry = {
            name,
            durationMs: ms,
            score: Math.round(score || 0),
            kills: Math.round(kills || 0),
            date: new Date().toLocaleDateString('tr-TR')
        };

        list.push(entry);
        list.sort((a, b) => a.durationMs - b.durationMs);
        if (list.length > this.MAX_FASTEST) list.length = this.MAX_FASTEST;

        try {
            localStorage.setItem(this.FASTEST_KEY, JSON.stringify(list));
        } catch (e) { /* ignore storage errors */ }

        // Opsiyonel global web sunucusu varsa arka planda gönder
        this._syncRemoteFastest('POST', entry);

        return list[0] === entry;
    }

    _getSupabaseConfig() {
        const cfg = (typeof window !== 'undefined' && window.DEAD_FLOORS_SUPABASE) ? window.DEAD_FLOORS_SUPABASE : null;
        if (cfg && cfg.url && cfg.anonKey) {
            return { url: cfg.url.replace(/\/+$/, ''), anonKey: cfg.anonKey };
        }
        return null;
    }

    _getWorkerApiUrl() {
        return (typeof window !== 'undefined' && window.DEAD_FLOORS_LEADERBOARD_API) ? window.DEAD_FLOORS_LEADERBOARD_API : null;
    }

    isOnlineConfigured() {
        return !!(this._getSupabaseConfig() || this._getWorkerApiUrl());
    }

    getOnlineStatusLabel() {
        if (this._getSupabaseConfig()) return '🌐 Global Online Tablo (Supabase)';
        if (this._getWorkerApiUrl()) return '🌐 Global Online Tablo (Cloudflare)';
        return '💾 Yerel Kayıt (Web için src/leaderboard-config.js ayarlanabilir)';
    }

    /**
     * Opsiyonel global API senkronizasyonu (Supabase veya Cloudflare Worker)
     */
    async syncFromWeb() {
        if (typeof fetch !== 'function') return this.getFastestFinishers();
        const sb = this._getSupabaseConfig();
        if (sb) {
            try {
                const url = `${sb.url}/rest/v1/fastest_finishers?select=name,duration_ms,score,kills,created_at&order=duration_ms.asc&limit=${this.MAX_FASTEST}`;
                const res = await fetch(url, {
                    method: 'GET',
                    headers: {
                        'apikey': sb.anonKey,
                        'Authorization': `Bearer ${sb.anonKey}`,
                        'Accept': 'application/json'
                    }
                });
                if (res.ok) {
                    const rows = await res.json();
                    if (Array.isArray(rows)) {
                        this._remoteFastest = rows
                            .filter(r => r && Number.isFinite(r.duration_ms))
                            .map(r => ({
                                name: r.name,
                                durationMs: r.duration_ms,
                                score: r.score || 0,
                                kills: r.kills || 0,
                                date: r.created_at ? new Date(r.created_at).toLocaleDateString('tr-TR') : ''
                            }))
                            .sort((a, b) => a.durationMs - b.durationMs)
                            .slice(0, this.MAX_FASTEST);
                        try { localStorage.setItem(this.FASTEST_KEY, JSON.stringify(this._remoteFastest)); } catch (e) { }
                    }
                }
            } catch (e) { }
            return this.getFastestFinishers();
        }

        const api = this._getWorkerApiUrl();
        if (!api) return this.getFastestFinishers();
        const cleanApi = api.replace(/\/+$/, '');
        try {
            const res = await fetch(cleanApi, { method: 'GET', headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                this._workerSupportsV2 = res.headers && res.headers.get('X-DeadFloors-Api') === 'v2';
                const data = await res.json();
                if (Array.isArray(data)) {
                    this._remoteFastest = data
                        .filter(e => e && Number.isFinite(e.durationMs))
                        .sort((a, b) => a.durationMs - b.durationMs)
                        .slice(0, this.MAX_FASTEST);
                    try { localStorage.setItem(this.FASTEST_KEY, JSON.stringify(this._remoteFastest)); } catch (e) { }
                }
            }
            if (this._workerSupportsV2) {
                const sRes = await fetch(`${cleanApi}/scores`, { method: 'GET', headers: { 'Accept': 'application/json' } });
                if (sRes.ok) {
                    const sData = await sRes.json();
                    if (Array.isArray(sData)) {
                        this._remoteScores = sData
                            .filter(e => e && (Number.isFinite(e.floor) || Number.isFinite(e.score)))
                            .sort((a, b) => ((b.floor || 1) - (a.floor || 1)) || ((b.score || 0) - (a.score || 0)))
                            .slice(0, this.MAX_SCORES);
                        try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._remoteScores)); } catch (e) { }
                    }
                }
            }
        } catch (e) { }
        return this.getFastestFinishers();
    }

    _syncRemoteScores(entry) {
        const api = this._getWorkerApiUrl();
        if (!api || !this._workerSupportsV2 || typeof fetch !== 'function') return;
        const cleanApi = api.replace(/\/+$/, '');
        try {
            fetch(`${cleanApi}/scores`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            }).catch(() => {});
        } catch (e) { }
    }

    _syncRemoteFastest(method, payload) {
        if (typeof fetch !== 'function') return;
        const sb = this._getSupabaseConfig();
        if (sb && method === 'POST') {
            try {
                fetch(`${sb.url}/rest/v1/fastest_finishers`, {
                    method: 'POST',
                    headers: {
                        'apikey': sb.anonKey,
                        'Authorization': `Bearer ${sb.anonKey}`,
                        'Content-Type': 'application/json',
                        'Prefer': 'return=minimal'
                    },
                    body: JSON.stringify({
                        name: payload.name,
                        duration_ms: payload.durationMs,
                        score: payload.score || 0,
                        kills: payload.kills || 0
                    })
                }).catch(() => {});
            } catch (e) { }
            return;
        }

        const api = this._getWorkerApiUrl();
        if (!api) return;
        try {
            fetch(api, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).catch(() => {});
        } catch (e) { }
    }

    getHistory() {
        try {
            return JSON.parse(localStorage.getItem(this.HISTORY_KEY)) || [];
        } catch { return []; }
    }

    _addToHistory(entry) {
        const history = this.getHistory();
        history.unshift(entry);
        if (history.length > this.MAX_HISTORY) history.length = this.MAX_HISTORY;
        try {
            localStorage.setItem(this.HISTORY_KEY, JSON.stringify(history));
        } catch (e) { }
    }

    getHighScore() {
        const scores = this.getScores();
        return scores.length > 0 ? scores[0].score : 0;
    }

    renderFastestHTML() {
        const list = this.getFastestFinishers();
        if (list.length === 0) {
            return '<div class="lb-empty">Henüz 100. katı bitiren yok — ilk rekoru sen kır!</div>';
        }
        let html = '<div class="lb-table lb-fastest-table">';
        html += '<div class="lb-header lb-fastest-grid"><span>#</span><span>Oyuncu</span><span>Süre</span><span>Skor</span><span>Tarih</span></div>';
        list.forEach((s, i) => {
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
            const cls = i === 0 ? 'lb-row lb-fastest-grid lb-gold' : i < 3 ? 'lb-row lb-fastest-grid lb-top' : 'lb-row lb-fastest-grid';
            const safeName = this._escapeHtml(s.name || 'İsimsiz');
            const durStr = LeaderboardManager.formatDuration(s.durationMs);
            html += `<div class="${cls}"><span>${medal}</span><span class="lb-name">${safeName}</span><span class="lb-time">${durStr}</span><span>${(s.score || 0).toLocaleString()}</span><span>${this._escapeHtml(s.date || '')}</span></div>`;
        });
        html += '</div>';
        return html;
    }

    renderHTML() {
        const scores = this.getScores();
        if (scores.length === 0) return '<div class="lb-empty">Henüz kayıt yok</div>';

        let html = '<div class="lb-table">';
        html += '<div class="lb-header"><span>#</span><span>Oyuncu</span><span>Skor</span><span>Kat</span><span>Süre</span></div>';
        scores.forEach((s, i) => {
            const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
            const cls = i === 0 ? 'lb-row lb-gold' : i < 3 ? 'lb-row lb-top' : 'lb-row';
            const safeName = this._escapeHtml(s.name || 'İsimsiz');
            const durStr = s.durationMs ? LeaderboardManager.formatDuration(s.durationMs) : (s.date || '-');
            html += `<div class="${cls}"><span>${medal}</span><span class="lb-name">${safeName}</span><span>${(s.score || 0).toLocaleString()}</span><span>${s.floor}</span><span>${durStr}</span></div>`;
        });
        html += '</div>';
        return html;
    }

    clear() {
        try {
            localStorage.removeItem(this.STORAGE_KEY);
            localStorage.removeItem(this.FASTEST_KEY);
            localStorage.removeItem(this.HISTORY_KEY);
        } catch (e) { }
        this._remoteFastest = null;
    }
}
