// ============================================================
// AudioManager.js — Temiz Dark-Ambient + 3D Spatial + Pooled SFX
// ============================================================

class AudioManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.compressor = null;
        this.sfxGain = null;
        this.zombieGain = null;
        this.musicGain = null;
        this.volumes = { master: 0.8, sfx: 0.7, zombie: 0.6, music: 0.4 };

        this.musicPlaying = false;
        this.musicNodes = [];
        this._musicBus = null;
        this._listenerUpdated = false;
        this._adaptiveTick = 0;
        this._lastAdaptiveTime = -1;

        // Paylaşımlı (pre-allocated) ses buffer'ları — sıfır GC yükü
        this._whiteNoiseBuf = null;
        this._brownNoiseBuf = null;

        // Kalp atışı zamanlayıcısı (kritik can)
        this._heartbeatTimer = null;
        this._heartbeatIntensity = 0;
        this._heartbeatIntervalMs = 900;

        // Zombi ve efekt sesleri için spam / üst üste binme engelleme
        this._lastMoanTime = 0;
        this._lastAttackTime = 0;
        this._lastDeathTime = 0;
        this._lastEmptyClickTime = 0;
        this._lastHitSoundTime = 0;
        this._activeZombieVoices = 0;
        this._maxZombieVoices = 6;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();

            // Master limiter/compressor: çoklu patlama/silah anında dijital kırpılmayı (clipping) önler
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -10;
            this.compressor.knee.value = 12;
            this.compressor.ratio.value = 6;
            this.compressor.attack.value = 0.003;
            this.compressor.release.value = 0.15;
            this.compressor.connect(this.ctx.destination);

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.volumes.master;
            this.masterGain.connect(this.compressor);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this.volumes.sfx;
            this.sfxGain.connect(this.masterGain);

            this.zombieGain = this.ctx.createGain();
            this.zombieGain.gain.value = this.volumes.zombie;
            this.zombieGain.connect(this.masterGain);

            this.musicGain = this.ctx.createGain();
            this.musicGain.gain.value = this.volumes.music;
            this.musicGain.connect(this.masterGain);

            this._initSharedBuffers();
        }
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
            const res = this.ctx.resume();
            if (res && typeof res.catch === 'function') res.catch(() => {});
        }
    }

    _initSharedBuffers() {
        if (!this.ctx) return;
        const sr = this.ctx.sampleRate || 44100;

        // 1. Paylaşımlı Beyaz Gürültü (2 sn) — silah, patlama ve darbeler için
        const wLen = Math.floor(sr * 2);
        const wBuf = this.ctx.createBuffer(1, wLen, sr);
        const wData = wBuf.getChannelData(0);
        for (let i = 0; i < wLen; i++) {
            wData[i] = Math.random() * 2 - 1;
        }
        this._whiteNoiseBuf = wBuf;

        // 2. Yumuşak, dikişsiz (crossfade'li) Kahverengi Gürültü (6 sn) — temiz oda/koridor ambiyansı için
        const bLen = Math.floor(sr * 6);
        const bBuf = this.ctx.createBuffer(1, bLen, sr);
        const bData = bBuf.getChannelData(0);
        let lastOut = 0;
        let maxAmp = 0.001;
        for (let i = 0; i < bLen; i++) {
            const white = Math.random() * 2 - 1;
            lastOut = (lastOut + 0.02 * white) / 1.02;
            bData[i] = lastOut;
            const a = Math.abs(lastOut);
            if (a > maxAmp) maxAmp = a;
        }
        // Normalizasyon + döngü noktasında çıtırtıyı önlemek için yumuşak crossfade
        const norm = 0.5 / maxAmp;
        for (let i = 0; i < bLen; i++) bData[i] *= norm;
        const fadeSamples = Math.floor(sr * 0.25);
        for (let i = 0; i < fadeSamples; i++) {
            const alpha = i / fadeSamples;
            const tailIdx = bLen - fadeSamples + i;
            bData[i] = bData[i] * alpha + bData[tailIdx] * (1 - alpha);
        }
        this._brownNoiseBuf = bBuf;
    }

    setVolume(category, value) {
        const clamped = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0.5;
        this.volumes[category] = clamped;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const apply = (node) => {
            if (!node) return;
            if (typeof node.gain.setTargetAtTime === 'function') {
                node.gain.setTargetAtTime(clamped, t, 0.025);
            } else {
                node.gain.value = clamped;
            }
        };
        switch (category) {
            case 'master': apply(this.masterGain); break;
            case 'sfx': apply(this.sfxGain); break;
            case 'zombie': apply(this.zombieGain); break;
            case 'music': apply(this.musicGain); break;
        }
    }

    // ===== 3D Listener Güncelleme =====
    updateListener(playerX, playerY, playerAngle) {
        if (!this.ctx || !this.ctx.listener) return;
        if (!Number.isFinite(playerX) || !Number.isFinite(playerY) || !Number.isFinite(playerAngle)) return;
        const tile = (typeof TILE === 'number' && TILE > 0) ? TILE : 64;
        const px = playerX / tile;
        const pz = playerY / tile;
        const fx = Math.sin(playerAngle);
        const fz = -Math.cos(playerAngle);
        if (!Number.isFinite(px) || !Number.isFinite(pz) || !Number.isFinite(fx) || !Number.isFinite(fz)) return;
        const l = this.ctx.listener;
        if (l.positionX) {
            l.positionX.value = px;
            l.positionY.value = 0;
            l.positionZ.value = pz;
            l.forwardX.value = fx;
            l.forwardY.value = 0;
            l.forwardZ.value = fz;
            l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
        } else if (typeof l.setPosition === 'function' && typeof l.setOrientation === 'function') {
            l.setPosition(px, 0, pz);
            l.setOrientation(fx, 0, fz, 0, 1, 0);
        }
    }

    // ===== 3D Spatial Panner (Equalpower: hafif CPU, temiz yön hissi) =====
    _createPanner(x, y) {
        if (!this.ctx || !Number.isFinite(x) || !Number.isFinite(y)) return null;
        const tile = (typeof TILE === 'number' && TILE > 0) ? TILE : 64;
        const px = x / tile;
        const pz = y / tile;
        if (!Number.isFinite(px) || !Number.isFinite(pz)) return null;
        const panner = this.ctx.createPanner();
        panner.panningModel = 'equalpower';
        panner.distanceModel = 'inverse';
        panner.refDistance = 1.2;
        panner.maxDistance = 16;
        panner.rolloffFactor = 1.4;
        panner.coneInnerAngle = 360;
        panner.coneOuterAngle = 360;
        panner.positionX.value = px;
        panner.positionY.value = 0;
        panner.positionZ.value = pz;
        return panner;
    }

    // ===== SİLAH SESLERİ (Tok, katmanlı, sıfır GC) =====
    playPistol() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const pitchJitter = 0.96 + Math.random() * 0.08;

        // 1. Namlu patlaması (keskin orta-üst frekans)
        const { src: noise, offset } = this._createNoiseSource(0.11);
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 500;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1900 * pitchJitter, t);
        bp.frequency.exponentialRampToValueAtTime(700, t + 0.09);
        bp.Q.value = 0.9;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.55, t + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        noise.connect(hp); hp.connect(bp); bp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.12);

        // 2. Gövde darbesi (tok alt frekans)
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(185 * pitchJitter, t);
        o.frequency.exponentialRampToValueAtTime(46, t + 0.075);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.5, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        o.connect(og); og.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.095);
    }

    playShotgun() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const pitchJitter = 0.95 + Math.random() * 0.1;

        // 1. Geniş, ağır barut patlaması
        const { src: noise, offset } = this._createNoiseSource(0.28);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3200 * pitchJitter, t);
        lp.frequency.exponentialRampToValueAtTime(240, t + 0.24);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.85, t + 0.005);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
        noise.connect(lp); lp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.28);

        // 2. Göğüs titreten bas darbe
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(115 * pitchJitter, t);
        o.frequency.exponentialRampToValueAtTime(28, t + 0.17);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.75, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
        o.connect(og); og.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.22);

        // 3. Hafif mekanik pompa tıkırtısı (0.19s sonra)
        const { src: click, offset: cOff } = this._createNoiseSource(0.04);
        const cf = this.ctx.createBiquadFilter();
        cf.type = 'bandpass'; cf.frequency.value = 1400; cf.Q.value = 2.0;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.001, t + 0.19);
        cg.gain.linearRampToValueAtTime(0.14, t + 0.195);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
        click.connect(cf); cf.connect(cg); cg.connect(this.sfxGain);
        click.start(t + 0.19, cOff, 0.045);
    }

    playRifle() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const pitchJitter = 0.94 + Math.random() * 0.12;

        // 1. Keskin taktiksel çatırtı
        const { src: noise, offset } = this._createNoiseSource(0.085);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2400 * pitchJitter, t);
        bp.frequency.exponentialRampToValueAtTime(900, t + 0.075);
        bp.Q.value = 1.1;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.48, t + 0.003);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        noise.connect(bp); bp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.085);

        // 2. Temiz üçgen darbe (ham square yerine)
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(215 * pitchJitter, t);
        o.frequency.exponentialRampToValueAtTime(62, t + 0.055);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.32, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        o.connect(og); og.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.07);
    }

    playSniper() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        // Süpersonik yüksek kalibre patlama + derin bas
        const { src: noise, offset } = this._createNoiseSource(0.32);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2800, t);
        bp.frequency.exponentialRampToValueAtTime(320, t + 0.28);
        bp.Q.value = 0.7;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.9, t + 0.004);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        noise.connect(bp); bp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.32);

        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(140, t);
        o.frequency.exponentialRampToValueAtTime(26, t + 0.22);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.8, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(og); og.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.26);
    }

    playFlamethrower() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (this._lastFlameTime && t - this._lastFlameTime < 0.075) return;
        this._lastFlameTime = t;
        const { src: noise, offset } = this._createNoiseSource(0.14);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(420 + Math.random() * 140, t);
        lp.Q.value = 0.9;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.34, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        noise.connect(lp); lp.connect(g); g.connect(this.sfxGain);
        noise.start(t, offset, 0.14);
    }

    playGunshot(weaponIndex) {
        const fn = [null, this.playPistol, this.playShotgun, this.playRifle, this.playSniper, this.playFlamethrower][weaponIndex];
        if (fn) fn.call(this);
    }

    playReload() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        // İki aşamalı mekanik şarjör sesi (çıkar + tak)
        const clicks = [
            { delay: 0.0, freq: 1100, dur: 0.045, vol: 0.18 },
            { delay: 0.14, freq: 1650, dur: 0.055, vol: 0.24 }
        ];
        clicks.forEach(c => {
            const { src, offset } = this._createNoiseSource(c.dur);
            const f = this.ctx.createBiquadFilter();
            f.type = 'bandpass'; f.frequency.value = c.freq; f.Q.value = 3.2;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, t + c.delay);
            g.gain.linearRampToValueAtTime(c.vol, t + c.delay + 0.005);
            g.gain.exponentialRampToValueAtTime(0.001, t + c.delay + c.dur);
            src.connect(f); f.connect(g); g.connect(this.sfxGain);
            src.start(t + c.delay, offset, c.dur + 0.01);
        });
    }

    // ===== 3D ZOMBİ SESLERİ (Organik formantlı, spam korumalı) =====
    _acquireZombieVoice(durSec) {
        if (this._activeZombieVoices >= this._maxZombieVoices) return false;
        this._activeZombieVoices++;
        setTimeout(() => {
            this._activeZombieVoices = Math.max(0, this._activeZombieVoices - 1);
        }, Math.ceil(durSec * 1000) + 40);
        return true;
    }

    playZombieMoan3D(zx, zy) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (t - this._lastMoanTime < 0.35) return;
        const dur = 0.65 + Math.random() * 0.45;
        if (!this._acquireZombieVoice(dur)) return;

        const panner = this._createPanner(zx, zy);
        if (!panner) return;
        this._lastMoanTime = t;

        // 1. Gırtlaksı alt ton (triangle + yumuşak formant filtresi — vızıldayan sawtooth yerine)
        const baseFreq = 92 + Math.random() * 34;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(baseFreq, t);
        osc.frequency.linearRampToValueAtTime(baseFreq * 0.78, t + dur * 0.55);
        osc.frequency.linearRampToValueAtTime(baseFreq * 0.68, t + dur);

        const formant = this.ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(320 + Math.random() * 120, t);
        formant.frequency.linearRampToValueAtTime(220, t + dur);
        formant.Q.value = 2.2;

        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.001, t);
        og.gain.linearRampToValueAtTime(0.16, t + 0.14);
        og.gain.linearRampToValueAtTime(0.11, t + dur * 0.65);
        og.gain.exponentialRampToValueAtTime(0.001, t + dur);

        osc.connect(formant); formant.connect(og); og.connect(panner);

        // 2. Hırıltılı nefes katmanı
        const { src: breath, offset } = this._createNoiseSource(dur);
        const bf = this.ctx.createBiquadFilter();
        bf.type = 'bandpass';
        bf.frequency.value = 520 + Math.random() * 160;
        bf.Q.value = 2.8;
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(0.07, t + 0.12);
        bg.gain.exponentialRampToValueAtTime(0.001, t + dur);

        breath.connect(bf); bf.connect(bg); bg.connect(panner);
        panner.connect(this.zombieGain);

        osc.start(t); osc.stop(t + dur + 0.02);
        breath.start(t, offset, dur + 0.02);
    }

    playZombieAttack3D(zx, zy) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (t - this._lastAttackTime < 0.18) return;
        if (!this._acquireZombieVoice(0.28)) return;

        const panner = this._createPanner(zx, zy);
        if (!panner) return;
        this._lastAttackTime = t;

        // Hızlı hırlama + pençe/ısırık darbesi
        const { src: noise, offset } = this._createNoiseSource(0.22);
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(650, t);
        f.frequency.exponentialRampToValueAtTime(220, t + 0.2);
        f.Q.value = 1.8;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.22, t + 0.02);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        noise.connect(f); f.connect(ng); ng.connect(panner);

        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(145, t);
        o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.18, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(og); og.connect(panner);

        panner.connect(this.zombieGain);
        noise.start(t, offset, 0.23);
        o.start(t); o.stop(t + 0.19);
    }

    playZombieDeath3D(zx, zy) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (t - this._lastDeathTime < 0.12) return;
        if (!this._acquireZombieVoice(0.42)) return;

        const panner = this._createPanner(zx, zy);
        if (!panner) return;
        this._lastDeathTime = t;

        // Sönen inleme + yere düşme sesi
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(115 + Math.random() * 20, t);
        o.frequency.exponentialRampToValueAtTime(38, t + 0.38);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 280;
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.001, t);
        og.gain.linearRampToValueAtTime(0.2, t + 0.03);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        o.connect(lp); lp.connect(og); og.connect(panner);

        const { src: thud, offset } = this._createNoiseSource(0.16);
        const tf = this.ctx.createBiquadFilter();
        tf.type = 'lowpass'; tf.frequency.value = 260;
        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(0.001, t + 0.12);
        tg.gain.linearRampToValueAtTime(0.16, t + 0.14);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        thud.connect(tf); tf.connect(tg); tg.connect(panner);

        panner.connect(this.zombieGain);
        o.start(t); o.stop(t + 0.42);
        thud.start(t + 0.12, offset, 0.17);
    }

    // ===== PATLAMA SESİ (Varil / Gaz Borusu) =====
    playExplosion() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;

        const { src: noise, offset } = this._createNoiseSource(0.65);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1800, t);
        lp.frequency.exponentialRampToValueAtTime(95, t + 0.55);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.95, t + 0.01);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
        noise.connect(lp); lp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.66);

        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(78, t);
        o.frequency.exponentialRampToValueAtTime(20, t + 0.36);
        const og = this.ctx.createGain();
        og.gain.setValueAtTime(0.85, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        o.connect(og); og.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.46);
    }

    // ===== İTME / LEVYE SESİ =====
    playPush() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const { src: noise, offset } = this._createNoiseSource(0.14);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(520, t);
        bp.frequency.exponentialRampToValueAtTime(180, t + 0.13);
        bp.Q.value = 1.0;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, t);
        ng.gain.linearRampToValueAtTime(0.28, t + 0.015);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        noise.connect(bp); bp.connect(ng); ng.connect(this.sfxGain);
        noise.start(t, offset, 0.15);
    }

    // ===== VURUŞ HİSSİ: HITMARKER, HEADSHOT, BOŞ ŞARJÖR, ADIM =====
    playHitmarker() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (t - this._lastHitSoundTime < 0.04) return;
        this._lastHitSoundTime = t;
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(980, t);
        o.frequency.exponentialRampToValueAtTime(420, t + 0.028);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
        o.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.035);
    }

    playHeadshot() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this._lastHitSoundTime = t;
        // Keskin kafa vuruşu "ding" + kısa yüksek harmonik
        [1320, 2640].forEach((freq, idx) => {
            const o = this.ctx.createOscillator();
            o.type = 'sine';
            o.frequency.setValueAtTime(freq, t);
            o.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.13);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.11, t + 0.004);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
            o.connect(g); g.connect(this.sfxGain);
            o.start(t); o.stop(t + 0.15);
        });
    }

    playEmptyClick() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (t - this._lastEmptyClickTime < 0.22) return;
        this._lastEmptyClickTime = t;
        const { src, offset } = this._createNoiseSource(0.03);
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 2300; f.Q.value = 4.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        src.connect(f); f.connect(g); g.connect(this.sfxGain);
        src.start(t, offset, 0.032);
    }

    playFootstep() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const { src, offset } = this._createNoiseSource(0.06);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 180 + Math.random() * 80;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.03, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        src.connect(lp); lp.connect(g); g.connect(this.sfxGain);
        src.start(t, offset, 0.062);
    }

    playGrenadeBounce() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(1450, t);
        o.frequency.exponentialRampToValueAtTime(620, t + 0.045);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        o.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.055);
    }

    playCursedChest() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        // Karanlık uğursuz akor + metalik çınlama
        [110, 130.81, 164.81, 659.25].forEach((freq, i) => {
            const o = this.ctx.createOscillator();
            o.type = i < 3 ? 'sawtooth' : 'sine';
            o.frequency.setValueAtTime(freq, t);
            o.frequency.exponentialRampToValueAtTime(freq * 0.92, t + 0.65);
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = i < 3 ? 340 : 1800;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(i < 3 ? 0.11 : 0.14, t + 0.04);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
            o.connect(lp); lp.connect(g); g.connect(this.sfxGain);
            o.start(t); o.stop(t + 0.72);
        });
    }

    playBossSiren() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        // İki dalgalı derin acil durum boss sireni
        for (let w = 0; w < 2; w++) {
            const st = t + w * 0.82;
            const o = this.ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(185, st);
            o.frequency.linearRampToValueAtTime(370, st + 0.38);
            o.frequency.linearRampToValueAtTime(175, st + 0.78);
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 620;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, st);
            g.gain.linearRampToValueAtTime(0.18, st + 0.08);
            g.gain.linearRampToValueAtTime(0.15, st + 0.55);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.8);
            o.connect(lp); lp.connect(g); g.connect(this.sfxGain);
            o.start(st); o.stop(st + 0.82);
        }
    }

    // ===== UI SESLERİ =====
    playChestOpen() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(380, t);
        o.frequency.exponentialRampToValueAtTime(760, t + 0.14);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.18, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        o.connect(g); g.connect(this.sfxGain);
        o.start(t); o.stop(t + 0.21);
    }

    playFloorClear() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
            const o = this.ctx.createOscillator();
            o.type = 'sine';
            o.frequency.value = freq;
            const g = this.ctx.createGain();
            const start = t + i * 0.11;
            g.gain.setValueAtTime(0.001, start);
            g.gain.linearRampToValueAtTime(0.14, start + 0.03);
            g.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
            o.connect(g); g.connect(this.sfxGain);
            o.start(start); o.stop(start + 0.36);
        });
    }

    playPerkSelect() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        [587.33, 739.99, 880.0].forEach((freq, i) => {
            const o = this.ctx.createOscillator();
            o.type = 'triangle';
            o.frequency.value = freq;
            const g = this.ctx.createGain();
            const start = t + i * 0.075;
            g.gain.setValueAtTime(0.001, start);
            g.gain.linearRampToValueAtTime(0.11, start + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
            o.connect(g); g.connect(this.sfxGain);
            o.start(start); o.stop(start + 0.24);
        });
    }

    // ===== TEMİZ ADAPTİF DARK-AMBIENT (Vızıltısız, parazitsiz, çıtırtısız) =====
    startAmbientMusic() {
        if (!this.ctx || this.musicPlaying) return;
        this.musicPlaying = true;
        this._adaptiveTick = 0;
        this._lastAdaptiveTime = -1;
        this._heartbeatIntensity = 0;

        const t = this.ctx.currentTime;

        // Tüm ambiyans katmanlarını yumuşak fade-in/out için tek bir bus'ta topla
        this._musicBus = this.ctx.createGain();
        this._musicBus.gain.setValueAtTime(0.001, t);
        this._musicBus.gain.linearRampToValueAtTime(1.0, t + 1.2);
        this._musicBus.connect(this.musicGain);

        // 1. Temiz Bina/Koridor Oda Tonu (Dikişsiz Brown Noise -> 35-150 Hz yumuşak bant)
        this._roomSrc = this.ctx.createBufferSource();
        this._roomSrc.buffer = this._brownNoiseBuf;
        this._roomSrc.loop = true;

        this._roomHP = this.ctx.createBiquadFilter();
        this._roomHP.type = 'highpass';
        this._roomHP.frequency.value = 35;

        this._roomLP = this.ctx.createBiquadFilter();
        this._roomLP.type = 'lowpass';
        this._roomLP.frequency.value = 150;
        this._roomLP.Q.value = 0.7;

        this._roomGain = this.ctx.createGain();
        this._roomGain.gain.value = 0.055;

        this._roomSrc.connect(this._roomHP);
        this._roomHP.connect(this._roomLP);
        this._roomLP.connect(this._roomGain);
        this._roomGain.connect(this._musicBus);
        this._roomSrc.start(t);

        // 2. Sinematik Dark-Ambient Pad (Temiz D2=73.42Hz + A2=110Hz beşli aralık, uğultusuz)
        this._padFilter = this.ctx.createBiquadFilter();
        this._padFilter.type = 'lowpass';
        this._padFilter.frequency.value = 175;
        this._padFilter.Q.value = 0.7;

        this._padGain = this.ctx.createGain();
        this._padGain.gain.value = 0.036;

        this._pad1 = this.ctx.createOscillator();
        this._pad1.type = 'sine';
        this._pad1.frequency.value = 73.42; // D2

        this._pad2 = this.ctx.createOscillator();
        this._pad2.type = 'sine';
        this._pad2.frequency.value = 110.0; // A2 (temiz beşli, vızıltılı çarpma yok)

        this._pad2Mix = this.ctx.createGain();
        this._pad2Mix.gain.value = 0.45;

        // Çok yavaş nefes alma (breathing) LFO'su — filtreyi hafifçe açıp kapatır
        this._lfo = this.ctx.createOscillator();
        this._lfo.type = 'sine';
        this._lfo.frequency.value = 0.07;
        this._lfoGain = this.ctx.createGain();
        this._lfoGain.gain.value = 28;
        this._lfo.connect(this._lfoGain);
        this._lfoGain.connect(this._padFilter.frequency);

        this._pad1.connect(this._padFilter);
        this._pad2.connect(this._pad2Mix);
        this._pad2Mix.connect(this._padFilter);
        this._padFilter.connect(this._padGain);
        this._padGain.connect(this._musicBus);

        this._pad1.start(t);
        this._pad2.start(t);
        this._lfo.start(t);

        this.musicNodes = [this._roomSrc, this._pad1, this._pad2, this._lfo];
    }

    _scheduleHeartbeatTick() {
        if (!this.musicPlaying || !this.ctx || this._heartbeatIntensity <= 0.01) {
            this._heartbeatTimer = null;
            return;
        }
        this._playHeartbeatPulse(this._heartbeatIntensity);
        this._heartbeatTimer = setTimeout(() => this._scheduleHeartbeatTick(), this._heartbeatIntervalMs);
    }

    _playHeartbeatPulse(intensity) {
        if (!this.ctx || !this._musicBus) return;
        const t = this.ctx.currentTime;
        const vol = Math.min(0.22, intensity * 0.22);

        // Temiz "lub-dub" çift kalp atışı (sıfır çıtırtı, yumuşak zarf)
        const beats = [
            { delay: 0.0, fStart: 62, fEnd: 36, gain: vol, dur: 0.13 },
            { delay: 0.17, fStart: 54, fEnd: 32, gain: vol * 0.68, dur: 0.11 }
        ];
        beats.forEach(b => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(b.fStart, t + b.delay);
            osc.frequency.exponentialRampToValueAtTime(b.fEnd, t + b.delay + b.dur);

            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t + b.delay);
            g.gain.linearRampToValueAtTime(b.gain, t + b.delay + 0.022);
            g.gain.exponentialRampToValueAtTime(0.0001, t + b.delay + b.dur);

            osc.connect(g);
            g.connect(this._musicBus);
            osc.start(t + b.delay);
            osc.stop(t + b.delay + b.dur + 0.015);
        });
    }

    _scheduleRamp(param, target, duration, t) {
        if (!param || !Number.isFinite(target) || !Number.isFinite(t)) return;
        if (typeof param.setTargetAtTime === 'function') {
            param.setTargetAtTime(target, t, Math.max(0.05, duration * 0.35));
        } else {
            param.value = target;
        }
    }

    /**
     * Adaptive Audio — her frame çağrılır (dahili throttle ile)
     * @param {number} healthPct - 0-1 sağlık yüzdesi
     * @param {number} nearbyZombies - yakındaki zombi sayısı
     * @param {number} totalZombies - toplam zombi
     */
    updateAdaptiveMusic(healthPct, nearbyZombies, totalZombies) {
        if (!this.ctx || !this.musicPlaying) return;
        const t = this.ctx.currentTime;
        if (!Number.isFinite(t)) return;
        const tick = this._adaptiveTick++;
        const elapsed = this._lastAdaptiveTime >= 0 ? (t - this._lastAdaptiveTime) : Infinity;
        if (tick % 12 !== 0 && elapsed < 0.25) return;
        this._lastAdaptiveTime = t;

        const hp = Number.isFinite(healthPct) ? Math.max(0, Math.min(1, healthPct)) : 1;
        const near = Number.isFinite(nearbyZombies) ? Math.max(0, nearbyZombies) : 0;
        const danger = Math.min(1, near / 5);

        // Tehlike arttıkça oda tonu hafif derinleşir, pad filtresi biraz açılır (temiz gerilim)
        if (this._roomGain) this._scheduleRamp(this._roomGain.gain, 0.055 + danger * 0.04, 0.5, t);
        if (this._roomLP) this._scheduleRamp(this._roomLP.frequency, 150 + danger * 70, 0.5, t);

        if (this._padGain) this._scheduleRamp(this._padGain.gain, 0.036 + danger * 0.03, 0.6, t);
        if (this._padFilter) this._scheduleRamp(this._padFilter.frequency, 175 + danger * 95, 0.6, t);
        if (this._lfo) this._scheduleRamp(this._lfo.frequency, 0.07 + danger * 0.12, 0.5, t);

        // Kritik can kalp atışı (< %30 can)
        if (hp < 0.3) {
            const severity = (0.3 - hp) / 0.3; // 0..1
            this._heartbeatIntensity = 0.25 + severity * 0.75;
            this._heartbeatIntervalMs = Math.round(920 - severity * 380); // 920ms -> 540ms
            if (!this._heartbeatTimer) {
                this._scheduleHeartbeatTick();
            }
        } else {
            this._heartbeatIntensity = 0;
            if (this._heartbeatTimer) {
                clearTimeout(this._heartbeatTimer);
                this._heartbeatTimer = null;
            }
        }
    }

    setPaused(paused) {
        if (!this.ctx) return;
        if (paused) {
            if (this._heartbeatTimer) {
                clearTimeout(this._heartbeatTimer);
                this._heartbeatTimer = null;
            }
            if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
                const res = this.ctx.suspend();
                if (res && typeof res.catch === 'function') res.catch(() => {});
            }
        } else {
            if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
                const res = this.ctx.resume();
                if (res && typeof res.catch === 'function') res.catch(() => {});
            }
            if (this.musicPlaying && this._heartbeatIntensity > 0.01 && !this._heartbeatTimer) {
                this._scheduleHeartbeatTick();
            }
        }
    }

    stopMusic() {
        if (this._heartbeatTimer) {
            clearTimeout(this._heartbeatTimer);
            this._heartbeatTimer = null;
        }
        this._heartbeatIntensity = 0;

        const nodesToStop = this.musicNodes.slice();
        const busToDisconnect = this._musicBus;
        this.musicNodes = [];
        this._musicBus = null;
        this.musicPlaying = false;
        this._adaptiveTick = 0;
        this._lastAdaptiveTime = -1;

        if (this.ctx && busToDisconnect) {
            const t = this.ctx.currentTime;
            try {
                busToDisconnect.gain.setTargetAtTime(0.0001, t, 0.04);
            } catch (e) { }
            setTimeout(() => {
                nodesToStop.forEach(n => { try { n.stop(); n.disconnect(); } catch (e) { } });
                try { busToDisconnect.disconnect(); } catch (e) { }
            }, 180);
        } else {
            nodesToStop.forEach(n => { try { n.stop(); } catch (e) { } });
        }
    }

    _createNoiseSource(duration) {
        const s = this.ctx.createBufferSource();
        if (this._whiteNoiseBuf) {
            s.buffer = this._whiteNoiseBuf;
            const maxOffset = Math.max(0, this._whiteNoiseBuf.duration - Math.min(duration, this._whiteNoiseBuf.duration) - 0.02);
            const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;
            return { src: s, offset };
        }
        // Fallback (init çağrılmadan kullanılırsa)
        const sr = this.ctx.sampleRate || 44100;
        const bs = Math.max(1, Math.floor(sr * duration));
        const b = this.ctx.createBuffer(1, bs, sr);
        const d = b.getChannelData(0);
        for (let i = 0; i < bs; i++) d[i] = Math.random() * 2 - 1;
        s.buffer = b;
        return { src: s, offset: 0 };
    }

    // Eski dahili çağrılarla uyumluluk
    _createNoise(duration) {
        return this._createNoiseSource(duration).src;
    }
}
