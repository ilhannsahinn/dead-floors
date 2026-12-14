// ============================================================
// ProgressionManager.js — DNA Roguelite Kalıcı Gelişim
// ============================================================

const DNA_UPGRADES = [
    { id: 'maxHP', name: 'Dayanıklılık', icon: '❤️', desc: 'Başlangıç canı +15', maxLevel: 5, cost: [3, 6, 12, 20, 35], effect: (lvl) => ({ maxHP: 15 * lvl }) },
    { id: 'speed', name: 'Çeviklik', icon: '🏃', desc: 'Koşu hızı +%5', maxLevel: 4, cost: [4, 8, 15, 25], effect: (lvl) => ({ speed: 0.05 * lvl }) },
    { id: 'startAmmo', name: 'Cephane Deposu', icon: '🔫', desc: 'Bulunan silahlarda +10 mermi', maxLevel: 3, cost: [5, 10, 18], effect: (lvl) => ({ startAmmo: 10 * lvl }) },
    { id: 'armor', name: 'Koruma', icon: '🛡️', desc: 'Alınan hasar -%5', maxLevel: 4, cost: [5, 10, 20, 35], effect: (lvl) => ({ armorMult: 0.05 * lvl }) },
    { id: 'lootLuck', name: 'Şanslı', icon: '🍀', desc: 'Nadir eşya şansı +%10', maxLevel: 3, cost: [6, 12, 22], effect: (lvl) => ({ lootLuck: 0.1 * lvl }) },
    { id: 'startWeapon', name: 'Donanım', icon: '⚔️', desc: 'Tabancayla başla (1 şarjör)', maxLevel: 1, cost: [30], effect: (lvl) => ({ startWeapon: 1 }) },
    { id: 'stamina', name: 'Maraton', icon: '💨', desc: 'Stamina +15', maxLevel: 3, cost: [4, 8, 16], effect: (lvl) => ({ stamina: 15 * lvl }) },
    { id: 'craftBonus', name: 'Mühendis', icon: '🔧', desc: 'Craft %25 daha verimli', maxLevel: 2, cost: [8, 18], effect: (lvl) => ({ craftBonus: 0.25 * lvl }) },
    { id: 'meleeDmg', name: 'Avcı', icon: '🔩', desc: 'Levye hasarı +10', maxLevel: 3, cost: [4, 8, 14], effect: (lvl) => ({ meleeDmgBonus: 10 * lvl }) },
    { id: 'tactical', name: 'Taktiksel', icon: '💡', desc: 'El feneri menzili +%20', maxLevel: 3, cost: [3, 6, 10], effect: (lvl) => ({ flashlightRange: 0.2 * lvl }) },
];

class ProgressionManager {
    constructor() {
        this.dna = 0;
        this.upgrades = {};  // { upgradeId: currentLevel }
        this._load();
    }

    _load() {
        try {
            const data = JSON.parse(localStorage.getItem('deadfloors_progression') || '{}');
            this.dna = data.dna || 0;
            this.upgrades = data.upgrades || {};
        } catch { this.dna = 0; this.upgrades = {}; }
    }

    _save() {
        try {
            localStorage.setItem('deadfloors_progression', JSON.stringify({ dna: this.dna, upgrades: this.upgrades }));
        } catch (e) { /* ignore storage quota/privacy errors */ }
    }

    addDNA(amount) {
        this.dna += amount;
        this._save();
    }

    getLevel(upgradeId) {
        return this.upgrades[upgradeId] || 0;
    }

    canBuy(upgradeId) {
        const def = DNA_UPGRADES.find(u => u.id === upgradeId);
        if (!def) return false;
        const lvl = this.getLevel(upgradeId);
        if (lvl >= def.maxLevel) return false;
        return this.dna >= def.cost[lvl];
    }

    buy(upgradeId) {
        const def = DNA_UPGRADES.find(u => u.id === upgradeId);
        if (!def || !this.canBuy(upgradeId)) return false;
        const lvl = this.getLevel(upgradeId);
        this.dna -= def.cost[lvl];
        this.upgrades[upgradeId] = lvl + 1;
        this._save();
        return true;
    }

    // Tüm aktif bonusları getir
    getActiveEffects() {
        const effects = { maxHP: 0, speed: 0, startAmmo: 0, armorMult: 0, lootLuck: 0, startWeapon: 0, stamina: 0, craftBonus: 0, meleeDmgBonus: 0, flashlightRange: 0 };
        for (const def of DNA_UPGRADES) {
            const lvl = this.getLevel(def.id);
            if (lvl > 0) {
                const fx = def.effect(lvl);
                for (const key in fx) effects[key] = (effects[key] || 0) + fx[key];
            }
        }
        return effects;
    }

    getTotalDNASpent() {
        let total = 0;
        for (const def of DNA_UPGRADES) {
            const lvl = this.getLevel(def.id);
            for (let i = 0; i < lvl; i++) total += def.cost[i];
        }
        return total;
    }

    // DNA UI render (HTML string)
    renderHTML() {
        let html = '<div class="dna-grid">';
        for (const def of DNA_UPGRADES) {
            const lvl = this.getLevel(def.id);
            const maxed = lvl >= def.maxLevel;
            const cost = maxed ? '✓' : def.cost[lvl];
            const canAfford = !maxed && this.dna >= def.cost[lvl];
            html += `<div class="dna-card ${maxed ? 'maxed' : ''} ${canAfford ? 'affordable' : ''}" data-upgrade="${def.id}">
                <div class="dna-icon">${def.icon}</div>
                <div class="dna-name">${def.name}</div>
                <div class="dna-desc">${def.desc}</div>
                <div class="dna-level">${'●'.repeat(lvl)}${'○'.repeat(def.maxLevel - lvl)}</div>
                <div class="dna-cost">${maxed ? 'MAX' : '🧬 ' + cost}</div>
            </div>`;
        }
        html += '</div>';
        return html;
    }
}
