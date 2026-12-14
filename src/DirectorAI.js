// ============================================================
// DirectorAI.js — Left 4 Dead Stili Yönetmen Sistemi
// ============================================================

class DirectorAI {
    constructor() {
        this.reset();
    }

    reset() {
        this.stress = 0;           // 0-100 stres seviyesi
        this.intensity = 0;        // 0-1 aksiyon yoğunluğu
        this.cooldownTimer = 0;    // Horde sonrası bekleme
        this.hordeActive = false;
        this.lastHordeFloor = 0;
        this._relaxTimer = 0;      // Sakin geçen kare sayısı
        this._peakTimer = 0;       // Yoğun geçen kare sayısı
        this._buildupPhase = true; // Build-up → Peak → Relax döngüsü
    }

    // Her kare çağrılır
    update(player, health, maxHealth, stamina, ammo, reserveAmmo, nearbyZombies, totalZombies, floorNum) {
        // Stres hesapla (0-100)
        const healthStress = maxHealth > 0 ? Math.max(0, Math.min(40, (1 - health / maxHealth) * 40)) : 0;
        const isInfiniteAmmo = ammo === Infinity;
        const ammoStress = isInfiniteAmmo ? 0 : (ammo <= 0 ? 25 : (ammo <= 3 ? 15 : 0));
        const reserveStress = isInfiniteAmmo ? 0 : (reserveAmmo <= 0 ? 20 : (reserveAmmo <= 10 ? 10 : 0));
        const proximityStress = Math.min(30, nearbyZombies * 8);
        this.stress = Math.min(100, healthStress + ammoStress + reserveStress + proximityStress);

        // Aksiyon yoğunluğu (yakın düşman bazlı)
        this.intensity = Math.min(1, nearbyZombies / 6);

        if (this.cooldownTimer > 0) { this.cooldownTimer--; return null; }

        // Build-up / Peak / Relax döngüsü
        if (this.intensity < 0.2) {
            this._relaxTimer++;
            this._peakTimer = 0;
        } else if (this.intensity > 0.6) {
            this._peakTimer++;
            this._relaxTimer = 0;
        }

        // Çok uzun süre sakin geçtiyse → Horde tetikle (ilk 12 katta sürpriz sürü yok, rahat keşif)
        if (this._relaxTimer > 960 && !this.hordeActive && totalZombies < 3 && floorNum >= 13) {
            this._relaxTimer = 0;
            return this._triggerHorde(floorNum);
        }

        return null;
    }

    _triggerHorde(floorNum) {
        this.hordeActive = true;
        this.lastHordeFloor = floorNum;
        this.cooldownTimer = 900; // 15 saniye cooldown
        const count = Math.min(8, 3 + Math.floor(floorNum / 15));
        return { type: 'horde', count, message: '⚠️ SÜRÜ GELİYOR!' };
    }

    endHorde() { this.hordeActive = false; }

    // Stres bazlı loot yardımı — sandık açıldığında çağrılır
    shouldHelpLoot() {
        if (this.stress > 70) return 'health';    // Yüksek stres → sağlık garantisi
        if (this.stress > 50) return 'ammo';       // Orta stres → mermi garantisi
        return null;
    }

    // Müzik yoğunluk seviyesi (0-3)
    getMusicIntensity() {
        if (this.hordeActive) return 3;
        if (this.stress > 60) return 2;
        if (this.intensity > 0.4 || this.stress > 30) return 1;
        return 0;
    }

    // Debug/HUD bilgisi
    getDebugInfo() {
        return `Stress: ${Math.round(this.stress)} | Intensity: ${this.intensity.toFixed(2)} | Relax: ${this._relaxTimer}`;
    }
}
