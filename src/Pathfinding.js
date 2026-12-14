// ============================================================
// Pathfinding.js — Hızlı A* Yol Bulma (Pooled Buffers + Min-Heap)
// ============================================================
// Haritayı tile bazlı navigasyon ızgarasına çevirir.
// Zombiler köşeleri dönerek, labirentlerde takılmadan oyuncuyu takip eder.

const ASTAR_DIRS = [
    -1, 0, 10,  1, 0, 10,
     0, -1, 10, 0, 1, 10,
    -1, -1, 14, 1, -1, 14,
    -1, 1, 14,  1, 1, 14
];

class Pathfinding {
    constructor() {
        this.grid = null;
        this.gridW = 0;
        this.gridH = 0;
        // Yol cache — her zombi için son hesaplanan yol
        this._pathCache = new Map();
        this._cacheAge = new Map();
        this.CACHE_TTL = 30; // frame

        // Önceden ayrılmış A* çalışma tamponları (GC sıfır)
        this._size = 0;
        this._gScore = null;
        this._fScore = null;
        this._cameFrom = null;
        this._closedStamp = null;
        this._openStamp = null;
        this._runId = 0;
        this._heap = null;
        this._heapLen = 0;
    }

    /**
     * Haritadan NavGrid oluştur
     * 0 = yürünebilir, 1 = duvar
     */
    buildNavGrid(map) {
        this.gridH = map.length;
        this.gridW = map[0].length;
        const size = this.gridW * this.gridH;
        this.grid = new Uint8Array(size);
        for (let y = 0; y < this.gridH; y++) {
            const rowOffset = y * this.gridW;
            const row = map[y];
            for (let x = 0; x < this.gridW; x++) {
                // 0 (boş), 9 (çıkış) ve 10 (kapalı kapı — zombiler kapıya gidip kırabilir) yürünebilir, 1..6 ve 11 engel
                const t = row[x];
                this.grid[rowOffset + x] = (t === 0 || t === 9 || t === 10) ? 0 : 1;
            }
        }
        if (this._size !== size) {
            this._size = size;
            this._gScore = new Float32Array(size);
            this._fScore = new Float32Array(size);
            this._cameFrom = new Int32Array(size);
            this._closedStamp = new Uint32Array(size);
            this._openStamp = new Uint32Array(size);
            this._heap = new Int32Array(size * 2);
            this._runId = 0;
        }
        this._pathCache.clear();
        this._cacheAge.clear();
    }

