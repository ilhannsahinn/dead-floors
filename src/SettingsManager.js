// ============================================================
// SettingsManager.js — Ayarlar Yöneticisi
// ============================================================
// Fare hassasiyeti ve ses seviyelerini yönetir.
// Ayarlar localStorage'da kalıcı olarak saklanır.

class SettingsManager {
    constructor(audioManager) {
        this.audio = audioManager;
        this.renderer = null;

        // Varsayılan ayarlar
        this.settings = {
            sensitivity: 6,    // 1-20
            sfxVolume: 70,     // 0-100
            zombieVolume: 60,
            musicVolume: 40,
            masterVolume: 80,
            quality: 'medium', // 'low' | 'medium' | 'high'
            showFps: true,
            fov: 75,           // 70-100
            crosshairColor: '#ffffff',
            crosshairSize: 'medium'
        };

        // localStorage'dan yükle
        this._load();

        // DOM referansları
        this.sliders = {
            sensitivity: document.getElementById('sensitivity-slider'),
            sfx: document.getElementById('sfx-slider'),
            zombie: document.getElementById('zombie-sfx-slider'),
            music: document.getElementById('music-slider'),
            master: document.getElementById('master-slider'),
            fov: document.getElementById('fov-slider')
        };

        this.labels = {
            sensitivity: document.getElementById('sensitivity-val'),
            sfx: document.getElementById('sfx-val'),
            zombie: document.getElementById('zombie-sfx-val'),
            music: document.getElementById('music-val'),
            master: document.getElementById('master-val'),
            fov: document.getElementById('fov-val')
        };

        this.qualitySelect = document.getElementById('quality-select');
        this.crosshairColorSelect = document.getElementById('crosshair-color-select');
        this.crosshairSizeSelect = document.getElementById('crosshair-size-select');
        this.crosshairEl = document.getElementById('crosshair');
        this.fpsToggle = document.getElementById('fps-toggle');
        this.fpsCounterEl = document.getElementById('fps-counter');

        this._initUI();
        this._bindEvents();
    }

    bindRenderer(renderer) {
        this.renderer = renderer;
        this.applyGraphicsSettings();
    }

    /**
     * Fare hassasiyeti ölçeği (Standard FPS normalization)
     * 6 varsayılan (1.0). 1 en yavaş, 20 en hızlı.
     */
    get mouseSensitivity() {
        return this.settings.sensitivity / 6;
    }

    /**
     * UI'ı ayarlara göre başlat
     */
    _initUI() {
        if (this.sliders.sensitivity) this.sliders.sensitivity.value = this.settings.sensitivity;
        if (this.sliders.sfx) this.sliders.sfx.value = this.settings.sfxVolume;
        if (this.sliders.zombie) this.sliders.zombie.value = this.settings.zombieVolume;
        if (this.sliders.music) this.sliders.music.value = this.settings.musicVolume;
        if (this.sliders.master) this.sliders.master.value = this.settings.masterVolume;

        if (this.labels.sensitivity) this.labels.sensitivity.textContent = this.settings.sensitivity;
        if (this.labels.sfx) this.labels.sfx.textContent = this.settings.sfxVolume + '%';
        if (this.labels.zombie) this.labels.zombie.textContent = this.settings.zombieVolume + '%';
        if (this.labels.music) this.labels.music.textContent = this.settings.musicVolume + '%';
        if (this.labels.master) this.labels.master.textContent = this.settings.masterVolume + '%';

        if (this.qualitySelect) this.qualitySelect.value = this.settings.quality;
        if (this.sliders.fov) this.sliders.fov.value = this.settings.fov;
        if (this.labels.fov) this.labels.fov.textContent = this.settings.fov + '°';
        if (this.crosshairColorSelect) this.crosshairColorSelect.value = this.settings.crosshairColor;
        if (this.crosshairSizeSelect) this.crosshairSizeSelect.value = this.settings.crosshairSize;
        if (this.fpsToggle) this.fpsToggle.checked = !!this.settings.showFps;
        if (this.fpsCounterEl) this.fpsCounterEl.classList.toggle('hidden', !this.settings.showFps);
        this.applyCrosshairSettings();
    }

