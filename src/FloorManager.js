// ============================================================
// FloorManager.js — Prosedürel Kat + Hava + Kapı + Gaz + Elektrik
// ============================================================

const WEATHER_TYPES = ['normal', 'foggy', 'flickering'];

class FloorManager {
    constructor(maxFloors = 100) {
        this.maxFloors = maxFloors;
        this.currentFloor = 1;
        this.map = null;
        this.mapWidth = 24;
        this.mapHeight = 24;
        this.exitPos = null;
        this.playerStart = null;
        this.floorCleared = false;
        this.rooms = [];
        this.weather = 'normal';
        this.isBossFloor = false;
        this.doors = [];           // {x, y, tx, ty, hp, maxHP, open, destroyed}
        this.gasPipes = [];        // {x, y, tx, ty, exploded}
        this.electricPuddles = []; // {x, y, radius, damage, active}
        this.terminals = [];       // {x, y, tx, ty, hacked, code, lockedTiles: [{tx,ty}]}
        this.crackedWalls = [];    // {x, y, tx, ty, destroyed, hiddenChest: {x,y}}
        this.turrets = [];         // {x, y, active, ammo, cooldown, angle, range}
    }

    getDifficulty() {
        // İlk katlar kolay (0.55x), 20. katta standart (1.0x), üst katlara doğru kademeli ivmelenen eğri (4.8x)
        const t = Math.max(0, (this.currentFloor - 1) / Math.max(1, this.maxFloors - 1));
        return 0.55 + 4.25 * Math.pow(t, 1.35);
    }

    generateFloor(floorNum) {
        this.currentFloor = floorNum;
        this.floorCleared = false;
        this.isBossFloor = ZombieAI.isBossFloor(floorNum);
        this.doors = []; this.gasPipes = []; this.electricPuddles = [];
        this.terminals = []; this.crackedWalls = []; this.turrets = [];
        this.biome = getBiome(floorNum);
        this.npcs = [];

        // Hava durumu
        if (floorNum <= 5) this.weather = 'normal';
        else if (this.isBossFloor) this.weather = 'foggy';
        else {
            const r = Math.random();
            if (floorNum >= 30 && r < 0.25) this.weather = 'foggy';
            else if (floorNum >= 15 && r < 0.4) this.weather = 'flickering';
            else this.weather = 'normal';
        }

        const w = this.mapWidth, h = this.mapHeight;
        const map = [];
        for (let y = 0; y < h; y++) { map[y] = []; for (let x = 0; x < w; x++) map[y][x] = 1; }

        const rooms = this._generateRooms(w, h, floorNum);
        rooms.forEach(room => {
            for (let y = room.y; y < room.y + room.h; y++)
                for (let x = room.x; x < room.x + room.w; x++)
                    if (x > 0 && x < w - 1 && y > 0 && y < h - 1) map[y][x] = 0;
        });
        for (let i = 1; i < rooms.length; i++) this._connectRooms(map, rooms[i - 1], rooms[i], w, h);
        this._applyWallVariety(map, w, h, floorNum);

        // Kapılar: koridor-oda geçişlerinde
        if (floorNum >= 3) this._placeDoors(map, rooms, floorNum);

        // Gaz boruları: duvar kenarlarında
        if (floorNum >= 10) this._placeGasPipes(map, w, h, floorNum);

        // Elektrik birikintileri
        if (floorNum >= 20) this._placeElectricPuddles(rooms, floorNum);

        // Terminaller: kilitli hazine odaları
        if (floorNum >= 15 && !this.isBossFloor) this._placeTerminals(map, rooms, floorNum);

        // Kırılabilir duvarlar: gizli odalar
        if (floorNum >= 8) this._placeCrackedWalls(map, rooms, floorNum);

        // Taretler
        if (floorNum >= 25 && !this.isBossFloor) this._placeTurrets(rooms, floorNum);

        const lastRoom = rooms[rooms.length - 1];
        const exitX = Math.floor(lastRoom.x + lastRoom.w / 2);
        const exitY = Math.floor(lastRoom.y + lastRoom.h / 2);
        map[exitY][exitX] = 9;
        this.exitPos = { x: exitX, y: exitY };

        const firstRoom = rooms[0];
        this.playerStart = {
            x: (firstRoom.x + Math.floor(firstRoom.w / 2)) * TILE + TILE / 2,
            y: (firstRoom.y + Math.floor(firstRoom.h / 2)) * TILE + TILE / 2,
        };

        // NPC Survivors
        if (floorNum >= 8 && !this.isBossFloor && Math.random() < 0.25) {
            const npcRoom = rooms[randInt(1, Math.max(1, rooms.length - 2))];
            if (npcRoom) {
                this.npcs.push({
                    x: npcRoom.centerX * TILE + TILE / 2,
                    y: npcRoom.centerY * TILE + TILE / 2,
                    rescued: false, following: false, health: 50, maxHealth: 50,
                    name: randPick(['Ayşe', 'Mehmet', 'Zeynep', 'Ahmet', 'Fatma', 'Can']),
                    reward: randPick(['dna', 'health', 'ammo']),
                    rewardAmount: floorNum >= 50 ? 8 : 4
                });
            }
        }

        this.map = map;
        this.rooms = rooms;
        return { map, rooms, exitPos: this.exitPos, playerStart: this.playerStart, weather: this.weather, isBossFloor: this.isBossFloor, doors: this.doors, gasPipes: this.gasPipes, electricPuddles: this.electricPuddles, biome: this.biome, npcs: this.npcs, terminals: this.terminals, crackedWalls: this.crackedWalls, turrets: this.turrets };
    }

