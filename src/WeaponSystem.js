// ============================================================
// WeaponSystem.js — Yakın Dövüş (Melee) + Ateşli Silahlar + Eklenti Sistemi
// ============================================================

// Slot 0 = Melee, 1 = Tabanca, 2 = Pompalı, 3 = Tüfek, 4 = Sniper, 5 = Alev Makinesi
const WEAPON_DEFS = [
    { name: 'Levye', isMelee: true, damage: 25, attackRate: 420, magSize: 0, reloadTime: 0, spread: 0, pellets: 0, range: 72, auto: false, recoilAmount: 4, muzzleColor: '#aaaaaa', unlocked: true, meleeRange: 72, meleeArc: 0.85 },
    { name: 'Tabanca', isMelee: false, damage: 22, fireRate: 330, magSize: 12, reloadTime: 1150, spread: 0.02, pellets: 1, range: 800, auto: false, recoilAmount: 3, muzzleColor: '#ffcc00', unlocked: false, reserveAmmo: 0 },
    { name: 'Pompalı', isMelee: false, damage: 12, fireRate: 900, magSize: 6, reloadTime: 2200, spread: 0.12, pellets: 7, range: 400, auto: false, recoilAmount: 10, muzzleColor: '#ff8800', unlocked: false, reserveAmmo: 0 },
    { name: 'Tüfek', isMelee: false, damage: 15, fireRate: 90, magSize: 30, reloadTime: 1800, spread: 0.04, pellets: 1, range: 1000, auto: true, recoilAmount: 2, muzzleColor: '#ffaa00', unlocked: false, reserveAmmo: 0 },
    { name: 'Sniper', isMelee: false, damage: 75, fireRate: 1100, magSize: 5, reloadTime: 2400, spread: 0.004, pellets: 1, range: 1400, auto: false, recoilAmount: 12, muzzleColor: '#66eeff', unlocked: false, reserveAmmo: 0, piercing: true },
    { name: 'Alev Makinesi', isMelee: false, damage: 7, fireRate: 65, magSize: 60, reloadTime: 2600, spread: 0.14, pellets: 2, range: 210, auto: true, recoilAmount: 1.2, muzzleColor: '#ff5500', unlocked: false, reserveAmmo: 0, isFlame: true }
];

// Eklenti tanımları
const ATTACHMENT_DEFS = {
    laser: { name: 'Lazer Nişangah', icon: '🔴', desc: 'Spread %40 azalır', effect: w => { w._spreadMult = 0.6; } },
    silencer: { name: 'Susturucu', icon: '🔇', desc: 'Ses mesafesi %70 azalır', effect: w => { w._silenced = true; } },
    extMag: { name: 'Genişletilmiş Şarjör', icon: '📦', desc: 'Şarjör kapasitesi %50 artar', effect: w => { w._magMult = 1.5; } },
};

class WeaponSystem {
    constructor() {
        this.currentIndex = 0;
        this.weapons = WEAPON_DEFS.map(w => ({
            ...w,
            ammo: w.isMelee ? Infinity : 0,
            reserveAmmo: 0,
            attachments: [],
            _spreadMult: 1,
            _silenced: false,
            _magMult: 1,
            upgradeLevel: 0,
            // Melee için
            _meleeCooldown: 0,
        }));
        this.isReloading = false;
        this.reloadMult = 1;
        this.lastFireTime = 0;
        this.muzzleFlashTimer = 0;
        this.recoil = 0;
        this._reloadTimeout = null;
    }

    get current() { return this.weapons[this.currentIndex]; }

    switchTo(index) {
        if (index < 0 || index >= this.weapons.length || !this.weapons[index].unlocked || this.isReloading) return false;
        this.currentIndex = index;
        return true;
    }

    unlockWeapon(index, ammoCount) {
        if (index >= 0 && index < this.weapons.length) {
            const w = this.weapons[index];
            if (w.isMelee) {
                w.unlocked = true;
                return;
            }
            const mag = this.getEffectiveMagSize(w);
            const given = ammoCount !== undefined ? ammoCount : mag;
            if (w.unlocked) {
                w.reserveAmmo += given;
            } else {
                w.unlocked = true;
                w.ammo = Math.min(mag, given);
                w.reserveAmmo = Math.max(0, given - mag);
            }
        }
    }

    addAmmo(weaponIndex, amount) {
        if (weaponIndex >= 0 && weaponIndex < this.weapons.length) {
            const w = this.weapons[weaponIndex];
            if (!w.isMelee) w.reserveAmmo += amount;
        }
    }

