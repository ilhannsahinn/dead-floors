// ============================================================
// ObjectPool.js — Nesne Havuzu (Object Pooling)
// ============================================================
// Particle, decal ve mermi gibi sık oluşturulan/yok edilen
// nesneler için bellek dostu havuz yapısı.

class ObjectPool {
    /**
     * @param {Function} createFn - Yeni nesne oluşturucu
     * @param {Function} resetFn - Nesneyi sıfırlayan fonksiyon
     * @param {number} initialSize - Başlangıç havuz boyutu
     */
    constructor(createFn, resetFn, initialSize = 50) {
        this.createFn = createFn;
        this.resetFn = resetFn;
        this.pool = [];
        this.active = [];

        // Ön yükleme
        for (let i = 0; i < initialSize; i++) {
            this.pool.push(this.createFn());
        }
    }

    /**
     * Havuzdan nesne al veya yeni oluştur
     */
    acquire(...args) {
        let obj;
        if (this.pool.length > 0) {
            obj = this.pool.pop();
        } else {
            obj = this.createFn();
        }
        this.resetFn(obj, ...args);
        this.active.push(obj);
        return obj;
    }

    /**
     * Aktif nesneleri güncelle, bitenleri havuza geri al
     * @param {Function} updateFn - (obj) => bool döndürmeli, false = havuza geri
     */
    update(updateFn) {
        for (let i = this.active.length - 1; i >= 0; i--) {
            const alive = updateFn(this.active[i]);
            if (!alive) {
                this.pool.push(this.active[i]);
                this.active[i] = this.active[this.active.length - 1];
                this.active.pop();
            }
        }
    }

    /** Aktif nesne sayısı */
    get count() { return this.active.length; }

    /** Tümünü geri al */
    releaseAll() {
        while (this.active.length > 0) {
            this.pool.push(this.active.pop());
        }
    }
}

// ===== Particle Pool =====
const particlePool = new ObjectPool(
    () => ({ x: 0, y: 0, dx: 0, dy: 0, life: 0, maxLife: 0, color: '#ff0000', size: 2 }),
    (p, x, y, dx, dy, life, color, size) => {
        p.x = x; p.y = y; p.dx = dx; p.dy = dy;
        p.life = life; p.maxLife = life;
        p.color = color || '#ff0000';
        p.size = size || 2;
    },
    100
);

// ===== Blood Decal Pool =====
const decalPool = new ObjectPool(
    () => ({ x: 0, y: 0, size: 0, alpha: 0, color: '#3a0000' }),
    (d, x, y, size) => {
        d.x = x; d.y = y;
        d.size = size || (Math.random() * 8 + 4);
        d.alpha = 0.6 + Math.random() * 0.3;
        d.color = Math.random() > 0.5 ? '#3a0000' : '#2a0505';
    },
    200
);