    _placeDoors(map, rooms, floorNum) {
        const maxDoors = Math.min(6, 2 + Math.floor(floorNum / 10));
        let placed = 0;
        for (let y = 1; y < this.mapHeight - 1 && placed < maxDoors; y++) {
            for (let x = 1; x < this.mapWidth - 1 && placed < maxDoors; x++) {
                if (map[y][x] !== 0) continue;
                // Dar geçit bul (iki tarafı duvar)
                const hDoor = map[y][x - 1] > 0 && map[y][x - 1] < 9 && map[y][x + 1] > 0 && map[y][x + 1] < 9 && map[y - 1][x] === 0 && map[y + 1][x] === 0;
                const vDoor = map[y - 1][x] > 0 && map[y - 1][x] < 9 && map[y + 1][x] > 0 && map[y + 1][x] < 9 && map[y][x - 1] === 0 && map[y][x + 1] === 0;
                if ((hDoor || vDoor) && Math.random() < 0.35) {
                    map[y][x] = 10; // Kapı tile
                    this.doors.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, tx: x, ty: y, hp: 50, maxHP: 50, open: false, destroyed: false });
                    placed++;
                }
            }
        }
    }

    _placeGasPipes(map, w, h, floorNum) {
        const count = Math.min(4, 1 + Math.floor(floorNum / 20));
        let placed = 0;
        for (let i = 0; i < 100 && placed < count; i++) {
            const x = randInt(2, w - 3), y = randInt(2, h - 3);
            // Duvar kenarında boş alan
            if (map[y][x] === 0 && (map[y - 1][x] > 0 || map[y + 1][x] > 0 || map[y][x - 1] > 0 || map[y][x + 1] > 0)) {
                this.gasPipes.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, tx: x, ty: y, exploded: false, radius: 100 });
                placed++;
            }
        }
    }

    _placeElectricPuddles(rooms, floorNum) {
        const count = Math.min(3, Math.floor(floorNum / 25));
        for (let i = 0; i < count; i++) {
            const room = rooms[randInt(1, rooms.length - 1)];
            if (!room) continue;
            const px = (room.x + randInt(1, room.w - 1)) * TILE + TILE / 2;
            const py = (room.y + randInt(1, room.h - 1)) * TILE + TILE / 2;
            this.electricPuddles.push({ x: px, y: py, radius: 50, damage: 1.5, active: true, flickerTimer: 0 });
        }
    }

    toggleDoor(doorOrTx, mapOrTy, entitiesOrMap = [], extraEntities = []) {
        let door = null;
        let targetMap = this.map;
        let entities = [];

        if (doorOrTx && typeof doorOrTx === 'object') {
            door = doorOrTx;
            if (Array.isArray(mapOrTy)) {
                if (mapOrTy.length > 0 && Array.isArray(mapOrTy[0])) {
                    targetMap = mapOrTy;
                    entities = Array.isArray(entitiesOrMap) ? entitiesOrMap : [];
                } else if (Array.isArray(entitiesOrMap) && entitiesOrMap.length > 0) {
                    targetMap = this.map;
                    entities = entitiesOrMap;
                } else {
                    targetMap = mapOrTy.length > 0 ? mapOrTy : this.map;
                    entities = Array.isArray(entitiesOrMap) ? entitiesOrMap : [];
                }
            } else {
                targetMap = this.map;
                entities = Array.isArray(entitiesOrMap) ? entitiesOrMap : [];
            }
        } else if (typeof doorOrTx === 'number' && typeof mapOrTy === 'number') {
            const tx = doorOrTx;
            const ty = mapOrTy;
            const currentCell = (this.map && this.map[ty]) ? this.map[ty][tx] : undefined;
            door = this.doors.find(d => d.tx === tx && d.ty === ty) || { tx, ty, open: currentCell === 0, destroyed: false };
            if (Array.isArray(entitiesOrMap) && entitiesOrMap.length > 0 && Array.isArray(entitiesOrMap[0])) {
                targetMap = entitiesOrMap;
                entities = Array.isArray(extraEntities) ? extraEntities : [];
            } else {
                targetMap = this.map;
                entities = Array.isArray(entitiesOrMap) ? entitiesOrMap : [];
            }
        } else {
            return false;
        }

        if (!door || door.destroyed) return false;
        if (!targetMap || !targetMap[door.ty] || targetMap[door.ty][door.tx] === undefined) return false;

        const isCurrentlyOpen = Boolean(door.open) || targetMap[door.ty][door.tx] === 0;
        if (isCurrentlyOpen) {
            const tileSize = typeof TILE !== 'undefined' ? TILE : 64;
            const cx = door.tx * tileSize + tileSize * 0.5;
            const cy = door.ty * tileSize + tileSize * 0.5;
            for (const e of entities) {
                if (!e || !Number.isFinite(e.x) || !Number.isFinite(e.y)) continue;
                const r = Number.isFinite(e.radius) ? e.radius : 14;
                if (Math.abs(e.x - cx) < tileSize * 0.5 + r && Math.abs(e.y - cy) < tileSize * 0.5 + r) {
                    return false;
                }
            }
            door.open = false;
            targetMap[door.ty][door.tx] = 10;
            return true;
        }

        door.open = true;
        targetMap[door.ty][door.tx] = 0;
        return true;
    }

    _generateRooms(mapW, mapH, floorNum) {
        const rooms = [];
        const numRooms = Math.min(12, 4 + Math.floor(floorNum / 10));
        const minSize = 4, maxSize = Math.max(5, 8 - Math.floor(floorNum / 25));
        let attempts = 0;
        while (rooms.length < numRooms && attempts < 200) {
            attempts++;
            const rw = randInt(minSize, maxSize), rh = randInt(minSize, maxSize);
            const rx = randInt(2, mapW - rw - 2), ry = randInt(2, mapH - rh - 2);
            let overlaps = false;
            for (const r of rooms) { if (rx < r.x + r.w + 1 && rx + rw + 1 > r.x && ry < r.y + r.h + 1 && ry + rh + 1 > r.y) { overlaps = true; break; } }
            if (!overlaps) rooms.push({ x: rx, y: ry, w: rw, h: rh, centerX: rx + Math.floor(rw / 2), centerY: ry + Math.floor(rh / 2) });
        }
        return rooms;
    }

    _connectRooms(map, a, b, mapW, mapH) {
        let cx = a.centerX, cy = a.centerY;
        const tx = b.centerX, ty = b.centerY;
        if (Math.random() > 0.5) {
            while (cx !== tx) { cx += cx < tx ? 1 : -1; if (cx > 0 && cx < mapW - 1 && cy > 0 && cy < mapH - 1) { map[cy][cx] = 0; if (cy + 1 < mapH - 1) map[cy + 1][cx] = 0; } }
            while (cy !== ty) { cy += cy < ty ? 1 : -1; if (cx > 0 && cx < mapW - 1 && cy > 0 && cy < mapH - 1) { map[cy][cx] = 0; if (cx + 1 < mapW - 1) map[cy][cx + 1] = 0; } }
        } else {
            while (cy !== ty) { cy += cy < ty ? 1 : -1; if (cx > 0 && cx < mapW - 1 && cy > 0 && cy < mapH - 1) { map[cy][cx] = 0; if (cx + 1 < mapW - 1) map[cy][cx + 1] = 0; } }
            while (cx !== tx) { cx += cx < tx ? 1 : -1; if (cx > 0 && cx < mapW - 1 && cy > 0 && cy < mapH - 1) { map[cy][cx] = 0; if (cy + 1 < mapH - 1) map[cy + 1][cx] = 0; } }
        }
    }

    _applyWallVariety(map, w, h, floorNum) {
        const types = [1];
        if (floorNum >= 10) types.push(2);
        if (floorNum >= 25) types.push(3);
        if (floorNum >= 50) types.push(4);
        if (floorNum >= 75) types.push(5);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (map[y][x] === 1) map[y][x] = randPick(types);
    }

    isNearExit(px, py) {
        if (!this.exitPos) return false;
        return distBetween(px, py, this.exitPos.x * TILE + TILE / 2, this.exitPos.y * TILE + TILE / 2) < TILE * 1.5;
    }
    markCleared() { this.floorCleared = true; }
    canAdvance() { return this.floorCleared && this.currentFloor < this.maxFloors; }

    _isConnected(map, startTx, startTy, goalTx, goalTy) {
        if (!map || map.length === 0 || !map[0]) return null;
        const h = map.length, w = map[0].length;
        if (startTx < 0 || startTx >= w || startTy < 0 || startTy >= h) return null;
        if (goalTx < 0 || goalTx >= w || goalTy < 0 || goalTy >= h) return null;
        const isWalkable = (c) => c === 0 || c === 9 || c === 10;
        if (!isWalkable(map[startTy][startTx]) || !isWalkable(map[goalTy][goalTx])) return null;

        const visited = new Uint8Array(w * h);
        const queue = [startTx, startTy];
        visited[startTy * w + startTx] = 1;
        let head = 0;
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        while (head < queue.length) {
            const cx = queue[head++];
            const cy = queue[head++];
            if (cx === goalTx && cy === goalTy) return visited;
            for (const [dx, dy] of dirs) {
                const nx = cx + dx, ny = cy + dy;
                if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                    const idx = ny * w + nx;
                    if (!visited[idx] && isWalkable(map[ny][nx])) {
                        visited[idx] = 1;
                        queue.push(nx, ny);
                    }
                }
            }
        }
        return null;
    }

    // ===== TERMİNAL: Kilitli oda + hackleme =====
    _placeTerminals(map, rooms, floorNum) {
        if (!rooms || rooms.length < 5 || Math.random() > 0.4) return;
        const h = map.length;
        const w = map[0] ? map[0].length : 0;
        const startRoom = rooms[0];
        const lastRoom = rooms[rooms.length - 1];
        const startTx = startRoom.centerX, startTy = startRoom.centerY;
        const goalTx = lastRoom.centerX, goalTy = lastRoom.centerY;

        // Orta odaları karıştır ve kritik yolu koparmayan ilk odayı seç
        const candidates = [];
        for (let i = 1; i <= rooms.length - 2; i++) candidates.push(i);
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = randInt(0, i);
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        for (const roomIdx of candidates) {
            const room = rooms[roomIdx];
            if (!room || room.w < 4 || room.h < 4) continue;

            const lockedTiles = [];
            for (let y = room.y; y < room.y + room.h; y++) {
                for (let x = room.x; x < room.x + room.w; x++) {
                    if (map[y] && map[y][x] === 0) {
                        const neighbors = [[y - 1, x], [y + 1, x], [y, x - 1], [y, x + 1]];
                        for (const [ny, nx] of neighbors) {
                            if (ny >= 0 && ny < h && nx >= 0 && nx < w && (map[ny][nx] === 0 || map[ny][nx] === 10)) {
                                const isOutside = (nx < room.x || nx >= room.x + room.w || ny < room.y || ny >= room.y + room.h);
                                if (isOutside && !lockedTiles.find(t => t.tx === x && t.ty === y)) {
                                    lockedTiles.push({ tx: x, ty: y });
                                }
                            }
                        }
                    }
                }
            }
            if (lockedTiles.length === 0) continue;

            // Geçici olarak kilitle ve BFS ile bağlantıyı doğrula
            for (const lt of lockedTiles) map[lt.ty][lt.tx] = 11;
            const visited = this._isConnected(map, startTx, startTy, goalTx, goalTy);
            if (!visited) {
                for (const lt of lockedTiles) map[lt.ty][lt.tx] = 0;
                continue;
            }

            // Oyuncunun ulaşabildiği taraftaki girişe terminali yerleştir
            let entry = lockedTiles[0];
            for (const lt of lockedTiles) {
                const adj = [[lt.ty - 1, lt.tx], [lt.ty + 1, lt.tx], [lt.ty, lt.tx - 1], [lt.ty, lt.tx + 1]];
                if (adj.some(([ny, nx]) => ny >= 0 && ny < h && nx >= 0 && nx < w && visited[ny * w + nx] === 1)) {
                    entry = lt;
                    break;
                }
            }

            const termX = entry.tx, termY = entry.ty;
            // 4 haneli [1-9] kod (Game.js Mastermind ipucu/geri bildirimi ile uyumlu)
            const code = Array.from({ length: 4 }, () => randInt(1, 9)).join('');
            this.terminals.push({
                x: termX * TILE + TILE / 2, y: termY * TILE + TILE / 2,
                tx: termX, ty: termY,
                hacked: false, code: code, lockedTiles: lockedTiles,
                attempts: 0,
                revealed: [false, false, false, false],
                hintIndex: randInt(0, 3)
            });
            return;
        }
    }

    // ===== KIRILABILIR DUVARLAR =====
    _placeCrackedWalls(map, rooms, floorNum) {
        const count = Math.min(3, 1 + Math.floor(floorNum / 20));
        let placed = 0;
        for (let attempt = 0; attempt < 100 && placed < count; attempt++) {
            const x = randInt(2, this.mapWidth - 3), y = randInt(2, this.mapHeight - 3);
            // Duvar olmalı ve bir tarafı boş olmalı
            if (map[y][x] > 0 && map[y][x] < 6) {
                // Hangi tarafta boşluk var?
                let openSide = null;
                if (map[y][x - 1] === 0) openSide = { dx: 1, dy: 0 };
                else if (map[y][x + 1] === 0) openSide = { dx: -1, dy: 0 };
                else if (map[y - 1][x] === 0) openSide = { dx: 0, dy: 1 };
                else if (map[y + 1][x] === 0) openSide = { dx: 0, dy: -1 };
                if (!openSide) continue;
                // Arkada tamamen mühürlü 1x1 gizli oda oluştur
                const bx = x + openSide.dx, by = y + openSide.dy;
                if (bx < 1 || bx >= this.mapWidth - 1 || by < 1 || by >= this.mapHeight - 1) continue;
                if (map[by][bx] > 0 && map[by][bx] < 6) {
                    const otherNeighbors = [[bx - 1, by], [bx + 1, by], [bx, by - 1], [bx, by + 1]]
                        .filter(([nx, ny]) => nx !== x || ny !== y);
                    const sealed = otherNeighbors.every(([nx, ny]) => map[ny][nx] > 0 && map[ny][nx] < 6);
                    if (!sealed) continue;

                    map[y][x] = 6; // Çatlak duvar
                    map[by][bx] = 0; // Gizli oda
                    this.crackedWalls.push({
                        x: x * TILE + TILE / 2, y: y * TILE + TILE / 2,
                        tx: x, ty: y, destroyed: false,
                        hiddenChest: { x: bx * TILE + TILE / 2, y: by * TILE + TILE / 2 }
                    });
                    placed++;
                }
            }
        }
    }

    // ===== TARETLER =====
    _placeTurrets(rooms, floorNum) {
        if (Math.random() > 0.35) return;
        const room = rooms[randInt(1, Math.max(1, rooms.length - 2))];
        if (!room) return;
        this.turrets.push({
            x: room.centerX * TILE + TILE / 2,
            y: room.centerY * TILE + TILE / 2,
            active: false, ammo: 15, cooldown: 0, angle: 0,
            range: 300, damage: 10, fireRate: 20
        });
    }
}
