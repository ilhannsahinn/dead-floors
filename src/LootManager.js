// ============================================================
// LootManager.js — Ganimet + Eklentiler + Lore + CRAFT + Yeni Eşyalar
// ============================================================

const LORE_NOTES = [
    { id: 1, title: 'Güvenlik Raporu #1', text: 'Alt katlardaki laboratuvarda bir kaza oldu. Kimyasal sızıntı tüm binaya yayıldı. Asansörleri kilitledik ama merdivenleri tutamıyoruz.' },
    { id: 2, title: 'Dr. Yılmaz\'ın Günlüğü', text: 'Denek-47 beklenmedik bir mutasyon gösterdi. Hücre rejenerasyonu inanılmaz hızlı ama... bilişsel fonksiyonlar tamamen kaybedildi. Saldırgan davranış gösteriyor.' },
    { id: 3, title: 'Yırtık Not', text: 'Herkese: 15. kattan yukarıda mahsur kaldık. Yiyecek azalıyor. Onlar geceleri geliyor... Kapıyı tutun.' },
    { id: 4, title: 'Radyo Kaydı', text: '[Gürültü] ...tahliye helikopteri çatıya inecek... tekrarlıyorum, ÇATIYA... 100. kat... [Sinyal kaybı]' },
    { id: 5, title: 'Araştırma Notu', text: 'Formül-X7 virüsü havadan bulaşmıyor. Isırık veya kan temasıyla yayılıyor. Enfeksiyon 4-6 saat içinde tamamlanıyor. Tedavi yok.' },
    { id: 6, title: 'Eski Mesaj', text: 'Anne, beni duyabiliyor musun? 32. kattayım. Birkaçımız kaldı. Mermi bitiyor ama yukarı çıkmaya devam edeceğiz. Seni seviyorum.' },
    { id: 7, title: 'Askeri Rapor', text: 'Bina karantina altına alındı. İçerideki siviller varlıklarıyla baş başa bırakılacak. Dışarıya ÇIKIŞ YOK. Konu "Temizlendi" olarak raporlanacak.' },
    { id: 8, title: 'Laboratuvar Defteri', text: 'Denek-47\'nin dokuları ölüm sonrası da hareket ediyor. Bu... bu mümkün olmamalı. Motor korteks hala aktif ama ön lob tamamen nekrotik.' },
    { id: 9, title: 'Bina Yöneticisi Notu', text: '74. kattaki depoda acil durum malzemeleri var — silah, mermi, tıbbi malzeme. Anahtarı güvenlik şefine verdim. O artık... onlardan biri.' },
    { id: 10, title: 'Son Kayıt', text: 'Eğer bunu okuyorsan hala hayattasın. Çatıya çık. Helikopter her gün öğlen 12\'de geliyor. Ama dikkat et — üst katlarda "onlar" daha hızlı ve güçlü.' },
    { id: 11, title: 'Çocuk Çizimi', text: '[Kırmızı boya ile çizilmiş bir resim: Bir aile, bir ev, ve etraflarında karanlık figürler. Altta "CANAVARLARI YEN BABA" yazıyor.]' },
    { id: 12, title: 'Bilim İnsanı Notu', text: 'Virüs evrildi. İlk nesil enfekteler yavaş ve hantaldı. Ama yeni nesil... koşuyorlar. Bazıları ise patlıyor. Bu bir silah. Biri bunu bilerek yaptı.' },
];

// CRAFT REÇETELERİ
const CRAFT_RECIPES = [
    { id: 'molotov', name: 'Molotov', icon: '🔥', materials: { alcohol: 1, cloth: 1 }, desc: 'Ateş alanı, zombilere hasar', useType: 'throw', damage: 40, radius: 80, duration: 180 },
    { id: 'emp', name: 'EMP Bombası', icon: '⚡', materials: { wire: 2, gunpowder: 1 }, desc: 'Elektrik alanı, sersemletme', useType: 'throw', damage: 15, radius: 100, stunDuration: 120 },
    { id: 'trap', name: 'Bubi Tuzağı', icon: '💣', materials: { wire: 1, gunpowder: 2 }, desc: 'Yere yerleştir, patlayıcı', useType: 'place', damage: 60, radius: 60 },
    { id: 'medkit', name: 'Acil Kit', icon: '💊', materials: { alcohol: 1, cloth: 2 }, desc: '+50 can iyileşme', useType: 'heal', healAmount: 50 },
    { id: 'ammoPack', name: 'El Yapımı Mermi', icon: '🔨', materials: { gunpowder: 2 }, desc: '+15 aktif silah mermisi', useType: 'ammo', ammoAmount: 15 },
    { id: 'distractor', name: 'Sinyal Karıştırıcı', icon: '📡', materials: { wire: 1, gunpowder: 1 }, desc: 'Zombileri çeker, sonra patlar', useType: 'distractor', attractRange: 250, duration: 300, damage: 30, radius: 80 },
];

