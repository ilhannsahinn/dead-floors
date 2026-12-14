// ============================================================
// AchievementManager.js — Başarımlar & Rozetler (Zero-GC, localStorage)
// ============================================================

const ACHIEVEMENT_DEFS = [
    { id: 'first_blood', icon: '🩸', name: 'İlk Kan', desc: 'İlk zombini öldür.' },
    { id: 'headhunter', icon: '🎯', name: 'Keskin Göz', desc: 'Toplam 10 headshot yap.' },
    { id: 'combo_master', icon: '🔥', name: 'Seri Katil', desc: '10x öldürme kombosuna ulaş.' },
    { id: 'sniper_collat', icon: '🔭', name: 'Tek Mermi Çok Hedef', desc: 'Sniper ile tek atışta 2+ zombi vur.' },
    { id: 'boss_slayer', icon: '☠️', name: 'Boss Avcısı', desc: 'İlk Boss düşmanını yen.' },
    { id: 'floor_25', icon: '🏢', name: 'Çeyrek Yol', desc: '25. kata ulaş.' },
    { id: 'tower_clear', icon: '🏆', name: 'Kule Fatihi', desc: '100. katı tamamla.' },
    { id: 'nightmare_survivor', icon: '💀', name: 'Kabus Avcısı', desc: 'Kabus modunda 10. kata ulaş.' }
];

class AchievementManager {
    constructor() {
        this.STORAGE_KEY = 'deadfloors_achievements_v1';
        this.unlocked = new Set();
        this.stats = { headshots: 0 };
        this._toastTimer = null;
        this._load();
    }

    _load() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.unlocked)) {
                parsed.unlocked.forEach(id => this.unlocked.add(id));
            }
            if (parsed && parsed.stats && typeof parsed.stats === 'object') {
                this.stats.headshots = Number(parsed.stats.headshots) || 0;
            }
        } catch (e) { }
    }

    _save() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify({
                unlocked: Array.from(this.unlocked),
                stats: this.stats
            }));
        } catch (e) { }
    }

    has(id) {
        return this.unlocked.has(id);
    }

    unlock(id, audioMgr) {
        if (this.unlocked.has(id)) return false;
        const def = ACHIEVEMENT_DEFS.find(a => a.id === id);
        if (!def) return false;
        this.unlocked.add(id);
        this._save();
        if (audioMgr && typeof audioMgr.playFloorClear === 'function') audioMgr.playFloorClear();
        this._showToast(def);
        return true;
    }

    recordHeadshot(audioMgr) {
        this.stats.headshots = (this.stats.headshots || 0) + 1;
        this._save();
        if (this.stats.headshots >= 10) {
            this.unlock('headhunter', audioMgr);
        }
    }

    _showToast(def) {
        if (typeof document === 'undefined') return;
        const el = document.getElementById('achievement-toast');
        if (!el) return;
        const iconEl = document.getElementById('ach-toast-icon');
        const titleEl = document.getElementById('ach-toast-title');
        const descEl = document.getElementById('ach-toast-desc');
        if (iconEl) iconEl.textContent = def.icon;
        if (titleEl) titleEl.textContent = `BAŞARIM AÇILDI: ${def.name}`;
        if (descEl) descEl.textContent = def.desc;
        el.classList.remove('hidden');
        el.classList.add('show');
        if (this._toastTimer) clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
            el.classList.remove('show');
            setTimeout(() => el.classList.add('hidden'), 250);
            this._toastTimer = null;
        }, 3400);
    }

    renderHTML() {
        return ACHIEVEMENT_DEFS.map(def => {
            const done = this.unlocked.has(def.id);
            return `<div class="ach-card ${done ? 'ach-done' : 'ach-locked'}">
                <div class="ach-icon">${done ? def.icon : '🔒'}</div>
                <div class="ach-info">
                    <div class="ach-name">${def.name}</div>
                    <div class="ach-desc">${def.desc}</div>
                </div>
            </div>`;
        }).join('');
    }

    getProgressText() {
        return `${this.unlocked.size} / ${ACHIEVEMENT_DEFS.length}`;
    }
}
