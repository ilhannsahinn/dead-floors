// ============================================================
// utils.js — Yardımcı Fonksiyonlar ve Global Sabitler
// ============================================================

const TILE = 64;

function distBetween(x1, y1, x2, y2) {
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
}

function distBetweenSq(x1, y1, x2, y2) {
    return (x2 - x1) ** 2 + (y2 - y1) ** 2;
}

function applyFog(hexColor, fogFactor) {
    const r = parseInt(hexColor.slice(1, 3), 16);
    const g = parseInt(hexColor.slice(3, 5), 16);
    const b = parseInt(hexColor.slice(5, 7), 16);
    const fr = 5, fg = 5, fb = 8;
    return `rgb(${Math.round(r + (fr - r) * fogFactor)},${Math.round(g + (fg - g) * fogFactor)},${Math.round(b + (fb - b) * fogFactor)})`;
}

function lightenColor(hex, amount) {
    const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + amount);
    const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + amount);
    const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + amount);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function darkenColor(hex, amount) {
    const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - amount);
    const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - amount);
    const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - amount);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function normalizeAngle(a) { while (a < -Math.PI) a += 2 * Math.PI; while (a > Math.PI) a -= 2 * Math.PI; return a; }
function lerp(a, b, t) { return a + (b - a) * t; }

const WALL_COLORS = {
    1: { dark: '#3a3a3a', light: '#4a4a4a', top: '#555' },
    2: { dark: '#5a2a2a', light: '#6a3a3a', top: '#7a4a4a' },
    3: { dark: '#2a3a2a', light: '#3a4a3a', top: '#4a5a4a' },
    4: { dark: '#4a4a2a', light: '#5a5a3a', top: '#6a6a4a' },
    5: { dark: '#2a2a4a', light: '#3a3a5a', top: '#4a4a6a' },
    6: { dark: '#5a4a3a', light: '#6a5a4a', top: '#7a6a5a' }, // Çatlak duvar
    9: { dark: '#1a4a2a', light: '#2a6a3a', top: '#3a8a4a' },
    10: { dark: '#6a4a2a', light: '#7a5a3a', top: '#8a6a4a' }, // Kapı
    11: { dark: '#2a3a5a', light: '#3a4a6a', top: '#4a5a7a' }, // Kilitli kapı (terminal)
};

// BIOME SİSTEMİ
const BIOMES = {
    office: { name: 'Ofisler', ceiling: '#1a1a1a', floor: '#2a2a2a', fog: '#0a0a0a', walls: { 1: { dark: '#4a4a4a', light: '#5a5a5a', top: '#666' }, 2: { dark: '#5a3a2a', light: '#6a4a3a', top: '#7a5a4a' } } },
    lab: { name: 'Laboratuvar', ceiling: '#0a1a1a', floor: '#1a2a2a', fog: '#0a1a1a', walls: { 1: { dark: '#3a4a4a', light: '#4a5a5a', top: '#5a6a6a' }, 2: { dark: '#2a4a3a', light: '#3a5a4a', top: '#4a6a5a' } } },
    industrial: { name: 'Endüstriyel', ceiling: '#1a1a0a', floor: '#2a2a1a', fog: '#1a1a0a', walls: { 1: { dark: '#5a5a3a', light: '#6a6a4a', top: '#7a7a5a' }, 2: { dark: '#4a3a1a', light: '#5a4a2a', top: '#6a5a3a' } } },
    dark: { name: 'Karanlık Kat', ceiling: '#050505', floor: '#0a0a0a', fog: '#020202', walls: { 1: { dark: '#1a1a1a', light: '#2a2a2a', top: '#333' }, 2: { dark: '#2a1a1a', light: '#3a2a2a', top: '#4a3a3a' } } },
    rooftop: { name: 'Çatı Katı', ceiling: '#0a0a2a', floor: '#2a2a3a', fog: '#0a0a1a', walls: { 1: { dark: '#3a3a5a', light: '#4a4a6a', top: '#5a5a7a' }, 2: { dark: '#4a3a4a', light: '#5a4a5a', top: '#6a5a6a' } } },
};

function getBiome(floorNum) {
    if (floorNum <= 20) return 'office';
    if (floorNum <= 40) return 'lab';
    if (floorNum <= 60) return 'industrial';
    if (floorNum <= 80) return 'dark';
    return 'rooftop';
}

// ===== GÜNLÜK KULE (DAILY SEED) DETERMINISTIK PRNG =====
const _nativeRandom = Math.random.bind(Math);

function getDailySeedInfo() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${d}`;
    const displayDate = `${d}.${m}.${y}`;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < dateKey.length; i++) {
        h ^= dateKey.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return { dateKey, displayDate, seed: h };
}

function setSeededRandom(seedInt) {
    let a = (seedInt >>> 0) || 1;
    Math.random = function mulberry32() {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function clearSeededRandom() {
    Math.random = _nativeRandom;
}

function hashSeedCode(codeStr) {
    const s = String(codeStr || '').trim().toUpperCase();
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1234567;
}

function generateRandomSeedCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) {
        out += chars[Math.floor(_nativeRandom() * chars.length)];
    }
    return out;
}