class LootManager {
    constructor() {
        this.foundNotes = new Set();
        // Malzeme envanteri
        this.materials = { alcohol: 0, cloth: 0, wire: 0, gunpowder: 0 };
        // Genel envanter (10 slot)
        this.inventory = [];
        this.inventoryLimit = 10;

        // ================================================================
        // LOOT TABLOSU — Silahlar sadece sandıklardan çıkıyor.
        // Silah bulununca yalnızca 1 şarjör mermi verilir, reserve=0.
        // ================================================================
        this.lootTable = [
            // --- SAĞLIK ---
            { name: 'Bandaj', type: 'health', icon: '🩹', rarity: 'common', baseWeight: 30, value: 15, color: '#66bb6a', canStore: true, useType: 'heal', healAmount: 15 },
            { name: 'İlk Yardım', type: 'health', icon: '🏥', rarity: 'uncommon', baseWeight: 14, value: 35, color: '#4fc3f7', canStore: true, useType: 'heal', healAmount: 35 },
            { name: 'Medikal Kit', type: 'health', icon: '💉', rarity: 'rare', baseWeight: 5, value: 60, color: '#ba68c8', canStore: true, useType: 'heal', healAmount: 60 },
            { name: 'Tam İyileşme', type: 'health', icon: '❤️‍🔥', rarity: 'legendary', baseWeight: 2, value: 100, color: '#ff5252' },

            // --- MERMİ (dengeli başlangıç miktarları) ---
            { name: 'Tabanca Mermisi (10)', type: 'ammo', icon: '🔫', rarity: 'common', baseWeight: 24, value: 10, color: '#ffd54f', weaponIndex: 1 },
            { name: 'Pompalı Mermisi (6)', type: 'ammo', icon: '💥', rarity: 'uncommon', baseWeight: 13, value: 6, color: '#ff8a65', weaponIndex: 2 },
            { name: 'Tüfek Mermisi (20)', type: 'ammo', icon: '🎯', rarity: 'uncommon', baseWeight: 11, value: 20, color: '#ffb74d', weaponIndex: 3 },
            { name: 'Sniper Mermisi (5)', type: 'ammo', icon: '🔭', rarity: 'rare', baseWeight: 5, value: 5, color: '#66eeff', weaponIndex: 4 },
            { name: 'Alev Yakıtı (30)', type: 'ammo', icon: '🔥', rarity: 'rare', baseWeight: 5, value: 30, color: '#ff7043', weaponIndex: 5 },
            { name: 'El Bombası (+1)', type: 'grenade', icon: '💣', rarity: 'uncommon', baseWeight: 8, value: 1, color: '#ffaa44' },

            // --- SİLAHLAR (1 şarjör mermiyle) ---
            // weaponIndex = WeaponSystem slot; giveAmmo = sadece bu kadar ammo ver
            { name: 'Tabanca', type: 'weapon', icon: '🔫', rarity: 'uncommon', baseWeight: 9, value: 1, color: '#e0e0e0', giveAmmo: 12 },
            { name: 'Pompalı Tüfek', type: 'weapon', icon: '💥', rarity: 'rare', baseWeight: 5, value: 2, color: '#e040fb', giveAmmo: 6 },
            { name: 'Otomatik Tüfek', type: 'weapon', icon: '⚔️', rarity: 'legendary', baseWeight: 2, value: 3, color: '#ffd740', giveAmmo: 30 },
            { name: 'Keskin Nişancı', type: 'weapon', icon: '🔭', rarity: 'legendary', baseWeight: 1.8, value: 4, color: '#40e0ff', giveAmmo: 5 },
            { name: 'Alev Makinesi', type: 'weapon', icon: '🔥', rarity: 'legendary', baseWeight: 1.8, value: 5, color: '#ff5722', giveAmmo: 60 },

            // --- ÖZEL EŞYALAR ---
            // Gece Görüş
            {
                name: 'Gece Görüş Gözlüğü', type: 'special', icon: '🌙', rarity: 'rare', baseWeight: 4, value: 0, color: '#69f0ae',
                canStore: true, useType: 'nightVision', duration: 600, desc: '10 saniye gece görüşü aktif.'
            },
            // Adrenalin
            {
                name: 'Adrenalin İğnesi', type: 'special', icon: '💉', rarity: 'uncommon', baseWeight: 7, value: 0, color: '#ff4081',
                canStore: true, useType: 'adrenaline', duration: 300, speedBoost: 1.7, desc: '5 sn hız artışı, stamina tüketimi sıfır.'
            },

            // --- EKLENTİLER ---
            { name: 'Lazer Nişangah', type: 'attachment', icon: '🔴', rarity: 'rare', baseWeight: 5, value: 'laser', color: '#ff1744', attachId: 'laser' },
            { name: 'Susturucu', type: 'attachment', icon: '🔇', rarity: 'rare', baseWeight: 4, value: 'silencer', color: '#78909c', attachId: 'silencer' },
            { name: 'Genişletilmiş Şarjör', type: 'attachment', icon: '📦', rarity: 'uncommon', baseWeight: 7, value: 'extMag', color: '#8d6e63', attachId: 'extMag' },

            // --- ÖZEL MERMİLER ---
            {
                name: 'Ateş Mermisi', type: 'special', icon: '🔥', rarity: 'rare', baseWeight: 3, value: 0, color: '#ff6d00',
                canStore: true, useType: 'fireAmmo', shots: 30, desc: '30 mermiye ateş efekti (yanma DOT)'
            },
            {
                name: 'Şok Mermisi', type: 'special', icon: '⚡', rarity: 'rare', baseWeight: 3, value: 0, color: '#40c4ff',
                canStore: true, useType: 'shockAmmo', shots: 20, desc: '20 mermiye şok efekti (sersemletme)'
            },

            // --- KALKAN ---
            {
                name: 'Enerji Kalkanı', type: 'special', icon: '🛡️', rarity: 'rare', baseWeight: 3, value: 0, color: '#448aff',
                canStore: true, useType: 'shield', duration: 600, desc: '10 saniye ön hasarı %50 azaltır.'
            },

            // --- LORE ---
            { name: 'Not', type: 'note', icon: '📜', rarity: 'common', baseWeight: 8, value: 0, color: '#ffe082' },

            // --- CRAFT MALZEMELERİ ---
            { name: 'Alkol', type: 'material', icon: '🧪', rarity: 'common', baseWeight: 20, value: 0, color: '#80cbc4', materialId: 'alcohol' },
            { name: 'Bez', type: 'material', icon: '🧵', rarity: 'common', baseWeight: 22, value: 0, color: '#bcaaa4', materialId: 'cloth' },
            { name: 'Tel', type: 'material', icon: '🔩', rarity: 'uncommon', baseWeight: 12, value: 0, color: '#90a4ae', materialId: 'wire' },
            { name: 'Barut', type: 'material', icon: '💥', rarity: 'uncommon', baseWeight: 10, value: 0, color: '#ff7043', materialId: 'gunpowder' },
        ];
    }

