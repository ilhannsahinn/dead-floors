// ============================================================
// Renderer.js — THREE.JS 3D ENGINE + MINIMAP + HUD FEEDBACK
// ============================================================

class Renderer {
    constructor(canvas, minimapCanvas) {
        this.canvas = canvas;
        this.minimap = minimapCanvas;
        this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

        // THREE.JS Setup
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 900);
        this._baseFov = 75;

        // Ultra-hızlı WebGL kurulumu (144+ FPS hedefi: stencil kapalı, shadowMap kapalı)
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
        this.renderer.setPixelRatio(1);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = false;
        if (typeof THREE.ACESFilmicToneMapping !== 'undefined') {
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.22;
        }

        // Kalite profilleri (Düşük / Orta / Yüksek)
        this.quality = 'medium';
        this._qualitySettings = {
            pixelRatio: 1.0,
            zombieCullDistSq: 950 * 950,
            maxParticles: 150,
            maxDecals: 140,
            blobShadows: true,
            minimapInterval: 3,
            maxRoomLights: 3
        };

        // Ultra-Hızlı Korku Işıklandırması (Toplam 1 SpotLight + Hemisphere/Ambient; sıfır kalıcı PointLight döngüsü)
        this.ambientLight = new THREE.AmbientLight(0xffffff, 0.22);
        this.scene.add(this.ambientLight);

        this.hemiLight = (typeof THREE.HemisphereLight === 'function')
            ? new THREE.HemisphereLight(0x667788, 0x1a1512, 0.42)
            : null;
        if (this.hemiLight) this.scene.add(this.hemiLight);

        // Fener (Sıcak beyaz taktik SpotLight)
        this._baseFlashlightIntensity = 2.6;
        this.flashlight = new THREE.SpotLight(0xfff3de, this._baseFlashlightIntensity);
        this.flashlight.angle = Math.PI / 4.2;
        this.flashlight.penumbra = 0.65;
        this.flashlight.distance = 380;
        this.flashlight.decay = 1.25;
        this.flashlight.castShadow = false;
        this.scene.add(this.flashlight);
        this.scene.add(this.flashlight.target);

        // Tavan armatürleri grubu (sadece hafif görsel armatürler — ağır PointLight yerine)
        this.playerFillLight = null;
        this.roomLightGroup = new THREE.Group();
        this.scene.add(this.roomLightGroup);
        this._roomLights = [];
        this._exitLight = null;

        // Viewmodel / Silah Grubu (Kameraya bağlı)
        this.weaponGroup = new THREE.Group();
        this.camera.add(this.weaponGroup);
        this.scene.add(this.camera);

        // Textures (3D zombiler prosedürel doku kullandığı için gereksiz PNG yüklemesi kaldırıldı)
        this.textureLoader = new THREE.TextureLoader();
        this.zombieTextures = {};

        // Pre-allocate temp objects to avoid GC (Zero-Strain)
        this._dirHandler = new THREE.Vector3();
        this._bodyDummy = new THREE.Object3D();
        this._spriteDummy = new THREE.Object3D();
        this._entityDummy = new THREE.Object3D();
        this._zRoot = new THREE.Object3D();
        this._zPart = new THREE.Object3D();
        this._zPartMat = (typeof THREE.Matrix4 === 'function') ? new THREE.Matrix4() : null;
        this._tempColor = new THREE.Color();
        this._fogColorTmp = new THREE.Color();
        this._baseFogColor = new THREE.Color(0x111111);
        this._baseFogDensity = 0.002;
        this._animTime = 0;

        // Silah animasyon & game-juice durumları (lerp ile yumuşak geçiş)
        this._smoothRecoil = 0;
        this._reloadAnim = 0;
        this._meleeAnim = 0;
        this._lastWeaponIdx = -1;
        this._switchAnim = 0;
        this._muzzleLightIntensity = 0;
        this._aimAnim = 0;
        this._strafeRoll = 0;
        this._currentFov = 75;

        // DOM ve GPU dirty-flag önbellekleri (her karede gereksiz DOM/GPU yazmasını engeller)
        this._vignetteEl = null;
        this._lastVignetteState = '';
        this._bossBarEl = null;
        this._bossTitleEl = null;
        this._bossFillEl = null;
        this._lastBossVisible = false;
        this._lastBossText = '';
        this._lastBossPct = -1;
        this._dynSigs = {};
        this._minimapStaticCanvas = null;
        this._minimapStaticCtx = null;
        this._minimapStaticMap = null;
        this._minimapStaticDirty = true;
        this._minimapFrame = 0;

        // Detaylı çok parçalı 3D silah modelleri + dinamik namlu alevi
        this.weaponMeshes = {
            melee: this._buildCrowbarMesh(),
            pistol: this._buildPistolMesh(),
            shotgun: this._buildShotgunMesh(),
            rifle: this._buildRifleMesh(),
            sniper: this._buildSniperMesh(),
            flamethrower: this._buildFlamethrowerMesh()
        };

        Object.values(this.weaponMeshes).forEach(w => {
            w.visible = false;
            this.weaponGroup.add(w);
        });

        // Namlu alevi (3D yıldız mesh + dinamik PointLight)
        this.muzzleFlashMesh = this._buildMuzzleFlashMesh();
        this.muzzleFlashMesh.visible = false;
        this.weaponGroup.add(this.muzzleFlashMesh);

        this.muzzleLight = (typeof THREE.PointLight === 'function')
            ? new THREE.PointLight(0xffaa33, 0, 240, 1.4)
            : null;
        if (this.muzzleLight) {
            this.muzzleLight.position.set(1.2, -0.5, -7);
            this.camera.add(this.muzzleLight);
        }

        // Sahne grupları
        this.mapGroup = new THREE.Group();
        this.scene.add(this.mapGroup);
        this._wallGroup = null;
        this.entityMeshes = {};
        this.currentMap = null;
        this.exitPos = null;
        this._floorEntities = {};

        // Mermi Tracers (Havuzlanmış — ateş anında sıfır GC)
        this.tracers = [];
        this.tracerGroup = new THREE.Group();
        this.scene.add(this.tracerGroup);
        this._tracerPool = [];
        this._tracerCursor = 0;
        this._initTracerPool(24);
        this._dyingZombies = [];

        // Lazer nişangah grubu
        this.laserGroup = null;
        this.laserLine = null;
        this.laserDot = null;

        // Prosedürel dokular (sıfır harici dosya, anında yükleme)
        this.procTextures = this._initProceduralTextures();

        // Ultra-Hızlı Vertex-Lit Materyaller (PBR/bumpMap shader yükü olmadan 144+ FPS + tüm prosedürel dokular)
        const fastMat = (opts) => new THREE.MeshLambertMaterial(opts);