    /**
     * Slider eventlerini bağla
     */
    _bindEvents() {
        if (this.sliders.sensitivity) {
            this.sliders.sensitivity.addEventListener('input', (e) => {
                this.settings.sensitivity = this._validateNumber(parseInt(e.target.value, 10), 1, 20, this.settings.sensitivity);
                if (this.labels.sensitivity) this.labels.sensitivity.textContent = this.settings.sensitivity;
                this._save();
            });
        }

        if (this.sliders.sfx) {
            this.sliders.sfx.addEventListener('input', (e) => {
                this.settings.sfxVolume = this._validateNumber(parseInt(e.target.value, 10), 0, 100, this.settings.sfxVolume);
                if (this.labels.sfx) this.labels.sfx.textContent = this.settings.sfxVolume + '%';
                if (this.audio) this.audio.setVolume('sfx', this.settings.sfxVolume / 100);
                this._save();
            });
        }

        if (this.sliders.zombie) {
            this.sliders.zombie.addEventListener('input', (e) => {
                this.settings.zombieVolume = this._validateNumber(parseInt(e.target.value, 10), 0, 100, this.settings.zombieVolume);
                if (this.labels.zombie) this.labels.zombie.textContent = this.settings.zombieVolume + '%';
                if (this.audio) this.audio.setVolume('zombie', this.settings.zombieVolume / 100);
                this._save();
            });
        }

        if (this.sliders.music) {
            this.sliders.music.addEventListener('input', (e) => {
                this.settings.musicVolume = this._validateNumber(parseInt(e.target.value, 10), 0, 100, this.settings.musicVolume);
                if (this.labels.music) this.labels.music.textContent = this.settings.musicVolume + '%';
                if (this.audio) this.audio.setVolume('music', this.settings.musicVolume / 100);
                this._save();
            });
        }

        if (this.sliders.master) {
            this.sliders.master.addEventListener('input', (e) => {
                this.settings.masterVolume = this._validateNumber(parseInt(e.target.value, 10), 0, 100, this.settings.masterVolume);
                if (this.labels.master) this.labels.master.textContent = this.settings.masterVolume + '%';
                if (this.audio) this.audio.setVolume('master', this.settings.masterVolume / 100);
                this._save();
            });
        }

        if (this.qualitySelect) {
            this.qualitySelect.addEventListener('change', (e) => {
                const v = e.target.value;
                this.settings.quality = (v === 'low' || v === 'high') ? v : 'medium';
                this.applyGraphicsSettings();
                this._save();
            });
        }

        if (this.fpsToggle) {
            this.fpsToggle.addEventListener('change', (e) => {
                this.settings.showFps = !!e.target.checked;
                if (this.fpsCounterEl) this.fpsCounterEl.classList.toggle('hidden', !this.settings.showFps);
                this._save();
            });
        }

        if (this.sliders.fov) {
            this.sliders.fov.addEventListener('input', (e) => {
                this.settings.fov = this._validateNumber(parseInt(e.target.value, 10), 70, 100, this.settings.fov);
                if (this.labels.fov) this.labels.fov.textContent = this.settings.fov + '°';
                if (this.renderer && typeof this.renderer.setBaseFov === 'function') {
                    this.renderer.setBaseFov(this.settings.fov);
                }
                this._save();
            });
        }

        if (this.crosshairColorSelect) {
            this.crosshairColorSelect.addEventListener('change', (e) => {
                this.settings.crosshairColor = e.target.value || '#ffffff';
                this.applyCrosshairSettings();
                this._save();
            });
        }

        if (this.crosshairSizeSelect) {
            this.crosshairSizeSelect.addEventListener('change', (e) => {
                const v = e.target.value;
                this.settings.crosshairSize = (v === 'small' || v === 'large') ? v : 'medium';
                this.applyCrosshairSettings();
                this._save();
            });
        }
    }

    applyCrosshairSettings() {
        if (!this.crosshairEl) return;
        const scaleMap = { small: '0.78', medium: '1', large: '1.3' };
        this.crosshairEl.style.setProperty('--ch-color', this.settings.crosshairColor || '#ffffff');
        this.crosshairEl.style.setProperty('--ch-scale', scaleMap[this.settings.crosshairSize] || '1');
    }

    /**
     * Grafik kalitesi, FOV, nişangah ve FPS göstergesini uygula
     */
    applyGraphicsSettings() {
        if (this.renderer && typeof this.renderer.setQuality === 'function') {
            this.renderer.setQuality(this.settings.quality);
        }
        if (this.renderer && typeof this.renderer.setBaseFov === 'function') {
            this.renderer.setBaseFov(this.settings.fov);
        }
        if (this.fpsCounterEl) {
            this.fpsCounterEl.classList.toggle('hidden', !this.settings.showFps);
        }
        this.applyCrosshairSettings();
    }

    /**
     * Ses seviyelerini AudioManager'a uygula
     */
    applyAudioSettings() {
        this.audio.setVolume('master', this.settings.masterVolume / 100);
        this.audio.setVolume('sfx', this.settings.sfxVolume / 100);
        this.audio.setVolume('zombie', this.settings.zombieVolume / 100);
        this.audio.setVolume('music', this.settings.musicVolume / 100);
    }

    _save() {
        try {
            localStorage.setItem('deadFloors_settings', JSON.stringify(this.settings));
        } catch (e) { }
    }

    _validateNumber(val, min, max, fallback) {
        if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
        return Math.max(min, Math.min(max, val));
    }

    _load() {
        const defaults = {
            sensitivity: 6,
            sfxVolume: 70,
            zombieVolume: 60,
            musicVolume: 40,
            masterVolume: 80,
            quality: 'medium',
            showFps: true,
            fov: 75,
            crosshairColor: '#ffffff',
            crosshairSize: 'medium'
        };
        this.settings = { ...defaults };
        try {
            const saved = localStorage.getItem('deadFloors_settings');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    this.settings.sensitivity = this._validateNumber(parsed.sensitivity, 1, 20, defaults.sensitivity);
                    this.settings.sfxVolume = this._validateNumber(parsed.sfxVolume, 0, 100, defaults.sfxVolume);
                    this.settings.zombieVolume = this._validateNumber(parsed.zombieVolume, 0, 100, defaults.zombieVolume);
                    this.settings.musicVolume = this._validateNumber(parsed.musicVolume, 0, 100, defaults.musicVolume);
                    this.settings.masterVolume = this._validateNumber(parsed.masterVolume, 0, 100, defaults.masterVolume);
                    if (parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high') {
                        this.settings.quality = parsed.quality;
                    }
                    if (typeof parsed.showFps === 'boolean') {
                        this.settings.showFps = parsed.showFps;
                    }
                    this.settings.fov = this._validateNumber(parsed.fov, 70, 100, defaults.fov);
                    if (typeof parsed.crosshairColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.crosshairColor)) {
                        this.settings.crosshairColor = parsed.crosshairColor;
                    }
                    if (parsed.crosshairSize === 'small' || parsed.crosshairSize === 'medium' || parsed.crosshairSize === 'large') {
                        this.settings.crosshairSize = parsed.crosshairSize;
                    }
                }
            }
        } catch (e) { }
    }
}