    addAttachment(weaponIndex, attachmentId) {
        let idx = weaponIndex;
        let attId = attachmentId;
        if (typeof weaponIndex === 'string' && attachmentId === undefined) {
            idx = this.currentIndex;
            attId = weaponIndex;
        }
        const w = this.weapons[idx];
        if (!w || w.isMelee || !ATTACHMENT_DEFS[attId]) return false;
        if (w.attachments.includes(attId)) return false;
        w.attachments.push(attId);
        ATTACHMENT_DEFS[attId].effect(w);
        return true;
    }

    hasAttachment(weaponIndex, attachmentId) {
        return this.weapons[weaponIndex]?.attachments.includes(attachmentId) || false;
    }

    getEffectiveMagSize(w) {
        return Math.round(w.magSize * (w._magMult || 1));
    }

    getEffectiveSpread(w) {
        return w.spread * (w._spreadMult || 1);
    }

    getEffectiveDamage(w) {
        const lvl = w ? (w.upgradeLevel || 0) : 0;
        return Math.round((w ? w.damage : 0) * (1 + lvl * 0.2));
    }

    getDisplayName(w) {
        if (!w) return '';
        return w.upgradeLevel > 0 ? `${w.name} +${w.upgradeLevel}` : w.name;
    }

    upgradeWeapon(index) {
        const w = this.weapons[index];
        if (!w || w.isMelee || !w.unlocked) return false;
        if ((w.upgradeLevel || 0) >= 3) return false;
        w.upgradeLevel = (w.upgradeLevel || 0) + 1;
        return true;
    }

    isSilenced() {
        return this.current._silenced || false;
    }

    // Yakın dövüş saldırısı
    tryMeleeAttack() {
        const w = this.current;
        if (!w.isMelee) return false;
        if (w._meleeCooldown > 0) return false;
        w._meleeCooldown = Math.round(w.attackRate / 16.67); // ms → frame
        this.recoil = w.recoilAmount;
        this.muzzleFlashTimer = 3;
        return true;
    }

    tryFire() {
        if (this.current.isMelee) return false;
        const now = Date.now(), w = this.current;
        if (this.isReloading || w.ammo <= 0 || now - this.lastFireTime < w.fireRate) {
            if (w.ammo <= 0 && !this.isReloading) this.reload(null, this.reloadMult);
            return false;
        }
        this.lastFireTime = now;
        w.ammo--;
        this.muzzleFlashTimer = 4;
        this.recoil = w.recoilAmount;
        if (w.ammo <= 0) this.reload(null, this.reloadMult);
        return true;
    }

    cancelReload() {
        if (this._reloadTimeout !== null) {
            clearTimeout(this._reloadTimeout);
            this._reloadTimeout = null;
        }
        this.isReloading = false;
    }

    reload(audioManager, reloadMult = this.reloadMult) {
        const w = this.current;
        if (!w || w.isMelee) return false;
        const effMag = this.getEffectiveMagSize(w);
        if (this.isReloading || w.ammo >= effMag) return false;
        if (w.reserveAmmo <= 0) return false;
        const mult = (typeof reloadMult === 'number' && Number.isFinite(reloadMult) && reloadMult > 0)
            ? reloadMult
            : this.reloadMult;
        this.reloadMult = mult;
        this.isReloading = true;
        if (audioManager) audioManager.playReload();
        if (this._reloadTimeout !== null) {
            clearTimeout(this._reloadTimeout);
            this._reloadTimeout = null;
        }
        const weaponIndex = this.currentIndex;
        const lvlMult = Math.max(0.65, 1 - (w.upgradeLevel || 0) * 0.1);
        const delay = Math.max(1, Math.round(w.reloadTime * mult * lvlMult));
        const timeoutId = setTimeout(() => {
            if (this._reloadTimeout !== timeoutId || !this.isReloading) return;
            this._reloadTimeout = null;
            const target = this.weapons[weaponIndex];
            if (!target || target.isMelee || !target.unlocked || target.reserveAmmo <= 0) {
                this.isReloading = false;
                return;
            }
            const targetEffMag = this.getEffectiveMagSize(target);
            const needed = Math.max(0, targetEffMag - target.ammo);
            const avail = Math.min(needed, target.reserveAmmo);
            target.ammo += avail;
            target.reserveAmmo -= avail;
            this.isReloading = false;
        }, delay);
        this._reloadTimeout = timeoutId;
        return true;
    }

    update() {
        if (this.recoil > 0) { this.recoil *= 0.8; if (this.recoil < 0.2) this.recoil = 0; }
        if (this.muzzleFlashTimer > 0) this.muzzleFlashTimer--;
        const w = this.current;
        if (w.isMelee && w._meleeCooldown > 0) w._meleeCooldown--;
    }
}