        this.materials = {
            floor: fastMat({ color: 0x999999, map: this.procTextures.floor }),
            ceiling: fastMat({ color: 0x777777, map: this.procTextures.ceiling }),
            wallBasic: fastMat({ color: 0xaaaaaa, map: this.procTextures.wallBasic }),
            wallWood: fastMat({ color: 0xb08a6a, map: this.procTextures.wallWood }),
            wallMetal: fastMat({ color: 0xaab8c6, map: this.procTextures.wallMetal }),
            wallBlood: fastMat({ color: 0xb89999, map: this.procTextures.wallBlood }),
            wallTech: fastMat({ color: 0x99aacc, map: this.procTextures.wallTech }),
            wallCracked: fastMat({ color: 0xc4a882, map: this.procTextures.wallCracked }),
            wallLocked: fastMat({ color: 0xb86677, map: this.procTextures.wallLocked }),
            zombieDefault: fastMat({ color: 0x3a4a2a }),
            chestClosed: fastMat({ color: 0xc8a472, map: this.procTextures.chest }),
            chestCursed: fastMat({ color: 0xffaa22, map: this.procTextures.chest, emissive: 0x551100 }),
            chestOpen: fastMat({ color: 0x665038, map: this.procTextures.chest }),
            barrel: fastMat({ color: 0xdd4444, map: this.procTextures.barrel }),
            exit: new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.42, depthWrite: false }),
            door: fastMat({ color: 0xb88656, map: this.procTextures.door }),
            gasPipe: fastMat({ color: 0xee7722 }),
            electricPuddle: new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.48 }),
            oilSlick: fastMat({ color: 0x151520, transparent: true, opacity: 0.88 }),
            cloud: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }),
            acid: new THREE.MeshBasicMaterial({ color: 0x44ff44 }),
            npcBody: fastMat({ color: 0x3399ff }),
            npcHead: fastMat({ color: 0xffcc99 }),
            terminal: new THREE.MeshBasicMaterial({ color: 0xffffff }),
            generator: fastMat({ color: 0xffffff }),
            turretBase: fastMat({ color: 0x556677 }),
            turretHead: fastMat({ color: 0xffffff }),
            keycard: new THREE.MeshBasicMaterial({ color: 0xffd700 }),
            distractor: new THREE.MeshBasicMaterial({ color: 0xff00ff }),
            particle: new THREE.MeshBasicMaterial({ color: 0xffffff }),
            decal: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, depthWrite: false }),
            keycardMarker: new THREE.MeshBasicMaterial({ color: 0xffd700 }),
            lampFixture: new THREE.MeshBasicMaterial({ color: 0xfff0cc })
        };
        this._sharedMaterials = new Set(Object.values(this.materials));

        // Sis (Fog) ekle
        this.scene.fog = new THREE.FogExp2(0x111111, 0.002);

        this.screenShake = 0;
        this.weather = 'normal';
        this.biome = 'office';
        this.blackout = false;
    }

    resize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setPixelRatio(this._qualitySettings.pixelRatio);
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    setBaseFov(fov) {
        const clamped = Number.isFinite(fov) ? Math.max(70, Math.min(100, fov)) : 75;
        this._baseFov = clamped;
        if (this.camera && this.camera.fov !== clamped) {
            this.camera.fov = clamped;
            this.camera.updateProjectionMatrix();
        }
    }

    addDyingZombie(z, playerX, playerY) {
        if (!z || !Number.isFinite(z.x) || !Number.isFinite(z.y)) return;
        const dx = (Number.isFinite(playerX) ? playerX : 0) - z.x;
        const dz = (Number.isFinite(playerY) ? playerY : 0) - z.y;
        const yaw = Math.atan2(dx, dz);
        if (this._dyingZombies.length >= 24) this._dyingZombies.shift();
        this._dyingZombies.push({
            x: z.x,
            y: z.y,
            yaw,
            type: z.type || 'walker',
            isBoss: !!z.isBoss,
            drawScale: z.drawScale || 1.0,
            limbDamage: z.limbDamage ? { leftArm: !!z.limbDamage.leftArm, rightArm: !!z.limbDamage.rightArm } : null,
            timer: 32,
            maxTimer: 32
        });
    }

    setQuality(preset) {
        const key = (preset === 'low' || preset === 'high') ? preset : 'medium';
        this.quality = key;
        const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
        if (key === 'low') {
            this._qualitySettings = {
                pixelRatio: 0.75,
                zombieCullDistSq: 560 * 560,
                maxParticles: 80,
                maxDecals: 60,
                blobShadows: false,
                minimapInterval: 5,
                maxRoomLights: 1
            };
        } else if (key === 'high') {
            this._qualitySettings = {
                pixelRatio: Math.min(dpr, 1.5),
                zombieCullDistSq: 1300 * 1300,
                maxParticles: 200,
                maxDecals: 200,
                blobShadows: true,
                minimapInterval: 2,
                maxRoomLights: 5
            };
        } else {
            this._qualitySettings = {
                pixelRatio: 1.0,
                zombieCullDistSq: 950 * 950,
                maxParticles: 150,
                maxDecals: 140,
                blobShadows: true,
                minimapInterval: 3,
                maxRoomLights: 3
            };
        }
        if (this.renderer) {
            this.renderer.setPixelRatio(this._qualitySettings.pixelRatio);
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        }
        if (this.imZombieShadows) {
            this.imZombieShadows.visible = this._qualitySettings.blobShadows;
        }
        if (this.currentMap) {
            this._buildRoomLights(this.currentMap);
        }
    }

    _makeCanvasTexture(size, drawFn, repeat = false) {
        if (typeof document === 'undefined') return null;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        drawFn(ctx, size);
        const tex = new THREE.CanvasTexture(c);
        if (repeat && typeof THREE.RepeatWrapping !== 'undefined') {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
        }
        if (typeof THREE.LinearFilter !== 'undefined') {
            tex.magFilter = THREE.LinearFilter;
        }
        tex.needsUpdate = true;
        return tex;
    }

    _initProceduralTextures() {
        const rand = (seed) => {
            let s = seed | 0;
            return () => {
                s = (s * 1664525 + 1013904223) | 0;
                return ((s >>> 0) / 4294967296);
            };
        };

        const addGrime = (ctx, sz, seed, count, alpha) => {
            const r = rand(seed);
            for (let i = 0; i < count; i++) {
                const x = r() * sz, y = r() * sz;
                const rad = 4 + r() * 22;
                const v = r() > 0.5 ? 255 : 0;
                ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * (0.4 + r() * 0.6)).toFixed(3)})`;
                ctx.fillRect(x, y, rad, rad * (0.4 + r()));
            }
        };

        // 1. Zemin: kirli beton/fayans karosu
        const floor = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#8d8d8d';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 101, 220, 0.08);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 3;
            const step = sz / 4;
            for (let i = 0; i <= sz; i += step) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, sz); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(sz, i); ctx.stroke();
            }
            // Hafif sürtünme ve lekeler
            const r = rand(202);
            for (let i = 0; i < 35; i++) {
                ctx.fillStyle = `rgba(18,16,14,${(0.08 + r() * 0.14).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(r() * sz, r() * sz, 6 + r() * 18, 0, Math.PI * 2);
                ctx.fill();
            }
        }, true);

        const floorBump = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#888';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 109, 140, 0.18);
            ctx.strokeStyle = '#222';
            ctx.lineWidth = 2;
            const step = sz / 4;
            for (let i = 0; i <= sz; i += step) {
                ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, sz); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(sz, i); ctx.stroke();
            }
        }, true);

        // 2. Tavan: akustik/endüstriyel ızgara paneli
        const ceiling = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#686868';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 303, 160, 0.07);
            ctx.strokeStyle = 'rgba(0,0,0,0.6)';
            ctx.lineWidth = 5;
            ctx.strokeRect(4, 4, sz - 8, sz - 8);
            ctx.beginPath();
            ctx.moveTo(sz / 2, 0); ctx.lineTo(sz / 2, sz);
            ctx.moveTo(0, sz / 2); ctx.lineTo(sz, sz / 2);
            ctx.stroke();
        }, true);

        // 3. Temel Duvar: beton panel + alt süpürgelik + üst pervaz + dikey derzler
        const wallBasic = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#9a9a9a';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 404, 240, 0.09);
            // Üst ve alt koyu bant (süpürgelik + tavan kirişi)
            ctx.fillStyle = 'rgba(0,0,0,0.48)';
            ctx.fillRect(0, sz - 28, sz, 28);
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.fillRect(0, 0, sz, 18);
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fillRect(0, sz - 30, sz, 2);
            // Dikey panel çizgileri
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sz * 0.5, 18); ctx.lineTo(sz * 0.5, sz - 28);
            ctx.moveTo(2, 0); ctx.lineTo(2, sz);
            ctx.stroke();
            // Aşağı sızan nem/kir izleri
            const r = rand(405);
            for (let i = 0; i < 16; i++) {
                const x = r() * sz;
                ctx.fillStyle = 'rgba(15,18,14,0.16)';
                ctx.fillRect(x, 18, 2 + r() * 5, 40 + r() * 140);
            }
        });

        const wallBump = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#808080';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 409, 180, 0.22);
            ctx.fillStyle = '#444';
            ctx.fillRect(0, sz - 14, sz, 14);
            ctx.fillRect(0, 0, sz, 9);
        });

        // 4. Ahşap Duvar: kalas + damar + çivi başları
        const wallWood = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#9c7856';
            ctx.fillRect(0, 0, sz, sz);
            const r = rand(505);
            const planks = 6;
            const pw = sz / planks;
            for (let i = 0; i < planks; i++) {
                ctx.fillStyle = `rgba(0,0,0,${(r() * 0.14).toFixed(2)})`;
                ctx.fillRect(i * pw, 0, pw, sz);
                ctx.fillStyle = 'rgba(0,0,0,0.45)';
                ctx.fillRect(i * pw, 0, 2, sz);
                for (let g = 0; g < 10; g++) {
                    ctx.fillStyle = 'rgba(40,22,8,0.12)';
                    ctx.fillRect(i * pw + r() * pw, 0, 1 + r() * 2, sz);
                }
            }
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(0, sz - 20, sz, 20);
        });

        // 5. Metal Duvar: perçinli çelik + alt tehlike şeridi
        const wallMetal = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#8b98a6';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 606, 150, 0.08);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 4;
            ctx.strokeRect(4, 4, sz - 8, sz - 8);
            ctx.beginPath(); ctx.moveTo(0, sz * 0.5); ctx.lineTo(sz, sz * 0.5); ctx.stroke();
            // Perçinler
            ctx.fillStyle = 'rgba(20,25,30,0.55)';
            for (let x = 16; x < sz; x += 32) {
                ctx.fillRect(x, 12, 5, 5);
                ctx.fillRect(x, sz * 0.5 - 10, 5, 5);
                ctx.fillRect(x, sz * 0.5 + 8, 5, 5);
            }
            // Sarı-siyah tehlike bandı
            ctx.fillStyle = '#c89b24';
            ctx.fillRect(0, sz - 34, sz, 22);
            ctx.fillStyle = '#181818';
            for (let x = -32; x < sz + 32; x += 28) {
                ctx.beginPath();
                ctx.moveTo(x, sz - 34); ctx.lineTo(x + 14, sz - 34);
                ctx.lineTo(x + 2, sz - 12); ctx.lineTo(x - 12, sz - 12);
                ctx.closePath(); ctx.fill();
            }
        });

        // 6. Kanlı Duvar: beton + sıçramış kurumuş kan izleri
        const wallBlood = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#8a8280';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 707, 180, 0.09);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, sz - 26, sz, 26);
            const r = rand(708);
            for (let i = 0; i < 22; i++) {
                const bx = 24 + r() * (sz - 48);
                const by = 40 + r() * (sz - 100);
                const br = 8 + r() * 24;
                ctx.fillStyle = `rgba(${85 + Math.floor(r() * 45)}, 6, 8, ${(0.55 + r() * 0.35).toFixed(2)})`;
                ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
                // Kan akıntısı
                ctx.fillRect(bx - 2, by, 3 + r() * 4, 24 + r() * 75);
            }
        });

        // 7. Tech / Laboratuvar Duvarı: koyu paneller + cyan LED şerit
        const wallTech = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#627082';
            ctx.fillRect(0, 0, sz, sz);
            ctx.fillStyle = '#303a48';
            ctx.fillRect(14, 18, sz - 28, sz - 56);
            ctx.strokeStyle = '#182028';
            ctx.lineWidth = 4;
            ctx.strokeRect(14, 18, sz - 28, sz - 56);
            // Parlak cyan gösterge bandı
            ctx.fillStyle = '#38d9ff';
            ctx.fillRect(24, 34, sz - 48, 8);
            ctx.fillStyle = 'rgba(56,217,255,0.28)';
            ctx.fillRect(24, 42, sz - 48, 10);
            ctx.fillStyle = '#1b222a';
            ctx.fillRect(0, sz - 24, sz, 24);
        });

        // 8. Çatlak (Kırılabilir) Duvar: belirgin koyu yapısal çatlaklar
        const wallCracked = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#a08c70';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 808, 200, 0.12);
            ctx.strokeStyle = '#140e0a';
            ctx.lineWidth = 5;
            const cracks = [
                [[40, 20], [95, 85], [130, 140], [115, 220]],
                [[130, 140], [190, 115], [235, 145]],
                [[95, 85], [45, 130], [20, 190]],
                [[165, 30], [140, 95], [130, 140]]
            ];
            for (const pts of cracks) {
                ctx.beginPath();
                ctx.moveTo(pts[0][0], pts[0][1]);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
                ctx.stroke();
            }
        });

        // 9. Kilitli Güvenlik Duvarı
        const wallLocked = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#4e3c42';
            ctx.fillRect(0, 0, sz, sz);
            ctx.fillStyle = '#22181c';
            for (let x = 24; x < sz; x += 44) ctx.fillRect(x, 0, 14, sz);
            ctx.fillStyle = '#cc2233';
            ctx.fillRect(0, sz * 0.45, sz, 18);
            ctx.fillStyle = '#ff6677';
            ctx.fillRect(0, sz * 0.45 + 6, sz, 6);
        });

        // 10. Kapı, Sandık ve Patlayıcı Varil dokuları
        const door = this._makeCanvasTexture(256, (ctx, sz) => {
            ctx.fillStyle = '#8b5e38';
            ctx.fillRect(0, 0, sz, sz);
            ctx.strokeStyle = '#2a180a';
            ctx.lineWidth = 10;
            ctx.strokeRect(5, 5, sz - 10, sz - 10);
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(24, 24, sz - 48, sz * 0.36);
            ctx.fillRect(24, sz * 0.56, sz - 48, sz * 0.32);
            // Kapı kolu
            ctx.fillStyle = '#d4b26a';
            ctx.fillRect(sz - 44, sz * 0.48, 22, 10);
        });

        const chest = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#7e5a34';
            ctx.fillRect(0, 0, sz, sz);
            ctx.fillStyle = '#30343a';
            ctx.fillRect(0, 0, sz, 12);
            ctx.fillRect(0, sz - 12, sz, 12);
            ctx.fillRect(0, 0, 12, sz);
            ctx.fillRect(sz - 12, 0, 12, sz);
            ctx.fillStyle = '#d8b24c';
            ctx.fillRect(sz * 0.42, sz * 0.42, sz * 0.16, sz * 0.2);
        });

        const barrel = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#b82424';
            ctx.fillRect(0, 0, sz, sz);
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.fillRect(0, 26, sz, 8);
            ctx.fillRect(0, sz - 34, sz, 8);
            ctx.fillStyle = '#e6b822';
            ctx.fillRect(0, sz * 0.42, sz, 22);
            ctx.fillStyle = '#1a1a1a';
            for (let x = -16; x < sz + 16; x += 24) {
                ctx.fillRect(x, sz * 0.42, 10, 22);
            }
        });

        // 11. 3D Zombi Cilt & Yırtık Kıyafet Dokuları
        const zombieSkin = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#9aa68e';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 901, 180, 0.16);
            // Çürük ve yara izleri
            const r = rand(902);
            for (let i = 0; i < 14; i++) {
                ctx.fillStyle = `rgba(95, 18, 18, ${(0.25 + r() * 0.35).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(r() * sz, r() * sz, 3 + r() * 10, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        const zombieCloth = this._makeCanvasTexture(128, (ctx, sz) => {
            ctx.fillStyle = '#7c7872';
            ctx.fillRect(0, 0, sz, sz);
            addGrime(ctx, sz, 905, 160, 0.14);
            // Yırtık ve kan lekeleri
            ctx.fillStyle = 'rgba(105, 12, 14, 0.45)';
            ctx.fillRect(14, 24, 34, 48);
            ctx.fillRect(72, 52, 28, 44);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, sz * 0.55); ctx.lineTo(sz, sz * 0.55);
            ctx.stroke();
        });

        return {
            floor, floorBump, ceiling,
            wallBasic, wallBump, wallWood, wallMetal, wallBlood, wallTech, wallCracked, wallLocked,
            door, chest, barrel, zombieSkin, zombieCloth
        };
    }

    _buildRoomLights(map) {
        if (!this.roomLightGroup) return;
        this._disposeGroupChildren(this.roomLightGroup);
        this._roomLights = [];
        this._exitLight = null;

        if (!Array.isArray(map) || map.length === 0 || !Array.isArray(map[0])) return;
        if (typeof THREE.PointLight !== 'function') return;

        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;
        const WALL_HEIGHT = 64;

        // 1. Çıkış Portalı Görsel Işık Halkası (ağır PointLight yerine sıfır maliyetli glow)
        if (this.exitPos) {
            const ex = this.exitPos.x * TILE_SIZE + TILE_SIZE / 2;
            const ez = this.exitPos.y * TILE_SIZE + TILE_SIZE / 2;
            const exitRing = new THREE.Mesh(
                new THREE.CylinderGeometry(24, 24, 2, 16),
                new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.55, depthWrite: false })
            );
            exitRing.position.set(ex, 1.5, ez);
            this.roomLightGroup.add(exitRing);
            this._exitLight = exitRing;
        }

        // 2. Biyoma göre parlak tavan armatürleri (InstancedMesh, tek draw call, sıfır PointLight fragment yükü)
        const biomeLightCfg = {
            office:     { color: 0xffe6bb, intensity: 0.95, dist: 230 },
            lab:        { color: 0x88eeff, intensity: 1.05, dist: 240 },
            industrial: { color: 0xffaa55, intensity: 1.0,  dist: 230 },
            dark:       { color: 0xff3322, intensity: 0.75, dist: 190 },
            rooftop:    { color: 0x88aaff, intensity: 0.95, dist: 260 }
        };
        const cfg = biomeLightCfg[this.biome] || biomeLightCfg.office;
        const maxLights = (this._qualitySettings && this._qualitySettings.maxRoomLights) ? this._qualitySettings.maxRoomLights : 3;

        const h = map.length, w = map[0].length;
        const candidates = [];
        for (let y = 2; y < h - 2; y += 2) {
            for (let x = 2; x < w - 2; x += 2) {
                if (map[y][x] === 0) {
                    candidates.push({ x: x * TILE_SIZE + TILE_SIZE / 2, z: y * TILE_SIZE + TILE_SIZE / 2 });
                }
            }
        }
        const chosen = [];
        const minDistSq = (TILE_SIZE * 5) * (TILE_SIZE * 5);
        const step = Math.max(1, Math.floor(candidates.length / (maxLights * 3)));
        for (let i = 0; i < candidates.length && chosen.length < maxLights; i += step) {
            const c = candidates[i];
            let farEnough = true;
            for (const p of chosen) {
                const dx = c.x - p.x, dz = c.z - p.z;
                if (dx * dx + dz * dz < minDistSq) { farEnough = false; break; }
            }
            if (farEnough) chosen.push(c);
        }

        if (chosen.length > 0) {
            const lampGeo = new THREE.BoxGeometry(20, 2, 20);
            const lampMat = this.materials.lampFixture;
            lampMat.color.setHex(cfg.color);
            const imLamps = new THREE.InstancedMesh(lampGeo, lampMat, chosen.length);
            const dummy = this._entityDummy;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);

            for (let i = 0; i < chosen.length; i++) {
                const pt = chosen[i];
                dummy.position.set(pt.x, WALL_HEIGHT - 1.2, pt.z);
                dummy.updateMatrix();
                imLamps.setMatrixAt(i, dummy.matrix);
                this._roomLights.push({ light: { intensity: cfg.intensity }, baseIntensity: cfg.intensity, phase: i * 1.7 });
            }
            imLamps.instanceMatrix.needsUpdate = true;
            this.roomLightGroup.add(imLamps);
        }
    }

    _initTracerPool(size) {
        for (let i = 0; i < size; i++) {
            const positions = new Float32Array(6);
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            const material = new THREE.LineBasicMaterial({
                color: 0xffff00,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending
            });
            const line = new THREE.Line(geometry, material);
            line.frustumCulled = false;
            line.visible = false;
            this.tracerGroup.add(line);
            this._tracerPool.push({ line, life: 0 });
        }
    }

    _createBlobShadowTexture() {
        if (typeof document === 'undefined') return null;
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        if (!ctx) return null;
        const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
        grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.30)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        const tex = new THREE.CanvasTexture(c);
        tex.needsUpdate = true;
        return tex;
    }

    _disposeGroupChildren(group) {
        if (!group) return;
        const disposedGeos = new Set();
        const clearNode = (node) => {
            if (node.children && node.children.length > 0) {
                while (node.children.length > 0) {
                    const child = node.children[0];
                    node.remove(child);
                    clearNode(child);
                }
            }
            if (node.geometry && typeof node.geometry.dispose === 'function' && !disposedGeos.has(node.geometry)) {
                disposedGeos.add(node.geometry);
                node.geometry.dispose();
            }
            if (node.material) {
                const mats = Array.isArray(node.material) ? node.material : [node.material];
                for (const m of mats) {
                    if (m && !this._sharedMaterials.has(m) && typeof m.dispose === 'function') {
                        m.dispose();
                    }
                }
            }
            if (typeof node.dispose === 'function') {
                node.dispose();
            }
        };
        while (group.children.length > 0) {
            const child = group.children[0];
            group.remove(child);
            clearNode(child);
        }
    }

    _applyBiomeAndWeather() {
        const biomeDef = (typeof BIOMES !== 'undefined' && BIOMES[this.biome]) ? BIOMES[this.biome] : null;
        const setScaledColor = (matColor, hexStr, mult) => {
            matColor.set(hexStr);
            if (typeof matColor.r === 'number') {
                matColor.r = Math.min(1, matColor.r * mult);
                matColor.g = Math.min(1, matColor.g * mult);
                matColor.b = Math.min(1, matColor.b * mult);
            } else if (typeof matColor.multiplyScalar === 'function') {
                matColor.multiplyScalar(mult);
            }
        };
        if (biomeDef) {
            // Prosedürel dokularla birleştiğinde çok kararmaması ve patlamaması için [0,1] clamp'li ölçekle
            setScaledColor(this.materials.floor.color, biomeDef.floor, 2.2);
            setScaledColor(this.materials.ceiling.color, biomeDef.ceiling, 2.0);
            this._baseFogColor.set(biomeDef.fog);
            if (biomeDef.walls && biomeDef.walls[1] && biomeDef.walls[1].light) {
                setScaledColor(this.materials.wallBasic.color, biomeDef.walls[1].light, 1.9);
            } else {
                this.materials.wallBasic.color.setHex(0xaaaaaa);
            }
            if (biomeDef.walls && biomeDef.walls[2] && biomeDef.walls[2].light) {
                setScaledColor(this.materials.wallWood.color, biomeDef.walls[2].light, 1.8);
            } else {
                this.materials.wallWood.color.setHex(0xb08a6a);
            }
        } else {
            this.materials.floor.color.setHex(0x888888);
            this.materials.ceiling.color.setHex(0x666666);
            this.materials.wallBasic.color.setHex(0xaaaaaa);
            this.materials.wallWood.color.setHex(0xb08a6a);
            this._baseFogColor.setHex(0x0c0c10);
        }

        // Biyoma göre HemisphereLight tonlaması
        if (this.hemiLight) {
            const hemiMap = {
                office:     [0x667788, 0x221c18, 0.36],
                lab:        [0x55aacc, 0x122226, 0.42],
                industrial: [0x997744, 0x221a12, 0.38],
                dark:       [0x261a20, 0x0a0808, 0.18],
                rooftop:    [0x6688cc, 0x181c28, 0.45]
            };
            const h = hemiMap[this.biome] || hemiMap.office;
            this.hemiLight.color.setHex(h[0]);
            this.hemiLight.groundColor.setHex(h[1]);
            this._baseHemiIntensity = h[2];
            this.hemiLight.intensity = this.blackout ? 0.06 : h[2];
        }

        if (this.weather === 'foggy') {
            this._baseFogDensity = 0.0055;
        } else if (this.weather === 'flickering') {
            this._baseFogDensity = 0.0024;
        } else {
            this._baseFogDensity = this.biome === 'dark' ? 0.0032 : 0.002;
        }

        if (this.scene && this.scene.fog) {
            this.scene.fog.color.copy(this._baseFogColor);
            this.scene.fog.density = this._baseFogDensity;
        }
        if (this.renderer && typeof this.renderer.setClearColor === 'function') {
            this.renderer.setClearColor(this._baseFogColor);
        }
    }

    _rebuildWalls(map) {
        if (!this._wallGroup) {
            this._wallGroup = new THREE.Group();
            this.mapGroup.add(this._wallGroup);
        }
        this._disposeGroupChildren(this._wallGroup);
        this.wallMeshes = {};

        if (!Array.isArray(map) || map.length === 0 || !Array.isArray(map[0])) return;

        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;
        const WALL_HEIGHT = 64;
        const height = map.length;
        const width = map[0].length;

        // Gizli iç duvar elemesi (4 tarafı da duvarla kaplı görünmez blokları çizme — %65 GPU tasarrufu!)
        const isSolidWall = (tx, ty) => {
            if (tx < 0 || tx >= width || ty < 0 || ty >= height) return true;
            const v = map[ty][tx];
            return v === 1 || v === 2 || v === 3 || v === 4 || v === 5 || v === 6 || v === 11;
        };
        const isExposedWall = (tx, ty) => (
            !isSolidWall(tx - 1, ty) || !isSolidWall(tx + 1, ty) ||
            !isSolidWall(tx, ty - 1) || !isSolidWall(tx, ty + 1)
        );

        const counts = { basic: 0, wood: 0, metal: 0, blood: 0, tech: 0, cracked: 0, locked: 0 };
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const c = map[y][x];
                if (c === 0 || c === 9 || c === 10) continue;
                if (!isExposedWall(x, y)) continue;
                if (c === 1) counts.basic++;
                else if (c === 2) counts.wood++;
                else if (c === 3) counts.metal++;
                else if (c === 4) counts.blood++;
                else if (c === 5) counts.tech++;
                else if (c === 6) counts.cracked++;
                else if (c === 11) counts.locked++;
            }
        }

        const boxGeo = new THREE.BoxGeometry(TILE_SIZE, WALL_HEIGHT, TILE_SIZE);
        const typeDefs = [
            { key: 'basic', mat: this.materials.wallBasic, code: 1 },
            { key: 'wood', mat: this.materials.wallWood, code: 2 },
            { key: 'metal', mat: this.materials.wallMetal, code: 3 },
            { key: 'blood', mat: this.materials.wallBlood, code: 4 },
            { key: 'tech', mat: this.materials.wallTech, code: 5 },
            { key: 'cracked', mat: this.materials.wallCracked, code: 6 },
            { key: 'locked', mat: this.materials.wallLocked, code: 11 }
        ];

        const indices = {};
        for (const def of typeDefs) {
            indices[def.key] = 0;
            const cnt = counts[def.key];
            if (cnt > 0) {
                const im = new THREE.InstancedMesh(boxGeo, def.mat, cnt);
                im.castShadow = false;
                im.receiveShadow = true;
                im.frustumCulled = false;
                this.wallMeshes[def.key] = im;
                this._wallGroup.add(im);
            }
        }

        // Hiç duvar yoksa shared boxGeo'yu temizle
        if (Object.keys(this.wallMeshes).length === 0) {
            if (typeof boxGeo.dispose === 'function') boxGeo.dispose();
            return;
        }

        const dummy = new THREE.Object3D();
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const cell = map[y][x];
                if (cell === 0 || cell === 9 || cell === 10) continue;
                if (!isExposedWall(x, y)) continue;
                let key = null;
                if (cell === 1) key = 'basic';
                else if (cell === 2) key = 'wood';
                else if (cell === 3) key = 'metal';
                else if (cell === 4) key = 'blood';
                else if (cell === 5) key = 'tech';
                else if (cell === 6) key = 'cracked';
                else if (cell === 11) key = 'locked';

                if (key && this.wallMeshes[key]) {
                    dummy.position.set(x * TILE_SIZE + TILE_SIZE / 2, WALL_HEIGHT / 2, y * TILE_SIZE + TILE_SIZE / 2);
                    dummy.updateMatrix();
                    this.wallMeshes[key].setMatrixAt(indices[key]++, dummy.matrix);
                }
            }
        }

        Object.values(this.wallMeshes).forEach(im => {
            im.instanceMatrix.needsUpdate = true;
        });
    }

    // Haritayı 3D objelere çevirme
    setEnvironment(map, entities = {}) {
        // Eski haritayı ve geometrileri temizle (BUG-20)
        this._disposeGroupChildren(this.mapGroup);
        this._wallGroup = null;
        this.wallMeshes = {};

        // Eski tracerları havuza döndür (dispose/alloc yok)
        for (let i = 0; i < this._tracerPool.length; i++) {
            const tr = this._tracerPool[i];
            tr.life = 0;
            tr.line.visible = false;
        }
        this.tracers.length = 0;
        this._dyingZombies.length = 0;
        this._dynSigs = {};
        this._minimapStaticDirty = true;

        // Boss barı ve lazeri kat değişiminde sıfırla
        this.renderBossHealthBar(null);
        if (this.laserGroup) this.laserGroup.visible = false;

        // Fallback harita çözümlemesi
        const fallbackWinMap = typeof window !== 'undefined' ? window.map : null;
        if (!Array.isArray(map) || map.length === 0 || !Array.isArray(map[0])) {
            map = this.currentMap || fallbackWinMap;
        }
        if (!Array.isArray(map) || map.length === 0 || !Array.isArray(map[0])) return;

        this.currentMap = map;
        if (typeof window !== 'undefined') window.map = map;

        this._floorEntities = (entities && typeof entities === 'object' && !Array.isArray(entities)) ? entities : {};
        this.exitPos = this._floorEntities.exitPos || null;
        if (!this.exitPos) {
            for (let y = 0; y < map.length; y++) {
                for (let x = 0; x < map[y].length; x++) {
                    if (map[y][x] === 9) {
                        this.exitPos = { x, y };
                        break;
                    }
                }
                if (this.exitPos) break;
            }
        }

        this._applyBiomeAndWeather();

        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;
        const WALL_HEIGHT = 64;
        const width = map[0].length;
        const height = map.length;

        // Zemin ve Tavan (Prosedürel dokuyu harita boyutuna göre karo şeklinde tekrarla)
        if (this.procTextures) {
            if (this.procTextures.floor && this.procTextures.floor.repeat) this.procTextures.floor.repeat.set(width, height);
            if (this.procTextures.floorBump && this.procTextures.floorBump.repeat) this.procTextures.floorBump.repeat.set(width, height);
            if (this.procTextures.ceiling && this.procTextures.ceiling.repeat) this.procTextures.ceiling.repeat.set(width, height);
        }
        const floorGeo = new THREE.PlaneGeometry(width * TILE_SIZE, height * TILE_SIZE, width, height);
        const floorMesh = new THREE.Mesh(floorGeo, this.materials.floor);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set((width * TILE_SIZE) / 2, 0, (height * TILE_SIZE) / 2);
        this.mapGroup.add(floorMesh);

        const ceilMesh = new THREE.Mesh(floorGeo, this.materials.ceiling);
        ceilMesh.rotation.x = Math.PI / 2;
        ceilMesh.position.set((width * TILE_SIZE) / 2, WALL_HEIGHT, (height * TILE_SIZE) / 2);
        this.mapGroup.add(ceilMesh);

        // Duvarları oluştur
        this._wallGroup = new THREE.Group();
        this.mapGroup.add(this._wallGroup);
        this._rebuildWalls(map);

        // Oda / koridor atmosfer ışıkları ve çıkış ışığı
        this._buildRoomLights(map);

        // Interactables cache sıfırla
        this.lastChests = null;
        this.lastBarrels = null;
    }

    refreshWalls(map) {
        const fallbackWinMap = typeof window !== 'undefined' ? window.map : null;
        map = (Array.isArray(map) && map.length > 0 && Array.isArray(map[0])) ? map : (this.currentMap || fallbackWinMap);
        if (!Array.isArray(map) || map.length === 0 || !Array.isArray(map[0])) return;

        this.currentMap = map;
        if (typeof window !== 'undefined') window.map = map;

        if (!this._wallGroup || this.mapGroup.children.length === 0) {
            this.setEnvironment(map, this._floorEntities);
            return;
        }
        this._rebuildWalls(map);
        this._minimapStaticDirty = true;
    }

    invalidateMinimap() {
        this._minimapStaticDirty = true;
    }

    // ===== ANA EKRAN CANLI 3D ASANSÖR KORİDORU ÖNİZLEMESİ (1+5 HİBRİT MENÜ) =====
    initMenuPreviewScene() {
        // 7x10 karanlık beton koridor: asansörden dışarı bakış
        const menuMap = [
            [1, 1, 3, 5, 3, 1, 1],
            [1, 4, 0, 0, 0, 2, 1],
            [3, 0, 0, 0, 0, 0, 3],
            [1, 0, 0, 0, 0, 0, 1],
            [4, 0, 0, 0, 0, 0, 4],
            [1, 0, 0, 0, 0, 0, 1],
            [3, 0, 0, 0, 0, 0, 3],
            [1, 0, 0, 0, 0, 0, 1],
            [3, 3, 0, 0, 0, 3, 3],
            [3, 3, 3, 3, 3, 3, 3]
        ];
        this.biome = 'dark';
        this.weather = 'flickering';
        this.blackout = false;
        this._menuPreviewZombies = [
            { id: 901, x: 3.72 * 64, y: 4.35 * 64, health: 100, maxHealth: 100, type: 'walker', state: 'idle', drawScale: 1.08, limbDamage: { leftArm: false, rightArm: false } },
            { id: 902, x: 2.35 * 64, y: 2.5 * 64, health: 100, maxHealth: 100, type: 'runner', state: 'idle', drawScale: 0.96, limbDamage: { leftArm: false, rightArm: true } },
            { id: 903, x: 4.65 * 64, y: 2.1 * 64, health: 200, maxHealth: 200, type: 'brute', state: 'idle', drawScale: 1.15, limbDamage: { leftArm: false, rightArm: false } }
        ];
        this._menuPreviewBarrels = [
            { x: 2.25 * 64, y: 5.4 * 64, exploded: false }
        ];
        this._menuPreviewDecals = [
            { x: 3.55 * 64, y: 5.7 * 64, size: 16, color: '#4a0404' },
            { x: 3.8 * 64, y: 4.5 * 64, size: 12, color: '#3a0000' }
        ];
        this._menuPreviewPlayer = { x: 3.5 * 64, y: 7.75 * 64, angle: 0.05, pitch: -0.02, strafeRoll: 0 };
        this.setEnvironment(menuMap, {});
        if (this.weaponGroup) this.weaponGroup.visible = false;
    }

    renderMenuPreview(timeSec) {
        if (!this._menuPreviewPlayer || !this.currentMap) {
            this.initMenuPreviewScene();
        }
        if (this.weaponGroup) this.weaponGroup.visible = false;
        const p = this._menuPreviewPlayer;
        p.x = 3.5 * 64 + Math.sin(timeSec * 0.55) * 4.5;
        p.y = 7.75 * 64 + Math.cos(timeSec * 0.4) * 2.5;
        p.angle = 0.055 + Math.sin(timeSec * 0.42) * 0.045;
        p.pitch = -0.02 + Math.sin(timeSec * 0.7) * 0.012;

        // Öndeki zombi çok hafif nefes alıp sağa-sola salınır
        const z0 = this._menuPreviewZombies[0];
        if (z0) {
            z0.x = 3.74 * 64 + Math.sin(timeSec * 0.9) * 3.5;
        }
        this.render3D(p, null, this._menuPreviewZombies, [], this._menuPreviewBarrels, {
            map: this.currentMap,
            decals: this._menuPreviewDecals
        });
    }

    updateMapWalls(map) {
        return this.refreshWalls(map);
    }

    // Ana 3D Render ve Entity Güncellemeleri
    render3D(player, weaponSys, zombies, chests, barrels, extraEntities = {}) {
        // Eski 8-argüman imzası ile uyumluluk: render3D(player, map, zombies, chests, exitPos, barrels, oilSlicks, toxicClouds)
        let activeMap = this.currentMap;
        let activeWeaponSys = null;
        let activeZombies = zombies;
        let activeChests = chests;
        let activeBarrels = barrels;
        let extras = extraEntities;

        if (Array.isArray(weaponSys)) {
            activeMap = weaponSys;
            const exitArg = barrels;
            activeBarrels = extraEntities;
            extras = {
                exitPos: exitArg,
                oilSlicks: arguments[6],
                toxicClouds: arguments[7]
            };
        } else {
            activeWeaponSys = weaponSys;
            extras = (extraEntities && typeof extraEntities === 'object') ? extraEntities : {};
            if (Array.isArray(extras.map)) activeMap = extras.map;
        }

        if (this.mapGroup.children.length === 0 && activeMap && activeMap[0]) {
            this.setEnvironment(activeMap, extras);
        }

        this._animTime += 0.05;

        // 1. Kamera Pozisyonu & ScreenShake
        let camX = player ? player.x : 0;
        let camY = 32;
        let camZ = player ? player.y : 0;
        let rollZ = 0;

        if (this.screenShake > 0.05) {
            camX += (Math.random() - 0.5) * this.screenShake * 0.6;
            camY += (Math.random() - 0.5) * this.screenShake * 0.5;
            camZ += (Math.random() - 0.5) * this.screenShake * 0.6;
            rollZ = (Math.random() - 0.5) * this.screenShake * 0.008;
            this.screenShake *= 0.85;
            if (this.screenShake < 0.05) this.screenShake = 0;
        } else {
            this.screenShake = 0;
        }

        this.camera.position.set(camX, camY, camZ);
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.y = player ? -player.angle : 0;
        this.camera.rotation.x = player ? (player.pitch || 0) : 0;
        const targetRoll = (player && Number.isFinite(player.strafeRoll)) ? player.strafeRoll : 0;
        this._strafeRoll += (targetRoll - this._strafeRoll) * 0.18;
        this.camera.rotation.z = rollZ + this._strafeRoll;

        // Feneri ve yakın dolgu ışığını kameraya bağla
        this.flashlight.position.copy(this.camera.position);
        this.camera.getWorldDirection(this._dirHandler);
        this.flashlight.target.position.copy(this.camera.position).add(this._dirHandler.multiplyScalar(100));
        if (this.playerFillLight) {
            this.playerFillLight.position.copy(this.camera.position);
        }

        if (this.weather === 'flickering') {
            const flicker = Math.random() < 0.08
                ? 0.2 + Math.random() * 0.4
                : 0.9 + Math.sin(this._animTime * 4.5) * 0.15 + Math.random() * 0.1;
            this.flashlight.intensity = this._baseFlashlightIntensity * flicker;
            for (let i = 0; i < this._roomLights.length; i++) {
                const rl = this._roomLights[i];
                rl.light.intensity = rl.baseIntensity * (0.6 + 0.4 * Math.sin(this._animTime * 6 + rl.phase));
            }
        } else {
            this.flashlight.intensity = this._baseFlashlightIntensity;
            if (this._exitLight && this._exitLight.material) {
                this._exitLight.material.opacity = 0.45 + Math.sin(this._animTime * 2.5) * 0.15;
            }
        }

        // Lazer görünürlüğü: aktif silah lazer taşımıyorsa gizle
        if (activeWeaponSys && typeof activeWeaponSys.hasAttachment === 'function') {
            if (!activeWeaponSys.hasAttachment(activeWeaponSys.currentIndex, 'laser') && this.laserGroup) {
                this.laserGroup.visible = false;
            }
        }

        // Mermi Tracer Güncellemesi (Havuzlanmış — sıfır GC)
        for (let i = this.tracers.length - 1; i >= 0; i--) {
            const tr = this.tracers[i];
            tr.life -= 0.08;
            if (tr.life <= 0) {
                tr.life = 0;
                tr.line.visible = false;
                this.tracers[i] = this.tracers[this.tracers.length - 1];
                this.tracers.pop();
            } else {
                tr.line.material.opacity = tr.life;
            }
        }

        // 2. Entity Güncellemeleri
        const exitPos = extras.exitPos || this.exitPos;
        this._updateZombies(activeZombies || [], player);
        this._updateInteractables(activeChests || [], activeBarrels || [], exitPos);
        this._updateDynamicEntities(extras, activeMap || this.currentMap);

        // 3. Render
        this.renderer.render(this.scene, this.camera);
    }

    _updateInteractables(chests, barrels, exitPos) {
        if (!this.interactableGroup) {
            this.interactableGroup = new THREE.Group();
            this.scene.add(this.interactableGroup);

            const chestGeo = new THREE.BoxGeometry(20, 20, 30);
            this.imChestOpen = new THREE.InstancedMesh(chestGeo, this.materials.chestOpen, 100);
            this.imChestClosed = new THREE.InstancedMesh(chestGeo, this.materials.chestClosed, 100);
            this.imChestCursed = new THREE.InstancedMesh(chestGeo, this.materials.chestCursed, 16);
            this.imChestOpen.frustumCulled = false;
            this.imChestClosed.frustumCulled = false;
            this.imChestCursed.frustumCulled = false;
            this.imChestOpen.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.imChestClosed.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.imChestCursed.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.imChestCursed.count = 0;
            this.interactableGroup.add(this.imChestOpen);
            this.interactableGroup.add(this.imChestClosed);
            this.interactableGroup.add(this.imChestCursed);

            const barrelGeo = new THREE.CylinderGeometry(12, 12, 30, 8);
            this.imBarrel = new THREE.InstancedMesh(barrelGeo, this.materials.barrel, 100);
            this.imBarrel.frustumCulled = false;
            this.imBarrel.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
            this.interactableGroup.add(this.imBarrel);

            const exitGeo = new THREE.CylinderGeometry(20, 20, 60, 16);
            this.exitMesh = new THREE.Mesh(exitGeo, this.materials.exit);
            this.exitMesh.visible = false;
            this.interactableGroup.add(this.exitMesh);
        }

        // Çıkış (Holografik Silindir) her zaman güncellenir
        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;
        if (exitPos) {
            this.exitMesh.position.set(exitPos.x * TILE_SIZE + TILE_SIZE / 2, 30, exitPos.y * TILE_SIZE + TILE_SIZE / 2);
            this.exitMesh.visible = true;
        } else {
            this.exitMesh.visible = false;
        }

        const safeChests = Array.isArray(chests) ? chests : [];
        const safeBarrels = Array.isArray(barrels) ? barrels : [];

        // Hızlı sayısal imza (her karede string/dizi ayırmadan değişim kontrolü)
        let chestHash = safeChests.length * 131;
        for (let i = 0; i < safeChests.length; i++) {
            const c = safeChests[i];
            if (c) chestHash = ((chestHash * 31) ^ ((c.x | 0) + ((c.y | 0) << 1) + (c.opened ? 7 : 0) + (c.isCursed ? 29 : 0))) | 0;
        }
        let barrelHash = safeBarrels.length * 131;
        for (let i = 0; i < safeBarrels.length; i++) {
            const b = safeBarrels[i];
            if (b) barrelHash = ((barrelHash * 31) ^ ((b.x | 0) + ((b.y | 0) << 1) + (b.exploded ? 13 : 0))) | 0;
        }
        if (this.lastChests === chestHash && this.lastBarrels === barrelHash) return;
        this.lastChests = chestHash;
        this.lastBarrels = barrelHash;

        const dummy = this._entityDummy;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);

        let oIdx = 0, cIdx = 0, curIdx = 0;
        for (let i = 0; i < safeChests.length; i++) {
            const c = safeChests[i];
            if (!c) continue;
            dummy.position.set(c.x, c.isCursed && !c.opened ? 12 : 10, c.y);
            dummy.scale.set(c.isCursed && !c.opened ? 1.15 : 1, c.isCursed && !c.opened ? 1.15 : 1, c.isCursed && !c.opened ? 1.15 : 1);
            dummy.updateMatrix();
            if (c.opened && oIdx < 100) this.imChestOpen.setMatrixAt(oIdx++, dummy.matrix);
            else if (!c.opened && c.isCursed && curIdx < 16) this.imChestCursed.setMatrixAt(curIdx++, dummy.matrix);
            else if (!c.opened && cIdx < 100) this.imChestClosed.setMatrixAt(cIdx++, dummy.matrix);
        }
        dummy.scale.set(1, 1, 1);
        this.imChestOpen.count = oIdx;
        this.imChestClosed.count = cIdx;
        this.imChestCursed.count = curIdx;
        this.imChestOpen.instanceMatrix.needsUpdate = true;
        this.imChestClosed.instanceMatrix.needsUpdate = true;
        this.imChestCursed.instanceMatrix.needsUpdate = true;

        let bIdx = 0;
        for (let i = 0; i < safeBarrels.length; i++) {
            const b = safeBarrels[i];
            if (!b || b.exploded || bIdx >= 100) continue;
            dummy.position.set(b.x, 15, b.y);
            dummy.updateMatrix();
            this.imBarrel.setMatrixAt(bIdx++, dummy.matrix);
        }
        this.imBarrel.count = bIdx;
        this.imBarrel.instanceMatrix.needsUpdate = true;
    }

    _createInstancedPool(geometry, material, maxCount, usesInstanceColor = false) {
        const im = new THREE.InstancedMesh(geometry, material, maxCount);
        im.frustumCulled = false;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (usesInstanceColor) {
            im.setColorAt(0, this._tempColor.setHex(0xffffff));
            if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
        im.count = 0;
        return im;
    }

    _initDynamicMeshes() {
        if (this.dynamicGroup) return;
        this.dynamicGroup = new THREE.Group();
        this.scene.add(this.dynamicGroup);

        this.imDoors = this._createInstancedPool(new THREE.BoxGeometry(64, 64, 16), this.materials.door, 64, false);
        this.imGasPipes = this._createInstancedPool(new THREE.CylinderGeometry(6, 6, 48, 8), this.materials.gasPipe, 32, false);
        this.imElectricPuddles = this._createInstancedPool(new THREE.CylinderGeometry(1, 1, 0.6, 16), this.materials.electricPuddle, 32, false);
        this.imOilSlicks = this._createInstancedPool(new THREE.CylinderGeometry(1, 1, 0.4, 16), this.materials.oilSlick, 32, false);
        this.imClouds = this._createInstancedPool(new THREE.CylinderGeometry(1, 1, 36, 12), this.materials.cloud, 64, true);
        this.imAcid = this._createInstancedPool(new THREE.SphereGeometry(5, 8, 8), this.materials.acid, 64, false);
        this.imNPCs = this._createInstancedPool(new THREE.BoxGeometry(16, 38, 16), this.materials.npcBody, 16, false);
        this.imNPCHeads = this._createInstancedPool(new THREE.SphereGeometry(7, 8, 8), this.materials.npcHead, 16, false);
        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;
        this.imTerminals = this._createInstancedPool(new THREE.BoxGeometry(TILE_SIZE + 4, 28, TILE_SIZE + 4), this.materials.terminal, 16, true);
        this.imGenerators = this._createInstancedPool(new THREE.BoxGeometry(28, 32, 24), this.materials.generator, 16, true);
        this.imTurretBases = this._createInstancedPool(new THREE.CylinderGeometry(10, 14, 16, 8), this.materials.turretBase, 16, false);
        this.imTurretHeads = this._createInstancedPool(new THREE.BoxGeometry(6, 6, 26), this.materials.turretHead, 16, true);
        this.imDistractors = this._createInstancedPool(new THREE.OctahedronGeometry(8, 0), this.materials.distractor, 16, false);
        this.imParticles = this._createInstancedPool(new THREE.BoxGeometry(1, 1, 1), this.materials.particle, 200, true);
        this.imDecals = this._createInstancedPool(new THREE.CylinderGeometry(1, 1, 0.3, 10), this.materials.decal, 200, true);
        this.imGrenades = this._createInstancedPool(new THREE.SphereGeometry(4.2, 8, 8), this.materials.particle, 12, true);

        this.keycardMesh = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 2), this.materials.keycard);
        this.keycardMesh.visible = false;

        this.dynamicGroup.add(
            this.imDoors,
            this.imGasPipes,
            this.imElectricPuddles,
            this.imOilSlicks,
            this.imClouds,
            this.imAcid,
            this.imNPCs,
            this.imNPCHeads,
            this.imTerminals,
            this.imGenerators,
            this.imTurretBases,
            this.imTurretHeads,
            this.imDistractors,
            this.imParticles,
            this.imDecals,
            this.imGrenades,
            this.keycardMesh
        );
    }

    _updateDynamicEntities(extras, map) {
        this._initDynamicMeshes();
        const dummy = this._entityDummy;
        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;

        // 1. Kapılar (10) — dirty-flag: sadece durum değiştiğinde GPU'ya gönder
        const doors = Array.isArray(extras.doors) ? extras.doors : [];
        let doorSig = doors.length * 97;
        for (let i = 0; i < doors.length; i++) {
            const d = doors[i];
            if (d) doorSig = ((doorSig * 31) ^ ((d.tx | 0) + ((d.ty | 0) << 5) + (d.open ? 1024 : 0) + (d.destroyed ? 2048 : 0))) | 0;
        }
        if (this._dynSigs.doors !== doorSig) {
            this._dynSigs.doors = doorSig;
            this._minimapStaticDirty = true;
            let doorIdx = 0;
            for (let i = 0; i < doors.length && doorIdx < 64; i++) {
                const d = doors[i];
                if (!d || d.destroyed) continue;
                const isVerticalPassage = map && map[d.ty - 1] && map[d.ty + 1]
                    && map[d.ty - 1][d.tx] > 0 && map[d.ty - 1][d.tx] < 9
                    && map[d.ty + 1][d.tx] > 0 && map[d.ty + 1][d.tx] < 9;
                dummy.scale.set(1, 1, 1);
                if (d.open) {
                    if (isVerticalPassage) {
                        dummy.position.set(d.x - 16, 32, d.y + 24);
                        dummy.rotation.set(0, 0, 0);
                    } else {
                        dummy.position.set(d.x + 24, 32, d.y - 16);
                        dummy.rotation.set(0, Math.PI / 2, 0);
                    }
                } else {
                    dummy.position.set(d.x, 32, d.y);
                    dummy.rotation.set(0, isVerticalPassage ? Math.PI / 2 : 0, 0);
                }
                dummy.updateMatrix();
                this.imDoors.setMatrixAt(doorIdx++, dummy.matrix);
            }
            this.imDoors.count = doorIdx;
            this.imDoors.instanceMatrix.needsUpdate = true;
        }

        // 2. Gaz Boruları — dirty-flag
        const gasPipes = Array.isArray(extras.gasPipes) ? extras.gasPipes : [];
        let pipeSig = gasPipes.length * 97;
        for (let i = 0; i < gasPipes.length; i++) {
            const g = gasPipes[i];
            if (g) pipeSig = ((pipeSig * 31) ^ ((g.x | 0) + ((g.y | 0) << 1) + (g.exploded ? 7 : 0))) | 0;
        }
        if (this._dynSigs.gasPipes !== pipeSig) {
            this._dynSigs.gasPipes = pipeSig;
            let pipeIdx = 0;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            for (let i = 0; i < gasPipes.length && pipeIdx < 32; i++) {
                const g = gasPipes[i];
                if (!g || g.exploded) continue;
                dummy.position.set(g.x, 24, g.y);
                dummy.updateMatrix();
                this.imGasPipes.setMatrixAt(pipeIdx++, dummy.matrix);
            }
            this.imGasPipes.count = pipeIdx;
            this.imGasPipes.instanceMatrix.needsUpdate = true;
        }

        // 3. Elektrik Birikintileri (sadece aktif varsa güncelle)
        const puddles = Array.isArray(extras.electricPuddles) ? extras.electricPuddles : [];
        if (puddles.length > 0 || this.imElectricPuddles.count > 0) {
            let epIdx = 0;
            for (let i = 0; i < puddles.length && epIdx < 32; i++) {
                const ep = puddles[i];
                if (!ep || !ep.active) continue;
                const r = ep.radius || 50;
                const pulse = 0.92 + Math.sin(this._animTime * 3 + i) * 0.08;
                dummy.position.set(ep.x, 0.5, ep.y);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(r * pulse, 1, r * pulse);
                dummy.updateMatrix();
                this.imElectricPuddles.setMatrixAt(epIdx++, dummy.matrix);
            }
            this.imElectricPuddles.count = epIdx;
            this.imElectricPuddles.instanceMatrix.needsUpdate = true;
        }

        // 4. Yağ Lekeleri — dirty-flag
        const oilSlicks = Array.isArray(extras.oilSlicks) ? extras.oilSlicks : [];
        let oilSig = oilSlicks.length * 97;
        for (let i = 0; i < oilSlicks.length; i++) {
            const o = oilSlicks[i];
            if (o) oilSig = ((oilSig * 31) ^ ((o.x | 0) + ((o.y | 0) << 1))) | 0;
        }
        if (this._dynSigs.oilSlicks !== oilSig) {
            this._dynSigs.oilSlicks = oilSig;
            let oilIdx = 0;
            for (let i = 0; i < oilSlicks.length && oilIdx < 32; i++) {
                const o = oilSlicks[i];
                if (!o) continue;
                const r = o.radius || 40;
                dummy.position.set(o.x, 0.3, o.y);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(r, 1, r);
                dummy.updateMatrix();
                this.imOilSlicks.setMatrixAt(oilIdx++, dummy.matrix);
            }
            this.imOilSlicks.count = oilIdx;
            this.imOilSlicks.instanceMatrix.needsUpdate = true;
        }

        // 5. Zehir ve Ateş Bulutları (sadece aktif varsa güncelle)
        const clouds = Array.isArray(extras.toxicClouds) ? extras.toxicClouds : [];
        if (clouds.length > 0 || this.imClouds.count > 0) {
            let cloudIdx = 0;
            for (let i = 0; i < clouds.length && cloudIdx < 64; i++) {
                const c = clouds[i];
                if (!c || c.life <= 0) continue;
                const r = c.radius || 30;
                dummy.position.set(c.x, 18, c.y);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(r, 1, r);
                dummy.updateMatrix();
                this.imClouds.setMatrixAt(cloudIdx, dummy.matrix);
                this._tempColor.setHex(c.isFire ? 0xff5500 : 0x33dd44);
                this.imClouds.setColorAt(cloudIdx, this._tempColor);
                cloudIdx++;
            }
            this.imClouds.count = cloudIdx;
            this.imClouds.instanceMatrix.needsUpdate = true;
            if (this.imClouds.instanceColor) this.imClouds.instanceColor.needsUpdate = true;
        }

        // 6. Asit Mermileri (sadece aktif varsa güncelle)
        const acid = Array.isArray(extras.acidProjectiles) ? extras.acidProjectiles : [];
        if (acid.length > 0 || this.imAcid.count > 0) {
            let acidIdx = 0;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            for (let i = 0; i < acid.length && acidIdx < 64; i++) {
                const p = acid[i];
                if (!p) continue;
                dummy.position.set(p.x, 24, p.y);
                dummy.updateMatrix();
                this.imAcid.setMatrixAt(acidIdx++, dummy.matrix);
            }
            this.imAcid.count = acidIdx;
            this.imAcid.instanceMatrix.needsUpdate = true;
        }

        // 7. NPC Kurtulanlar (sadece varsa güncelle)
        const npcs = Array.isArray(extras.npcs) ? extras.npcs : [];
        if (npcs.length > 0 || this.imNPCs.count > 0) {
            let npcIdx = 0;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            for (let i = 0; i < npcs.length && npcIdx < 16; i++) {
                const n = npcs[i];
                if (!n || n.rescued) continue;
                dummy.position.set(n.x, 19, n.y);
                dummy.updateMatrix();
                this.imNPCs.setMatrixAt(npcIdx, dummy.matrix);
                dummy.position.set(n.x, 45, n.y);
                dummy.updateMatrix();
                this.imNPCHeads.setMatrixAt(npcIdx, dummy.matrix);
                npcIdx++;
            }
            this.imNPCs.count = npcIdx;
            this.imNPCHeads.count = npcIdx;
            this.imNPCs.instanceMatrix.needsUpdate = true;
            this.imNPCHeads.instanceMatrix.needsUpdate = true;
        }

        // 8. Terminaller — dirty-flag
        const terminals = Array.isArray(extras.terminals) ? extras.terminals : [];
        let termSig = terminals.length * 97;
        for (let i = 0; i < terminals.length; i++) {
            const t = terminals[i];
            if (t) termSig = ((termSig * 31) ^ ((t.x | 0) + ((t.y | 0) << 1) + (t.hacked ? 17 : 0))) | 0;
        }
        if (this._dynSigs.terminals !== termSig) {
            this._dynSigs.terminals = termSig;
            let termIdx = 0;
            dummy.rotation.set(0, 0, 0);
            for (let i = 0; i < terminals.length && termIdx < 16; i++) {
                const t = terminals[i];
                if (!t) continue;
                if (t.hacked) {
                    dummy.position.set(t.x, 1.2, t.y);
                    dummy.scale.set(0.85, 0.08, 0.85);
                } else {
                    dummy.position.set(t.x, 26, t.y);
                    dummy.scale.set(1, 1, 1);
                }
                dummy.updateMatrix();
                this.imTerminals.setMatrixAt(termIdx, dummy.matrix);
                this._tempColor.setHex(t.hacked ? 0x00ff66 : 0x00aaff);
                this.imTerminals.setColorAt(termIdx, this._tempColor);
                termIdx++;
            }
            dummy.scale.set(1, 1, 1);
            this.imTerminals.count = termIdx;
            this.imTerminals.instanceMatrix.needsUpdate = true;
            if (this.imTerminals.instanceColor) this.imTerminals.instanceColor.needsUpdate = true;
        }

        // 9. Jeneratörler — dirty-flag
        const generators = Array.isArray(extras.objectivePoints)
            ? extras.objectivePoints
            : (extras.objectives && Array.isArray(extras.objectives.objectivePoints) ? extras.objectives.objectivePoints : []);
        let genSig = generators.length * 97;
        for (let i = 0; i < generators.length; i++) {
            const gp = generators[i];
            if (gp) genSig = ((genSig * 31) ^ ((gp.x | 0) + ((gp.y | 0) << 1) + (gp.activated ? 23 : 0))) | 0;
        }
        if (this._dynSigs.generators !== genSig) {
            this._dynSigs.generators = genSig;
            let genIdx = 0;
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            for (let i = 0; i < generators.length && genIdx < 16; i++) {
                const gp = generators[i];
                if (!gp) continue;
                dummy.position.set(gp.x, 16, gp.y);
                dummy.updateMatrix();
                this.imGenerators.setMatrixAt(genIdx, dummy.matrix);
                this._tempColor.setHex(gp.activated ? 0x00ff88 : 0xffaa00);
                this.imGenerators.setColorAt(genIdx, this._tempColor);
                genIdx++;
            }
            this.imGenerators.count = genIdx;
            this.imGenerators.instanceMatrix.needsUpdate = true;
            if (this.imGenerators.instanceColor) this.imGenerators.instanceColor.needsUpdate = true;
        }

        // 10. Taretler (sadece varsa güncelle)
        const turrets = Array.isArray(extras.turrets) ? extras.turrets : [];
        if (turrets.length > 0 || this.imTurretBases.count > 0) {
            let turIdx = 0;
            for (let i = 0; i < turrets.length && turIdx < 16; i++) {
                const tr = turrets[i];
                if (!tr) continue;
                dummy.position.set(tr.x, 8, tr.y);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                this.imTurretBases.setMatrixAt(turIdx, dummy.matrix);

                dummy.position.set(tr.x, 20, tr.y);
                const ang = tr.angle || 0;
                dummy.lookAt(tr.x + Math.cos(ang) * 10, 20, tr.y + Math.sin(ang) * 10);
                dummy.updateMatrix();
                this.imTurretHeads.setMatrixAt(turIdx, dummy.matrix);
                this._tempColor.setHex(tr.active ? 0x44ff88 : 0x888888);
                this.imTurretHeads.setColorAt(turIdx, this._tempColor);
                turIdx++;
            }
            this.imTurretBases.count = turIdx;
            this.imTurretHeads.count = turIdx;
            this.imTurretBases.instanceMatrix.needsUpdate = true;
            this.imTurretHeads.instanceMatrix.needsUpdate = true;
            if (this.imTurretHeads.instanceColor) this.imTurretHeads.instanceColor.needsUpdate = true;
        }

        // 11. Düşen Anahtar Kart (keycardPos veya objectives)
        const kcPos = extras.keycardPos
            || (extras.objectives && extras.objectives.keycardDropped ? extras.objectives.keycardPos : null);
        if (kcPos && Number.isFinite(kcPos.x) && Number.isFinite(kcPos.y)) {
            this.keycardMesh.visible = true;
            this.keycardMesh.position.set(kcPos.x, 16 + Math.sin(this._animTime * 2) * 4, kcPos.y);
            this.keycardMesh.rotation.y = this._animTime * 1.5;
        } else {
            this.keycardMesh.visible = false;
        }

        // 12. Sinyal Karıştırıcılar (sadece varsa güncelle)
        const distractors = Array.isArray(extras.distractors) ? extras.distractors : [];
        if (distractors.length > 0 || this.imDistractors.count > 0) {
            let distIdx = 0;
            dummy.scale.set(1, 1, 1);
            for (let i = 0; i < distractors.length && distIdx < 16; i++) {
                const d = distractors[i];
                if (!d || d.timer <= 0) continue;
                dummy.position.set(d.x, 10 + Math.sin(this._animTime * 3) * 2, d.y);
                dummy.rotation.set(0, this._animTime * 2, 0);
                dummy.updateMatrix();
                this.imDistractors.setMatrixAt(distIdx++, dummy.matrix);
            }
            this.imDistractors.count = distIdx;
            this.imDistractors.instanceMatrix.needsUpdate = true;
        }

        // 13. Parçacıklar (kalite profiline göre limitli, boşsa GPU yüklemesi yok)
        const particles = Array.isArray(extras.particles)
            ? extras.particles
            : (typeof particlePool !== 'undefined' && Array.isArray(particlePool.active) ? particlePool.active : []);
        const maxParticles = this._qualitySettings.maxParticles || 150;
        if (particles.length > 0 || this.imParticles.count > 0) {
            let pIdx = 0;
            dummy.rotation.set(0, 0, 0);
            for (let i = 0; i < particles.length && pIdx < maxParticles; i++) {
                const p = particles[i];
                if (!p || p.life <= 0) continue;
                const sz = Math.max(0.5, p.size || 2);
                const hRatio = p.maxLife ? (p.life / p.maxLife) : 0.5;
                dummy.position.set(p.x, 16 + hRatio * 10, p.y);
                dummy.scale.set(sz, sz, sz);
                dummy.updateMatrix();
                this.imParticles.setMatrixAt(pIdx, dummy.matrix);
                this._tempColor.set(p.color || '#ff4400');
                this.imParticles.setColorAt(pIdx, this._tempColor);
                pIdx++;
            }
            this.imParticles.count = pIdx;
            this.imParticles.instanceMatrix.needsUpdate = true;
            if (this.imParticles.instanceColor) this.imParticles.instanceColor.needsUpdate = true;
        }

        // 14. Kan İzleri — dirty-flag (statik, sadece yeni iz eklendiğinde GPU'ya gönder)
        const decals = Array.isArray(extras.decals)
            ? extras.decals
            : (typeof decalPool !== 'undefined' && Array.isArray(decalPool.active) ? decalPool.active : []);
        const maxDecals = this._qualitySettings.maxDecals || 140;
        const decLen = Math.min(decals.length, maxDecals);
        const lastDec = decLen > 0 ? decals[decLen - 1] : null;
        const decalSig = (decLen * 1009) ^ (lastDec ? ((lastDec.x | 0) * 17 + (lastDec.y | 0)) : 0);
        if (this._dynSigs.decals !== decalSig) {
            this._dynSigs.decals = decalSig;
            let decIdx = 0;
            dummy.rotation.set(0, 0, 0);
            for (let i = 0; i < decLen; i++) {
                const dc = decals[i];
                if (!dc) continue;
                const sz = Math.max(2, dc.size || 6);
                dummy.position.set(dc.x, 0.2, dc.y);
                dummy.scale.set(sz, 1, sz);
                dummy.updateMatrix();
                this.imDecals.setMatrixAt(decIdx, dummy.matrix);
                this._tempColor.set(dc.color || '#3a0000');
                this.imDecals.setColorAt(decIdx, this._tempColor);
                decIdx++;
            }
            this.imDecals.count = decIdx;
            this.imDecals.instanceMatrix.needsUpdate = true;
            if (this.imDecals.instanceColor) this.imDecals.instanceColor.needsUpdate = true;
        }

        // 15. Fırlatılan El Bombaları (sadece havada/yerde bomba varsa güncellenir)
        const grenades = Array.isArray(extras.grenades) ? extras.grenades : [];
        if (grenades.length > 0 || (this.imGrenades && this.imGrenades.count > 0)) {
            let gIdx = 0;
            for (let i = 0; i < grenades.length && gIdx < 12; i++) {
                const gr = grenades[i];
                if (!gr || gr.timer <= 0) continue;
                dummy.position.set(gr.x, Math.max(4, gr.zHeight || 5), gr.y);
                dummy.rotation.set(this._animTime * 4, this._animTime * 3, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                this.imGrenades.setMatrixAt(gIdx, dummy.matrix);
                const blink = gr.timer < 30 ? (gr.timer % 6 < 3) : (gr.timer % 14 < 4);
                this._tempColor.setHex(blink ? 0xff3300 : 0x4b6b3b);
                this.imGrenades.setColorAt(gIdx, this._tempColor);
                gIdx++;
            }
            this.imGrenades.count = gIdx;
            this.imGrenades.instanceMatrix.needsUpdate = true;
            if (this.imGrenades.instanceColor) this.imGrenades.instanceColor.needsUpdate = true;
        }
    }

    _setZombiePart(im, idx, lx, ly, lz, rx, ry, rz, sx, sy, sz, colorHex) {
        this._zPart.position.set(lx, ly, lz);
        this._zPart.rotation.set(rx, ry, rz);
        this._zPart.scale.set(sx, sy, sz);
        this._zPart.updateMatrix();
        if (this._zPartMat && typeof this._zPartMat.multiplyMatrices === 'function') {
            this._zPartMat.multiplyMatrices(this._zRoot.matrix, this._zPart.matrix);
            im.setMatrixAt(idx, this._zPartMat);
        } else {
            im.setMatrixAt(idx, this._zRoot.matrix);
        }
        if (colorHex !== null && colorHex !== undefined) {
            this._tempColor.setHex(colorHex);
            im.setColorAt(idx, this._tempColor);
        }
    }

    _updateZombies(zombies, player) {
        if (!this.zombieGroup) {
            this.zombieGroup = new THREE.Group();
            this.scene.add(this.zombieGroup);

            const MAX_Z = 300;
            const skinTex = this.procTextures ? this.procTextures.zombieSkin : null;
            const clothTex = this.procTextures ? this.procTextures.zombieCloth : null;

            const torsoMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: clothTex });
            const skinMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: skinTex });
            const legMat = new THREE.MeshLambertMaterial({ color: 0xdddddd, map: clothTex });
            const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
            const accentMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

            // Omuz/kalça pivotlu uzuv geometrileri (eklemden dönmesi için aşağı kaydırılmış)
            const torsoGeo = new THREE.BoxGeometry(11.5, 15, 6.8);
            const headGeo = new THREE.BoxGeometry(8.2, 8.6, 8.2);
            const eyeGeo = new THREE.BoxGeometry(1.6, 1.1, 1.2);

            const armGeo = new THREE.BoxGeometry(3.4, 13, 3.4);
            if (typeof armGeo.translate === 'function') armGeo.translate(0, -5.5, 0);

            const legGeo = new THREE.BoxGeometry(4.1, 14, 4.1);
            if (typeof legGeo.translate === 'function') legGeo.translate(0, -7, 0);

            const accentGeo = new THREE.BoxGeometry(13.5, 9, 9);

            this.imZTorso = this._createInstancedPool(torsoGeo, torsoMat, MAX_Z, true);
            this.imZHead = this._createInstancedPool(headGeo, skinMat, MAX_Z, true);
            this.imZEyes = this._createInstancedPool(eyeGeo, eyeMat, MAX_Z * 2, true);
            this.imZArmL = this._createInstancedPool(armGeo, skinMat, MAX_Z, true);
            this.imZArmR = this._createInstancedPool(armGeo, skinMat, MAX_Z, true);
            this.imZLegL = this._createInstancedPool(legGeo, legMat, MAX_Z, true);
            this.imZLegR = this._createInstancedPool(legGeo, legMat, MAX_Z, true);
            this.imZAccent = this._createInstancedPool(accentGeo, accentMat, 150, true);

            // Eski kod uyumluluğu için referans haritası
            this.imZombieTypes = {
                torso: this.imZTorso,
                head: this.imZHead,
                eyes: this.imZEyes,
                armL: this.imZArmL,
                armR: this.imZArmR,
                legL: this.imZLegL,
                legR: this.imZLegR,
                accent: this.imZAccent
            };

            this.zombieGroup.add(
                this.imZTorso,
                this.imZHead,
                this.imZEyes,
                this.imZArmL,
                this.imZArmR,
                this.imZLegL,
                this.imZLegR,
                this.imZAccent
            );

            this.imKeycardMarkers = this._createInstancedPool(
                new THREE.OctahedronGeometry(5, 0),
                this.materials.keycardMarker,
                16,
                false
            );
            this.zombieGroup.add(this.imKeycardMarkers);

            // Hafif temas gölgeleri (tek draw call, pahalı shadowMap yerine)
            const shadowTex = this._createBlobShadowTexture();
            const shadowGeo = new THREE.PlaneGeometry(28, 28);
            shadowGeo.rotateX(-Math.PI / 2);
            const shadowMat = new THREE.MeshBasicMaterial({
                map: shadowTex,
                color: 0x000000,
                transparent: true,
                opacity: shadowTex ? 0.85 : 0.35,
                depthWrite: false
            });
            this.imZombieShadows = this._createInstancedPool(shadowGeo, shadowMat, MAX_Z, false);
            this.imZombieShadows.visible = !!this._qualitySettings.blobShadows;
            this.zombieGroup.add(this.imZombieShadows);
        }

        if ((!Array.isArray(zombies) || zombies.length === 0) && this._dyingZombies.length === 0) {
            this.imZTorso.count = 0;
            this.imZHead.count = 0;
            this.imZEyes.count = 0;
            this.imZArmL.count = 0;
            this.imZArmR.count = 0;
            this.imZLegL.count = 0;
            this.imZLegR.count = 0;
            this.imZAccent.count = 0;
            if (this.imKeycardMarkers) this.imKeycardMarkers.count = 0;
            if (this.imZombieShadows) this.imZombieShadows.count = 0;
            return;
        }

        let bodyIdx = 0;
        let eyeIdx = 0;
        let armLIdx = 0;
        let armRIdx = 0;
        let legLIdx = 0;
        let legRIdx = 0;
        let accentIdx = 0;
        let kcMarkerCount = 0;
        let shadowCount = 0;

        const useBlobShadows = !!(this.imZombieShadows && this._qualitySettings.blobShadows);
        const CULL_DIST_SQ = this._qualitySettings.zombieCullDistSq || 902500;
        const px = player ? player.x : 0;
        const py = player ? player.y : 0;
        const t = this._animTime;

        for (let i = 0; i < zombies.length && bodyIdx < 300; i++) {
            const z = zombies[i];
            if (!z || z.health <= 0) continue;

            const dx = px - z.x;
            const dz = py - z.y;
            const distSq = dx * dx + dz * dz;
            if (distSq > CULL_DIST_SQ) continue;

            const zType = z.type || 'walker';
            const isWraith = zType === 'wraith' || z.specialType === 'wraith';
            const isCrawler = zType === 'crawler';
            const isBloater = zType === 'bloater' || zType === 'toxic';
            const isBrute = zType === 'brute';
            const isArmored = zType === 'armored';
            const isRunner = zType === 'runner' || zType === 'charger';

            let scale = z.drawScale || 1.0;
            if (isBrute) scale *= 1.28;
            if (z.isBoss) scale *= 1.65;

            // Zombi yönü: kovalarken/saldırırken oyuncuya, gezinirken hareket yönüne döner
            let yaw = Math.atan2(dx, dz);
            if (z.state === 'wander' && Number.isFinite(z.angle)) {
                yaw = Math.atan2(Math.cos(z.angle), Math.sin(z.angle));
            }

            // Yürüme, saldırı ve hasar alma (hit flinch) animasyonu
            const phase = (z.id || i) * 1.37;
            const walkFreq = isRunner ? 4.4 : (isCrawler ? 3.2 : 2.2);
            const stride = Math.sin(t * walkFreq + phase);
            const bob = Math.abs(Math.cos(t * walkFreq + phase)) * (isRunner ? 2.4 : 1.3);
            const isAttacking = z.state === 'bite' || z._isCharging;
            const hitFlinch = z.hitTimer > 0 ? -0.28 * (z.hitTimer / 6) : 0;

            const baseY = isCrawler ? (7 * scale) : (isWraith ? (6 + Math.sin(t * 2 + phase) * 3) : bob);
            const bodyPitch = (isCrawler ? 1.15 : (isRunner ? 0.25 : 0.12)) + (isAttacking ? 0.22 : 0) + hitFlinch;
            const bodyRoll = stride * (isRunner ? 0.08 : 0.06);

            // Gövde boyut oranları (zombi tipine göre farklı 3D silüet)
            const torsoSX = isBloater ? 1.55 : (isBrute || z.isBoss ? 1.35 : (isRunner ? 0.88 : 1.0));
            const torsoSZ = isBloater ? 1.75 : (isBrute || z.isBoss ? 1.3 : 1.0);

            // Renk paletleri (cilt, kıyafet, parlayan gözler)
            let skinHex = 0x7e946e;
            let clothHex = 0x4b433b;
            let legHex = 0x2f343d;
            let eyeHex = 0xffee55;

            if (z.hitTimer > 0) {
                skinHex = z.hitTimer % 2 === 0 ? 0xff4444 : 0xffbbbb;
                clothHex = 0xcc3333;
                legHex = 0x992222;
                eyeHex = 0xffffff;
            } else if (z.isKeycardHolder) {
                skinHex = 0xffdf66;
                clothHex = 0x8a6d1a;
                eyeHex = 0xffffff;
            } else if (isWraith) {
                skinHex = 0x55ccff;
                clothHex = 0x225577;
                legHex = 0x1a3a55;
                eyeHex = 0x99ffff;
            } else if (z.isBoss) {
                if (z._enraged) {
                    const pulse = Math.sin(t * 8) > 0;
                    skinHex = pulse ? 0xcc2222 : 0x881111;
                    clothHex = 0x3a0c0c;
                    legHex = 0x240808;
                    eyeHex = 0xffff33;
                } else {
                    skinHex = z.bossAbility === 'toxicCloud' ? 0x55bb55 : 0x883333;
                    clothHex = 0x2a1414;
                    legHex = 0x1e1212;
                    eyeHex = 0xff2222;
                }
            } else if (zType === 'alpha' || z.specialType === 'alpha') {
                skinHex = 0xb84444;
                clothHex = 0x3b1818;
                eyeHex = 0xff3333;
            } else if (zType === 'spitter') {
                skinHex = 0x66cc55;
                clothHex = 0x2d4a28;
                eyeHex = 0x44ff44;
            } else if (isBloater) {
                skinHex = 0x6f8f45;
                clothHex = 0x3f4c2a;
                eyeHex = 0x99ff33;
            } else if (isArmored) {
                skinHex = 0x778899;
                clothHex = 0x44505e;
                legHex = 0x2d3640;
                eyeHex = 0xff8833;
            } else if (isBrute) {
                skinHex = 0x8b6248;
                clothHex = 0x3a261a;
                eyeHex = 0xff4422;
            } else if (isRunner) {
                skinHex = 0x9a7a68;
                clothHex = 0x5c2b2b;
                eyeHex = 0xff5533;
            } else if (zType === 'lurker') {
                skinHex = 0x4a4d55;
                clothHex = 0x23262c;
                eyeHex = 0xcc66ff;
            } else if (zType === 'revenant') {
                skinHex = 0x998899;
                clothHex = 0x3e3240;
                eyeHex = 0xff66cc;
            }

            // Kök dönüşüm matrisini hesapla
            this._zRoot.position.set(z.x, baseY, z.y);
            this._zRoot.rotation.order = 'YXZ';
            this._zRoot.rotation.set(bodyPitch, yaw, bodyRoll);
            this._zRoot.scale.set(scale, scale, scale);
            this._zRoot.updateMatrix();

            // 1. Gövde
            this._setZombiePart(this.imZTorso, bodyIdx, 0, 21.5, 0, 0, 0, 0, torsoSX, 1, torsoSZ, clothHex);

            // 2. Kafa (hafif sağa-sola sallanma)
            const headTilt = Math.sin(t * 1.5 + phase) * 0.14;
            this._setZombiePart(this.imZHead, bodyIdx, 0, 33.5, 0.8, -0.08, 0, headTilt, 1, 1, 1, skinHex);

            // 3. Parlayan Gözler (sol + sağ)
            if (eyeIdx + 1 < 600) {
                this._setZombiePart(this.imZEyes, eyeIdx++, -2.1, 34.4, 4.9, 0, 0, headTilt, 1, 1, 1, eyeHex);
                this._setZombiePart(this.imZEyes, eyeIdx++,  2.1, 34.4, 4.9, 0, 0, headTilt, 1, 1, 1, eyeHex);
            }

            // 4. Kollar — öne uzanmış korku pozu + GERÇEK UZUV KOPMASI (limbDamage)
            const armRaise = isAttacking ? -1.85 + Math.sin(t * 10 + phase) * 0.45 : (-1.25 + stride * 0.25);
            const armSpread = torsoSX * 7.2;
            const lostLeft = z.limbDamage && z.limbDamage.leftArm;
            const lostRight = z.limbDamage && z.limbDamage.rightArm;

            if (!lostLeft && armLIdx < 300) {
                this._setZombiePart(this.imZArmL, armLIdx++, -armSpread, 27.5, 0.5, armRaise, 0, 0.12, 1, 1, 1, skinHex);
            }
            if (!lostRight && armRIdx < 300) {
                this._setZombiePart(this.imZArmR, armRIdx++,  armSpread, 27.5, 0.5, armRaise - stride * 0.18, 0, -0.12, 1, 1, 1, skinHex);
            }

            // 5. Bacaklar — dönüşümlü yürüme adımı
            const legSwing = isCrawler ? 0.2 : stride * (isRunner ? 0.72 : 0.48);
            if (legLIdx < 300) {
                this._setZombiePart(this.imZLegL, legLIdx++, -3.1, 14, 0,  legSwing, 0, 0, 1, 1, 1, legHex);
            }
            if (legRIdx < 300) {
                this._setZombiePart(this.imZLegR, legRIdx++,  3.1, 14, 0, -legSwing, 0, 0, 1, 1, 1, legHex);
            }

            // 6. Özel Tip 3D Aksesuarları (Zırh / Şişkin Göbek / Boss Omuzluğu)
            if (accentIdx < 150) {
                if (isArmored) {
                    this._setZombiePart(this.imZAccent, accentIdx++, 0, 23, 0, 0, 0, 0, 1.05, 1.1, 1.05, 0x6e8296);
                } else if (isBloater) {
                    this._setZombiePart(this.imZAccent, accentIdx++, 0, 19, 3.2, 0, 0, 0, 1.15, 1.25, 1.15, 0x55cc44);
                } else if (z.isBoss || isBrute) {
                    this._setZombiePart(this.imZAccent, accentIdx++, 0, 28, -0.5, 0, 0, 0, 1.45, 0.65, 1.0, z.isBoss ? 0xaa2222 : 0x553322);
                }
            }

            bodyIdx++;

            // 7. Zemin temas gölgesi
            if (useBlobShadows && shadowCount < 300 && !isWraith) {
                this._entityDummy.position.set(z.x, 0.25, z.y);
                this._entityDummy.rotation.set(0, 0, 0);
                this._entityDummy.scale.set(scale * torsoSX, 1, scale * torsoSZ);
                this._entityDummy.updateMatrix();
                this.imZombieShadows.setMatrixAt(shadowCount++, this._entityDummy.matrix);
            }

            // 8. Anahtar kart işareti
            if (z.isKeycardHolder && this.imKeycardMarkers && kcMarkerCount < 16) {
                this._entityDummy.position.set(z.x, 46 * scale + 6 + Math.sin(t * 2) * 3, z.y);
                this._entityDummy.rotation.set(0, t * 2, 0);
                this._entityDummy.scale.set(1, 1, 1);
                this._entityDummy.updateMatrix();
                this.imKeycardMarkers.setMatrixAt(kcMarkerCount++, this._entityDummy.matrix);
            }
        }

        // Ölen 3D zombilerin geriye devrilme animasyonu (mevcut InstancedMesh havuzlarında, 0 ekstra draw call)
        for (let i = this._dyingZombies.length - 1; i >= 0; i--) {
            const dz = this._dyingZombies[i];
            dz.timer--;
            if (dz.timer <= 0) {
                this._dyingZombies.splice(i, 1);
                continue;
            }
            if (bodyIdx >= 300) continue;

            const ddx = px - dz.x, ddz = py - dz.y;
            if (ddx * ddx + ddz * ddz > CULL_DIST_SQ) continue;

            const progress = 1 - (dz.timer / dz.maxTimer); // 0 -> 1
            const fallEase = Math.min(1, progress * 1.45);
            const fallPitch = -Math.PI * 0.48 * (1 - (1 - fallEase) * (1 - fallEase));
            const sink = progress > 0.7 ? (1 - (progress - 0.7) / 0.3) : 1.0;

            const isBrute = dz.type === 'brute';
            const isBloater = dz.type === 'bloater' || dz.type === 'toxic';
            let scale = (dz.drawScale || 1.0) * (isBrute ? 1.28 : 1.0) * (dz.isBoss ? 1.65 : 1.0);
            const torsoSX = isBloater ? 1.55 : (isBrute || dz.isBoss ? 1.35 : 1.0);
            const torsoSZ = isBloater ? 1.75 : (isBrute || dz.isBoss ? 1.3 : 1.0);

            this._zRoot.position.set(dz.x, Math.max(0.5, 4 * sink), dz.y);
            this._zRoot.rotation.order = 'YXZ';
            this._zRoot.rotation.set(fallPitch, dz.yaw, progress * 0.18);
            this._zRoot.scale.set(scale, scale * Math.max(0.15, sink), scale);
            this._zRoot.updateMatrix();

            const deadSkin = 0x554444;
            const deadCloth = 0x332828;
            const deadLeg = 0x222226;

            this._setZombiePart(this.imZTorso, bodyIdx, 0, 21.5, 0, 0, 0, 0, torsoSX, 1, torsoSZ, deadCloth);
            this._setZombiePart(this.imZHead, bodyIdx, 0, 33.5, 0.5, -0.25 * fallEase, 0, 0.2 * fallEase, 1, 1, 1, deadSkin);

            const armSpread = torsoSX * 7.2;
            if (!(dz.limbDamage && dz.limbDamage.leftArm) && armLIdx < 300) {
                this._setZombiePart(this.imZArmL, armLIdx++, -armSpread, 27.5, 0.5, -0.6 - fallEase * 1.1, 0, 0.35, 1, 1, 1, deadSkin);
            }
            if (!(dz.limbDamage && dz.limbDamage.rightArm) && armRIdx < 300) {
                this._setZombiePart(this.imZArmR, armRIdx++,  armSpread, 27.5, 0.5, -0.5 - fallEase * 1.2, 0, -0.35, 1, 1, 1, deadSkin);
            }
            if (legLIdx < 300) {
                this._setZombiePart(this.imZLegL, legLIdx++, -3.1, 14, 0, 0.25 * fallEase, 0, 0.08, 1, 1, 1, deadLeg);
            }
            if (legRIdx < 300) {
                this._setZombiePart(this.imZLegR, legRIdx++,  3.1, 14, 0, -0.15 * fallEase, 0, -0.08, 1, 1, 1, deadLeg);
            }
            bodyIdx++;
        }

        const commit = (im, cnt, hasColor = true) => {
            im.count = cnt;
            if (cnt > 0) {
                im.instanceMatrix.needsUpdate = true;
                if (hasColor && im.instanceColor) im.instanceColor.needsUpdate = true;
            }
        };

        commit(this.imZTorso, bodyIdx);
        commit(this.imZHead, bodyIdx);
        commit(this.imZEyes, eyeIdx);
        commit(this.imZArmL, armLIdx);
        commit(this.imZArmR, armRIdx);
        commit(this.imZLegL, legLIdx);
        commit(this.imZLegR, legRIdx);
        commit(this.imZAccent, accentIdx);

        if (this.imZombieShadows) commit(this.imZombieShadows, shadowCount, false);
        if (this.imKeycardMarkers) commit(this.imKeycardMarkers, kcMarkerCount, false);
    }

    // ===== DETAYLI ÇOK PARÇALI 3D SİLAH MODELLERİ (Hızlı Lambert Shader) =====
    _makeWeaponPart(geo, colorHex, x, y, z, rx = 0, ry = 0, rz = 0, metalness = 0.55, roughness = 0.42, unlit = false) {
        const mat = unlit
            ? new THREE.MeshBasicMaterial({ color: colorHex })
            : new THREE.MeshLambertMaterial({ color: colorHex });
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z);
        m.rotation.set(rx, ry, rz);
        return m;
    }

    _buildCrowbarMesh() {
        const g = new THREE.Group();
        // Ana çelik gövde
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.28, 3.6, 0.28), 0x5a626b, 0, 0, 0, 0.15, 0, 0.12, 0.78, 0.35));
        // Kırmızı boyalı tutamak
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.34, 1.3, 0.34), 0x992222, -0.1, -0.95, 0.14, 0.15, 0, 0.12, 0.25, 0.7));
        // Kavisli üst kanca
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.26, 0.9, 0.32), 0x7a8490, 0.14, 1.9, -0.22, -0.75, 0, 0.12, 0.85, 0.28));
        // Sivri çatal ucu
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.28, 0.55, 0.18), 0xb8c2cc, 0.18, 2.05, -0.68, -1.65, 0, 0.12, 0.9, 0.22));
        g.position.set(1.9, -2.0, -4.2);
        g.userData = { basePos: [1.9, -2.0, -4.2], muzzleOffset: null };
        return g;
    }

    _buildPistolMesh() {
        const g = new THREE.Group();
        // Kabza (polimer)
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.52, 1.35, 0.75), 0x22252a, 0, -0.75, 0.75, 0.22, 0, 0, 0.15, 0.82));
        // Gövde çerçevesi
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.56, 0.45, 2.55), 0x2c3038, 0, 0.0, -0.15, 0, 0, 0, 0.45, 0.55));
        // Üst sürgü (metalik)
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.6, 0.48, 2.75), 0x4b535e, 0, 0.36, -0.22, 0, 0, 0, 0.75, 0.32));
        // Namlu ucu
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.28, 0.28, 0.45), 0x14161a, 0, 0.34, -1.72, 0, 0, 0, 0.85, 0.25));
        // Parlayan yeşil trityum nişangah noktaları
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.1, 0.1, 0.1), 0x44ff88, -0.16, 0.65, 1.05, 0, 0, 0, 0, 1, true));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.1, 0.1, 0.1), 0x44ff88,  0.16, 0.65, 1.05, 0, 0, 0, 0, 1, true));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.1, 0.12, 0.1), 0x44ff88, 0, 0.66, -1.45, 0, 0, 0, 0, 1, true));
        g.position.set(1.55, -1.45, -3.6);
        g.userData = { basePos: [1.55, -1.45, -3.6], muzzleOffset: [1.55, -1.1, -5.65] };
        return g;
    }

    _buildShotgunMesh() {
        const g = new THREE.Group();
        // Ahşap dipçik
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.65, 0.95, 2.2), 0x5c3a21, 0, -0.45, 2.1, 0.12, 0, 0, 0.1, 0.8));
        // Ağır çelik gövde
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.75, 0.92, 2.3), 0x2c3138, 0, 0.0, 0.0, 0, 0, 0, 0.72, 0.38));
        // Üst uzun namlu
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.2, 0.2, 4.4, 8), 0x3b424c, 0, 0.34, -3.1, Math.PI / 2, 0, 0, 0.82, 0.3));
        // Alt fişek tüpü
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.17, 0.17, 3.8, 8), 0x252a30, 0, -0.05, -2.8, Math.PI / 2, 0, 0, 0.75, 0.38));
        // Pompa kundağı (el kundağı)
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.72, 0.52, 1.65), 0x6b4426, 0, -0.1, -2.55, 0, 0, 0, 0.12, 0.78));
        // Ön arpacık
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.12, 0.18, 0.12), 0xff5533, 0, 0.58, -5.1, 0, 0, 0, 0, 1, true));
        g.position.set(1.75, -1.55, -3.9);
        g.userData = { basePos: [1.75, -1.55, -3.9], muzzleOffset: [1.75, -1.2, -9.3] };
        return g;
    }

    _buildRifleMesh() {
        const g = new THREE.Group();
        // Taktik dipçik
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.55, 0.9, 1.9), 0x1e2228, 0, -0.25, 2.25, 0, 0, 0, 0.25, 0.75));
        // Kabza
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.45, 1.15, 0.58), 0x1a1d22, 0, -0.82, 0.95, 0.25, 0, 0, 0.2, 0.8));
        // Üst/alt gövde
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.66, 0.85, 2.5), 0x2c323b, 0, 0.05, 0.05, 0, 0, 0, 0.65, 0.42));
        // Kavisli şarjör
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.44, 1.55, 0.72), 0x23272e, 0, -1.05, -0.42, -0.18, 0, 0, 0.55, 0.5));
        // Raylı el kundağı
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.58, 0.66, 2.65), 0x353c46, 0, 0.08, -2.45, 0, 0, 0, 0.6, 0.45));
        // Uzun namlu + alev gizleyen
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.14, 0.14, 1.9, 8), 0x1c2026, 0, 0.14, -4.55, Math.PI / 2, 0, 0, 0.85, 0.28));
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.2, 0.17, 0.55, 8), 0x14171c, 0, 0.14, -5.5, Math.PI / 2, 0, 0, 0.88, 0.25));
        // Holografik nişangah çerçevesi + parlayan kırmızı nokta
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.52, 0.42, 0.75), 0x1b1f26, 0, 0.68, 0.0, 0, 0, 0, 0.5, 0.45));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.1, 0.1, 0.1), 0xff2222, 0, 0.7, 0.0, 0, 0, 0, 0, 1, true));
        g.position.set(1.75, -1.5, -3.8);
        g.userData = { basePos: [1.75, -1.5, -3.8], muzzleOffset: [1.75, -1.35, -9.7] };
        return g;
    }

    _buildSniperMesh() {
        const g = new THREE.Group();
        // Taktik keskin nişancı dipçiği
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.55, 0.95, 2.3), 0x242a2e, 0, -0.25, 2.45));
        // Gövde & sürgü kolu
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.68, 0.85, 2.8), 0x2f363f, 0, 0.05, 0.0));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.55, 0.14, 0.14), 0x778290, 0.52, 0.18, 0.35));
        // Uzun ağır namlu + namlu freni
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.15, 0.17, 5.2, 8), 0x1e242b, 0, 0.18, -3.9, Math.PI / 2));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.42, 0.34, 0.72), 0x14181e, 0, 0.18, -6.6));
        // Dürbün tüpü + parlayan cyan lens
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.26, 0.22, 2.5, 10), 0x181c22, 0, 0.82, -0.35, Math.PI / 2));
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8), 0x44eeff, 0, 0.82, 0.92, Math.PI / 2, 0, 0, 0, 1, true));
        g.position.set(1.75, -1.5, -3.9);
        g.userData = { basePos: [1.75, -1.5, -3.9], muzzleOffset: [1.75, -1.32, -10.9] };
        return g;
    }

    _buildFlamethrowerMesh() {
        const g = new THREE.Group();
        // Endüstriyel gövde
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.85, 0.95, 2.6), 0x3a3d42, 0, -0.05, 0.2));
        // Kırmızı basınçlı yakıt tüpü (yan/alt)
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.42, 0.42, 2.2, 10), 0xc82820, -0.35, -0.58, -1.2, Math.PI / 2));
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.44, 0.44, 0.22, 10), 0xe6b822, -0.35, -0.58, -1.2, Math.PI / 2));
        // Çift alev püskürtme borusu
        g.add(this._makeWeaponPart(new THREE.CylinderGeometry(0.22, 0.24, 3.3, 8), 0x4f555e, 0.08, 0.15, -2.55, Math.PI / 2));
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.55, 0.55, 0.65), 0x26292e, 0.08, 0.15, -4.3));
        // Parlayan turuncu pilot alevi ucu
        g.add(this._makeWeaponPart(new THREE.BoxGeometry(0.24, 0.28, 0.24), 0xff6600, 0.08, 0.35, -4.75, 0, 0, 0, 0, 1, true));
        g.position.set(1.85, -1.65, -3.7);
        g.userData = { basePos: [1.85, -1.65, -3.7], muzzleOffset: [1.9, -1.45, -8.6] };
        return g;
    }

    _buildMuzzleFlashMesh() {
        const g = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({
            color: 0xffcc44,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const p1 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
        const p2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
        p2.rotation.z = Math.PI / 4;
        const p3 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.8), mat);
        p3.rotation.y = Math.PI / 2;
        g.add(p1, p2, p3);
        return g;
    }

    _createWeaponMesh(colorHex, w, h, d, posArray) {
        const mat = new THREE.MeshLambertMaterial({ color: colorHex });
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(posArray[0], posArray[1], posArray[2]);
        return mesh;
    }

    renderWeapon(weaponSystem, bobPhase, isAiming = false) {
        if (!weaponSystem) return;
        if (this.weaponGroup) this.weaponGroup.visible = true;
        const wIdx = weaponSystem.currentIndex;

        // Silah değişiminde yumuşak aşağıdan yukarı çıkma efekti
        if (this._lastWeaponIdx !== wIdx) {
            this._lastWeaponIdx = wIdx;
            this._switchAnim = 1.0;
        }
        this._switchAnim *= 0.8;
        if (this._switchAnim < 0.01) this._switchAnim = 0;

        Object.values(this.weaponMeshes).forEach(w => { w.visible = false; });

        let activeWeapon;
        if (wIdx === 0) activeWeapon = this.weaponMeshes.melee;
        else if (wIdx === 1) activeWeapon = this.weaponMeshes.pistol;
        else if (wIdx === 2) activeWeapon = this.weaponMeshes.shotgun;
        else if (wIdx === 3) activeWeapon = this.weaponMeshes.rifle;
        else if (wIdx === 4) activeWeapon = this.weaponMeshes.sniper;
        else if (wIdx === 5) activeWeapon = this.weaponMeshes.flamethrower;

        if (!activeWeapon) return;

        const isMelee = wIdx === 0;
        const isSniper = wIdx === 4;
        const isFiring = weaponSystem.muzzleFlashTimer > 0;
        const isReloading = !!weaponSystem.isReloading;
        const canAim = !isMelee && !isReloading && !!isAiming;

        // ADS (Sağ Tık Nişan) yumuşak geçişi
        this._aimAnim += ((canAim ? 1.0 : 0.0) - this._aimAnim) * 0.24;
        // Sniper dürbün açıldığında 3D modeli gizle (temiz scope görünümü)
        activeWeapon.visible = !(isSniper && this._aimAnim > 0.65);

        // Yumuşak geri tepme (lerp)
        const targetRecoil = isFiring ? (wIdx === 2 || wIdx === 4 ? 1.35 : 0.75) : 0;
        this._smoothRecoil += (targetRecoil - this._smoothRecoil) * (isFiring ? 0.55 : 0.22);

        // Şarjör değiştirme eğilme animasyonu
        const targetReload = isReloading ? 1.0 : 0.0;
        this._reloadAnim += (targetReload - this._reloadAnim) * 0.16;

        // Levye savurma yayı
        const targetMelee = (isMelee && isFiring) ? 1.0 : 0.0;
        this._meleeAnim += (targetMelee - this._meleeAnim) * (targetMelee > 0 ? 0.5 : 0.2);

        const bobScale = 1 - this._aimAnim * 0.72;
        const bobX = Math.sin(bobPhase || 0) * 0.16 * bobScale;
        const bobY = Math.abs(Math.cos(bobPhase || 0)) * 0.14 * bobScale;

        // ADS sırasında silah merkeze yaklaşır
        const aimShiftX = -1.35 * this._aimAnim;
        const aimShiftY = 0.42 * this._aimAnim;
        const aimShiftZ = 0.55 * this._aimAnim;

        this.weaponGroup.position.x = bobX + aimShiftX - this._meleeAnim * 1.4;
        this.weaponGroup.position.y = bobY + aimShiftY - this._switchAnim * 1.6 - this._reloadAnim * 1.25 - this._meleeAnim * 0.4;
        this.weaponGroup.position.z = aimShiftZ + this._smoothRecoil * 0.85 - this._meleeAnim * 0.9;

        if (isMelee) {
            activeWeapon.rotation.set(-this._meleeAnim * 1.15, this._meleeAnim * 0.5, this._meleeAnim * 0.85);
        } else {
            activeWeapon.rotation.set(
                this._smoothRecoil * 0.22 - this._reloadAnim * 0.65,
                0,
                this._reloadAnim * 0.35
            );
        }

        // Dinamik Namlu Alevi (ateşli silahlarda ışık + 3D yıldız)
        const muzzleOffset = activeWeapon.userData && activeWeapon.userData.muzzleOffset;
        if (!isMelee && isFiring && muzzleOffset) {
            this._muzzleLightIntensity = wIdx === 2 ? 5.2 : 3.8;
            if (this.muzzleFlashMesh) {
                this.muzzleFlashMesh.visible = true;
                this.muzzleFlashMesh.position.set(muzzleOffset[0], muzzleOffset[1], muzzleOffset[2]);
                this.muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
                const fs = (wIdx === 2 ? 1.35 : 0.9) * (0.85 + Math.random() * 0.3);
                this.muzzleFlashMesh.scale.set(fs, fs, fs);
            }
        } else {
            this._muzzleLightIntensity *= 0.55;
            if (this._muzzleLightIntensity < 0.05) this._muzzleLightIntensity = 0;
            if (this.muzzleFlashMesh) this.muzzleFlashMesh.visible = false;
        }
        if (this.muzzleLight) {
            this.muzzleLight.intensity = this._muzzleLightIntensity;
        }
    }

    renderPostProcess(health, maxHealth, nightVision, adrenaline, shield, elementalAmmo, isAiming = false, isSniper = false, dashBoost = false) {
        // Eski 7-argümanlı imza desteği: (health, maxHealth, dangerLevel, nightVision, adrenaline, shield, elementalAmmo)
        if (typeof nightVision === 'number') {
            nightVision = arguments[3];
            adrenaline = arguments[4];
            shield = arguments[5];
            elementalAmmo = arguments[6];
        }

        const safeMax = (maxHealth && maxHealth > 0) ? maxHealth : 100;
        const isLowHealth = health < safeMax * 0.3;

        // Her kare sıfırdan ayarla (sıfır bellek ayırma: pre-allocated _fogColorTmp)
        let ambientHex = 0xffffff;
        let ambientIntensity = 0.16;
        const fogColor = this._fogColorTmp.copy(this._baseFogColor);
        let fogDensity = this._baseFogDensity;

        if (nightVision) {
            ambientHex = isLowHealth ? 0x66aa33 : 0x33dd55;
            ambientIntensity = 0.55;
            fogColor.setHex(0x002200);
            fogDensity = this._baseFogDensity * 0.6;
        } else if (isLowHealth) {
            ambientHex = 0x882222;
            ambientIntensity = 0.25;
            // Taban biyom sisine hafif kırmızı uyarı tonu ekle (yeşil asla kalmaz)
            this._tempColor.setHex(0x220404);
            fogColor.lerp(this._tempColor, 0.35);
        } else if (shield) {
            ambientHex = 0x99ddff;
            ambientIntensity = 0.26;
        } else if (adrenaline) {
            ambientHex = 0xffdd99;
            ambientIntensity = 0.26;
        } else if (elementalAmmo && elementalAmmo.shotsLeft > 0) {
            ambientHex = elementalAmmo.type === 'fire' ? 0xffbb88 : 0x99eeff;
            ambientIntensity = 0.24;
        }

        this.ambientLight.color.setHex(ambientHex);
        this.ambientLight.intensity = this.blackout && !nightVision ? 0.04 : ambientIntensity;
        if (this.hemiLight) {
            this.hemiLight.intensity = this.blackout && !nightVision ? 0.06 : (this._baseHemiIntensity || 0.36);
        }
        if (this.scene && this.scene.fog) {
            this.scene.fog.color.copy(fogColor);
            this.scene.fog.density = fogDensity;
        }

        // Dinamik FOV (Sniper Scope Zoom / ADS / Dash / Adrenalin — yumuşak lerp)
        let targetFov = this._baseFov;
        if (isAiming) {
            targetFov = isSniper ? 28 : Math.max(48, this._baseFov - 12);
        } else if (dashBoost) {
            targetFov = Math.min(112, this._baseFov + 10);
        } else if (adrenaline) {
            targetFov = Math.min(110, this._baseFov + 6);
        }
        if (this.camera) {
            if (!Number.isFinite(this._currentFov)) this._currentFov = this._baseFov;
            this._currentFov += (targetFov - this._currentFov) * 0.22;
            if (Math.abs(this.camera.fov - this._currentFov) > 0.05) {
                this.camera.fov = this._currentFov;
                this.camera.updateProjectionMatrix();
            }
        }

        // Hafif DOM kenar efekti (sadece durum değiştiğinde DOM'a yaz — sıfır layout thrash)
        if (typeof document !== 'undefined') {
            const vigState = nightVision ? 'nv' : (shield ? 'sh' : (adrenaline ? 'ad' : 'none'));
            if (this._lastVignetteState !== vigState) {
                this._lastVignetteState = vigState;
                if (!this._vignetteEl) this._vignetteEl = document.getElementById('vignette');
                const vig = this._vignetteEl;
                if (vig) {
                    if (vigState === 'nv') {
                        vig.style.boxShadow = 'inset 0 0 90px rgba(0, 255, 100, 0.25)';
                    } else if (vigState === 'sh') {
                        vig.style.boxShadow = 'inset 0 0 80px rgba(0, 191, 255, 0.28)';
                    } else if (vigState === 'ad') {
                        vig.style.boxShadow = 'inset 0 0 80px rgba(255, 180, 0, 0.22)';
                    } else {
                        vig.style.boxShadow = '';
                    }
                }
            }
        }
    }

    renderLaser(player, weapon, hit) {
        if (!this.laserGroup) {
            this.laserGroup = new THREE.Group();
            const geom = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, 0, 0),
                new THREE.Vector3(0, 0, -100)
            ]);
            const lineMat = new THREE.LineBasicMaterial({ color: 0xff1111, transparent: true, opacity: 0.75 });
            this.laserLine = new THREE.Line(geom, lineMat);
            this.laserLine.frustumCulled = false;

            const dotGeo = new THREE.SphereGeometry(1.6, 8, 8);
            const dotMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
            this.laserDot = new THREE.Mesh(dotGeo, dotMat);

            this.laserGroup.add(this.laserLine);
            this.laserGroup.add(this.laserDot);
            this.laserGroup.visible = false;
            this.scene.add(this.laserGroup);
        }

        let mapRef = this.currentMap;
        let hasLaser = false;
        let maxRange = 1000;

        if (Array.isArray(weapon)) {
            // Eski (player, map) çağrı uyumluluğu
            mapRef = weapon;
            hasLaser = true;
        } else if (weapon && !weapon.isMelee) {
            hasLaser = Array.isArray(weapon.attachments) && weapon.attachments.includes('laser');
            maxRange = weapon.range || 1000;
        }

        if (!hasLaser || !player) {
            this.laserGroup.visible = false;
            return;
        }

        const rayHit = (hit && Number.isFinite(hit.dist))
            ? hit
            : this.castRay(mapRef, player.x, player.y, player.angle, maxRange);

        const dist = Math.max(4, rayHit ? rayHit.dist : maxRange);
        const dirX = Math.sin(player.angle);
        const dirZ = -Math.cos(player.angle);
        const rightX = Math.cos(player.angle);
        const rightZ = Math.sin(player.angle);

        const startX = player.x + rightX * 3 + dirX * 4;
        const startY = 29;
        const startZ = player.y + rightZ * 3 + dirZ * 4;

        const pitchOffset = Math.sin(player.pitch || 0) * Math.min(dist, 280);
        const endX = player.x + dirX * Math.max(4, dist - 1);
        const endY = Math.max(1, Math.min(63, 29 + pitchOffset));
        const endZ = player.y + dirZ * Math.max(4, dist - 1);

        const posAttr = this.laserLine.geometry.attributes.position;
        if (posAttr) {
            posAttr.setXYZ(0, startX, startY, startZ);
            posAttr.setXYZ(1, endX, endY, endZ);
            posAttr.needsUpdate = true;
        }

        this.laserDot.position.set(endX, endY, endZ);
        this.laserGroup.visible = true;
    }

    renderBossHealthBar(activeBoss) {
        if (typeof document === 'undefined') return;

        let barEl = this._bossBarEl || document.getElementById('boss-health-bar');
        if (!activeBoss || activeBoss.health <= 0) {
            if (barEl && this._lastBossVisible) {
                barEl.classList.add('hidden');
                barEl.style.display = 'none';
                this._lastBossVisible = false;
            }
            return;
        }

        if (!barEl) {
            const hud = document.getElementById('hud') || document.body;
            if (!hud) return;
            barEl = document.createElement('div');
            barEl.id = 'boss-health-bar';
            barEl.style.cssText = 'position:absolute;top:18px;left:50%;transform:translateX(-50%);width:340px;max-width:55vw;background:rgba(10,12,18,0.86);border:1px solid rgba(255,48,48,0.65);border-radius:6px;padding:7px 12px;z-index:45;pointer-events:none;font-family:Orbitron,monospace;';

            const titleEl = document.createElement('div');
            titleEl.id = 'boss-bar-title';
            titleEl.style.cssText = 'font-size:11px;color:#ff5252;letter-spacing:1.5px;margin-bottom:5px;text-align:center;font-weight:700;';

            const trackEl = document.createElement('div');
            trackEl.style.cssText = 'width:100%;height:10px;background:rgba(255,255,255,0.08);border-radius:4px;overflow:hidden;';

            const fillEl = document.createElement('div');
            fillEl.id = 'boss-bar-fill';
            fillEl.style.cssText = 'width:100%;height:100%;background:linear-gradient(90deg,#ff2020,#ff6644);transition:width 0.1s linear;';

            trackEl.appendChild(fillEl);
            barEl.appendChild(titleEl);
            barEl.appendChild(trackEl);
            hud.appendChild(barEl);

            this._bossBarEl = barEl;
            this._bossTitleEl = titleEl;
            this._bossFillEl = fillEl;
        } else {
            this._bossBarEl = barEl;
            if (!this._bossTitleEl) this._bossTitleEl = document.getElementById('boss-bar-title');
            if (!this._bossFillEl) this._bossFillEl = document.getElementById('boss-bar-fill');
        }

        if (!this._lastBossVisible) {
            barEl.classList.remove('hidden');
            barEl.style.display = 'block';
            this._lastBossVisible = true;
        }

        const maxHp = activeBoss.maxHealth || 1;
        const hp = Math.max(0, activeBoss.health);
        const pct = Math.max(0, Math.min(100, Math.round((hp / maxHp) * 1000) / 10));
        const label = (activeBoss.type || 'BOSS').toUpperCase();
        const titleText = `☠️ BOSS: ${label} (${Math.ceil(hp)} / ${maxHp})`;

        if (this._bossTitleEl && this._lastBossText !== titleText) {
            this._bossTitleEl.textContent = titleText;
            this._lastBossText = titleText;
        }
        if (this._bossFillEl && this._lastBossPct !== pct) {
            this._bossFillEl.style.width = `${pct}%`;
            this._lastBossPct = pct;
        }
    }

    _rebuildMinimapStaticCache(activeMap, cw, ch) {
        if (typeof document === 'undefined') return;
        if (!this._minimapStaticCanvas) {
            this._minimapStaticCanvas = document.createElement('canvas');
        }
        if (this._minimapStaticCanvas.width !== cw || this._minimapStaticCanvas.height !== ch) {
            this._minimapStaticCanvas.width = cw;
            this._minimapStaticCanvas.height = ch;
        }
        const sctx = this._minimapStaticCanvas.getContext('2d');
        this._minimapStaticCtx = sctx;
        if (!sctx) return;

        sctx.fillStyle = '#080a0f';
        sctx.fillRect(0, 0, cw, ch);

        const rows = activeMap.length;
        const cols = activeMap[0].length;
        const cellSize = Math.min(cw / cols, ch / rows);
        const offsetX = (cw - cols * cellSize) * 0.5;
        const offsetY = (ch - rows * cellSize) * 0.5;

        for (let y = 0; y < rows; y++) {
            const row = activeMap[y];
            const py = offsetY + y * cellSize;
            for (let x = 0; x < cols; x++) {
                const c = row[x];
                const px = offsetX + x * cellSize;
                if (c === 0) sctx.fillStyle = '#161b24';
                else if (c === 9) sctx.fillStyle = '#00ff66';
                else if (c === 10) sctx.fillStyle = '#cc8833';
                else if (c === 6) sctx.fillStyle = '#997744';
                else if (c === 11) sctx.fillStyle = '#992233';
                else if (c > 0) sctx.fillStyle = c === 5 ? '#3f4566' : '#3a4250';
                else continue;
                sctx.fillRect(px, py, cellSize, cellSize);
            }
        }
        this._minimapStaticMap = activeMap;
        this._minimapStaticDirty = false;
    }

    renderMinimap(map, player, entities = {}) {
        if (!this.minimapCtx || !this.minimap) return;

        // Throttle: kalite profiline göre 2-5 karede bir çiz (60 FPS -> ~20 FPS, %66+ CPU tasarrufu)
        const interval = (this._qualitySettings && this._qualitySettings.minimapInterval) ? this._qualitySettings.minimapInterval : 3;
        if (!this._minimapStaticDirty && (this._minimapFrame++ % interval !== 0)) return;

        // Eski (player, map, zombies, chests, exitPos, barrels, oilSlicks) imzasıyla uyumluluk
        let activeMap = map;
        let activePlayer = player;
        let ents = entities;
        if (!Array.isArray(map) && Array.isArray(player)) {
            activePlayer = map;
            activeMap = player;
            ents = {
                zombies: arguments[2],
                chests: arguments[3],
                exitPos: arguments[4],
                barrels: arguments[5],
                oilSlicks: arguments[6]
            };
        }

        activeMap = (Array.isArray(activeMap) && activeMap.length > 0 && Array.isArray(activeMap[0]))
            ? activeMap
            : this.currentMap;
        if (!Array.isArray(activeMap) || activeMap.length === 0 || !Array.isArray(activeMap[0])) return;

        ents = (ents && typeof ents === 'object') ? ents : {};
        const ctx = this.minimapCtx;
        const cw = this.minimap.width || 160;
        const ch = this.minimap.height || 160;

        // 1. Statik haritayı offscreen önbellekten tek seferde kopyala
        if (this._minimapStaticDirty || this._minimapStaticMap !== activeMap || !this._minimapStaticCanvas) {
            this._rebuildMinimapStaticCache(activeMap, cw, ch);
        }
        if (this._minimapStaticCanvas) {
            ctx.drawImage(this._minimapStaticCanvas, 0, 0);
        } else {
            ctx.fillStyle = '#080a0f';
            ctx.fillRect(0, 0, cw, ch);
        }

        const rows = activeMap.length;
        const cols = activeMap[0].length;
        const cellSize = Math.min(cw / cols, ch / rows);
        const offsetX = (cw - cols * cellSize) * 0.5;
        const offsetY = (ch - rows * cellSize) * 0.5;
        const TILE_SIZE = typeof TILE !== 'undefined' ? TILE : 64;

        const toMapX = (wx) => offsetX + (wx / TILE_SIZE) * cellSize;
        const toMapY = (wy) => offsetY + (wy / TILE_SIZE) * cellSize;

        // 2. Yağ ve elektrik birikintileri
        if (Array.isArray(ents.oilSlicks)) {
            ctx.fillStyle = '#252535';
            for (const o of ents.oilSlicks) {
                if (!o) continue;
                ctx.beginPath();
                ctx.arc(toMapX(o.x), toMapY(o.y), Math.max(2, (o.radius || 40) / TILE_SIZE * cellSize), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        if (Array.isArray(ents.electricPuddles)) {
            ctx.fillStyle = 'rgba(0, 204, 255, 0.55)';
            for (const ep of ents.electricPuddles) {
                if (!ep || !ep.active) continue;
                ctx.beginPath();
                ctx.arc(toMapX(ep.x), toMapY(ep.y), Math.max(2, (ep.radius || 50) / TILE_SIZE * cellSize), 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 3. Sandıklar (lanetli sandık mor/kırmızı parlak)
        if (Array.isArray(ents.chests)) {
            for (const c of ents.chests) {
                if (!c) continue;
                ctx.fillStyle = c.opened ? '#4b3b22' : (c.isCursed ? '#ff3366' : '#ffd700');
                const sz = c.isCursed && !c.opened ? 5 : 4;
                ctx.fillRect(toMapX(c.x) - sz * 0.5, toMapY(c.y) - sz * 0.5, sz, sz);
            }
        }

        // 4. Terminaller
        if (Array.isArray(ents.terminals)) {
            for (const t of ents.terminals) {
                if (!t) continue;
                ctx.fillStyle = t.hacked ? '#00ff88' : '#00bfff';
                ctx.fillRect(toMapX(t.x) - 2.5, toMapY(t.y) - 2.5, 5, 5);
            }
        }

        // 5. Jeneratörler (objectivePoints veya objectives.objectivePoints)
        const gens = ents.objectivePoints || ents.generators || (ents.objectives && ents.objectives.objectivePoints);
        if (Array.isArray(gens)) {
            for (const gp of gens) {
                if (!gp) continue;
                ctx.fillStyle = gp.activated ? '#00ff88' : '#ffaa00';
                ctx.beginPath();
                ctx.arc(toMapX(gp.x), toMapY(gp.y), 3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 6. Taretler & NPC'ler
        if (Array.isArray(ents.turrets)) {
            ctx.fillStyle = '#88ddff';
            for (const tr of ents.turrets) {
                if (!tr) continue;
                ctx.fillRect(toMapX(tr.x) - 1.5, toMapY(tr.y) - 1.5, 3, 3);
            }
        }
        if (Array.isArray(ents.npcs)) {
            ctx.fillStyle = '#33aaff';
            for (const n of ents.npcs) {
                if (!n || n.rescued) continue;
                ctx.beginPath();
                ctx.arc(toMapX(n.x), toMapY(n.y), 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 7. Anahtar kart
        const kcPos = ents.keycardPos || (ents.objectives && ents.objectives.keycardDropped ? ents.objectives.keycardPos : null);
        if (kcPos && Number.isFinite(kcPos.x) && Number.isFinite(kcPos.y)) {
            ctx.fillStyle = '#ffd700';
            const kx = toMapX(kcPos.x);
            const ky = toMapY(kcPos.y);
            ctx.fillRect(kx - 2.5, ky - 2.5, 5, 5);
        }

        // 8. Zombiler
        if (Array.isArray(ents.zombies)) {
            for (const z of ents.zombies) {
                if (!z || z.health <= 0) continue;
                if (z.isKeycardHolder) ctx.fillStyle = '#ffd700';
                else if (z.isBoss) ctx.fillStyle = '#ff00ff';
                else if (z.type === 'wraith' || z.specialType === 'wraith') ctx.fillStyle = '#55ccff';
                else ctx.fillStyle = '#ff3333';
                ctx.beginPath();
                ctx.arc(toMapX(z.x), toMapY(z.y), z.isBoss ? 3.2 : 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // 9. Oyuncu ve bakış yönü konisi
        if (activePlayer) {
            const mx = toMapX(activePlayer.x);
            const my = toMapY(activePlayer.y);
            const fwdX = Math.sin(activePlayer.angle || 0);
            const fwdY = -Math.cos(activePlayer.angle || 0);
            const baseAngle = Math.atan2(fwdY, fwdX);

            ctx.fillStyle = 'rgba(0, 255, 136, 0.22)';
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.arc(mx, my, 18, baseAngle - 0.45, baseAngle + 0.45);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(mx, my);
            ctx.lineTo(mx + fwdX * 9, my + fwdY * 9);
            ctx.stroke();

            ctx.fillStyle = '#00ff88';
            ctx.beginPath();
            ctx.arc(mx, my, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    drawTracer(startX, startY, startZ, endX, endZ, color, endYOverride) {
        if (!this._tracerPool || this._tracerPool.length === 0) return;
        const endY = Number.isFinite(endYOverride) ? endYOverride : 24;

        const slot = this._tracerPool[this._tracerCursor];
        this._tracerCursor = (this._tracerCursor + 1) % this._tracerPool.length;

        const posAttr = slot.line.geometry.attributes.position;
        if (posAttr) {
            posAttr.setXYZ(0, startX, startY, startZ);
            posAttr.setXYZ(1, endX, endY, endZ);
            posAttr.needsUpdate = true;
        }
        slot.line.material.color.set(color !== undefined ? color : 0xffff00);
        slot.line.material.opacity = 1.0;
        slot.line.visible = true;

        const wasActive = slot.life > 0;
        slot.life = 1.0;
        if (!wasActive) {
            this.tracers.push(slot);
        }
    }

    // Uyumluluk ve raycast (BUG-21 korunuyor)
    castRay(map, startX, startY, angle, maxDist = 1000) {
        if (!map || map.length === 0 || !map[0]) {
            return { dist: maxDist, wallType: 0, tx: -1, ty: -1 };
        }
        // 3D camera.rotation.y = -angle dönüşümüne uygun ileri yön vektörü
        const rDirX = Math.sin(angle);
        const rDirY = -Math.cos(angle);
        const rows = map.length;
        const cols = map[0].length;
        const tileSize = typeof TILE !== 'undefined' ? TILE : 64;
        const step = 5;

        let d = 0;
        while (d < maxDist) {
            d = Math.min(d + step, maxDist);
            const cx = startX + rDirX * d;
            const cy = startY + rDirY * d;
            const tx = Math.floor(cx / tileSize);
            const ty = Math.floor(cy / tileSize);
            if (ty < 0 || tx < 0 || ty >= rows || tx >= cols) {
                return { dist: d, wallType: 0, tx: -1, ty: -1 };
            }
            const cell = map[ty][tx];
            if (cell > 0 && cell !== 9) {
                return { dist: d, wallType: cell, tx, ty };
            }
        }
        return { dist: maxDist, wallType: 0, tx: -1, ty: -1 };
    }
}
