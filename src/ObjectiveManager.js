// ============================================================
// ObjectiveManager.js — Görev Bazlı Kat Sistemi
// ============================================================

const OBJECTIVE_TYPES = {
    none: { name: 'Çıkışı Bul', icon: '🚪', desc: 'Tüm zombileri öldür ve çıkışa git.' },
    generator: { name: 'Jeneratör', icon: '⚡', desc: '3 jeneratörü aktive et, ardından çıkışa git.', targetCount: 3 },
    keycard: { name: 'Anahtar Kart', icon: '🔑', desc: 'Anahtar kartı taşıyan zombiyi bul ve çıkışı aç.', targetCount: 1 },
    survival: { name: 'Hayat Kıyasıya', icon: '💀', desc: '60 saniye boyunca hayatta kal!', duration: 60 },
};

class ObjectiveManager {
    constructor() {
        this.type = 'none';
        this.progress = 0;
        this.target = 0;
        this.completed = false;
        this.active = false;
        this.timer = 0;            // survival modu
        this.maxTimer = 0;
        this.objectivePoints = [];  // jeneratör/keycard pozisyonları
        this.keycardZombieId = -1;
        this.keycardDropped = false;
        this.keycardPos = null;
    }

    // Kat yüklendiğinde çağrılır
    generateObjective(floorNum, rooms) {
        this.progress = 0; this.completed = false; this.active = false;
        this.objectivePoints = []; this.keycardZombieId = -1;
        this.keycardDropped = false; this.keycardPos = null;

        // İlk 5 kat normal, sonra şans bazlı
        if (floorNum <= 5 || ZombieAI.isBossFloor(floorNum)) {
            this.type = 'none'; this.target = 0; return;
        }

        const roll = Math.random();
        if (floorNum >= 30 && roll < 0.15) {
            this.type = 'survival';
            this.target = 1;
            this.maxTimer = OBJECTIVE_TYPES.survival.duration * 60; // 60fps
            this.timer = this.maxTimer;
            this.active = true;
        } else if (floorNum >= 15 && roll < 0.3) {
            this.type = 'generator';
            this.target = OBJECTIVE_TYPES.generator.targetCount;
            // Jeneratör noktaları oluştur: önce orta odaları (1 .. length - 2) tercih et
            const safeRooms = Array.isArray(rooms) ? rooms : [];
            const middleIndices = [];
            for (let idx = 1; idx <= safeRooms.length - 2; idx++) {
                middleIndices.push(idx);
            }
            for (let i = middleIndices.length - 1; i > 0; i--) {
                const j = randInt(0, i);
                [middleIndices[i], middleIndices[j]] = [middleIndices[j], middleIndices[i]];
            }
            const candidateRooms = middleIndices.map(idx => ({ room: safeRooms[idx], isExitRoom: false }));
            if (candidateRooms.length < this.target && safeRooms.length >= 2) {
                candidateRooms.push({ room: safeRooms[safeRooms.length - 1], isExitRoom: true });
            }
            const maxGens = Math.min(this.target, Math.max(0, candidateRooms.length));
            for (let i = 0; i < maxGens; i++) {
                const { room: r, isExitRoom } = candidateRooms[i];
                let gx = r.centerX;
                let gy = r.centerY;
                if (isExitRoom) {
                    if (r.x === undefined || r.w >= 2) gx = r.centerX - 1;
                    else if (r.y === undefined || r.h >= 2) gy = r.centerY - 1;
                }
                this.objectivePoints.push({
                    x: gx * TILE + TILE / 2,
                    y: gy * TILE + TILE / 2,
                    activated: false
                });
            }
            this.target = this.objectivePoints.length;
            if (this.target === 0) {
                this.type = 'none';
                this.active = false;
            } else {
                this.active = true;
            }
        } else if (floorNum >= 10 && roll < 0.4) {
            this.type = 'keycard';
            this.target = OBJECTIVE_TYPES.keycard.targetCount;
            this.active = true;
            // Keycard zombi ID dışarıdan atanacak (Game.js'de)
        } else {
            this.type = 'none'; this.target = 0;
        }
    }

    // Keycard zombiyi ata
    assignKeycardZombie(zombieId) {
        this.keycardZombieId = zombieId;
    }

    // Her kare güncelle
    update() {
        if (this.completed || !this.active) return null;

        if (this.type === 'survival') {
            this.timer--;
            if (this.timer <= 0) {
                this.completed = true;
                return { type: 'complete', message: '✅ Hayatta kaldın!' };
            }
        }
        return null;
    }

    // Jeneratörle etkileşim
    interactGenerator(playerX, playerY) {
        if (this.type !== 'generator' || this.completed) return null;
        for (const gp of this.objectivePoints) {
            if (!gp.activated && distBetween(playerX, playerY, gp.x, gp.y) < TILE * 1.2) {
                gp.activated = true;
                this.progress++;
                if (this.progress >= this.target) {
                    this.completed = true;
                    return { type: 'complete', message: '✅ Tüm jeneratörler aktif!' };
                }
                return { type: 'progress', message: `⚡ Jeneratör ${this.progress}/${this.target}` };
            }
        }
        return null;
    }

    // Keycard zombi öldüğünde
    onZombieDeath(zombieId, x, y) {
        if (this.type !== 'keycard' || this.completed || this.keycardDropped || zombieId !== this.keycardZombieId) {
            return false;
        }
        this.keycardDropped = true;
        this.keycardPos = { x, y };
        return true;
    }

    // Keycard topla
    pickupKeycard(playerX, playerY) {
        if (!this.keycardDropped || !this.keycardPos) return null;
        if (distBetween(playerX, playerY, this.keycardPos.x, this.keycardPos.y) < TILE) {
            this.completed = true;
            this.keycardDropped = false;
            return { type: 'complete', message: '✅ Çıkış açıldı!' };
        }
        return null;
    }

    // Çıkışa izin ver mi
    canExit() {
        if (!this.active) return true;
        return this.completed;
    }

    // HUD bilgisi
    getHUDText() {
        const def = OBJECTIVE_TYPES[this.type];
        if (!def || this.type === 'none') return '';
        if (this.completed) return `${def.icon} ✅ ${def.name} Tamamlandı`;
        if (this.type === 'survival') {
            const secs = Math.ceil(this.timer / 60);
            return `${def.icon} ${secs}s kaldı`;
        }
        if (this.type === 'generator') return `${def.icon} ${this.progress}/${this.target}`;
        if (this.type === 'keycard') {
            if (this.keycardDropped) return '🔑 Kartı topla!';
            return '🔑 Özel zombiyi bul!';
        }
        return `${def.icon} ${def.name}`;
    }
}