    _getAdjustedTable(floor, lootLuck) {
        const fb = (floor - 1) / 99;
        const luck = lootLuck || 0;
        return this.lootTable.map(item => {
            let m = 1;
            switch (item.rarity) {
                case 'common': m = 1 - fb * 0.3; break;
                case 'uncommon': m = 1 + fb * 0.2 + luck; break;
                case 'rare': m = 1 + fb * 0.8 + luck * 2; break;
                case 'legendary': m = 1 + fb * 1.5 + luck * 3; break;
            }
            return { ...item, weight: Math.max(1, Math.round(item.baseWeight * m)) };
        });
    }

    rollLoot(floor, lootLuck, excludeTypes = null) {
        let table = this._getAdjustedTable(floor, lootLuck);
        if (excludeTypes && excludeTypes.length > 0) {
            const filtered = table.filter(i => !excludeTypes.includes(i.type));
            if (filtered.length > 0) table = filtered;
        }
        const total = table.reduce((s, i) => s + i.weight, 0);
        let roll = Math.random() * total;
        for (const item of table) { roll -= item.weight; if (roll <= 0) return { ...item }; }
        return { ...table[table.length - 1] };
    }

    openChest(floor, lootLuck) {
        const items = [];
        const num = Math.random() < (floor / 100) * 0.4 ? 2 : 1;
        for (let i = 0; i < num; i++) {
            const unfound = LORE_NOTES.filter(n => !this.foundNotes.has(n.id));
            const exclude = unfound.length === 0 ? ['note'] : null;
            let item = this.rollLoot(floor, lootLuck, exclude);
            if (item.type === 'note') {
                if (unfound.length > 0) {
                    const note = unfound[Math.floor(Math.random() * unfound.length)];
                    this.foundNotes.add(note.id);
                    item.noteData = note; item.name = note.title;
                } else {
                    item = this.rollLoot(floor, lootLuck, ['note']);
                }
            }
            items.push(item);
        }
        return items;
    }

