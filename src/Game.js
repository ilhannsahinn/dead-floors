// ============================================================
// Game.js — Ultimate (Director + Biome + Görev + NPC + Craft + Boss)
// ============================================================

(() => {
    const canvas = document.getElementById('gameCanvas');
    const minimapCanvas = document.getElementById('minimap');
    const startScreen = document.getElementById('start-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    const hudEl = document.getElementById('hud');
    const healthBar = document.getElementById('health-bar');
    const healthText = document.getElementById('health-text');
    const staminaBar = document.getElementById('stamina-bar');
    const scoreText = document.getElementById('score-text');
    const ammoCurrentEl = document.getElementById('ammo-current');
    const ammoReserveEl = document.getElementById('ammo-reserve');
    const ammoSepEl = document.querySelector('.ammo-sep');
    const weaponNameEl = document.getElementById('weapon-name');
    const floorNumEl = document.getElementById('floor-num');
    const zombiesLeftEl = document.getElementById('zombies-left');
    const damageOverlay = document.getElementById('damage-overlay');
    const reloadIndicator = document.getElementById('reload-indicator');
    const interactPrompt = document.getElementById('interact-prompt');
    const exitPrompt = document.getElementById('exit-prompt');
    const pushHint = document.getElementById('push-hint');
    const lootPopup = document.getElementById('loot-popup');
    const lootIcon = document.getElementById('loot-icon');
    const lootText = document.getElementById('loot-text');
    const floorTransition = document.getElementById('floor-transition');
    const transitionFloorEl = document.getElementById('transition-floor');
    const finalScoreEl = document.getElementById('final-score');
    const finalFloorEl = document.getElementById('final-floor');
    const finalKillsEl = document.getElementById('final-kills');
    const finalPlayerNameEl = document.getElementById('final-player-name');
    const finalTimeEl = document.getElementById('final-time');
    const gameOverTitleEl = document.getElementById('game-over-title');
    const runTimerEl = document.getElementById('run-timer');
    const playerNameInput = document.getElementById('player-name-input');
    const nameErrorEl = document.getElementById('name-error');
    const startFastestPreview = document.getElementById('start-fastest-preview');
    const leaderboardBtn = document.getElementById('leaderboard-btn');
    const leaderboardPanel = document.getElementById('leaderboard-panel');
    const lbCloseBtn = document.getElementById('lb-close-btn');
    const lbTabFastest = document.getElementById('lb-tab-fastest');
    const lbTabScores = document.getElementById('lb-tab-scores');
    const lbModalBody = document.getElementById('lb-modal-body');
    const hitmarkerEl = document.getElementById('hitmarker');
    const comboHudEl = document.getElementById('combo-hud');
    const modeNormalBtn = document.getElementById('mode-normal-btn');
    const modeDailyBtn = document.getElementById('mode-daily-btn');
    const dailyDateLabel = document.getElementById('daily-date-label');
    const dailyHudBadge = document.getElementById('daily-hud-badge');
    const mutatorHudEl = document.getElementById('mutator-hud');
    const merchantPanel = document.getElementById('merchant-panel');
    const merchantScoreEl = document.getElementById('merchant-score');
    const merchantGrid = document.getElementById('merchant-grid');
    const merchantContinueBtn = document.getElementById('merchant-continue-btn');
    const sniperScopeEl = document.getElementById('sniper-scope');
    const crosshairEl = document.getElementById('crosshair');
    const diffNormalBtn = document.getElementById('diff-normal-btn');
    const diffNightmareBtn = document.getElementById('diff-nightmare-btn');
    const diffEndlessBtn = document.getElementById('diff-endless-btn');
    const achievementsBtn = document.getElementById('achievements-btn');
    const achievementsPanel = document.getElementById('achievements-panel');
    const achievementsGrid = document.getElementById('achievements-grid');
    const achievementsCloseBtn = document.getElementById('achievements-close-btn');
    const achBtnCount = document.getElementById('ach-btn-count');
    const lbOnlineStatusEl = document.getElementById('lb-online-status');
    const startSettingsBtn = document.getElementById('start-settings-btn');
    const elevOnlinePill = document.getElementById('elev-online-pill');
    const damageIndicatorEl = document.getElementById('damage-indicator');
    const bossAlarmOverlayEl = document.getElementById('boss-alarm-overlay');
    const grenadeCountEl = document.getElementById('grenade-count');
    const challengeBannerEl = document.getElementById('challenge-banner');
    const deathEpitaphEl = document.getElementById('death-epitaph');
    const playerTitleBadgeEl = document.getElementById('player-title-badge');
    const finalHsRateEl = document.getElementById('final-hs-rate');
    const copyReportBtn = document.getElementById('copy-report-btn');
    const copyChallengeBtn = document.getElementById('copy-challenge-btn');
    let menuPreviewFrameId = null;
    let _isOpeningElevator = false;
    const weaponSlots = document.querySelectorAll('.weapon-slot');
    const startBtn = document.getElementById('start-btn');
    const restartBtn = document.getElementById('restart-btn');
    const settingsPanel = document.getElementById('settings-panel');
    const perkScreen = document.getElementById('perk-screen');
    const perkOptions = document.getElementById('perk-options');
    const customCursor = document.getElementById('custom-cursor');
    const noteModal = document.getElementById('note-modal');
    const noteTitle = document.getElementById('note-title');
    const noteBody = document.getElementById('note-body');
    const noteClose = document.getElementById('note-close');
    const craftPanel = document.getElementById('craft-panel');
    const craftList = document.getElementById('craft-list');
    const materialDisplay = document.getElementById('material-display');
    const dnaPanel = document.getElementById('dna-panel');
    const dnaContent = document.getElementById('dna-content');
    const dnaCounter = document.getElementById('dna-counter');
    const inventoryPanel = document.getElementById('inventory-panel');
    const inventoryGrid = document.getElementById('inventory-grid');
    const detailsIcon = document.getElementById('details-icon');
    const detailsName = document.getElementById('details-name');
    const detailsDesc = document.getElementById('details-desc');
    const useItemBtn = document.getElementById('use-item-btn');

    // SİSTEMLER
    const audioMgr = new AudioManager();
    const settingsMgr = new SettingsManager(audioMgr);
    const skillSys = new SkillSystem();
    const floorMgr = new FloorManager(100);
    const spawnMgr = new SpawnManager();
    const lootMgr = new LootManager();
    const zombieAI = new ZombieAI();
    const weaponSys = new WeaponSystem();
    const renderer = new Renderer(canvas, minimapCanvas);
    if (typeof settingsMgr.bindRenderer === 'function') settingsMgr.bindRenderer(renderer);
    const fpsCounterEl = document.getElementById('fps-counter');
    let _fpsFrames = 0;
    let _fpsLastTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const pathfinder = new Pathfinding();
    const leaderboard = new LeaderboardManager();
    const achievements = (typeof AchievementManager === 'function') ? new AchievementManager() : null;
    const progression = new ProgressionManager();
    const director = new DirectorAI();
    const objectives = new ObjectiveManager();

    // DURUM
    let player = null;
    let chests = [], barrels = [], oilSlicks = [];
    let doors = [], gasPipes = [], electricPuddles = [], npcs = [];
    let terminals = [], crackedWalls = [], turrets = [];
    let map = null, exitPos = null;
    let gameActive = false, gamePaused = false, animFrameId = null;
    let score = 0, kills = 0, health = 100, maxHealth = 100;
    let currentPlayerName = leaderboard.getSavedPlayerName() || '';
    let runElapsedMs = 0, _lastTimerTick = 0, _lastTimerStr = '';
    let _activeLbTab = 'fastest';
    let comboCount = 0, comboTimer = 0, _lastComboKey = '';
    let _hitmarkerTimeout = null;
    let _footstepAccum = 0;
    let gameMode = 'normal'; // 'normal' | 'daily'
    let difficultyMode = 'normal'; // 'normal' | 'nightmare' | 'endless'
    const dailyInfo = (typeof getDailySeedInfo === 'function') ? getDailySeedInfo() : { dateKey: '', displayDate: '', seed: 1 };
    let activeMutator = null;
    let rightMouseDown = false;
    let dashTimer = 0, dashCooldown = 0, dashInvulnTimer = 0, dashVX = 0, dashVY = 0;
    let grenadeCount = 2, grenadeCooldown = 0, activeGrenades = [];
    let _dmgIndTimeout = null, _bossAlarmTimeout = null;
    let runSeedCode = '', urlChallengeSeed = '', urlChallenger = '', urlChallengeFloor = 0;
    let lastDamageCause = 'Aylak', runShotsFired = 0, runHits = 0, runHeadshots = 0, runMaxCombo = 0, runChestsOpened = 0;
    let _lastShareReport = '', _lastChallengeLink = '', _lastInteractMode = '';

    // URL'den ?seed=... meydan okuma parametresini oku
    try {
        const params = new URLSearchParams(window.location.search || '');
        const sParam = (params.get('seed') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
        if (sParam) {
            urlChallengeSeed = sParam;
            urlChallenger = leaderboard.sanitizePlayerName(params.get('by') || '');
            urlChallengeFloor = Math.max(0, parseInt(params.get('f') || '0', 10) || 0);
            if (challengeBannerEl) {
                const who = urlChallenger ? `${urlChallenger}${urlChallengeFloor > 0 ? ' (' + urlChallengeFloor + '. Kat)' : ''} meydan okudu!` : 'Arkadaşının kulesi yüklendi!';
                challengeBannerEl.textContent = `⚔️ MEYDAN OKUMA KULESİ [#${urlChallengeSeed}] — ${who}`;
                challengeBannerEl.classList.remove('hidden');
            }
        }
    } catch (e) { }

    const FLOOR_MUTATORS = [
        { id: 'blackout', icon: '🌑', name: 'ELEKTRİK KESİNTİSİ', desc: 'Zifiri karanlık (+%50 DNA)', dnaMult: 1.5 },
        { id: 'runners', icon: '⚡', name: 'KOŞUCU DALGASI', desc: 'Hızlı koşucular, -%15 zombi canı', dnaMult: 1.2 },
        { id: 'double_dna', icon: '🧬', name: '2x DNA PATLAMASI', desc: 'Tüm zombilerden 2 kat DNA!', dnaMult: 2.0 },
        { id: 'turbo', icon: '💨', name: 'YÜKSEK TEMPO', desc: 'Oyuncu +%25, zombi +%20 hız!', dnaMult: 1.25 }
    ];
    let stamina = 100, maxStamina = 100, staminaRegen = 0.25; // 0.15 -> 0.25 Daha hızlı yenilenme
    let bobPhase = 0, mouseDown = false, lastShotThisClick = false, gunFiredThisFrame = false;
    let lootPopupTimer = 0, nearChest = null, nearExit = false, nearDoor = null, nearNPC = null, nearGenerator = false;
    let nearTerminal = null, nearTurret = null;
    let floorClearedSoundPlayed = false, pushCooldown = 0;
    let nearbyZombieCount = 0;
    let noteReading = false, craftOpen = false;
    let totalDNA = 0;
    let inventoryOpen = false, selectedInventoryIndex = -1;
    let floorTransitionTimeout = null, hordeTimeoutId = null;
    let wasPointerLocked = false, autoPausedAt = 0;
    // Özel eşya durumları
    let nightVisionTimer = 0;    // frame sayacı
    let adrenalineTimer = 0;     // frame sayacı
    let shieldTimer = 0;         // kalkan süresi
    let elementalAmmo = null;    // { type: 'fire'|'shock', shotsLeft }
    let hackingTerminal = null;  // aktif hackleme terminali
    let hackInput = '';          // hack kodu girişi
    const keys = {};

    const _hudCache = { health: -1, stamina: -1, ammoC: -1, ammoR: -1, isMelee: null, score: -1, zLeft: -1, obj: null, biome: null, reload: null };

    function clearInputState() {
        for (const k in keys) keys[k] = false;
        mouseDown = false;
        rightMouseDown = false;
        lastShotThisClick = false;
        if (sniperScopeEl) sniperScopeEl.classList.add('hidden');
        if (crosshairEl) crosshairEl.classList.remove('hidden');
        if (customCursor) customCursor.classList.remove('clicking');
    }

    function cancelMenuPreviewLoop() {
        if (menuPreviewFrameId !== null) {
            cancelAnimationFrame(menuPreviewFrameId);
            menuPreviewFrameId = null;
        }
    }

    function startMenuPreviewLoop() {
        cancelMenuPreviewLoop();
        if (gameActive || !startScreen || startScreen.classList.contains('hidden')) return;
        if (typeof renderer.initMenuPreviewScene === 'function') {
            renderer.initMenuPreviewScene();
        }
        const tick = (ts) => {
            if (gameActive || !startScreen || startScreen.classList.contains('hidden')) {
                menuPreviewFrameId = null;
                return;
            }
            if (typeof renderer.renderMenuPreview === 'function') {
                renderer.renderMenuPreview((ts || 0) * 0.001);
            }
            menuPreviewFrameId = requestAnimationFrame(tick);
        };
        menuPreviewFrameId = requestAnimationFrame(tick);
    }

    function cancelGameLoop() {
        if (animFrameId !== null) {
            cancelAnimationFrame(animFrameId);
            animFrameId = null;
        }
    }

    function resumeGameLoop() {
        cancelGameLoop();
        if (gameActive && !gamePaused && !noteReading && !craftOpen && !inventoryOpen) {
            _lastTimerTick = (typeof performance !== 'undefined' ? performance.now() : Date.now());
            gameLoop();
        }
    }

    function requestCanvasPointerLock() {
        try {
            if (canvas && typeof canvas.requestPointerLock === 'function') {
                const res = canvas.requestPointerLock();
                if (res && typeof res.catch === 'function') res.catch(() => {});
            }
        } catch (err) {}
    }

    function exitPointerLockSafe() {
        try {
            if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
                document.exitPointerLock();
            }
        } catch (err) {}
    }

    function syncCursorVisibility() {
        if (!customCursor) return;
        const settingsOpen = settingsPanel && !settingsPanel.classList.contains('hidden');
        const isLocked = document.pointerLockElement === canvas;
        if (settingsOpen) {
            customCursor.classList.add('hidden');
            customCursor.style.opacity = '0';
        } else {
            customCursor.classList.remove('hidden');
            customCursor.style.opacity = isLocked ? '0' : '1';
        }
    }

    window._game = {
        togglePause: () => {
            if (!gameActive) {
            if (e.code === 'Escape') {
                if (settingsPanel) settingsPanel.classList.add('hidden');
                if (leaderboardPanel) leaderboardPanel.classList.add('hidden');
                if (achievementsPanel) achievementsPanel.classList.add('hidden');
                if (dnaPanel) dnaPanel.classList.add('hidden');
                syncCursorVisibility();
            }
            return;
        }
            gamePaused = !gamePaused;
            clearInputState();
            if (gamePaused) {
                cancelGameLoop();
                exitPointerLockSafe();
                if (typeof audioMgr.setPaused === 'function') audioMgr.setPaused(true);
                syncCursorVisibility();
            } else {
                if (settingsPanel) settingsPanel.classList.add('hidden');
                if (typeof audioMgr.setPaused === 'function') audioMgr.setPaused(false);
                syncCursorVisibility();
                requestCanvasPointerLock();
                resumeGameLoop();
            }
        },
        closeInventory: () => { closeInventory(); },
        closeCraft: () => { closeCraft(); }
    };

    if (noteClose) noteClose.addEventListener('click', () => {
        noteModal.classList.add('hidden');
        noteReading = false;
        if (gameActive && !gamePaused && !craftOpen && !inventoryOpen && perkScreen.classList.contains('hidden')) {
            requestCanvasPointerLock();
            resumeGameLoop();
        }
    });

    // INPUT
    window.addEventListener('keydown', e => {
        if (noteReading && e.code === 'Escape') {
            noteModal.classList.add('hidden');
            noteReading = false;
            if (gameActive && !gamePaused && !craftOpen && !inventoryOpen && perkScreen.classList.contains('hidden')) {
                requestCanvasPointerLock();
                resumeGameLoop();
            }
            return;
        }
        if (!gameActive) {
            if (e.code === 'Escape') {
                if (settingsPanel) settingsPanel.classList.add('hidden');
                if (leaderboardPanel) leaderboardPanel.classList.add('hidden');
                if (achievementsPanel) achievementsPanel.classList.add('hidden');
                if (dnaPanel) dnaPanel.classList.add('hidden');
                syncCursorVisibility();
            }
            return;
        }
        if (hackingTerminal) {
            let digit = '';
            if (/^[1-9]$/.test(e.key)) digit = e.key;
            else if (/^Digit([1-9])$/.test(e.code)) digit = e.code.slice(5);
            else if (/^Numpad([1-9])$/.test(e.code)) digit = e.code.slice(6);

            if (digit) {
                hackInput += digit;
                const codeLen = hackingTerminal.code.length;
                if (!hackingTerminal.revealed) hackingTerminal.revealed = Array(codeLen).fill(false);
                if (hackInput.length < codeLen) {
                    const typed = hackInput.split('').join(' ') + ' _'.repeat(codeLen - hackInput.length);
                    const fb = hackingTerminal.lastFeedback ? ` | Son: ${hackingTerminal.lastFeedback}` : '';
                    showMsg(`💻 Giriş: ${typed}${fb}`, 600);
                } else {
                    hackingTerminal.attempts = (hackingTerminal.attempts || 0) + 1;
                    if (hackInput === hackingTerminal.code) {
                        hackingTerminal.hacked = true;
                        for (const lt of hackingTerminal.lockedTiles) {
                            map[lt.ty][lt.tx] = 0;
                        }
                        if (typeof renderer.refreshWalls === 'function') renderer.refreshWalls(map);
                        pathfinder.buildNavGrid(map);
                        showMsg('✅ HACK BAŞARILI! Kilitli oda açıldı!', 180);
                        renderer.screenShake = 5;
                        hackingTerminal = null;
                        hackInput = '';
                    } else {
                        const secret = hackingTerminal.code.split('');
                        const guess = hackInput.split('');
                        const marks = Array(codeLen).fill('✗');
                        const remaining = {};
                        for (let i = 0; i < codeLen; i++) {
                            if (guess[i] === secret[i]) {
                                marks[i] = '✓';
                                hackingTerminal.revealed[i] = true;
                            } else {
                                remaining[secret[i]] = (remaining[secret[i]] || 0) + 1;
                            }
                        }
                        for (let i = 0; i < codeLen; i++) {
                            if (marks[i] !== '✓' && remaining[guess[i]] > 0) {
                                marks[i] = '~';
                                remaining[guess[i]]--;
                            }
                        }
                        const fbStr = guess.map((d, i) => `${d}${marks[i]}`).join(' ');
                        hackingTerminal.lastFeedback = fbStr;
                        const known = secret.map((c, idx) => hackingTerminal.revealed[idx] ? c : '_').join(' ');
                        showMsg(`❌ [${fbStr}] | Bilinen: ${known} (Tekrar girin / ESC)`, 600);
                        hackInput = '';
                    }
                }
            } else if (e.code === 'Backspace') {
                if (hackInput.length > 0) {
                    hackInput = hackInput.slice(0, -1);
                    const codeLen = hackingTerminal.code.length;
                    const typed = (hackInput ? hackInput.split('').join(' ') + ' ' : '') + Array(codeLen - hackInput.length).fill('_').join(' ');
                    showMsg(`💻 Giriş: ${typed}`, 600);
                }
            } else if (e.code === 'Escape') {
                hackingTerminal = null;
                hackInput = '';
                showMsg('Hack iptal edildi.');
            }
            return;
        }
        if (e.code === 'Escape') {
            if (craftOpen) { closeCraft(); return; }
            if (inventoryOpen) { closeInventory(); return; }
            if (gamePaused && Date.now() - autoPausedAt < 150) return;
            if (gamePaused) {
                settingsPanel.classList.add('hidden');
                window._game.togglePause();
            } else {
                settingsPanel.classList.remove('hidden');
                window._game.togglePause();
            }
            return;
        }
        if (gamePaused || noteReading || craftOpen || inventoryOpen) {
            if (craftOpen) {
                if (e.code === 'KeyC') { closeCraft(); return; }
                if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); closeCraft(false); toggleInventory(); return; }
            }
            if (inventoryOpen) {
                if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); closeInventory(); return; }
                if (e.code === 'KeyC') { closeInventory(false); toggleCraft(); return; }
            }
            return;
        }
        keys[e.code] = true;
        if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); toggleInventory(); }
        if (e.code === 'Digit1') switchWeapon(0);
        if (e.code === 'Digit2') switchWeapon(1);
        if (e.code === 'Digit3') switchWeapon(2);
        if (e.code === 'Digit4') switchWeapon(3);
        if (e.code === 'Digit5') switchWeapon(4);
        if (e.code === 'Digit6') switchWeapon(5);
        if (e.code === 'KeyR') weaponSys.reload(audioMgr, skillSys.getStats().reloadMult);
        if (e.code === 'KeyE') {
            // Terminal hackleme
            if (nearTerminal && !nearTerminal.hacked) {
                hackingTerminal = nearTerminal;
                hackInput = '';
                if (!hackingTerminal.revealed) hackingTerminal.revealed = Array(nearTerminal.code.length).fill(false);
                const known = nearTerminal.code.split('').map((c, idx) => hackingTerminal.revealed[idx] ? c : '_').join(' ');
                const prev = hackingTerminal.lastFeedback ? ` | Son: ${hackingTerminal.lastFeedback}` : ' (✓=Doğru ~=Yanlış yer ✗=Yok)';
                showMsg(`💻 Kod (${nearTerminal.code.length} hane, 1-9): ${known}${prev}`, 600);
                return;
            }
            // Taret aktivasyonu
            if (nearTurret && !nearTurret.active) {
                nearTurret.active = true;
                showMsg('🛡️ Taret aktif! Mermi: ' + nearTurret.ammo);
                return;
            }
            if (nearNPC && !nearNPC.following && !nearNPC.rescued) { nearNPC.following = true; showMsg('🏃 ' + nearNPC.name + ' seni takip ediyor!'); return; }
            if (nearGenerator) { const r = objectives.interactGenerator(player.x, player.y); if (r) showMsg(r.message); return; }
            if (nearDoor) {
                const toggled = floorMgr.toggleDoor(nearDoor, map, [player, ...zombieAI.zombies]);
                if (toggled === false) {
                    showMsg('🚪 Kapı engellendi!');
                } else {
                    pathfinder.buildNavGrid(map);
                    if (typeof renderer.invalidateMinimap === 'function') renderer.invalidateMinimap();
                }
                return;
            }
            if (nearChest && !nearChest.opened) openChest(nearChest);
            else if (nearExit && canExitFloor()) showPerkScreen();
        }
        if (e.code === 'Space') doPush();
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
        if (e.code === 'KeyG') throwGrenade();
        if (e.code === 'KeyC') toggleCraft();
        if (e.code === 'KeyQ') useCraftedItem();
    });
    window.addEventListener('keyup', e => keys[e.code] = false);
    window.addEventListener('blur', clearInputState);
    window.addEventListener('contextmenu', e => { if (gameActive) e.preventDefault(); });
    window.addEventListener('mousedown', e => {
        if (e.button === 0) { mouseDown = true; lastShotThisClick = false; }
        if (e.button === 2) { rightMouseDown = true; }
        customCursor.classList.add('clicking');
    });
    window.addEventListener('mouseup', e => {
        if (e.button === 0) mouseDown = false;
        if (e.button === 2) rightMouseDown = false;
        customCursor.classList.remove('clicking');
    });
    window.addEventListener('mousemove', e => {
        const settingsOpen = settingsPanel && !settingsPanel.classList.contains('hidden');
        if (settingsOpen) {
            customCursor.classList.add('hidden');
            customCursor.style.opacity = '0';
            customCursor.classList.remove('active');
        } else if (document.pointerLockElement !== canvas) {
            customCursor.classList.remove('hidden');
            customCursor.style.left = e.clientX + 'px'; customCursor.style.top = e.clientY + 'px'; customCursor.style.opacity = '1';
            const t = e.target;
            if (t && (t.tagName === 'BUTTON' || t.closest('button') || t.closest('.perk-card') || t.closest('.weapon-slot') || t.closest('.dna-card') || t.closest('.craft-item') || t.closest('.craft-btn') || t.closest('.inventory-slot') || t.closest('.settings-close-btn') || t.closest('#settings-btn') || t.closest('#note-close')))
                customCursor.classList.add('active');
            else customCursor.classList.remove('active');
        } else {
            customCursor.classList.remove('hidden');
            customCursor.style.opacity = '0';
        }
        if (gameActive && !gamePaused && !noteReading && !craftOpen && !inventoryOpen && !hackingTerminal && document.pointerLockElement === canvas) {
            const isSniperAim = rightMouseDown && weaponSys.currentIndex === 4 && !weaponSys.isReloading;
            const aimSensMult = isSniperAim ? 0.38 : (rightMouseDown && !weaponSys.current.isMelee ? 0.72 : 1.0);
            const sens = settingsMgr.mouseSensitivity * 0.002 * aimSensMult;

            // Mouse X: sağa/sola dönüş YAW. 
            player.angle += e.movementX * sens; 
            
            // Açı Math.PI (180 deg) sınırlarını aşarsa başa sar (Angle Wrapping)
            const PI2 = Math.PI * 2;
            player.angle = ((player.angle % PI2) + PI2) % PI2;
            
            // Mouse Y: yukarı/aşağı dönüş PITCH 
            player.pitch -= e.movementY * sens; 
            
            // Pitch kısıtla: 90 derece = Math.PI/2 
            const maxPitch = Math.PI / 2 - 0.05; // ~89 derece
            player.pitch = Math.max(-maxPitch, Math.min(maxPitch, player.pitch));
        }
    });
    document.addEventListener('pointerlockchange', () => {
        const isLocked = document.pointerLockElement === canvas;
        const lostLock = wasPointerLocked && !isLocked;
        wasPointerLocked = isLocked;
        if (lostLock && gameActive && !gamePaused && !inventoryOpen && !craftOpen && !noteReading && !hackingTerminal && perkScreen.classList.contains('hidden')) {
            gamePaused = true;
            autoPausedAt = Date.now();
            clearInputState();
            cancelGameLoop();
            if (typeof audioMgr.setPaused === 'function') audioMgr.setPaused(true);
            if (settingsPanel) settingsPanel.classList.remove('hidden');
        }
        syncCursorVisibility();
    });
    canvas.addEventListener('click', () => {
        if (gameActive && !gamePaused && !noteReading && !craftOpen && !inventoryOpen && !hackingTerminal && perkScreen.classList.contains('hidden')) {
            requestCanvasPointerLock();
        }
    });
    window.addEventListener('resize', () => renderer.resize());
    renderer.resize();

    // MESAJ POPUP
    function showMsg(msg, duration = 150) {
        lootIcon.textContent = ''; lootText.textContent = msg; lootText.style.color = '#fff';
        lootPopup.classList.remove('hidden'); lootPopupTimer = duration;
    }

    function canPassTile(ty, tx) {
        if (!map || !map[0] || tx < 0 || tx >= map[0].length || ty < 0 || ty >= map.length) return false;
        const t = map[ty][tx];
        return t === 0 || t === 9;
    }

    function findValidForwardPos(ox, oy, angle, targetDist) {
        const fwdX = Math.sin(angle), fwdY = -Math.cos(angle);
        let validX = ox, validY = oy;
        const step = 8;
        const steps = Math.max(1, Math.ceil(targetDist / step));
        for (let i = 1; i <= steps; i++) {
            const d = Math.min(targetDist, i * step);
            const cx = ox + fwdX * d;
            const cy = oy + fwdY * d;
            if (!canPassTile(Math.floor(cy / TILE), Math.floor(cx / TILE))) break;
            validX = cx;
            validY = cy;
        }
        return { x: validX, y: validY };
    }

    function hasLineOfSight(x1, y1, x2, y2) {
        if (!map || !map[0]) return true;
        const dx = x2 - x1, dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        if (dist <= 1) return true;
        const steps = Math.ceil(dist / 8);
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const cx = x1 + dx * t;
            const cy = y1 + dy * t;
            if (!canPassTile(Math.floor(cy / TILE), Math.floor(cx / TILE))) return false;
        }
        return true;
    }

    function moveZombieKnockback(z, kx, ky) {
        const dist = Math.hypot(kx, ky);
        if (dist <= 0.001 || !map) return;
        if (typeof zombieAI._moveWithCollision === 'function') {
            zombieAI._moveWithCollision(z, kx, ky, map, doors);
        } else {
            const steps = Math.max(1, Math.ceil(dist / 12));
            const sx = kx / steps, sy = ky / steps;
            for (let i = 0; i < steps; i++) {
                const nx = z.x + sx, ny = z.y + sy;
                if (canPassTile(Math.floor(z.y / TILE), Math.floor(nx / TILE))) z.x = nx;
                if (canPassTile(Math.floor(ny / TILE), Math.floor(z.x / TILE))) z.y = ny;
            }
        }
    }

    function applyFlashlightRange() {
        const effects = progression.getActiveEffects();
        if (renderer.flashlight) {
            const baseDist = renderer._baseFlashlightDistance || (renderer._baseFlashlightDistance = renderer.flashlight.distance || 250);
            const newDist = Math.round(baseDist * (1 + (effects.flashlightRange || 0)));
            renderer.flashlight.distance = newDist;
            if (renderer.flashlight.shadow && renderer.flashlight.shadow.camera) {
                renderer.flashlight.shadow.camera.far = newDist;
                renderer.flashlight.shadow.camera.updateProjectionMatrix();
            }
        }
    }

    function canExitFloor() {
        return floorMgr.floorCleared && objectives.canExit();
    }

    function switchWeapon(i) { if (weaponSys.switchTo(i)) updateWeaponHUD(); }
    function updateWeaponHUD() {
        const w = weaponSys.current;
        weaponNameEl.innerText = typeof weaponSys.getDisplayName === 'function' ? weaponSys.getDisplayName(w) : w.name;
        const isMelee = w.isMelee || w.ammo === Infinity;
        if (isMelee) {
            ammoCurrentEl.innerText = '∞';
            ammoReserveEl.innerText = '';
        } else {
            ammoCurrentEl.innerText = w.ammo;
            ammoReserveEl.innerText = w.reserveAmmo;
        }
        if (ammoSepEl) {
            ammoSepEl.classList.toggle('hidden', isMelee);
            ammoSepEl.style.display = isMelee ? 'none' : '';
        }
        _hudCache.ammoC = isMelee ? '∞' : w.ammo;
        _hudCache.ammoR = isMelee ? '' : w.reserveAmmo;
        _hudCache.isMelee = isMelee;
        weaponSlots.forEach((slot, i) => {
            if (!slot) return;
            const wSlot = weaponSys.weapons[i];
            if (!wSlot) return;
            slot.classList.toggle('active', i === weaponSys.currentIndex);
            slot.classList.toggle('locked', !wSlot.unlocked);
            const nameEl = slot.querySelector('.slot-name');
            if (nameEl) nameEl.textContent = wSlot.unlocked ? wSlot.name : '🔒 ' + wSlot.name;
        });
    }

    // ===== CRAFT =====
    const MAT_ICONS = { alcohol: '🧪', cloth: '🧵', wire: '🔩', gunpowder: '💥' };

    function toggleCraft() {
        if (craftOpen) { closeCraft(); return; }
        craftOpen = true;
        clearInputState();
        cancelGameLoop();
        exitPointerLockSafe();
        renderCraftUI();
        if (craftPanel) craftPanel.classList.remove('hidden');
    }

    function closeCraft(resume = true) {
        craftOpen = false;
        if (craftPanel) craftPanel.classList.add('hidden');
        if (resume && gameActive && !gamePaused && !inventoryOpen && !noteReading && perkScreen.classList.contains('hidden')) {
            requestCanvasPointerLock();
            resumeGameLoop();
        }
    }

    function renderCraftUI() {
        if (materialDisplay) {
            const m = lootMgr.materials;
            materialDisplay.textContent = `🧪 ${m.alcohol || 0}  🧵 ${m.cloth || 0}  🔩 ${m.wire || 0}  💥 ${m.gunpowder || 0}`;
        }
        if (!craftList) return;
        craftList.innerHTML = '';
        for (const recipe of CRAFT_RECIPES) {
            const available = lootMgr.canCraft(recipe.id);
            const itemEl = document.createElement('div');
            itemEl.className = `craft-item ${available ? 'available' : 'unavailable'}`;

            const iconEl = document.createElement('div');
            iconEl.className = 'craft-icon';
            iconEl.textContent = recipe.icon;

            const nameEl = document.createElement('div');
            nameEl.className = 'craft-name';
            nameEl.textContent = recipe.name;

            const matsEl = document.createElement('div');
            matsEl.className = 'craft-mats';
            matsEl.textContent = Object.entries(recipe.materials)
                .map(([mat, amt]) => `${MAT_ICONS[mat] || mat}${amt}`)
                .join(' ');

            const descEl = document.createElement('div');
            descEl.className = 'craft-desc';
            descEl.textContent = lootMgr.isFull() ? `${recipe.desc} (Envanter dolu)` : recipe.desc;

            itemEl.appendChild(iconEl);
            itemEl.appendChild(nameEl);
            itemEl.appendChild(matsEl);
            itemEl.appendChild(descEl);

            if (available) {
                itemEl.addEventListener('click', () => {
                    const craftBonus = progression.getActiveEffects().craftBonus || 0;
                    const crafted = lootMgr.craft(recipe.id, craftBonus);
                    if (crafted) {
                        audioMgr.playPerkSelect();
                        showMsg(`🔧 ${crafted.name} üretildi!`);
                        renderCraftUI();
                    }
                });
            }
            craftList.appendChild(itemEl);
        }
    }

    // ===== ENVANTER =====
    function toggleInventory() {
        if (inventoryOpen) { closeInventory(); return; }
        inventoryOpen = true;
        clearInputState();
        cancelGameLoop();
        exitPointerLockSafe();
        renderInventoryUI();
        inventoryPanel.classList.remove('hidden');
    }
    function closeInventory(resume = true) {
        inventoryOpen = false;
        inventoryPanel.classList.add('hidden');
        if (resume && gameActive && !gamePaused && !craftOpen && !noteReading && perkScreen.classList.contains('hidden')) {
            requestCanvasPointerLock();
            resumeGameLoop();
        }
    }
    function renderInventoryUI() {
        if (!inventoryGrid) return;
        inventoryGrid.innerHTML = '';
        for (let i = 0; i < lootMgr.inventoryLimit; i++) {
            const item = lootMgr.inventory[i];
            const slot = document.createElement('div');
            slot.className = `inventory-slot ${item ? '' : 'empty'} ${selectedInventoryIndex === i ? 'active' : ''}`;
            slot.textContent = item ? item.icon : '';
            slot.addEventListener('click', () => selectInventoryItem(i));
            inventoryGrid.appendChild(slot);
        }
        updateInventoryDetails();
    }
    function selectInventoryItem(index) {
        if (index < 0 || index >= lootMgr.inventoryLimit) return;
        selectedInventoryIndex = index;
        renderInventoryUI();
    }
    function updateInventoryDetails() {
        const item = lootMgr.inventory[selectedInventoryIndex];
        if (item) {
            detailsIcon.textContent = item.icon;
            detailsName.textContent = item.name.toUpperCase();
            detailsName.style.color = item.color || '#4a90e2';
            detailsDesc.textContent = item.desc || (item.type === 'health' ? `+${item.value} can yeniler.` : 'Bir eşya.');
            useItemBtn.classList.remove('hidden');
            useItemBtn.onclick = () => useInventoryItem(selectedInventoryIndex);
        } else {
            detailsIcon.textContent = '🎒';
            detailsName.textContent = 'BOŞ SLOT';
            detailsName.style.color = '#555';
            detailsDesc.textContent = 'Bir eşya seçin.';
            useItemBtn.classList.add('hidden');
        }
    }
    function useInventoryItem(index) {
        const item = lootMgr.inventory[index];
        if (!item) return;
        if (processItemUsage(item) === false) return;
        lootMgr.useItem(index);
        selectedInventoryIndex = -1;
        renderInventoryUI();
        if (lootMgr.inventory.length === 0) closeInventory();
    }
    function processItemUsage(item) {
        const useType = item.useType || item.type;
        switch (useType) {
            case 'throw': {
                const dest = findValidForwardPos(player.x, player.y, player.angle, 150);
                if (item.id === 'molotov') zombieAI.toxicClouds.push({ x: dest.x, y: dest.y, radius: item.radius, life: item.duration, color: 'rgba(255,100,0,0.3)', isFire: true });
                renderer.screenShake = 5;
                for (const z of zombieAI.zombies) {
                    if (distBetween(z.x, z.y, dest.x, dest.y) < item.radius) {
                        zombieAI.damageZombie(z, item.damage);
                        if (item.id === 'emp' && z.health > 0) {
                            const stunDur = item.stunDuration || 120;
                            z._stunTimer = Math.max(z._stunTimer || 0, stunDur);
                            z.state = 'idle';
                            z.stateTimer = stunDur;
                            z.hitTimer = 10;
                        }
                    }
                }
                break;
            }
            case 'place': {
                const dest = findValidForwardPos(player.x, player.y, player.angle, 40);
                barrels.push({ x: dest.x, y: dest.y, radius: 16, exploded: false, isTrap: true, damage: item.damage, trapRadius: item.radius });
                break;
            }
            case 'heal':
            case 'health':
                health = Math.min(maxHealth, health + (item.healAmount || item.value));
                break;
            case 'ammo': {
                let targetIdx = weaponSys.currentIndex;
                if (weaponSys.current.isMelee) {
                    const firstGun = weaponSys.weapons.findIndex(w => !w.isMelee && w.unlocked);
                    if (firstGun === -1) {
                        showMsg('⚠️ Ateşli silah seçin!');
                        return false;
                    }
                    targetIdx = firstGun;
                }
                const amt = item.ammoAmount || item.value || 15;
                weaponSys.addAmmo(targetIdx, amt);
                updateWeaponHUD();
                showMsg(`🔫 ${weaponSys.weapons[targetIdx].name} +${amt} mermi!`);
                break;
            }
            case 'nightVision':
                nightVisionTimer = item.duration || 600;
                showMsg('🌙 Gece görüşü aktif!');
                break;
            case 'adrenaline':
                adrenalineTimer = item.duration || 300;
                showMsg('💉 Adrenalin! Hız artışı!');
                break;
            case 'fireAmmo':
                elementalAmmo = { type: 'fire', shotsLeft: item.shots || 30 };
                showMsg('🔥 Ateş mermisi aktif! (' + elementalAmmo.shotsLeft + ' mermi)');
                break;
            case 'shockAmmo':
                elementalAmmo = { type: 'shock', shotsLeft: item.shots || 20 };
                showMsg('⚡ Şok mermisi aktif! (' + elementalAmmo.shotsLeft + ' mermi)');
                break;
            case 'shield':
                shieldTimer = item.duration || 600;
                showMsg('🛡️ Enerji kalkanı aktif!');
                break;
            case 'distractor': {
                const dest = findValidForwardPos(player.x, player.y, player.angle, 120);
                zombieAI.distractors.push({
                    x: dest.x, y: dest.y, timer: item.duration || 300,
                    attractRange: item.attractRange || 250,
                    damage: item.damage || 30, radius: item.radius || 80
                });
                showMsg('📡 Sinyal karıştırıcı yerleştirildi!');
                break;
            }
        }
        audioMgr.playPerkSelect();
        return true;
    }
    function useCraftedItem() {
        if (lootMgr.inventory.length === 0) return;
        const item = lootMgr.inventory[0]; if (!item) return;
        if (processItemUsage(item) === false) return;
        lootMgr.useItem(0);
    }

    // ===== EL BOMBASI (G TUŞU) =====
    function updateGrenadeHUD() {
        if (grenadeCountEl) grenadeCountEl.textContent = grenadeCount;
    }

    function throwGrenade() {
        if (!gameActive || gamePaused || grenadeCooldown > 0 || grenadeCount <= 0) {
            if (grenadeCount <= 0 && gameActive && !gamePaused) audioMgr.playEmptyClick();
            return;
        }
        grenadeCount--;
        grenadeCooldown = 28;
        updateGrenadeHUD();
        audioMgr.playPush();

        const fwdX = Math.sin(player.angle);
        const fwdY = -Math.cos(player.angle);
        const throwSpd = 8.2;
        activeGrenades.push({
            x: player.x + fwdX * 14,
            y: player.y + fwdY * 14,
            vx: fwdX * throwSpd,
            vy: fwdY * throwSpd,
            zHeight: 26,
            vz: 1.8 + Math.sin(player.pitch || 0) * 3.2,
            timer: 68
        });
    }

    function detonateGrenade(gr) {
        audioMgr.playExplosion();
        renderer.screenShake = 16;
        const rad = 165, maxDmg = 140;
        for (const z of zombieAI.zombies) {
            const d = distBetween(gr.x, gr.y, z.x, z.y);
            if (d < rad) {
                const falloff = 1 - (d / rad) * 0.65;
                zombieAI.damageZombie(z, Math.round(maxDmg * falloff));
                const ux = d > 0.01 ? (z.x - gr.x) / d : 1;
                const uy = d > 0.01 ? (z.y - gr.y) / d : 0;
                moveZombieKnockback(z, ux * 42, uy * 42);
            }
        }
        const pd = distBetween(gr.x, gr.y, player.x, player.y);
        if (pd < rad * 0.75) {
            player.takeDamage(28 * (1 - pd / (rad * 0.75)), gr.x, gr.y, 'Kendi El Bombası');
        }
        for (const b of barrels) {
            if (!b.exploded && distBetween(gr.x, gr.y, b.x, b.y) < rad) explodeBarrel(b);
        }
        for (const g of gasPipes) {
            if (!g.exploded && distBetween(gr.x, gr.y, g.x, g.y) < rad) explodeGasPipe(g);
        }
        for (let i = 0; i < 24; i++) {
            particlePool.acquire(
                gr.x, gr.y,
                (Math.random() - 0.5) * 7.5,
                (Math.random() - 0.5) * 7.5,
                34, i % 2 === 0 ? '#ff6600' : '#ffdd44', Math.random() * 4 + 2
            );
        }
        decalPool.acquire(gr.x, gr.y, 22);
    }

    function updateGrenades() {
        if (grenadeCooldown > 0) grenadeCooldown--;
        for (let i = activeGrenades.length - 1; i >= 0; i--) {
            const gr = activeGrenades[i];
            gr.timer--;
            const nx = gr.x + gr.vx;
            const ny = gr.y + gr.vy;
            if (canPassTile(Math.floor(gr.y / TILE), Math.floor(nx / TILE))) {
                gr.x = nx;
            } else {
                gr.vx *= -0.55;
                audioMgr.playGrenadeBounce();
            }
            if (canPassTile(Math.floor(ny / TILE), Math.floor(gr.x / TILE))) {
                gr.y = ny;
            } else {
                gr.vy *= -0.55;
                audioMgr.playGrenadeBounce();
            }
            gr.vx *= 0.94;
            gr.vy *= 0.94;
            gr.zHeight += gr.vz;
            gr.vz -= 0.28;
            if (gr.zHeight <= 4.5) {
                gr.zHeight = 4.5;
                if (Math.abs(gr.vz) > 0.9) {
                    gr.vz = -gr.vz * 0.42;
                    audioMgr.playGrenadeBounce();
                } else {
                    gr.vz = 0;
                }
            }
            if (gr.timer <= 0) {
                activeGrenades.splice(i, 1);
                detonateGrenade(gr);
            }
        }
    }

    // ===== DASH / KAÇINMA (SHIFT) =====
    function doDash() {
        if (!gameActive || gamePaused || dashCooldown > 0 || stamina < 30) return;
        const yaw = player.angle;
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        let dx = 0, dy = 0;
        if (keys['KeyW'] || keys['ArrowUp']) { dx += sin; dy -= cos; }
        if (keys['KeyS'] || keys['ArrowDown']) { dx -= sin; dy += cos; }
        if (keys['KeyA'] || keys['ArrowLeft']) { dx -= cos; dy -= sin; }
        if (keys['KeyD'] || keys['ArrowRight']) { dx += cos; dy += sin; }
        const len = Math.hypot(dx, dy);
        if (len > 0.01) { dx /= len; dy /= len; }
        else { dx = sin; dy = -cos; }
        dashVX = dx * 13.5;
        dashVY = dy * 13.5;
        dashTimer = 9;
        dashInvulnTimer = 14;
        dashCooldown = 50;
        stamina -= 30;
        audioMgr.playPush();
    }

    // ===== İTME =====
    function doPush() {
        if (pushCooldown > 0 || stamina < 25) return;
        const stats = skillSys.getStats();
        let pushed = false;
        for (const z of zombieAI.zombies) {
            const dx = z.x - player.x, dy = z.y - player.y, dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 80 * stats.pushMult) {
                let ux, uy;
                if (dist > 0.001) {
                    ux = dx / dist;
                    uy = dy / dist;
                } else {
                    ux = Math.sin(player.angle);
                    uy = -Math.cos(player.angle);
                }
                moveZombieKnockback(z, ux * 60 * stats.pushMult, uy * 60 * stats.pushMult);
                z.state = 'idle'; z.stateTimer = 40; z.hitTimer = 4; pushed = true;
            }
        }
        if (pushed) { stamina -= 25; audioMgr.playPush(); renderer.screenShake = 3; }
        pushCooldown = 30;
    }

    // ===== SANDIK =====
    function openChest(chest) {
        chest.opened = true;
        runChestsOpened++;
        if (chest.isCursed) {
            if (typeof audioMgr.playCursedChest === 'function') audioMgr.playCursedChest();
            else audioMgr.playChestOpen();
            renderer.screenShake = 11;
            // Lanetli sandık: garantili güçlü ödül + pusu!
            const lockedGunIdx = weaponSys.weapons.findIndex((w, idx) => idx > 0 && !w.unlocked);
            let rewardLabel = '';
            if (lockedGunIdx > 0) {
                const gw = weaponSys.weapons[lockedGunIdx];
                weaponSys.unlockWeapon(lockedGunIdx, weaponSys.getEffectiveMagSize(gw) * 2);
                rewardLabel = `${gw.name} + Çift Şarjör`;
            } else {
                const targetGun = (!weaponSys.current.isMelee && weaponSys.current.unlocked) ? weaponSys.currentIndex : 1;
                weaponSys.addAmmo(targetGun, weaponSys.getEffectiveMagSize(weaponSys.weapons[targetGun]) * 2);
                rewardLabel = `2x Şarjör + 2 Bomba`;
            }
            grenadeCount += 2;
            updateGrenadeHUD();
            health = Math.min(maxHealth, health + 35);
            totalDNA += 5; progression.addDNA(5);
            updateWeaponHUD();

            // Pusu: odaya 3-5 hızlı zombi çağır
            const ambushCount = Math.min(5, 3 + Math.floor(floorMgr.currentFloor / 25));
            const diff = floorMgr.getDifficulty();
            for (let a = 0; a < ambushCount; a++) {
                let sp = null;
                if (map && map[0]) {
                    const mW = map[0].length, mH = map.length;
                    for (let att = 0; att < 14; att++) {
                        const ang = (Math.PI * 2 * a) / ambushCount + Math.random() * 0.6;
                        const dist = 135 + Math.random() * 90;
                        const tx = Math.floor((chest.x + Math.cos(ang) * dist) / TILE);
                        const ty = Math.floor((chest.y + Math.sin(ang) * dist) / TILE);
                        if (tx >= 1 && tx < mW - 1 && ty >= 1 && ty < mH - 1 && map[ty][tx] === 0) {
                            sp = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
                            break;
                        }
                    }
                }
                if (!sp) sp = spawnMgr.getRandomSpawn(player.x, player.y, 130);
                if (sp) {
                    const az = zombieAI.spawnZombie(floorMgr.currentFloor >= 12 ? 'runner' : 'walker', sp.x, sp.y, diff);
                    if (az) { az.state = 'chase'; az.stateTimer = 999; }
                }
            }
            showMsg(`☠️ LANETLİ SANDIK: ${rewardLabel} (+5 DNA) — PUSU GELDİ!`, 240);
            return;
        }
        audioMgr.playChestOpen();
        const stats = skillSys.getStats(), effects = progression.getActiveEffects();
        // Director loot yardımı
        const helpType = director.shouldHelpLoot();
        const items = lootMgr.openChest(floorMgr.currentFloor, effects.lootLuck);
        if (helpType && items.length > 0) {
            if (helpType === 'health') {
                items[0] = { name: 'Acil Bandaj', type: 'health', icon: '🏥', value: 40, color: '#4fc3f7', canStore: true, useType: 'heal', healAmount: 40 };
            } else if (helpType === 'ammo') {
                const activeGunIdx = (!weaponSys.current.isMelee && weaponSys.current.unlocked)
                    ? weaponSys.currentIndex
                    : weaponSys.weapons.findIndex(w => !w.isMelee && w.unlocked);
                if (activeGunIdx > 0) {
                    items[0] = { name: 'Mermi Paketi', type: 'ammo', icon: '🔫', value: 12, color: '#ffd54f', weaponIndex: activeGunIdx };
                } else {
                    items[0] = { name: 'Acil Bandaj', type: 'health', icon: '🏥', value: 40, color: '#4fc3f7', canStore: true, useType: 'heal', healAmount: 40 };
                }
            }
        }
        items.forEach(item => {
            if (item.canStore && !lootMgr.isFull()) { lootMgr.addToInventory(item); showMsg(`🎒 ${item.name} envantere eklendi!`); }
            else if (item.type === 'health') health = Math.min(maxHealth, health + (item.healAmount || item.value));
            else if (item.type === 'ammo') {
                const nmAmmoMult = difficultyMode === 'nightmare' ? 0.65 : 1;
                weaponSys.addAmmo(item.weaponIndex, Math.max(1, Math.round(item.value * stats.ammoMult * nmAmmoMult)));
            }
            else if (item.type === 'grenade') { grenadeCount += (item.value || 1); updateGrenadeHUD(); }
            else if (item.type === 'weapon') {
                // Sandıktan silah: yalnızca 1 şarjör mermiyle gelir (+ DNA startAmmo)
                const wasUnlocked = weaponSys.weapons[item.value] && weaponSys.weapons[item.value].unlocked;
                const giveAmmo = Math.round((item.giveAmmo || 0) * stats.ammoMult);
                weaponSys.unlockWeapon(item.value, giveAmmo);
                const bonusAmmo = (!wasUnlocked && effects.startAmmo > 0) ? Math.round(effects.startAmmo * stats.ammoMult) : 0;
                if (bonusAmmo > 0) weaponSys.addAmmo(item.value, bonusAmmo);
                showMsg(`🔫 ${item.name} bulundu! (${giveAmmo + bonusAmmo} mermi)`);
            }
            else if (item.type === 'attachment') { let added = weaponSys.addAttachment(weaponSys.currentIndex, item.attachId); if (!added) { for (let i = 1; i < weaponSys.weapons.length; i++) { if (weaponSys.weapons[i].unlocked && weaponSys.addAttachment(i, item.attachId)) break; } } }
            else if (item.type === 'note' && item.noteData) showNote(item.noteData);
            else if (item.type === 'material') lootMgr.addMaterial(item.materialId);
            else if (item.type === 'special') processItemUsage(item);

            if (item.type !== 'weapon' && (!item.canStore || lootMgr.isFull())) {
                lootIcon.textContent = item.icon; lootText.textContent = item.name; lootText.style.color = item.color;
                lootPopup.classList.remove('hidden'); lootPopupTimer = 120;
            }
        });
        updateWeaponHUD();
    }
    function showNote(noteData) {
        if (!noteModal) return;
        noteTitle.textContent = noteData.title;
        noteBody.textContent = noteData.text;
        noteModal.classList.remove('hidden');
        noteReading = true;
        clearInputState();
        cancelGameLoop();
        exitPointerLockSafe();
    }

    // ===== VARİL & GAZ =====
    function explodeBarrel(barrel) {
        if (barrel.exploded) return; barrel.exploded = true;
        audioMgr.playExplosion(); renderer.screenShake = 15;
        const dmg = barrel.isTrap ? barrel.damage : 60, rad = barrel.isTrap ? barrel.trapRadius : 150;
        for (const z of zombieAI.zombies) {
            const d = distBetween(barrel.x, barrel.y, z.x, z.y);
            if (d < rad) {
                zombieAI.damageZombie(z, Math.round(dmg * (1 - d / rad)));
                let ux, uy;
                if (d > 0.001) {
                    ux = (z.x - barrel.x) / d;
                    uy = (z.y - barrel.y) / d;
                } else {
                    const a = Math.random() * Math.PI * 2;
                    ux = Math.cos(a);
                    uy = Math.sin(a);
                }
                moveZombieKnockback(z, ux * 30, uy * 30);
            }
        }
        const pd = distBetween(barrel.x, barrel.y, player.x, player.y);
        if (pd < rad) { player.takeDamage(30 * (1 - pd / rad), barrel.x, barrel.y, 'Patlayan Varil'); }
        for (let i = 0; i < 20; i++) particlePool.acquire(barrel.x, barrel.y, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 40, Math.random() > 0.5 ? '#ff6600' : '#ffaa00', Math.random() * 4 + 2);
        decalPool.acquire(barrel.x, barrel.y, 20);
        // Zincirleme patlama: yakındaki diğer varilleri ve gaz borularını tetikle
        for (const ob of barrels) {
            if (ob !== barrel && !ob.exploded && distBetween(barrel.x, barrel.y, ob.x, ob.y) < rad * 1.15) {
                setTimeout(() => { if (gameActive && !ob.exploded) explodeBarrel(ob); }, 130);
            }
        }
        for (const gp of gasPipes) {
            if (!gp.exploded && distBetween(barrel.x, barrel.y, gp.x, gp.y) < rad * 1.1) {
                setTimeout(() => { if (gameActive && !gp.exploded) explodeGasPipe(gp); }, 150);
            }
        }
    }
    function explodeGasPipe(pipe) {
        if (pipe.exploded) return; pipe.exploded = true;
        audioMgr.playExplosion(); renderer.screenShake = 10;
        zombieAI.toxicClouds.push({ x: pipe.x, y: pipe.y, radius: pipe.radius, life: 240, color: 'rgba(255,100,0,0.4)', isFire: true });
        for (const z of zombieAI.zombies) { const d = distBetween(pipe.x, pipe.y, z.x, z.y); if (d < pipe.radius) zombieAI.damageZombie(z, Math.round(45 * (1 - d / pipe.radius))); }
        const pd = distBetween(pipe.x, pipe.y, player.x, player.y);
        if (pd < pipe.radius) { player.takeDamage(20 * (1 - pd / pipe.radius), pipe.x, pipe.y, 'Patlayan Gaz Borusu'); }
    }

    // ===== PERK =====
    function showPerkScreen() {
        gameActive = false;
        clearInputState();
        cancelGameLoop();
        exitPointerLockSafe();
        const floorDNA = Math.round(floorMgr.currentFloor * 0.3 + 1);
        totalDNA += floorDNA; progression.addDNA(floorDNA);
        // NPC kurtarma ödülü
        for (const npc of npcs) {
            if (npc.following && !npc.rescued) {
                npc.rescued = true;
                if (npc.reward === 'dna') { totalDNA += npc.rewardAmount; progression.addDNA(npc.rewardAmount); showMsg(`🧬 ${npc.name} kurtarıldı! +${npc.rewardAmount} DNA`); }
                else if (npc.reward === 'health') { health = Math.min(maxHealth, health + npc.rewardAmount * 10); showMsg(`❤️ ${npc.name} sana teşekkür etti! +${npc.rewardAmount * 10} can`); }
                else if (npc.reward === 'ammo') {
                    const ammoTarget = (!weaponSys.current.isMelee && weaponSys.current.unlocked)
                        ? weaponSys.currentIndex
                        : weaponSys.weapons.findIndex(w => !w.isMelee && w.unlocked);
                    if (ammoTarget > 0) {
                        weaponSys.addAmmo(ammoTarget, npc.rewardAmount * 5);
                        showMsg(`🔫 ${npc.name} mermi verdi! +${npc.rewardAmount * 5}`);
                    } else {
                        health = Math.min(maxHealth, health + npc.rewardAmount * 8);
                        showMsg(`❤️ ${npc.name} ilk yardım verdi! +${npc.rewardAmount * 8} can`);
                    }
                }
            }
        }
        const options = skillSys.getRandomPerkOptions(3);
        perkOptions.innerHTML = '';
        if (options.length === 0) { openMerchantOrAdvance(); return; }
        options.forEach(perk => {
            const card = document.createElement('div'); card.className = 'perk-card';
            card.innerHTML = `<div class="perk-icon">${perk.icon}</div><div class="perk-name">${perk.name}</div><div class="perk-desc">${perk.desc}</div><div class="perk-level">Seviye ${perk.currentLevel} → ${perk.currentLevel + 1} / ${perk.maxLevel}</div>`;
            card.addEventListener('click', () => { skillSys.selectPerk(perk.id); audioMgr.playPerkSelect(); applyPerkStats(); perkScreen.classList.add('hidden'); openMerchantOrAdvance(); });
            perkOptions.appendChild(card);
        });
        perkScreen.classList.remove('hidden');
    }

    function openMerchantOrAdvance() {
        if (merchantPanel && floorMgr.currentFloor < 100 && floorMgr.currentFloor % 10 === 0) {
            renderMerchantShop();
            merchantPanel.classList.remove('hidden');
            return;
        }
        advanceFloor();
    }

    function renderMerchantShop() {
        if (!merchantGrid) return;
        if (merchantScoreEl) merchantScoreEl.textContent = `SKOR: ${score.toLocaleString()}`;
        const items = [
            {
                id: 'heal', name: '❤️ Tam Can Yenile', cost: 350, desc: 'Sağlığı %100 doldurur',
                buy: () => { health = maxHealth; }
            },
            {
                id: 'ammo', name: '🔫 +2 Şarjör Mermi', cost: 300, desc: 'Açık aktif silaha 2 şarjör',
                buy: () => {
                    const idx = (!weaponSys.current.isMelee && weaponSys.current.unlocked)
                        ? weaponSys.currentIndex
                        : weaponSys.weapons.findIndex(w => !w.isMelee && w.unlocked);
                    const target = idx > 0 ? idx : 1;
                    if (!weaponSys.weapons[target].unlocked) weaponSys.unlockWeapon(target);
                    weaponSys.addAmmo(target, weaponSys.getEffectiveMagSize(weaponSys.weapons[target]) * 2);
                    updateWeaponHUD();
                }
            },
            {
                id: 'grenades', name: '💣 +2 El Bombası', cost: 250, desc: 'G tuşuyla fırlatılan parça tesirli bomba',
                buy: () => { grenadeCount += 2; updateGrenadeHUD(); }
            },
            {
                id: 'shield', name: '🛡️ Enerji Kalkanı', cost: 450, desc: '20 sn boyunca %50 hasar azaltma',
                buy: () => { shieldTimer = Math.max(shieldTimer, 1200); }
            },
            {
                id: 'attach', name: '🔴 Silah Eklentisi', cost: 600, desc: 'Lazer / Susturucu / Geniş Şarjör',
                buy: () => {
                    const atts = ['laser', 'silencer', 'extMag'];
                    for (const a of atts) {
                        for (let i = 1; i < weaponSys.weapons.length; i++) {
                            if (weaponSys.weapons[i].unlocked && weaponSys.addAttachment(i, a)) return;
                        }
                    }
                    weaponSys.unlockWeapon(1);
                    weaponSys.addAttachment(1, 'laser');
                }
            },
            {
                id: 'upgrade', name: '⚡ Silah Yükselt (+1)', cost: 750,
                desc: 'Aktif ateşli silaha +%20 hasar & -%10 şarjör süresi (Max +3)',
                buy: () => {
                    const idx = (!weaponSys.current.isMelee && weaponSys.current.unlocked)
                        ? weaponSys.currentIndex
                        : weaponSys.weapons.findIndex(w => !w.isMelee && w.unlocked && (w.upgradeLevel || 0) < 3);
                    if (idx > 0 && weaponSys.upgradeWeapon(idx)) {
                        updateWeaponHUD();
                        showMsg(`⚡ ${weaponSys.getDisplayName(weaponSys.weapons[idx])} yükseltildi!`);
                    }
                }
            },
            {
                id: 'sniper', name: '🔭 Keskin Nişancı', cost: 1200,
                desc: weaponSys.weapons[4] && weaponSys.weapons[4].unlocked ? '+10 Sniper mermisi' : 'Delip geçen 5. silahı aç (+5 mermi)',
                buy: () => {
                    if (weaponSys.weapons[4].unlocked) weaponSys.addAmmo(4, 10);
                    else weaponSys.unlockWeapon(4, 5);
                    updateWeaponHUD();
                }
            },
            {
                id: 'flame', name: '🔥 Alev Makinesi', cost: 1200,
                desc: weaponSys.weapons[5] && weaponSys.weapons[5].unlocked ? '+60 Alev yakıtı' : '6. silahı aç (+60 yakıt)',
                buy: () => {
                    if (weaponSys.weapons[5].unlocked) weaponSys.addAmmo(5, 60);
                    else weaponSys.unlockWeapon(5, 60);
                    updateWeaponHUD();
                }
            }
        ];

        merchantGrid.innerHTML = '';
        items.forEach(it => {
            const canBuy = score >= it.cost;
            const card = document.createElement('div');
            card.className = `merchant-card ${canBuy ? 'affordable' : 'locked-cost'}`;
            card.innerHTML = `<div class="merchant-card-head"><span>${it.name}</span><span class="merchant-price">${it.cost} SKOR</span></div><div class="merchant-desc">${it.desc}</div>`;
            if (canBuy) {
                card.addEventListener('click', () => {
                    if (score < it.cost) return;
                    score -= it.cost;
                    it.buy();
                    audioMgr.playPerkSelect();
                    renderMerchantShop();
                });
            }
            merchantGrid.appendChild(card);
        });
    }
    function applyPerkStats() {
        const stats = skillSys.getStats(), effects = progression.getActiveEffects();
        maxHealth = stats.maxHealth + effects.maxHP; health = Math.min(health, maxHealth);
        maxStamina = stats.stamina + effects.stamina; staminaRegen = 0.25 * stats.staminaRegen; // 0.15 -> 0.25
        player.speed = 4.5 * stats.speedMult * (1 + effects.speed); // 3.2 -> 4.5
        weaponSys.reloadMult = stats.reloadMult;
    }

    // ===== KAT =====
    function advanceFloor() {
        if (difficultyMode !== 'endless' && floorMgr.currentFloor >= 100) { endGame(true); return; }
        gameActive = false;
        clearInputState();
        cancelGameLoop();
        if (floorTransitionTimeout) {
            clearTimeout(floorTransitionTimeout);
            floorTransitionTimeout = null;
        }
        // Kat geçişinde nefes aldıran hafif can yenilenmesi (+15 can) ve her 5 katta +1 bomba
        health = Math.min(maxHealth, health + 15);
        if (floorMgr.currentFloor % 5 === 0) { grenadeCount++; updateGrenadeHUD(); }
        const nextFloor = floorMgr.currentFloor + 1;
        transitionFloorEl.textContent = nextFloor;
        const nextIsBoss = ZombieAI.isBossFloor(nextFloor);
        const nextBiome = BIOMES[getBiome(nextFloor)];
        const transSubEl = document.getElementById('floor-transition-sub');
        if (transSubEl) {
            if (nextIsBoss) transSubEl.textContent = '⚠️ BOSS KATI — Hazırlan!';
            else if (nextFloor % 20 === 1 && nextFloor > 1) transSubEl.textContent = `🏛️ ${nextBiome.name} Bölgesine Giriyorsun...`;
            else transSubEl.textContent = 'Hazırlan...';
        }
        floorTransition.classList.remove('hidden');
        floorTransitionTimeout = setTimeout(() => {
            floorTransitionTimeout = null;
            loadFloor(nextFloor);
            floorTransition.classList.add('hidden');
            gameActive = true;
            resumeGameLoop();
            requestCanvasPointerLock();
        }, 2000);
    }

    function loadFloor(floorNum) {
        if (typeof weaponSys.cancelReload === 'function') weaponSys.cancelReload();
        else weaponSys.isReloading = false;
        if (reloadIndicator) reloadIndicator.classList.add('hidden');
        _hudCache.reload = false;
        // Günlük Kule veya Meydan Okuma (?seed=...) modunda her kat deterministik üretilir
        const useDailySeed = gameMode === 'daily' && typeof setSeededRandom === 'function';
        const baseRunSeed = useDailySeed
            ? dailyInfo.seed
            : (typeof hashSeedCode === 'function' && runSeedCode ? hashSeedCode(runSeedCode) : 0);
        const useDeterministicFloor = typeof setSeededRandom === 'function' && baseRunSeed > 0;
        if (useDeterministicFloor) setSeededRandom((baseRunSeed ^ Math.imul(floorNum, 2654435761)) >>> 0);
        const result = floorMgr.generateFloor(floorNum);
        map = result.map; exitPos = result.exitPos;
        doors = result.doors; gasPipes = result.gasPipes;
        electricPuddles = result.electricPuddles; npcs = result.npcs || [];
        terminals = result.terminals || []; crackedWalls = result.crackedWalls || []; turrets = result.turrets || [];
        player.x = result.playerStart.x; player.y = result.playerStart.y; player.angle = 0; player.pitch = 0;
        spawnMgr.analyzeMap(map, result.playerStart);
        pathfinder.buildNavGrid(map);
        renderer.weather = result.weather;
        renderer.biome = result.biome;
        applyFlashlightRange();

        chests = spawnMgr.generateChestSpawns(result.rooms, lootMgr.getChestCount(floorNum));
        // 3. kattan itibaren %45 şansla 1 sandığı Lanetli Altın Sandık yap (Risk & Ödül)
        if (floorNum >= 3 && chests.length > 0 && Math.random() < 0.45) {
            chests[chests.length - 1].isCursed = true;
        }
        // Çatlak duvarların arkasına gizli sandık ekle
        for (const cw of crackedWalls) {
            chests.push({ x: cw.hiddenChest.x, y: cw.hiddenChest.y, opened: false, isHidden: true });
        }
        barrels = []; oilSlicks = [];
        for (let i = 0; i < Math.min(4, 1 + Math.floor(floorNum / 15)); i++) { const sp = spawnMgr.getRandomSpawn(player.x, player.y, 200); if (sp) barrels.push({ x: sp.x, y: sp.y, radius: 16, exploded: false }); }
        for (let i = 0; i < Math.min(3, Math.floor(floorNum / 20)); i++) { const sp = spawnMgr.getRandomSpawn(player.x, player.y, 250); if (sp) oilSlicks.push({ x: sp.x, y: sp.y, radius: 40, slowFactor: 0.3 }); }
        const diff = floorMgr.getDifficulty();
        const spawns = spawnMgr.generateZombieSpawns(ZombieAI.getZombieCount(floorNum, diff), player.x, player.y);
        zombieAI.zombies = []; zombieAI.toxicClouds = []; zombieAI.acidProjectiles = []; zombieAI.activeBoss = null;
        zombieAI.deadCorpses = []; zombieAI.distractors = [];

        // Rastgele Kat Mutator'ı (8. kattan itibaren, boss katı değilse %30 şans — ilk katlar sade ve rahat)
        activeMutator = null;
        if (floorNum >= 8 && !result.isBossFloor && Math.random() < 0.30) {
            activeMutator = FLOOR_MUTATORS[Math.floor(Math.random() * FLOOR_MUTATORS.length)];
        }
        renderer.blackout = !!(activeMutator && activeMutator.id === 'blackout');
        if (mutatorHudEl) {
            if (activeMutator) {
                mutatorHudEl.textContent = `${activeMutator.icon} ${activeMutator.name}`;
                mutatorHudEl.classList.remove('hidden');
            } else {
                mutatorHudEl.classList.add('hidden');
            }
        }

        spawns.forEach(sp => {
            const zType = (activeMutator && activeMutator.id === 'runners' && Math.random() < 0.65)
                ? 'runner'
                : ZombieAI.pickType(floorNum);
            const z = zombieAI.spawnZombie(zType, sp.x, sp.y, diff);
            if (z && activeMutator) {
                if (activeMutator.id === 'runners') { z.health = Math.max(10, Math.round(z.health * 0.85)); z.maxHealth = z.health; }
                else if (activeMutator.id === 'turbo') { z.speed *= 1.2; }
            }
            if (z && difficultyMode === 'nightmare') {
                z.speed *= 1.15;
                z.damage = Math.round((z.damage || 10) * 1.45);
            }
        });
        if (achievements) {
            if (floorNum >= 25) achievements.unlock('floor_25', audioMgr);
            if (difficultyMode === 'nightmare' && floorNum >= 10) achievements.unlock('nightmare_survivor', audioMgr);
        }
        if (result.isBossFloor) { const br = result.rooms[Math.floor(result.rooms.length / 2)]; zombieAI.spawnBoss(floorNum, br.centerX * TILE + TILE / 2, br.centerY * TILE + TILE / 2, diff); }

        // Görevler
        objectives.generateObjective(floorNum, result.rooms);
        if (useDeterministicFloor && typeof clearSeededRandom === 'function') clearSeededRandom();
        activeGrenades = [];
        renderer.setEnvironment(map, { doors, gasPipes, electricPuddles, oilSlicks, terminals, crackedWalls, objectives, exitPos });
        if (result.isBossFloor) {
            if (typeof audioMgr.playBossSiren === 'function') audioMgr.playBossSiren();
            if (bossAlarmOverlayEl) {
                bossAlarmOverlayEl.classList.remove('hidden');
                if (_bossAlarmTimeout) clearTimeout(_bossAlarmTimeout);
                _bossAlarmTimeout = setTimeout(() => {
                    bossAlarmOverlayEl.classList.add('hidden');
                    _bossAlarmTimeout = null;
                }, 2600);
            }
            showMsg('🚨 UYARI: BOSS KATI — ÖLÜMCÜL TEHDİT!', 220);
        } else if (activeMutator) {
            showMsg(`${activeMutator.icon} ${activeMutator.name}: ${activeMutator.desc}`, 210);
        }
        if (objectives.type === 'keycard') {
            if (zombieAI.zombies.length > 0) {
                const kz = zombieAI.zombies[randInt(0, zombieAI.zombies.length - 1)];
                kz.isKeycardHolder = true; kz.skinColor = '#ccaa44'; // Altın renkli zombi
                objectives.assignKeycardZombie(kz.id);
            } else {
                const dropSp = spawnMgr.getRandomSpawn(player.x, player.y, 64) || { x: player.x, y: player.y };
                objectives.keycardDropped = true;
                objectives.keycardPos = { x: dropSp.x, y: dropSp.y };
                showMsg('🔑 ANAHTAR KART DÜŞTÜ!');
            }
        }
        if (objectives.active && objectives.type !== 'none') showMsg(`📋 GÖREV: ${OBJECTIVE_TYPES[objectives.type].desc}`);

        particlePool.releaseAll(); decalPool.releaseAll();
        floorNumEl.textContent = floorNum; zombiesLeftEl.textContent = zombieAI.zombies.length;
        floorClearedSoundPlayed = false;
        director.cooldownTimer = 0; director.hordeActive = false;
    }

    let damageFlashTimeout = null;
    function setupPlayer() {
        player = {
            x: 0, y: 0, angle: 0, pitch: 0, // pitch artık radyan (veya derece * çarpan)
            fov: Math.PI / 3, speed: 4.5, radius: 15, // 3.2 -> 4.5
            takeDamage: (dmg, srcX, srcY, cause) => {
                if (dashInvulnTimer > 0) return;
                const stats = skillSys.getStats(), effects = progression.getActiveEffects();
                let shieldMult = shieldTimer > 0 ? 0.5 : 1;
                const nmDmgMult = difficultyMode === 'nightmare' ? 1.45 : 1;
                const finalDmg = Math.max(0, dmg * nmDmgMult * stats.armorMult * (1 - effects.armorMult) * shieldMult);
                if (finalDmg <= 0) return;
                if (cause) lastDamageCause = cause;
                health = Math.max(0, health - finalDmg);
                flashDamage();
                if (damageIndicatorEl && Number.isFinite(srcX) && Number.isFinite(srcY)) {
                    const relAngle = Math.atan2(srcX - player.x, -(srcY - player.y)) - (player.angle || 0);
                    damageIndicatorEl.style.setProperty('--dmg-angle', `${relAngle.toFixed(3)}rad`);
                    damageIndicatorEl.classList.add('show');
                    if (_dmgIndTimeout) clearTimeout(_dmgIndTimeout);
                    _dmgIndTimeout = setTimeout(() => {
                        damageIndicatorEl.classList.remove('show');
                        _dmgIndTimeout = null;
                    }, 460);
                }
            }
        };
    }
    function triggerHitmarker(isHeadshot = false) {
        if (!hitmarkerEl) return;
        hitmarkerEl.classList.remove('headshot');
        if (isHeadshot) hitmarkerEl.classList.add('headshot');
        hitmarkerEl.classList.add('show');
        if (_hitmarkerTimeout) clearTimeout(_hitmarkerTimeout);
        _hitmarkerTimeout = setTimeout(() => {
            hitmarkerEl.classList.remove('show', 'headshot');
            _hitmarkerTimeout = null;
        }, isHeadshot ? 150 : 105);
    }

    function flashDamage() {
        damageOverlay.classList.add('flash');
        if (damageFlashTimeout) clearTimeout(damageFlashTimeout);
        damageFlashTimeout = setTimeout(() => {
            damageOverlay.classList.remove('flash');
            damageFlashTimeout = null;
        }, 300);
    }

    // ===== ATEŞ + YAKINDÖVÜŞ =====
    function handleShooting() {
        gunFiredThisFrame = false;
        if (!mouseDown || !gameActive || gamePaused || noteReading || craftOpen || inventoryOpen || hackingTerminal) return;
        const w = weaponSys.current;

        // Yakın dövüş silahı
        if (w.isMelee) {
            if (!lastShotThisClick && weaponSys.tryMeleeAttack()) {
                lastShotThisClick = true;
                gunFiredThisFrame = false;
                renderer.screenShake = weaponSys.recoil * 1.5; // Geri tepme/Sarsıntı hissiyatı artırıldı
                audioMgr.playPush(); // levye sesi olarak push sesini kullan
                const stats = skillSys.getStats();
                let hitAny = false;
                
                // 3D Uyumlu Bakış Yönü (Melee için) - Yön düzeltildi
                const fwdX = Math.sin(player.angle);
                const fwdY = -Math.cos(player.angle);

                for (const z of zombieAI.zombies) {
                    const dx = z.x - player.x, dy = z.y - player.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    
                    if (dist > 0 && dist < w.meleeRange) {
                        // Vektörel Dot Product ile Görüş Açısı (FOV) kontrolü
                        const dirX = dx / dist;
                        const dirY = dy / dist;
                        const dotProd = fwdX * dirX + fwdY * dirY;
                        
                        // w.meleeArc normalde radyan cinsindendi (~0.7).
                        // dot = cos(theta). 0.7 radyan ~ 40 derece -> cos(40) ≈ 0.76
                        // Yani dot > 0.76 ise zombi önümüzdeki koninin içindedir.
                        const fovThreshold = Math.cos(w.meleeArc || 0.7);

                        if (dotProd > fovThreshold) {
                            const effects = progression.getActiveEffects();
                            let dmg = Math.round((w.damage + effects.meleeDmgBonus) * stats.damageMult);
                            if (Math.random() < stats.critChance) dmg *= 2;
                            zombieAI.damageZombie(z, dmg);
                            triggerHitmarker(false);
                            audioMgr.playHitmarker();
                            // İtme efekti
                            moveZombieKnockback(z, dirX * 25, dirY * 25);
                            for (let i = 0; i < 3; i++) particlePool.acquire(z.x, z.y, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 20, '#8B0000', Math.random() * 3 + 1);
                            hitAny = true;
                        }
                    }
                }
                // Varil / boru yakınsa patlat
                for (const b of barrels) { if (!b.exploded && distBetween(player.x, player.y, b.x, b.y) < w.meleeRange) explodeBarrel(b); }
                for (const g of gasPipes) { if (!g.exploded && distBetween(player.x, player.y, g.x, g.y) < w.meleeRange) explodeGasPipe(g); }
                // Çatlak duvar kırma (yakın dövüş)
                const meleeRange = (w.meleeRange || 60) + 24;
                const meleeHit = renderer.castRay(map, player.x, player.y, player.angle, meleeRange);
                const rayTx = (meleeHit && meleeHit.tx !== undefined && meleeHit.tx >= 0) ? meleeHit.tx : Math.floor((player.x + fwdX * (meleeHit ? meleeHit.dist : 0)) / TILE);
                const rayTy = (meleeHit && meleeHit.ty !== undefined && meleeHit.ty >= 0) ? meleeHit.ty : Math.floor((player.y + fwdY * (meleeHit ? meleeHit.dist : 0)) / TILE);
                const meleeArcCos = Math.cos(w.meleeArc || 0.8);
                for (const cw of crackedWalls) {
                    if (cw.destroyed) continue;
                    const hitByRay = meleeHit && meleeHit.wallType === 6 && rayTx === cw.tx && rayTy === cw.ty;
                    const cdx = cw.x - player.x, cdy = cw.y - player.y;
                    const cDist = Math.sqrt(cdx * cdx + cdy * cdy);
                    const cDot = cDist > 0.001 ? (fwdX * (cdx / cDist) + fwdY * (cdy / cDist)) : 1;
                    if (hitByRay || (cDist <= (w.meleeRange || 60) + TILE * 0.5 && cDot > meleeArcCos)) {
                        cw.destroyed = true;
                        map[cw.ty][cw.tx] = 0;
                        if (typeof renderer.refreshWalls === 'function') renderer.refreshWalls(map);
                        renderer.screenShake = 8;
                        showMsg('🧱 Çatlak duvar kırıldı! Gizli alan açıldı!');
                        pathfinder.buildNavGrid(map);
                    }
                }
            }
            return;
        }

        // Ateşli silah
        if (w.auto || !lastShotThisClick) {
            if (!weaponSys.isReloading && w.ammo <= 0 && w.reserveAmmo <= 0) {
                audioMgr.playEmptyClick();
                lastShotThisClick = true;
                return;
            }
            if (weaponSys.tryFire()) {
                runShotsFired++;
                gunFiredThisFrame = true; audioMgr.playGunshot(weaponSys.currentIndex);
                renderer.screenShake = weaponSys.recoil * 1.3; if (!w.auto) lastShotThisClick = true;
                const stats = skillSys.getStats();
                const adsSpreadMult = (rightMouseDown && !weaponSys.isReloading) ? 0.45 : 1.0;
                const effectiveSpread = weaponSys.getEffectiveSpread(w) * adsSpreadMult;

                // Havuzlanmış kovan fırlatma (alev makinesi hariç, 0 ekstra draw call)
                if (!w.isFlame) {
                    const ejRightX = Math.cos(player.angle), ejRightZ = Math.sin(player.angle);
                    particlePool.acquire(
                        player.x + ejRightX * 8,
                        player.y + ejRightZ * 8,
                        ejRightX * (1.8 + Math.random()) - Math.sin(player.angle) * 0.6,
                        ejRightZ * (1.8 + Math.random()) + Math.cos(player.angle) * 0.6,
                        18, '#e6c24c', 1.4
                    );
                }

                let anyHeadshot = false, anyHit = false;
                for (let p = 0; p < w.pellets; p++) {
                    const ra = player.angle + (Math.random() - 0.5) * effectiveSpread;
                    const rDirX = Math.sin(ra);
                    const rDirY = -Math.cos(ra);
                    const hit = renderer.castRay(map, player.x, player.y, ra, w.range || 1000);

                    // Alev Makinesi: yakın mesafe alev konisi partikülleri
                    if (w.isFlame) {
                        for (let f = 0; f < 3; f++) {
                            const fSpd = 4.2 + Math.random() * 3.8;
                            particlePool.acquire(
                                player.x + rDirX * 14,
                                player.y + rDirY * 14,
                                rDirX * fSpd + (Math.random() - 0.5) * 1.6,
                                rDirY * fSpd + (Math.random() - 0.5) * 1.6,
                                18 + Math.floor(Math.random() * 10),
                                f === 0 ? '#ffee44' : (f === 1 ? '#ff6600' : '#cc2200'),
                                3.2 + Math.random() * 2
                            );
                        }
                    }

                    let closestDist = hit.dist, hitZ = null, hitBarrel = null, hitPipe = null;
                    const piercedZombies = [];
                    for (const z of zombieAI.zombies) {
                        const dx = z.x - player.x, dy = z.y - player.y, dot = dx * rDirX + dy * rDirY;
                        if (dot > 0 && dot < hit.dist && Math.abs(dx * rDirY - dy * rDirX) < z.radius + (w.isFlame ? 14 : 5)) {
                            if (w.piercing) {
                                piercedZombies.push({ z, dist: dot });
                            } else if (dot < closestDist) {
                                closestDist = dot; hitZ = z;
                            }
                        }
                    }
                    for (const b of barrels) { if (b.exploded) continue; const dx = b.x - player.x, dy = b.y - player.y, dot = dx * rDirX + dy * rDirY; if (dot > 0 && dot < closestDist && Math.abs(dx * rDirY - dy * rDirX) < b.radius + 5) { closestDist = dot; hitBarrel = b; hitZ = null; } }
                    for (const g of gasPipes) { if (g.exploded) continue; const dx = g.x - player.x, dy = g.y - player.y, dot = dx * rDirX + dy * rDirY; if (dot > 0 && dot < closestDist && Math.abs(dx * rDirY - dy * rDirX) < 15) { closestDist = dot; hitPipe = g; hitBarrel = null; hitZ = null; } }

                    // 3D Visual Bullet Tracer (alev makinesi partikül kullandığı için tracer çizmez)
                    const hitX = player.x + rDirX * closestDist;
                    const hitY = player.y + rDirY * closestDist;
                    if (!w.isFlame) {
                        const rightX = Math.cos(player.angle);
                        const rightZ = Math.sin(player.angle);
                        const tracerStartX = player.x + rightX * 4 + rDirX * 8;
                        const tracerStartZ = player.y + rightZ * 4 + rDirY * 8;
                        const tracerEndY = Math.max(4, Math.min(60, 28 + Math.sin(player.pitch || 0) * Math.min(closestDist, 280)));
                        const tracerColor = w.piercing ? 0x66eeff :
                                            ((elementalAmmo && elementalAmmo.type === 'fire') ? 0xff4400 :
                                            (elementalAmmo && elementalAmmo.type === 'shock') ? 0x00ffff : 0xffff00);
                        renderer.drawTracer(tracerStartX, 28, tracerStartZ, hitX, hitY, tracerColor, tracerEndY);
                    }

                    const applyBulletHitToZombie = (targetZ, targetDist) => {
                        const zScale = (targetZ.drawScale || 1) * (targetZ.type === 'brute' ? 1.28 : 1) * (targetZ.isBoss ? 1.65 : 1);
                        const bulletY = 32 + Math.sin(player.pitch || 0) * targetDist;
                        const headMin = targetZ.type === 'crawler' ? 6 * zScale : 28.5 * zScale;
                        const headMax = targetZ.type === 'crawler' ? 16 * zScale : 41.5 * zScale;
                        const isHeadshot = !w.isFlame && bulletY >= headMin && bulletY <= headMax;

                        const baseGunDmg = typeof weaponSys.getEffectiveDamage === 'function' ? weaponSys.getEffectiveDamage(w) : w.damage;
                        let dmg = Math.round(baseGunDmg * stats.damageMult);
                        if (isHeadshot) {
                            dmg = Math.round(dmg * 2);
                            if (achievements) achievements.recordHeadshot(audioMgr);
                        }
                        if (Math.random() < stats.critChance) dmg *= 2;
                        zombieAI.damageZombie(targetZ, dmg);
                        anyHit = true;
                        runHits++;
                        if (isHeadshot) { anyHeadshot = true; runHeadshots++; }

                        if (w.isFlame) {
                            targetZ._burnTimer = Math.min(180, (targetZ._burnTimer || 0) + 90);
                        } else if (elementalAmmo && elementalAmmo.shotsLeft > 0) {
                            if (elementalAmmo.type === 'fire') { targetZ._burnTimer = (targetZ._burnTimer || 0) + 60; }
                            else if (elementalAmmo.type === 'shock') { targetZ._stunTimer = (targetZ._stunTimer || 0) + 60; }
                            elementalAmmo.shotsLeft--;
                            if (elementalAmmo.shotsLeft <= 0) { elementalAmmo = null; showMsg('✨ Elemental mermi bitti.'); }
                        }
                        const bloodCount = isHeadshot ? 6 : (w.isFlame ? 2 : 4);
                        for (let i = 0; i < bloodCount; i++) particlePool.acquire(targetZ.x, targetZ.y, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 25, isHeadshot ? '#cc0000' : '#8B0000', Math.random() * 3 + 1);
                        decalPool.acquire(targetZ.x, targetZ.y, Math.random() * 6 + 3);
                    };

                    if (hitPipe) explodeGasPipe(hitPipe);
                    else if (hitBarrel) explodeBarrel(hitBarrel);
                    else if (w.piercing && piercedZombies.length > 0) {
                        if (piercedZombies.length >= 2 && achievements) achievements.unlock('sniper_collat', audioMgr);
                        for (const pz of piercedZombies) applyBulletHitToZombie(pz.z, pz.dist);
                    } else if (hitZ) {
                        applyBulletHitToZombie(hitZ, closestDist);
                    } else if (!w.isFlame) {
                        // Duvar sekme kıvılcımları (mevcut particlePool)
                        for (let s = 0; s < 2; s++) {
                            particlePool.acquire(
                                hitX - rDirX * 3,
                                hitY - rDirY * 3,
                                -rDirX * (1.2 + Math.random() * 2) + (Math.random() - 0.5) * 2.5,
                                -rDirY * (1.2 + Math.random() * 2) + (Math.random() - 0.5) * 2.5,
                                12, s === 0 ? '#ffee66' : '#ff8822', 1.5
                            );
                        }
                    }
                    // Çatlak duvar kırma: mermi duvar tip 6'ya çarparsa
                    if (!hitZ && !hitBarrel && !hitPipe && hit.wallType === 6) {
                        const hitTx = (hit.tx !== undefined && hit.tx >= 0) ? hit.tx : Math.floor((player.x + rDirX * hit.dist) / TILE);
                        const hitTy = (hit.ty !== undefined && hit.ty >= 0) ? hit.ty : Math.floor((player.y + rDirY * hit.dist) / TILE);
                        for (const cw of crackedWalls) {
                            if (!cw.destroyed && cw.tx === hitTx && cw.ty === hitTy) {
                                cw.destroyed = true;
                                map[cw.ty][cw.tx] = 0;
                                if (typeof renderer.refreshWalls === 'function') renderer.refreshWalls(map);
                                renderer.screenShake = 8;
                                showMsg('🧱 Çatlak duvar kırıldı! Gizli alan açıldı!');
                                pathfinder.buildNavGrid(map);
                                break;
                            }
                        }
                    }
                }
                if (anyHeadshot) {
                    triggerHitmarker(true);
                    audioMgr.playHeadshot();
                } else if (anyHit) {
                    triggerHitmarker(false);
                    audioMgr.playHitmarker();
                }
                updateWeaponHUD();
            }
        }
    }

    // ===== HAREKET =====
    function updatePlayer() {
        if (gamePaused || noteReading || craftOpen || inventoryOpen) return;
        let moving = false;
        
        // 3D Kameraya (Renderer Y ekseninde -angle kullandığı için) uyumlu 2D vektörleri hesaplıyoruz.
        const yaw = player.angle; // Yaw açısı Renderer.js'de camera.rotation.y = yaw olarak atanacak
        const cos = Math.cos(yaw), sin = Math.sin(yaw);
        let dx = 0, dy = 0;
        
        // W: İleri, S: Geri, A: Sola Strafe, D: Sağa Strafe (YENİ 3D UYUMSAL VEKTÖRLER)
        let strafeDir = 0;
        if (keys['KeyW'] || keys['ArrowUp']) { dx += sin; dy -= cos; moving = true; }
        if (keys['KeyS'] || keys['ArrowDown']) { dx -= sin; dy += cos; moving = true; }
        if (keys['KeyA'] || keys['ArrowLeft']) { dx -= cos; dy -= sin; moving = true; strafeDir -= 1; }
        if (keys['KeyD'] || keys['ArrowRight']) { dx += cos; dy += sin; moving = true; strafeDir += 1; }
        player.strafeRoll = -strafeDir * 0.026;

        let speedMod = 1;
        const px = player.x, py = player.y;
        for (const o of oilSlicks) { if (distBetweenSq(px, py, o.x, o.y) < o.radius * o.radius) { speedMod = o.slowFactor; break; } }
        // Adrenalin + yüksek kombo + turbo mutator hız bonusu + hava durumu etkisi
        const adrenBoost = adrenalineTimer > 0 ? 1.7 : (comboCount >= 5 ? 1.12 : 1);
        const mutatorSpeed = (activeMutator && activeMutator.id === 'turbo') ? 1.25 : 1;
        const weatherMod = renderer.weather === 'foggy' ? 0.9 : 1;
        const aimSlow = (rightMouseDown && !weaponSys.current.isMelee && !weaponSys.isReloading) ? 0.72 : 1;
        const speed = player.speed * speedMod * adrenBoost * mutatorSpeed * weatherMod * aimSlow, len = Math.sqrt(dx * dx + dy * dy);
        if (dashTimer > 0) {
            dx = dashVX; dy = dashVY;
            dashTimer--;
        } else if (len > 0) {
            dx = (dx / len) * speed; dy = (dy / len) * speed;
        }
        if (dashCooldown > 0) dashCooldown--;
        if (dashInvulnTimer > 0) dashInvulnTimer--;
        const m = player.radius, nX = player.x + dx, nY = player.y + dy;
        if (dx !== 0) {
            const tEdgeX = Math.floor((nX + (dx > 0 ? m : -m)) / TILE);
            const tY1 = Math.floor((player.y - m) / TILE);
            const tY2 = Math.floor((player.y + m) / TILE);
            if (canPassTile(tY1, tEdgeX) && canPassTile(tY2, tEdgeX)) player.x = nX;
        }
        if (dy !== 0) {
            const tEdgeY = Math.floor((nY + (dy > 0 ? m : -m)) / TILE);
            const tX1 = Math.floor((player.x - m) / TILE);
            const tX2 = Math.floor((player.x + m) / TILE);
            if (canPassTile(tEdgeY, tX1) && canPassTile(tEdgeY, tX2)) player.y = nY;
        }
        if (moving) {
            bobPhase += 0.18;
            _footstepAccum += 0.18;
            if (_footstepAccum >= 2.8) {
                _footstepAccum = 0;
                audioMgr.playFootstep();
            }
        } else {
            bobPhase *= 0.8;
            _footstepAccum = 0;
        }
        // Adrenalin aktifken stamina tükenmez
        stamina = Math.min(maxStamina, stamina + (adrenalineTimer > 0 ? maxStamina : staminaRegen));
        if (pushCooldown > 0) pushCooldown--;
        // Özel eşya sayaçları
        if (nightVisionTimer > 0) nightVisionTimer--;
        if (adrenalineTimer > 0) adrenalineTimer--;
        if (shieldTimer > 0) shieldTimer--;
        for (const ep of electricPuddles) { if (ep.active && distBetweenSq(player.x, player.y, ep.x, ep.y) < ep.radius * ep.radius) { player.takeDamage(ep.damage * 0.5, ep.x, ep.y, 'Elektrik Birikintisi'); } }
    }

    // NPC takip AI
    function updateNPCs() {
        for (const npc of npcs) {
            if (!npc.following || npc.rescued) continue;
            const dx = player.x - npc.x, dy = player.y - npc.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > 60) {
                const spd = 2.5;
                const vx = (dx / dist) * spd;
                const vy = (dy / dist) * spd;
                const m = 12;
                const nX = npc.x + vx, nY = npc.y + vy;
                if (vx !== 0) {
                    const tEdgeX = Math.floor((nX + (vx > 0 ? m : -m)) / TILE);
                    if (canPassTile(Math.floor((npc.y - m) / TILE), tEdgeX) && canPassTile(Math.floor((npc.y + m) / TILE), tEdgeX)) {
                        npc.x = nX;
                    }
                }
                if (vy !== 0) {
                    const tEdgeY = Math.floor((nY + (vy > 0 ? m : -m)) / TILE);
                    if (canPassTile(tEdgeY, Math.floor((npc.x - m) / TILE)) && canPassTile(tEdgeY, Math.floor((npc.x + m) / TILE))) {
                        npc.y = nY;
                    }
                }
            }
            // NPC zombi tarafından saldırıya uğrayabilir
            for (const z of zombieAI.zombies) {
                if (distBetweenSq(z.x, z.y, npc.x, npc.y) < 900) { npc.health -= 0.3; if (npc.health <= 0) { npc.following = false; npc.rescued = true; showMsg(`💀 ${npc.name} öldü!`); } }
            }
        }
    }

    function applyOilToZombies() { for (const z of zombieAI.zombies) { z._oilSlowed = false; for (const o of oilSlicks) { if (distBetweenSq(z.x, z.y, o.x, o.y) < o.radius * o.radius) { z._oilSlowed = true; break; } } } }
    function updateElectricPuddles() { for (const ep of electricPuddles) { if (!ep.active) continue; for (const z of zombieAI.zombies) { if (distBetweenSq(z.x, z.y, ep.x, ep.y) < ep.radius * ep.radius) zombieAI.damageZombie(z, ep.damage * 0.3); } } }
    function checkTraps() { for (const b of barrels) { if (b.isTrap && !b.exploded) { for (const z of zombieAI.zombies) { if (distBetweenSq(z.x, z.y, b.x, b.y) < 900) { explodeBarrel(b); break; } } } } }

    // ===== TARET OTO-ATEŞ =====
    function updateTurrets() {
        for (const tr of turrets) {
            if (!tr.active || tr.ammo <= 0) continue;
            if (tr.cooldown > 0) { tr.cooldown--; continue; }
            // En yakın görünür zombiyi bul (duvar arkası hariç)
            let nearest = null, nearDistSq = tr.range * tr.range;
            for (const z of zombieAI.zombies) {
                const dSq = distBetweenSq(tr.x, tr.y, z.x, z.y);
                if (dSq < nearDistSq && hasLineOfSight(tr.x, tr.y, z.x, z.y)) { nearDistSq = dSq; nearest = z; }
            }
            if (nearest) {
                tr.angle = Math.atan2(nearest.y - tr.y, nearest.x - tr.x);
                zombieAI.damageZombie(nearest, tr.damage);
                tr.ammo--;
                tr.cooldown = tr.fireRate;
                // Mermi izi partikülü
                particlePool.acquire(
                    nearest.x, nearest.y,
                    (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2,
                    15, '#ffaa00', 2
                );
                if (tr.ammo <= 0) tr.active = false;
            }
        }
    }

    function checkProximity() {
        nearChest = null; nearDoor = null; nearNPC = null; nearGenerator = false;
        nearTerminal = null; nearTurret = null;
        const px = player.x, py = player.y;
        const t12sq = (TILE * 1.2) * (TILE * 1.2);
        const t15sq = (TILE * 1.5) * (TILE * 1.5);
        const t20sq = (TILE * 2) * (TILE * 2);

        for (const c of chests) { if (!c.opened && distBetweenSq(px, py, c.x, c.y) < t12sq) { nearChest = c; break; } }
        for (const d of doors) { if (!d.destroyed && distBetweenSq(px, py, d.x, d.y) < t12sq) { nearDoor = d; break; } }
        for (const n of npcs) { if (!n.rescued && !n.following && distBetweenSq(px, py, n.x, n.y) < t15sq) { nearNPC = n; break; } }
        for (const t of terminals) { if (!t.hacked && distBetweenSq(px, py, t.x, t.y) < t20sq) { nearTerminal = t; break; } }
        for (const tr of turrets) { if (!tr.active && distBetweenSq(px, py, tr.x, tr.y) < t15sq) { nearTurret = tr; break; } }
        if (objectives.type === 'generator') { for (const gp of objectives.objectivePoints) { if (!gp.activated && distBetweenSq(px, py, gp.x, gp.y) < t12sq) { nearGenerator = true; break; } } }
        
        // Keycard toplama (pickupKeycard içinde mesafe kontrolü vardır)
        if (objectives.type === 'keycard' && objectives.keycardDropped) { const kr = objectives.pickupKeycard(px, py); if (kr) showMsg(kr.message); }
        
        interactPrompt.classList.toggle('hidden', !nearChest && !nearDoor && !nearNPC && !nearGenerator && !nearTerminal && !nearTurret);
        const promptMode = (nearChest && nearChest.isCursed && !nearChest.opened) ? 'cursed' : 'normal';
        if (_lastInteractMode !== promptMode) {
            _lastInteractMode = promptMode;
            interactPrompt.innerHTML = promptMode === 'cursed'
                ? '<kbd>E</kbd> ☠️ Lanetli Sandık (Ödül + Pusu!)'
                : '<kbd>E</kbd> Etkileşim';
        }
        nearExit = floorMgr.isNearExit(px, py);
        exitPrompt.classList.toggle('hidden', !nearExit || !canExitFloor());
        nearbyZombieCount = 0;
        for (const z of zombieAI.zombies) { if (distBetweenSq(px, py, z.x, z.y) < 40000) nearbyZombieCount++; }
        pushHint.classList.toggle('hidden', nearbyZombieCount === 0 || stamina < 25);
    }

    function updateHUD() {
        health = Math.max(0, Math.min(maxHealth, health));
        const rndHealth = Math.ceil(health);
        if (_hudCache.health !== rndHealth) {
            healthBar.style.width = `${(rndHealth / maxHealth) * 100}%`;
            healthText.innerText = rndHealth;
            healthBar.style.backgroundColor = rndHealth <= maxHealth * 0.25 ? '#ff3333' : '#00ff66';
            _hudCache.health = rndHealth;
        }

        const rndStamina = Math.ceil(stamina);
        if (_hudCache.stamina !== rndStamina) {
            staminaBar.style.width = `${(rndStamina / maxStamina) * 100}%`;
            _hudCache.stamina = rndStamina;
        }

        const w = weaponSys.current;
        const isMelee = w.isMelee || w.ammo === Infinity;
        const curC = isMelee ? '∞' : w.ammo;
        const resC = isMelee ? '' : w.reserveAmmo;
        if (_hudCache.ammoC !== curC) { ammoCurrentEl.innerText = curC; _hudCache.ammoC = curC; }
        if (_hudCache.ammoR !== resC) { ammoReserveEl.innerText = resC; _hudCache.ammoR = resC; }
        if (_hudCache.isMelee !== isMelee) {
            if (ammoSepEl) {
                ammoSepEl.classList.toggle('hidden', isMelee);
                ammoSepEl.style.display = isMelee ? 'none' : '';
            }
            _hudCache.isMelee = isMelee;
        }

        if (_hudCache.score !== score) { scoreText.innerText = score; _hudCache.score = score; }
        
        const isRel = weaponSys.isReloading;
        if (_hudCache.reload !== isRel) {
             reloadIndicator.classList.toggle('hidden', !isRel);
             _hudCache.reload = isRel;
        }

        const zl = zombieAI.zombies.length;
        if (_hudCache.zLeft !== zl) { zombiesLeftEl.textContent = zl; _hudCache.zLeft = zl; }

        // Kat temizlendi (normal veya tamamlanmış görev, dirilmeyi bekleyen ceset yoksa)
        const allDead = zl === 0 && zombieAI.deadCorpses.length === 0;
        if (allDead && !floorMgr.floorCleared && objectives.type === 'none') {
            floorMgr.markCleared();
            if (!floorClearedSoundPlayed) { audioMgr.playFloorClear(); floorClearedSoundPlayed = true; }
        }
        // Görev tipine göre temizleme
        if (objectives.completed && !floorMgr.floorCleared && allDead) { floorMgr.markCleared(); if (!floorClearedSoundPlayed) { audioMgr.playFloorClear(); floorClearedSoundPlayed = true; } }
        if (lootPopupTimer > 0) { lootPopupTimer--; if (lootPopupTimer <= 0) lootPopup.classList.add('hidden'); }
        
        // Görev HUD
        const hTx = objectives.getHUDText();
        if (_hudCache.obj !== hTx) {
            const objEl = document.getElementById('objective-hud');
            if (objEl) objEl.textContent = hTx;
            _hudCache.obj = hTx;
        }

        // Biome bilgisi
        const bNm = (BIOMES[floorMgr.biome] || {}).name || '';
        if (_hudCache.biome !== bNm) {
            const biomeEl = document.getElementById('biome-name');
            if (biomeEl) biomeEl.textContent = bNm;
            _hudCache.biome = bNm;
        }
    }

    // ===== ANA DÖNGÜ =====
    function gameLoop() {
        if (!gameActive || gamePaused || noteReading || craftOpen || inventoryOpen) {
            animFrameId = null;
            return;
        }
        cancelGameLoop();
        animFrameId = requestAnimationFrame(gameLoop);
        updatePlayer(); handleShooting(); updateGrenades(); applyOilToZombies();
        updateElectricPuddles(); checkTraps(); updateNPCs();
        updateTurrets();

        const fireInfo = gunFiredThisFrame ? { silenced: weaponSys.isSilenced() } : false;
        zombieAI.update(player, map, fireInfo, audioMgr, pathfinder, doors);
        if (zombieAI._pendingBossEnrage) {
            const eb = zombieAI._pendingBossEnrage;
            zombieAI._pendingBossEnrage = null;
            renderer.screenShake = 12;
            audioMgr.playZombieMoan3D(eb.x, eb.y);
            showMsg('☠️ BOSS ÖFKELENDİ — FAZ 2!', 200);
        }
        weaponSys.update(); checkProximity();
        particlePool.update(p => { p.x += p.dx; p.y += p.dy; p.life--; p.dx *= 0.96; p.dy *= 0.96; return p.life > 0; });

        const deadRes = zombieAI.removeDeadZombies(audioMgr);
        const removedZombies = Array.isArray(deadRes) ? deadRes : (deadRes && Array.isArray(deadRes.removed) ? deadRes.removed : []);
        const killPoints = Array.isArray(deadRes) ? deadRes.reduce((s, z) => s + (z.points || 0), 0) : (deadRes ? (deadRes.points || 0) : 0);
        const killCount = Array.isArray(deadRes) ? deadRes.length : (deadRes ? (deadRes.kills || 0) : 0);
        const killDNA = Array.isArray(deadRes)
            ? deadRes.reduce((s, z) => s + (z.dna !== undefined ? z.dna : (z.isBoss ? 5 : (z.specialType ? 2 : 1))), 0)
            : (deadRes ? (deadRes.dna || 0) : 0);

        if (killCount > 0) {
            if (typeof renderer.addDyingZombie === 'function') {
                for (const kz of removedZombies) renderer.addDyingZombie(kz, player.x, player.y);
            }
            comboCount += killCount;
            if (comboCount > runMaxCombo) runMaxCombo = comboCount;
            comboTimer = 240; // ~4 sn seri penceresi
            const comboMult = comboCount >= 10 ? 5 : (comboCount >= 5 ? 3 : (comboCount >= 2 ? 2 : 1));
            const nmRewardMult = difficultyMode === 'nightmare' ? 2 : 1;
            const dnaMult = ((activeMutator && activeMutator.dnaMult) ? activeMutator.dnaMult : 1) * nmRewardMult;
            const gainedDNA = Math.max(1, Math.round(killDNA * dnaMult));
            score += killPoints * comboMult * nmRewardMult; kills += killCount;
            totalDNA += gainedDNA; progression.addDNA(gainedDNA);
            if (achievements) {
                achievements.unlock('first_blood', audioMgr);
                if (comboCount >= 10) achievements.unlock('combo_master', audioMgr);
                if (removedZombies.some(z => z.isBoss)) achievements.unlock('boss_slayer', audioMgr);
            }
            if (objectives.type === 'keycard' && !objectives.completed && !objectives.keycardDropped) {
                for (const kz of removedZombies) {
                    const kcRes = objectives.onZombieDeath(kz.id, kz.x, kz.y);
                    if (kcRes) {
                        showMsg(kcRes.message || '🔑 ANAHTAR KART DÜŞTÜ!');
                        break;
                    }
                }
            }
        }
        if (comboTimer > 0) {
            comboTimer--;
            if (comboTimer <= 0) comboCount = 0;
        }
        if (comboHudEl) {
            const comboMult = comboCount >= 10 ? 5 : (comboCount >= 5 ? 3 : (comboCount >= 2 ? 2 : 1));
            const key = comboCount >= 2 ? `${comboCount}:${comboMult}` : '';
            if (_lastComboKey !== key) {
                _lastComboKey = key;
                if (key) {
                    comboHudEl.textContent = `🔥 x${comboMult} KOMBO (${comboCount})`;
                    comboHudEl.classList.remove('hidden');
                    comboHudEl.classList.toggle('combo-hot', comboMult >= 3);
                } else {
                    comboHudEl.classList.add('hidden');
                    comboHudEl.classList.remove('combo-hot');
                }
            }
        }
        // Keycard ölüm kontrolü (güvenlik yedeği: keycard zombi başka şekilde kaybolduysa)
        if (objectives.type === 'keycard' && !objectives.completed && !objectives.keycardDropped) {
            const kcExists = zombieAI.zombies.some(z => z.id === objectives.keycardZombieId || z.isKeycardHolder);
            if (!kcExists && objectives.keycardZombieId >= 0) {
                const dropPos = findValidForwardPos(player.x, player.y, player.angle, 50);
                objectives.keycardDropped = true;
                objectives.keycardPos = dropPos;
                showMsg('🔑 ANAHTAR KART DÜŞTÜ!');
            }
        }

        // Director AI
        const dirResult = director.update(player, health, maxHealth, stamina, weaponSys.current.ammo, weaponSys.current.reserveAmmo, nearbyZombieCount, zombieAI.zombies.length, floorMgr.currentFloor);
        if (dirResult && dirResult.type === 'horde') {
            showMsg(dirResult.message);
            const diff = floorMgr.getDifficulty();
            for (let i = 0; i < dirResult.count; i++) {
                let spawnPos = null;
                if (map && map[0]) {
                    const mW = map[0].length, mH = map.length;
                    for (let attempt = 0; attempt < 15; attempt++) {
                        const angle = Math.random() * Math.PI * 2;
                        const dist = 300 + Math.random() * 200;
                        const sx = player.x + Math.cos(angle) * dist;
                        const sy = player.y + Math.sin(angle) * dist;
                        const tx = Math.floor(sx / TILE), ty = Math.floor(sy / TILE);
                        if (tx >= 1 && tx < mW - 1 && ty >= 1 && ty < mH - 1 && map[ty][tx] === 0) {
                            const inReachable = !spawnMgr.spawnPoints.length || spawnMgr.spawnPoints.some(sp => sp.tileX === tx && sp.tileY === ty);
                            if (inReachable) {
                                spawnPos = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
                                break;
                            }
                        }
                    }
                    if (!spawnPos) {
                        const sp = spawnMgr.getRandomSpawn(player.x, player.y, 200);
                        if (sp) {
                            const tx = Math.floor(sp.x / TILE), ty = Math.floor(sp.y / TILE);
                            if (tx >= 0 && tx < mW && ty >= 0 && ty < mH && map[ty][tx] === 0) spawnPos = sp;
                        }
                    }
                }
                if (spawnPos) zombieAI.spawnZombie(ZombieAI.pickType(floorMgr.currentFloor), spawnPos.x, spawnPos.y, diff);
            }
            if (hordeTimeoutId) clearTimeout(hordeTimeoutId);
            hordeTimeoutId = setTimeout(() => { hordeTimeoutId = null; director.endHorde(); }, 10000);
        }

        // Görev güncelle
        const objResult = objectives.update();
        if (objResult) showMsg(objResult.message);

        audioMgr.updateListener(player.x, player.y, player.angle);
        audioMgr.updateAdaptiveMusic(health / maxHealth, nearbyZombieCount, zombieAI.zombies.length);

        const extraEntities = {
            map,
            exitPos,
            doors,
            gasPipes,
            electricPuddles,
            oilSlicks,
            toxicClouds: zombieAI.toxicClouds,
            acidProjectiles: zombieAI.acidProjectiles,
            npcs,
            terminals,
            turrets,
            objectivePoints: objectives.objectivePoints,
            keycardPos: objectives.keycardDropped ? objectives.keycardPos : null,
            distractors: zombieAI.distractors,
            particles: particlePool.active,
            decals: decalPool.active,
            grenades: activeGrenades
        };
        // Silah, ADS/Dürbün ve lazeri render3D'den ÖNCE güncelle (1 karelik gecikmeyi önler)
        const isAimingNow = rightMouseDown && !weaponSys.current.isMelee && !weaponSys.isReloading;
        const isSniperNow = weaponSys.currentIndex === 4;
        const showScope = isAimingNow && isSniperNow;
        if (sniperScopeEl) sniperScopeEl.classList.toggle('hidden', !showScope);
        if (crosshairEl) crosshairEl.classList.toggle('hidden', showScope);
        renderer.renderWeapon(weaponSys, bobPhase, isAimingNow);
        if (weaponSys.hasAttachment(weaponSys.currentIndex, 'laser')) {
            renderer.renderLaser(player, weaponSys.current);
        } else {
            renderer.renderLaser(player, weaponSys.current, null);
        }
        renderer.render3D(player, weaponSys, zombieAI.zombies, chests, barrels, extraEntities);
        renderer.renderBossHealthBar(zombieAI.activeBoss);
        // Görsel efektler: gece görüş, adrenalin, kalkan, düşük can, ADS zoom, dash FOV
        renderer.renderPostProcess(health, maxHealth, nightVisionTimer > 0, adrenalineTimer > 0, shieldTimer > 0, elementalAmmo, isAimingNow, isSniperNow, dashTimer > 0);
        renderer.renderMinimap(map, player, {
            zombies: zombieAI.zombies,
            chests,
            doors,
            terminals,
            objectives,
            npcs,
            turrets,
            oilSlicks,
            electricPuddles,
            exitPos
        });
        updateHUD();

        // Hafif FPS sayacı & Speedrun kronometresi (sadece aktif oynanışta ilerler)
        const nowTs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        if (_lastTimerTick > 0) {
            const dt = nowTs - _lastTimerTick;
            if (dt > 0 && dt < 500) runElapsedMs += dt;
        }
        _lastTimerTick = nowTs;
        if (runTimerEl) {
            const tStr = LeaderboardManager.formatDuration(runElapsedMs);
            if (_lastTimerStr !== tStr) {
                runTimerEl.textContent = `⏱️ ${tStr}`;
                _lastTimerStr = tStr;
            }
        }

        _fpsFrames++;
        if (nowTs - _fpsLastTime >= 500) {
            const fps = Math.round((_fpsFrames * 1000) / (nowTs - _fpsLastTime));
            _fpsFrames = 0;
            _fpsLastTime = nowTs;
            if (fpsCounterEl && settingsMgr.settings.showFps) {
                fpsCounterEl.textContent = `${fps} FPS`;
                fpsCounterEl.style.color = fps >= 50 ? '#00ff88' : (fps >= 30 ? '#ffd740' : '#ff4444');
            }
        }
        if (health <= 0) endGame();
    }

    // DNA UI
    function renderDNAPanel() { if (!dnaContent || !dnaCounter) return; dnaCounter.textContent = '🧬 ' + progression.dna; dnaContent.innerHTML = progression.renderHTML(); dnaContent.querySelectorAll('.dna-card.affordable').forEach(card => { card.addEventListener('click', () => { if (progression.buy(card.dataset.upgrade)) { audioMgr.playPerkSelect(); renderDNAPanel(); } }); }); }
    function toggleDNAPanel() { if (!dnaPanel) return; dnaPanel.classList.toggle('hidden'); if (!dnaPanel.classList.contains('hidden')) renderDNAPanel(); }

    // ===== BAŞLAT =====
    function validateAndGetPlayerName() {
        const raw = playerNameInput ? playerNameInput.value : currentPlayerName;
        const clean = leaderboard.sanitizePlayerName(raw);
        if (!clean) {
            if (playerNameInput) {
                playerNameInput.classList.add('input-invalid');
                playerNameInput.focus();
            }
            if (nameErrorEl) nameErrorEl.classList.remove('hidden');
            return null;
        }
        if (playerNameInput) playerNameInput.classList.remove('input-invalid');
        if (nameErrorEl) nameErrorEl.classList.add('hidden');
        currentPlayerName = leaderboard.savePlayerName(clean);
        return currentPlayerName;
    }

    function launchFromElevator() {
        if (_isOpeningElevator || gameActive) return;
        const validName = validateAndGetPlayerName();
        if (!validName) return;
        // Oyun zaten Game Over ekranından yeniden başlatılıyorsa kapı animasyonunu beklemeden başlat
        if (!startScreen || startScreen.classList.contains('hidden')) {
            initGame();
            return;
        }
        _isOpeningElevator = true;
        audioMgr.init();
        audioMgr.playChestOpen();
        startScreen.classList.add('doors-opening');
        requestCanvasPointerLock();
        setTimeout(() => {
            _isOpeningElevator = false;
            startScreen.classList.remove('doors-opening');
            initGame();
        }, 430);
    }

    function initGame() {
        const validName = validateAndGetPlayerName();
        if (!validName) return;

        cancelMenuPreviewLoop();
        cancelGameLoop();
        if (floorTransitionTimeout) { clearTimeout(floorTransitionTimeout); floorTransitionTimeout = null; }
        if (hordeTimeoutId) { clearTimeout(hordeTimeoutId); hordeTimeoutId = null; }
        if (damageFlashTimeout) { clearTimeout(damageFlashTimeout); damageFlashTimeout = null; }
        if (typeof director.reset === 'function') director.reset();
        if (typeof weaponSys.cancelReload === 'function') weaponSys.cancelReload();
        else weaponSys.isReloading = false;

        audioMgr.init();
        if (typeof audioMgr.setPaused === 'function') audioMgr.setPaused(false);
        settingsMgr.applyAudioSettings(); settingsMgr.applyGraphicsSettings(); audioMgr.startAmbientMusic();
        _fpsFrames = 0;
        _fpsLastTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        runElapsedMs = 0;
        _lastTimerTick = _fpsLastTime;
        _lastTimerStr = '';
        comboCount = 0; comboTimer = 0; _lastComboKey = ''; _footstepAccum = 0;
        grenadeCount = 2; grenadeCooldown = 0; activeGrenades = [];
        updateGrenadeHUD();
        lastDamageCause = 'Aylak'; runShotsFired = 0; runHits = 0; runHeadshots = 0; runMaxCombo = 0; runChestsOpened = 0;
        runSeedCode = (gameMode === 'normal' && urlChallengeSeed)
            ? urlChallengeSeed
            : (typeof generateRandomSeedCode === 'function' ? generateRandomSeedCode() : 'DF100X');
        if (damageIndicatorEl) damageIndicatorEl.classList.remove('show');
        if (bossAlarmOverlayEl) bossAlarmOverlayEl.classList.add('hidden');
        if (comboHudEl) comboHudEl.classList.add('hidden');
        if (hitmarkerEl) hitmarkerEl.classList.remove('show', 'headshot');
        if (dailyHudBadge) dailyHudBadge.classList.toggle('hidden', gameMode !== 'daily');
        if (runTimerEl) runTimerEl.textContent = '⏱️ 00:00.0';
        skillSys.reset(); setupPlayer(); lootMgr.resetNotes(); lootMgr.resetMaterials();
        const effects = progression.getActiveEffects();
        score = 0; kills = 0; totalDNA = 0;
        noteReading = false; craftOpen = false; inventoryOpen = false;
        selectedInventoryIndex = -1;
        health = 100 + effects.maxHP; maxHealth = 100 + effects.maxHP;
        stamina = 100 + effects.stamina; maxStamina = 100 + effects.stamina; staminaRegen = 0.25;
        bobPhase = 0; gamePaused = false; nearbyZombieCount = 0;
        nightVisionTimer = 0; adrenalineTimer = 0; shieldTimer = 0;
        elementalAmmo = null; hackingTerminal = null; hackInput = '';
        pushCooldown = 0; lootPopupTimer = 0; floorClearedSoundPlayed = false;
        wasPointerLocked = false; autoPausedAt = 0;
        clearInputState();
        floorMgr.floorCleared = false;
        _hudCache.health = -1; _hudCache.stamina = -1; _hudCache.ammoC = -1; _hudCache.ammoR = -1; _hudCache.isMelee = null;
        _hudCache.score = -1; _hudCache.zLeft = -1; _hudCache.obj = null; _hudCache.biome = null; _hudCache.reload = null;
        player.speed = 4.5 * (1 + effects.speed); // 3.2 -> 4.5
        weaponSys.reloadMult = skillSys.getStats().reloadMult;
        // Sadece Levye (melee, slot 0) ile başla; DNA startWeapon varsa Tabanca açılır
        weaponSys.weapons.forEach((w, i) => {
            if (w.isMelee) {
                w.unlocked = true;
                w.ammo = Infinity;
            } else {
                w.unlocked = false;
                w.ammo = 0;
                w.reserveAmmo = 0;
            }
            w.attachments = []; w._spreadMult = 1; w._silenced = false; w._magMult = 1;
            w.upgradeLevel = 0;
            w._meleeCooldown = 0;
        });
        // Sadece Levye (melee, slot 0) ile başla; silahlar sandıklardan çıkar (DNA startWeapon varsa açılır)
        if (effects.startWeapon > 0) {
            weaponSys.unlockWeapon(1);
            if (effects.startAmmo > 0) weaponSys.addAmmo(1, effects.startAmmo);
        }
        weaponSys.currentIndex = 0;
        applyFlashlightRange();
        loadFloor(1); updateWeaponHUD();
        startScreen.classList.add('hidden'); gameOverScreen.classList.add('hidden'); perkScreen.classList.add('hidden');
        if (merchantPanel) merchantPanel.classList.add('hidden');
        if (noteModal) noteModal.classList.add('hidden');
        if (craftPanel) craftPanel.classList.add('hidden');
        if (inventoryPanel) inventoryPanel.classList.add('hidden');
        if (dnaPanel) dnaPanel.classList.add('hidden');
        if (reloadIndicator) reloadIndicator.classList.add('hidden');
        if (floorTransition) floorTransition.classList.add('hidden');
        if (lootPopup) lootPopup.classList.add('hidden');
        if (damageOverlay) damageOverlay.classList.remove('flash');
        hudEl.classList.remove('hidden'); settingsPanel.classList.add('hidden');
        syncCursorVisibility();
        renderLeaderboardUI();
        gameActive = true; resumeGameLoop(); requestCanvasPointerLock();
    }

    function endGame(isVictory = false) {
        gameActive = false;
        cancelGameLoop();
        clearInputState();
        if (floorTransitionTimeout) { clearTimeout(floorTransitionTimeout); floorTransitionTimeout = null; }
        if (hordeTimeoutId) { clearTimeout(hordeTimeoutId); hordeTimeoutId = null; }
        if (damageFlashTimeout) { clearTimeout(damageFlashTimeout); damageFlashTimeout = null; }
        if (typeof weaponSys.cancelReload === 'function') weaponSys.cancelReload();
        else weaponSys.isReloading = false;
        if (reloadIndicator) reloadIndicator.classList.add('hidden');
        _hudCache.reload = false;
        if (typeof renderer.renderBossHealthBar === 'function') renderer.renderBossHealthBar(null);
        wasPointerLocked = false;
        exitPointerLockSafe();
        syncCursorVisibility();
        audioMgr.stopMusic();

        const deathDNA = Math.round(score * 0.01 + floorMgr.currentFloor * 0.5 + (isVictory ? 50 : 0));
        progression.addDNA(deathDNA);
        const isNewRecord = leaderboard.addScore(score, floorMgr.currentFloor, kills, skillSys.activePerks, currentPlayerName, runElapsedMs);
        let isFastestRecord = false;
        if (isVictory) {
            if (achievements) achievements.unlock('tower_clear', audioMgr);
            const tags = [];
            if (gameMode === 'daily') tags.push('📅');
            if (difficultyMode === 'nightmare') tags.push('💀');
            const finishLabel = tags.length > 0 ? `${currentPlayerName} ${tags.join('')}` : currentPlayerName;
            isFastestRecord = leaderboard.addFastestFinisher(finishLabel, runElapsedMs, score, kills);
        }

        if (gameOverTitleEl) {
            gameOverTitleEl.textContent = isVictory ? '🏆 KULEYİ FETHETTİN!' : 'ÖLDÜN';
            gameOverTitleEl.classList.toggle('victory-title', !!isVictory);
        }
        if (finalPlayerNameEl) finalPlayerNameEl.textContent = currentPlayerName || 'İsimsiz';
        if (finalTimeEl) finalTimeEl.textContent = (isFastestRecord ? '⚡ ' : '') + LeaderboardManager.formatDuration(runElapsedMs);
        finalScoreEl.textContent = score; finalFloorEl.textContent = floorMgr.currentFloor; finalKillsEl.textContent = kills;
        if (isNewRecord && score > 0) { finalScoreEl.style.color = '#ffd700'; finalScoreEl.textContent = '🏆 ' + score; } else finalScoreEl.style.color = '';
        const dnaInfo = document.getElementById('death-dna');
        if (dnaInfo) dnaInfo.textContent = `🧬 +${deathDNA + totalDNA} DNA (Toplam: ${progression.dna})`;
        const hsPct = runHits > 0 ? Math.min(100, Math.round((runHeadshots / runHits) * 100)) : 0;
        if (finalHsRateEl) finalHsRateEl.textContent = `%${hsPct} (${runHeadshots})`;

        // Esprili Ölüm Sebebi & Oyuncu Unvanı
        const CAUSE_LABELS = {
            walker: 'klasik bir Aylağa yem oldu',
            runner: 'kuduz bir Koşucudan kaçamadı',
            crawler: 'ayak bileğini ısıran Sürüngene takıldı',
            bloater: 'Şişkin Bloater tarafından ezildi',
            lurker: 'karanlıkta pusuya yatan Lurker\'a av oldu',
            spitter: 'asit banyosuna maruz kaldı',
            armored: 'Zırhlı Zombiye diş geçiremedi',
            brute: 'devasa Brute\'un yumruğunu yedi',
            alpha: 'Alfa Sürü Liderine boyun eğdi',
            wraith: 'görünmez Wraith hayaletine çarpıldı',
            revenant: 'arkasından dirilen cesede gafil avlandı'
        };
        const causePhrase = isVictory
            ? '100 katın tamamını temizleyip çatıdan helikopterle kaçtı!'
            : `${floorMgr.currentFloor}. katta ${CAUSE_LABELS[lastDamageCause] || (lastDamageCause + ' yüzünden can verdi')}!`;

        let playerTitle = '🧟 Kule Hayatta Kalanı';
        if (isVictory) playerTitle = '👑 Kule Fatihi Efsane';
        else if (runShotsFired === 0 && kills >= 5) playerTitle = '🔧 Gordon Freeman (Sadece Levye!)';
        else if (lastDamageCause === 'Kendi El Bombası' || lastDamageCause === 'Patlayan Varil') playerTitle = '💥 Kendi Kazdığı Kuyuya Düşen';
        else if (hsPct >= 42 && runHeadshots >= 5) playerTitle = '🎯 Keskin Göz Beyin Cerrahı';
        else if (runMaxCombo >= 10) playerTitle = '⚡ Durdurulamaz Seri Kasap';
        else if (floorMgr.currentFloor <= 2) playerTitle = '🐣 Asansörden Yanlış Katta İnen';
        else if (floorMgr.currentFloor >= 50) playerTitle = '🔥 Üst Kat Gazisi';
        else if (runChestsOpened >= 10) playerTitle = '🧰 Ganimet Süpürgesi';

        if (deathEpitaphEl) deathEpitaphEl.textContent = `${currentPlayerName || 'Operatör'} ${causePhrase}`;
        if (playerTitleBadgeEl) playerTitleBadgeEl.textContent = `🎖️ UNVAN: ${playerTitle}`;

        // Paylaşılabilir Rapor & Aynı Kule Meydan Okuma Linki
        const baseUrl = window.location.href.split('?')[0].split('#')[0];
        const seedParam = gameMode === 'daily' ? `DAILY-${dailyInfo.dateKey}` : (runSeedCode || 'DF100X');
        _lastChallengeLink = `${baseUrl}?seed=${encodeURIComponent(seedParam)}&by=${encodeURIComponent(currentPlayerName || 'Oyuncu')}&f=${floorMgr.currentFloor}`;
        const durFormatted = LeaderboardManager.formatDuration(runElapsedMs);
        _lastShareReport = `🧟 DEAD FLOORS — ${currentPlayerName} ${causePhrase}\n🏢 Kat: ${floorMgr.currentFloor}/100 | ⏱️ Süre: ${durFormatted} | 🎯 Headshot: %${hsPct} | 💀 Kill: ${kills}\n🎖️ Unvan: ${playerTitle}\n⚔️ Aynı kulede beni geçebilir misin? ${_lastChallengeLink}`;

        renderLeaderboardUI(isVictory);
        renderStartFastestPreview();
        gameOverScreen.classList.remove('hidden');
    }

    function renderStartFastestPreview() {
        if (elevOnlinePill && typeof leaderboard.isOnlineConfigured === 'function') {
            const online = leaderboard.isOnlineConfigured();
            elevOnlinePill.classList.toggle('offline', !online);
            elevOnlinePill.innerHTML = online
                ? '<span class="online-dot"></span> ONLINE'
                : '<span class="online-dot"></span> YEREL';
        }
        if (!startFastestPreview) return;
        startFastestPreview.innerHTML = '<div class="start-fastest-title">⏱️ KULE REKOR PANOSU · EN HIZLI BİTİRENLER</div>' + leaderboard.renderFastestHTML();
    }

    function renderLeaderboardModal() {
        if (lbOnlineStatusEl && typeof leaderboard.getOnlineStatusLabel === 'function') {
            lbOnlineStatusEl.textContent = leaderboard.getOnlineStatusLabel();
        }
        if (!lbModalBody) return;
        if (lbTabFastest) lbTabFastest.classList.toggle('active', _activeLbTab === 'fastest');
        if (lbTabScores) lbTabScores.classList.toggle('active', _activeLbTab === 'scores');
        lbModalBody.innerHTML = _activeLbTab === 'fastest'
            ? leaderboard.renderFastestHTML()
            : leaderboard.renderHTML();
    }

    function renderLeaderboardUI(showFastestFirst = false) {
        let lbc = document.getElementById('leaderboard-container');
        if (!lbc) {
            lbc = document.createElement('div'); lbc.id = 'leaderboard-container'; lbc.style.cssText = 'margin-top:16px;max-height:220px;overflow-y:auto;font-size:12px;';
            const parent = gameOverScreen.querySelector('.menu-content') || gameOverScreen;
            const rb = document.getElementById('restart-btn');
            if (rb) parent.insertBefore(lbc, rb); else parent.appendChild(lbc);
        }
        const fastestBlock = '<div style="font-family:Orbitron,monospace;font-size:12px;color:#00ff88;margin-bottom:6px;letter-spacing:2px;">⏱️ EN HIZLI BİTİRENLER</div>' + leaderboard.renderFastestHTML();
        const scoreBlock = '<div style="font-family:Orbitron,monospace;font-size:12px;color:#ffd700;margin:12px 0 6px;letter-spacing:2px;">🔥 SKOR TABLOSU</div>' + leaderboard.renderHTML();
        lbc.innerHTML = showFastestFirst ? (fastestBlock + scoreBlock) : (scoreBlock + fastestBlock);
    }

    if (playerNameInput) {
        if (currentPlayerName) playerNameInput.value = currentPlayerName;
        playerNameInput.addEventListener('input', () => {
            playerNameInput.classList.remove('input-invalid');
            if (nameErrorEl) nameErrorEl.classList.add('hidden');
        });
        playerNameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') launchFromElevator();
        });
    }
    if (leaderboardBtn && leaderboardPanel) {
        leaderboardBtn.addEventListener('click', () => {
            leaderboardPanel.classList.remove('hidden');
            renderLeaderboardModal();
            leaderboard.syncFromWeb().then(() => {
                renderLeaderboardModal();
                renderStartFastestPreview();
            });
        });
    }
    if (lbCloseBtn && leaderboardPanel) {
        lbCloseBtn.addEventListener('click', () => leaderboardPanel.classList.add('hidden'));
    }
    if (lbTabFastest) lbTabFastest.addEventListener('click', () => { _activeLbTab = 'fastest'; renderLeaderboardModal(); });
    if (lbTabScores) lbTabScores.addEventListener('click', () => { _activeLbTab = 'scores'; renderLeaderboardModal(); });

    if (dailyDateLabel && dailyInfo.displayDate) dailyDateLabel.textContent = `(${dailyInfo.displayDate})`;
    if (modeNormalBtn && modeDailyBtn) {
        modeNormalBtn.addEventListener('click', () => {
            gameMode = 'normal';
            modeNormalBtn.classList.add('active');
            modeDailyBtn.classList.remove('active');
        });
        modeDailyBtn.addEventListener('click', () => {
            gameMode = 'daily';
            modeDailyBtn.classList.add('active');
            modeNormalBtn.classList.remove('active');
        });
    }

    function updateAchUI() {
        if (!achievements) return;
        if (achBtnCount) achBtnCount.textContent = `(${achievements.getProgressText()})`;
        if (achievementsGrid) achievementsGrid.innerHTML = achievements.renderHTML();
    }
    if (achievementsBtn && achievementsPanel) {
        achievementsBtn.addEventListener('click', () => {
            updateAchUI();
            achievementsPanel.classList.remove('hidden');
        });
    }
    if (achievementsCloseBtn && achievementsPanel) {
        achievementsCloseBtn.addEventListener('click', () => achievementsPanel.classList.add('hidden'));
    }

    const diffBtns = [
        [diffNormalBtn, 'normal'],
        [diffNightmareBtn, 'nightmare'],
        [diffEndlessBtn, 'endless']
    ];
    diffBtns.forEach(([btn, mode]) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
            difficultyMode = mode;
            diffBtns.forEach(([b, m]) => { if (b) b.classList.toggle('active', m === mode); });
        });
    });

    if (merchantContinueBtn && merchantPanel) {
        merchantContinueBtn.addEventListener('click', () => {
            merchantPanel.classList.add('hidden');
            advanceFloor();
        });
    }

    function copyToClipboardWithFeedback(btn, text, successLabel) {
        if (!btn || !text) return;
        const orig = btn.textContent;
        const done = () => {
            btn.textContent = successLabel;
            setTimeout(() => { btn.textContent = orig; }, 1800);
        };
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(text).then(done).catch(() => {
                window.prompt('Kopyalamak için Ctrl+C:', text);
            });
        } else {
            window.prompt('Kopyalamak için Ctrl+C:', text);
        }
    }
    if (copyReportBtn) {
        copyReportBtn.addEventListener('click', () => copyToClipboardWithFeedback(copyReportBtn, _lastShareReport, '✅ RAPOR KOPYALANDI!'));
    }
    if (copyChallengeBtn) {
        copyChallengeBtn.addEventListener('click', () => copyToClipboardWithFeedback(copyChallengeBtn, _lastChallengeLink, '✅ LİNK KOPYALANDI!'));
    }

    if (startSettingsBtn && settingsPanel) {
        startSettingsBtn.addEventListener('click', () => {
            settingsPanel.classList.remove('hidden');
            syncCursorVisibility();
        });
    }

    const dnaBtn = document.getElementById('dna-btn');
    if (dnaBtn) dnaBtn.addEventListener('click', toggleDNAPanel);
    startBtn.addEventListener('click', launchFromElevator);
    restartBtn.addEventListener('click', initGame);
    renderDNAPanel();
    updateAchUI();
    renderStartFastestPreview();
    startMenuPreviewLoop();
    leaderboard.syncFromWeb().then(() => renderStartFastestPreview());

    const lbStyle = document.createElement('style');
    lbStyle.textContent = `.lb-table{width:100%}.lb-header,.lb-row{display:grid;grid-template-columns:28px 1fr 72px 46px 68px;gap:4px;padding:4px 0;font-family:'Share Tech Mono',monospace;font-size:11px;text-align:center;align-items:center}.lb-fastest-grid{grid-template-columns:28px 1fr 74px 68px 72px}.lb-header{color:#666;border-bottom:1px solid rgba(255,255,255,0.08);font-size:10px;letter-spacing:1px}.lb-row{color:#aaa}.lb-gold{color:#ffd700!important}.lb-top{color:#ccc}.lb-empty{color:#555;font-style:italic;padding:10px 0;font-size:12px;text-align:center}`;
    document.head.appendChild(lbStyle);
})();
