// ============================================================
// SpawnManager.js — Zombi ve Sandık Konumlandırma
// ============================================================

class SpawnManager {
    constructor() { this.spawnPoints = []; }

    analyzeMap(map, startOrOptions = null) {
        this.spawnPoints = [];
        if (!map || !map.length || !map[0] || !map[0].length) return;

        const mH = map.length;
        const mW = map[0].length;
        const isWalkable = (tx, ty) => {
            if (tx < 0 || tx >= mW || ty < 0 || ty >= mH) return false;
            const t = map[ty][tx];
            // 0 (boş), 9 (çıkış), 10 (kapı) ana bağlantıya dahil; 1..6 (çatlak duvar) ve 11 (kilitli terminal) kapalı sayılır
            return t === 0 || t === 9 || t === 10;
        };

        // Başlangıç tile'ını belirle (playerStart / rooms / çıkış tile 9 / en büyük bağlı bileşen)
        let startTile = null;
        if (startOrOptions) {
            if (Array.isArray(startOrOptions) && startOrOptions.length > 0 && typeof startOrOptions[0].centerX === 'number') {
                startTile = { x: startOrOptions[0].centerX, y: startOrOptions[0].centerY };
            } else if (typeof startOrOptions.tx === 'number' && typeof startOrOptions.ty === 'number') {
                startTile = { x: startOrOptions.tx, y: startOrOptions.ty };
            } else if (typeof startOrOptions.tileX === 'number' && typeof startOrOptions.tileY === 'number') {
                startTile = { x: startOrOptions.tileX, y: startOrOptions.tileY };
            } else if (startOrOptions.playerStart && typeof startOrOptions.playerStart.x === 'number') {
                startTile = { x: Math.floor(startOrOptions.playerStart.x / TILE), y: Math.floor(startOrOptions.playerStart.y / TILE) };
            } else if (typeof startOrOptions.x === 'number' && typeof startOrOptions.y === 'number') {
                startTile = { x: Math.floor(startOrOptions.x / TILE), y: Math.floor(startOrOptions.y / TILE) };
            }
        }

        if (!startTile || !isWalkable(startTile.x, startTile.y)) {
            startTile = null;
            for (let y = 0; y < mH && !startTile; y++) {
                for (let x = 0; x < mW; x++) {
                    if (map[y][x] === 9) {
                        startTile = { x, y };
                        break;
                    }
                }
            }
        }

        const bfsFrom = (sx, sy, visited) => {
            const comp = [];
            const queue = [sy * mW + sx];
            visited[sy * mW + sx] = 1;
            let head = 0;
            while (head < queue.length) {
                const cur = queue[head++];
                const cx = cur % mW;
                const cy = (cur - cx) / mW;
                comp.push({ x: cx, y: cy });
                const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                for (const [dx, dy] of dirs) {
                    const nx = cx + dx, ny = cy + dy;
                    if (!isWalkable(nx, ny)) continue;
                    const nIdx = ny * mW + nx;
                    if (!visited[nIdx]) {
                        visited[nIdx] = 1;
                        queue.push(nIdx);
                    }
                }
            }
            return comp;
        };

        const visited = new Uint8Array(mW * mH);
        let reachable = [];
        if (startTile) {
            reachable = bfsFrom(startTile.x, startTile.y, visited);
        } else {
            // Çıkış veya başlangıç verilmediyse en büyük bağlı bileşeni seç (mühürlü gizli odaları dışla)
            for (let y = 0; y < mH; y++) {
                for (let x = 0; x < mW; x++) {
                    if (isWalkable(x, y) && !visited[y * mW + x]) {
                        const comp = bfsFrom(x, y, visited);
                        if (comp.length > reachable.length) reachable = comp;
                    }
                }
            }
        }

        for (const tile of reachable) {
            if (map[tile.y][tile.x] === 0) {
                this.spawnPoints.push({
                    x: tile.x * TILE + TILE / 2,
                    y: tile.y * TILE + TILE / 2,
                    tileX: tile.x,
                    tileY: tile.y
                });
            }
        }
    }

    getRandomSpawn(avoidX, avoidY, minDist = 300) {
        const valid = this.spawnPoints.filter(sp => distBetween(sp.x, sp.y, avoidX, avoidY) >= minDist);
        if (valid.length === 0) return this.spawnPoints.length > 0 ? randPick(this.spawnPoints) : null;
        return randPick(valid);
    }

    generateChestSpawns(rooms, chestCount) {
        const spawns = [];
        const shuffled = [...rooms].sort(() => Math.random() - 0.5);
        for (let i = 0; i < chestCount && i < shuffled.length; i++) {
            const r = shuffled[i];
            spawns.push({ x: (r.x + randInt(1, r.w - 2)) * TILE + TILE / 2, y: (r.y + randInt(1, r.h - 2)) * TILE + TILE / 2, opened: false });
        }
        return spawns;
    }

    generateZombieSpawns(count, playerX, playerY) {
        const spawns = [];
        for (let i = 0; i < count; i++) { const sp = this.getRandomSpawn(playerX, playerY, 400); if (sp) spawns.push({ x: sp.x, y: sp.y }); }
        return spawns;
    }
}