    // Malzeme ekle
    addMaterial(materialId, amount = 1) {
        if (this.materials[materialId] !== undefined) this.materials[materialId] += amount;
    }

    // Envanter kontrolü
    isFull() { return this.inventory.length >= this.inventoryLimit; }

    addToInventory(item) {
        if (this.isFull()) return false;
        this.inventory.push({ ...item });
        return true;
    }

    // Craft yapılabilir mi
    canCraft(recipeId) {
        const recipe = CRAFT_RECIPES.find(r => r.id === recipeId);
        if (!recipe) return false;
        if (this.isFull()) return false;
        for (const [mat, amount] of Object.entries(recipe.materials)) {
            if ((this.materials[mat] || 0) < amount) return false;
        }
        return true;
    }

    // Craft yap
    craft(recipeId, craftBonus = 0) {
        const recipe = CRAFT_RECIPES.find(r => r.id === recipeId);
        if (!recipe || !this.canCraft(recipeId)) return null;
        for (const [mat, amount] of Object.entries(recipe.materials)) {
            this.materials[mat] -= amount;
        }
        const bonus = (typeof craftBonus === 'number' && Number.isFinite(craftBonus) && craftBonus > 0) ? craftBonus : 0;
        const item = { ...recipe };
        if (bonus > 0) {
            if (typeof item.ammoAmount === 'number') item.ammoAmount = Math.round(item.ammoAmount * (1 + bonus));
            if (typeof item.healAmount === 'number') item.healAmount = Math.round(item.healAmount * (1 + bonus));
            if (typeof item.damage === 'number') item.damage = Math.round(item.damage * (1 + bonus));
            if (typeof item.duration === 'number') item.duration = Math.round(item.duration * (1 + bonus));
            if (typeof item.stunDuration === 'number') item.stunDuration = Math.round(item.stunDuration * (1 + bonus));
            if (bonus >= 0.5) {
                let topMat = null, topAmt = 0;
                for (const [mat, amt] of Object.entries(recipe.materials)) {
                    if (amt > topAmt) { topAmt = amt; topMat = mat; }
                }
                if (topMat && this.materials[topMat] !== undefined) {
                    this.materials[topMat] += 1;
                }
            }
        }
        this.inventory.push(item);
        return item;
    }

    // Item kullan
    useItem(index) {
        if (index >= 0 && index < this.inventory.length) {
            return this.inventory.splice(index, 1)[0];
        }
        return null;
    }

    getChestCount(floor) { return Math.max(2, Math.round(5 - (floor / 100) * 2.2 + Math.random() * 1.5)); }
    resetNotes() { this.foundNotes.clear(); }
    resetMaterials() {
        for (const k in this.materials) this.materials[k] = 0;
        this.inventory = [];
    }
}