    worldToTile(wx, wy) {
        return { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) };
    }

    tileToWorld(tx, ty) {
        return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
    }

    /**
     * Cache'li A* — aynı zombi+hedef için sık hesaplamayı önler
     */
    findPathCached(zombieId, startWX, startWY, endWX, endWY, currentFrame) {
        const cacheAge = this._cacheAge.get(zombieId) || 0;
        const ttlStagger = this.CACHE_TTL + (zombieId % 30);

        if (currentFrame - cacheAge < ttlStagger) {
            const cached = this._pathCache.get(zombieId);
            if (cached && cached.length > 0) return cached;
        }

        const startX = Math.floor(startWX / TILE);
        const startY = Math.floor(startWY / TILE);
        const endX = Math.floor(endWX / TILE);
        const endY = Math.floor(endWY / TILE);
        const path = this._astar(startX, startY, endX, endY);

        this._pathCache.set(zombieId, path);
        this._cacheAge.set(zombieId, currentFrame);
        return path;
    }

    _heapPush(nodeIdx) {
        const heap = this._heap;
        const fScore = this._fScore;
        let i = this._heapLen++;
        heap[i] = nodeIdx;
        const nodeF = fScore[nodeIdx];
        while (i > 0) {
            const parent = (i - 1) >> 1;
            const pIdx = heap[parent];
            if (fScore[pIdx] <= nodeF) break;
            heap[i] = pIdx;
            heap[parent] = nodeIdx;
            i = parent;
        }
    }

    _heapPop() {
        const heap = this._heap;
        const fScore = this._fScore;
        const top = heap[0];
        const len = --this._heapLen;
        if (len > 0) {
            const last = heap[len];
            heap[0] = last;
            const lastF = fScore[last];
            let i = 0;
            while (true) {
                const left = (i << 1) + 1;
                if (left >= len) break;
                const right = left + 1;
                let smallest = left;
                if (right < len && fScore[heap[right]] < fScore[heap[left]]) {
                    smallest = right;
                }
                if (fScore[heap[smallest]] >= lastF) break;
                heap[i] = heap[smallest];
                heap[smallest] = last;
                i = smallest;
            }
        }
        return top;
    }

    /**
     * A* (A-Star) Algoritması — 8 yönlü, binary min-heap, zero-alloc tamponlar
     */
    _astar(sx, sy, ex, ey) {
        if (!this.grid) return [];
        const W = this.gridW, H = this.gridH;
        if (sx < 0 || sx >= W || sy < 0 || sy >= H) return [];
        if (ex < 0 || ex >= W || ey < 0 || ey >= H) return [];
        if (this.grid[ey * W + ex] === 1) return [];
        if (sx === ex && sy === ey) return [];

        // Stamp tabanlı sıfırlama: tüm diziyi her seferinde fill() yapmadan O(1) temizlik
        this._runId++;
        if (this._runId >= 0xfffffffe) {
            this._closedStamp.fill(0);
            this._openStamp.fill(0);
            this._runId = 1;
        }
        const runId = this._runId;
        const grid = this.grid;
        const gScore = this._gScore;
        const fScore = this._fScore;
        const cameFrom = this._cameFrom;
        const closedStamp = this._closedStamp;
        const openStamp = this._openStamp;

        const sIdx = sy * W + sx;
        const eIdx = ey * W + ex;

        gScore[sIdx] = 0;
        fScore[sIdx] = this._heuristic(sx, sy, ex, ey);
        cameFrom[sIdx] = -1;
        openStamp[sIdx] = runId;

        this._heapLen = 0;
        this._heapPush(sIdx);

        let iterations = 0;
        const MAX_ITER = 2000;

        while (this._heapLen > 0 && iterations < MAX_ITER) {
            iterations++;
            const currentIdx = this._heapPop();
            if (closedStamp[currentIdx] === runId) continue;

            if (currentIdx === eIdx) {
                return this._reconstructPath(cameFrom, currentIdx, W);
            }

            closedStamp[currentIdx] = runId;

            const cx = currentIdx % W;
            const cy = (currentIdx - cx) / W;
            const curG = gScore[currentIdx];

            for (let d = 0; d < 24; d += 3) {
                const dx = ASTAR_DIRS[d];
                const dy = ASTAR_DIRS[d + 1];
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;

                const nIdx = ny * W + nx;
                if (closedStamp[nIdx] === runId || grid[nIdx] === 1) continue;

                // Diagonal köşe kesme engeli
                if (dx !== 0 && dy !== 0) {
                    if (grid[cy * W + nx] === 1 || grid[ny * W + cx] === 1) continue;
                }

                const tentG = curG + ASTAR_DIRS[d + 2];
                if (openStamp[nIdx] !== runId || tentG < gScore[nIdx]) {
                    cameFrom[nIdx] = currentIdx;
                    gScore[nIdx] = tentG;
                    fScore[nIdx] = tentG + this._heuristic(nx, ny, ex, ey);
                    openStamp[nIdx] = runId;
                    if (this._heapLen < this._heap.length) {
                        this._heapPush(nIdx);
                    }
                }
            }
        }

        return [];
    }

    _heuristic(x1, y1, x2, y2) {
        const dx = x1 > x2 ? x1 - x2 : x2 - x1;
        const dy = y1 > y2 ? y1 - y2 : y2 - y1;
        return 10 * (dx + dy) - 6 * (dx < dy ? dx : dy);
    }

    _reconstructPath(cameFrom, endIdx, W) {
        const path = [];
        let cur = endIdx;
        while (cameFrom[cur] !== -1) {
            const x = cur % W;
            const y = (cur - x) / W;
            path.push({ x, y });
            cur = cameFrom[cur];
        }
        path.reverse();
        return path;
    }

    clearCache() {
        this._pathCache.clear();
        this._cacheAge.clear();
    }
}
