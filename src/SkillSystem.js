// ============================================================
// SkillSystem.js — Karakter Gelişim & Yetenek Sistemi
// ============================================================
// Her kat temizlendiğinde oyuncuya 3 rastgele perk sunulur.
// Seçilen perkler kalıcıdır ve oyun boyunca birikir.

class SkillSystem {
    constructor() {
        /**
         * Tüm perkler — her birinin çoklu seviyesi olabilir
         * effect: Game.js'de uygulanacak stat çarpanı/ekleme
         */
        this.allPerks = [
            { id: 'reload_speed', name: 'Hızlı Şarjör', icon: '⚡', desc: 'Şarjör değiştirme %20 hızlanır', maxLevel: 3, effect: { reloadMult: 0.8 } },
            { id: 'max_health', name: 'Dayanıklılık', icon: '❤️', desc: 'Maksimum can +20', maxLevel: 5, effect: { maxHealthAdd: 20 } },
            { id: 'move_speed', name: 'Hızlı Adım', icon: '🏃', desc: 'Hareket hızı %10 artar', maxLevel: 3, effect: { speedMult: 1.1 } },
            { id: 'stamina_up', name: 'Zinde Beden', icon: '💪', desc: 'Stamina kapasitesi +25', maxLevel: 3, effect: { staminaAdd: 25 } },
            { id: 'stamina_regen', name: 'Hızlı Toparlanma', icon: '🔄', desc: 'Stamina yenilenme hızı %30 artar', maxLevel: 3, effect: { staminaRegenMult: 1.3 } },
            { id: 'push_power', name: 'Güçlü İtiş', icon: '🤛', desc: 'İtme gücü ve menzili %25 artar', maxLevel: 2, effect: { pushMult: 1.25 } },
            { id: 'damage_up', name: 'Silah Ustalığı', icon: '🎯', desc: 'Tüm silah hasarı %15 artar', maxLevel: 3, effect: { damageMult: 1.15 } },
            { id: 'ammo_scav', name: 'Çöpçü', icon: '🔍', desc: 'Sandıklardan %30 daha fazla mermi', maxLevel: 2, effect: { ammoMult: 1.3 } },
            { id: 'armor', name: 'Sert Deri', icon: '🛡️', desc: 'Alınan hasar %10 azalır', maxLevel: 3, effect: { armorMult: 0.9 } },
            { id: 'crit_chance', name: 'Kritik Vuruş', icon: '💥', desc: '%15 ihtimalle çift hasar', maxLevel: 2, effect: { critChance: 0.15 } },
        ];

        // Oyuncunun aktif perkleri: { perkId: currentLevel }
        this.activePerks = {};
    }

    /**
     * Hesaplanmış stat bonusları
     */
    getStats() {
        const stats = {
            reloadMult: 1,
            maxHealth: 100,
            speedMult: 1,
            stamina: 100,
            staminaRegen: 1,
            pushMult: 1,
            damageMult: 1,
            ammoMult: 1,
            armorMult: 1,
            critChance: 0,
        };

        for (const [perkId, level] of Object.entries(this.activePerks)) {
            const perk = this.allPerks.find(p => p.id === perkId);
            if (!perk) continue;

            for (let i = 0; i < level; i++) {
                if (perk.effect.reloadMult) stats.reloadMult *= perk.effect.reloadMult;
                if (perk.effect.maxHealthAdd) stats.maxHealth += perk.effect.maxHealthAdd;
                if (perk.effect.speedMult) stats.speedMult *= perk.effect.speedMult;
                if (perk.effect.staminaAdd) stats.stamina += perk.effect.staminaAdd;
                if (perk.effect.staminaRegenMult) stats.staminaRegen *= perk.effect.staminaRegenMult;
                if (perk.effect.pushMult) stats.pushMult *= perk.effect.pushMult;
                if (perk.effect.damageMult) stats.damageMult *= perk.effect.damageMult;
                if (perk.effect.ammoMult) stats.ammoMult *= perk.effect.ammoMult;
                if (perk.effect.armorMult) stats.armorMult *= perk.effect.armorMult;
                if (perk.effect.critChance) stats.critChance = Math.min(0.5, stats.critChance + perk.effect.critChance);
            }
        }

        return stats;
    }

    /**
     * Kat arası perk seçimi için 3 rastgele perk sun
     * Zaten max seviyeye ulaşmış perkleri hariç tutar
     */
    getRandomPerkOptions(count = 3) {
        const available = this.allPerks.filter(p => {
            const currentLevel = this.activePerks[p.id] || 0;
            return currentLevel < p.maxLevel;
        });

        // Shuffle ve ilk N tanesini al
        const shuffled = [...available].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, Math.min(count, shuffled.length)).map(p => ({
            ...p,
            currentLevel: this.activePerks[p.id] || 0,
        }));
    }

    /**
     * Perk seç
     */
    selectPerk(perkId) {
        const perk = this.allPerks.find(p => p.id === perkId);
        if (!perk) return false;

        const current = this.activePerks[perkId] || 0;
        if (current >= perk.maxLevel) return false;

        this.activePerks[perkId] = current + 1;
        return true;
    }

    /**
     * Sıfırla (yeni oyun)
     */
    reset() {
        this.activePerks = {};
    }
}
