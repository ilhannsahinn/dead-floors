// ============================================================
// ZombieAI.js — TWD Zombi AI + A* + BOSS + YENİ TİPLER
// ============================================================

const ZOMBIE_TYPES = {
    walker: { health: 40, speed: 0.6, radius: 16, bodyColor: '#5a6b4a', skinColor: '#8a9a7a', clothColor: '#4a4a3a', damage: 10, points: 10, sightRange: 250, soundRange: 500, lungeRange: 50, lungeSpeed: 3, attackCooldown: 60 },
    runner: { health: 25, speed: 1.8, radius: 14, bodyColor: '#7a6a40', skinColor: '#9a8a60', clothColor: '#5a4a2a', damage: 8, points: 20, sightRange: 350, soundRange: 600, lungeRange: 60, lungeSpeed: 4.5, attackCooldown: 40 },
    bloater: { health: 120, speed: 0.35, radius: 24, bodyColor: '#5a3a5a', skinColor: '#7a5a7a', clothColor: '#3a2a3a', damage: 25, points: 35, sightRange: 200, soundRange: 400, lungeRange: 40, lungeSpeed: 2, attackCooldown: 90 },
    lurker: { health: 30, speed: 2.5, radius: 14, bodyColor: '#3a3a3a', skinColor: '#5a5a5a', clothColor: '#2a2a2a', damage: 18, points: 30, sightRange: 120, soundRange: 300, lungeRange: 70, lungeSpeed: 5, attackCooldown: 35, specialType: 'lurker' },
    spitter: { health: 35, speed: 0.5, radius: 16, bodyColor: '#4a6a30', skinColor: '#6a9a40', clothColor: '#3a4a20', damage: 5, points: 25, sightRange: 400, soundRange: 500, lungeRange: 200, lungeSpeed: 1, attackCooldown: 90, specialType: 'spitter' },
    armored: { health: 80, speed: 0.45, radius: 20, bodyColor: '#6a6a6a', skinColor: '#8a8a8a', clothColor: '#4a4a4a', damage: 15, points: 40, sightRange: 250, soundRange: 500, lungeRange: 45, lungeSpeed: 2.5, attackCooldown: 70, specialType: 'armored', armorHP: 60 },
    // --- YENİ TİPLER ---
    // Crawler: yerde sürünür, çok alçak hitbox, vurması zor, hızlı
    crawler: { health: 20, speed: 2.2, radius: 10, bodyColor: '#6a4a2a', skinColor: '#9a6a4a', clothColor: '#3a2a1a', damage: 12, points: 25, sightRange: 280, soundRange: 400, lungeRange: 55, lungeSpeed: 4, attackCooldown: 45, specialType: 'crawler', drawScale: 0.45 },
    // Brute: devasa, kapıları tek vuruşla kırar, çok yavaş
    brute: { health: 200, speed: 0.25, radius: 28, bodyColor: '#4a2a1a', skinColor: '#6a4a2a', clothColor: '#2a1a0a', damage: 35, points: 60, sightRange: 220, soundRange: 450, lungeRange: 55, lungeSpeed: 1.5, attackCooldown: 100, specialType: 'brute', armorHP: 0, breakDoors: true },
    // --- ALPHA: Sürü lideri, etrafındaki zombilere buff verir ---
    alpha: { health: 150, speed: 0.5, radius: 18, bodyColor: '#8a1a1a', skinColor: '#bb3333', clothColor: '#3a0a0a', damage: 20, points: 50, sightRange: 300, soundRange: 600, lungeRange: 55, lungeSpeed: 3, attackCooldown: 55, specialType: 'alpha', auraRange: 200, auraSpeedMult: 1.3, auraDamageMult: 1.2 },
    // --- WRAITH: Görünmez zombi, sadece fenerde tam görünür ---
    wraith: { health: 40, speed: 2.0, radius: 14, bodyColor: '#1a1a2a', skinColor: '#2a2a4a', clothColor: '#0a0a1a', damage: 22, points: 45, sightRange: 300, soundRange: 400, lungeRange: 65, lungeSpeed: 4.5, attackCooldown: 40, specialType: 'wraith', baseOpacity: 0.08 },
    // --- REVENANT: Dirilen ceset, zayıf ama hızlı ---
    revenant: { health: 15, speed: 1.5, radius: 14, bodyColor: '#3a2a2a', skinColor: '#5a3a3a', clothColor: '#2a1a1a', damage: 6, points: 8, sightRange: 280, soundRange: 400, lungeRange: 50, lungeSpeed: 3.5, attackCooldown: 50, specialType: 'revenant', drawScale: 0.7 },
    // --- BOSSLAR ---
    screamer: { health: 200, speed: 0.5, radius: 20, bodyColor: '#aa2020', skinColor: '#cc5555', clothColor: '#551111', damage: 15, points: 100, sightRange: 400, soundRange: 800, lungeRange: 45, lungeSpeed: 2.5, attackCooldown: 50, isBoss: true, bossAbility: 'scream' },
    charger: { health: 300, speed: 0.4, radius: 28, bodyColor: '#3a5a3a', skinColor: '#5a8a5a', clothColor: '#2a3a2a', damage: 40, points: 150, sightRange: 300, soundRange: 500, lungeRange: 100, lungeSpeed: 6, attackCooldown: 120, isBoss: true, bossAbility: 'charge' },
    toxic: { health: 250, speed: 0.3, radius: 22, bodyColor: '#2a6a2a', skinColor: '#3aaa3a', clothColor: '#1a4a1a', damage: 20, points: 120, sightRange: 250, soundRange: 500, lungeRange: 50, lungeSpeed: 2, attackCooldown: 70, isBoss: true, bossAbility: 'toxicCloud' },
};

const ZState = { IDLE: 'idle', WANDER: 'wander', CHASE: 'chase', LUNGE: 'lunge', BITE: 'bite', AMBUSH: 'ambush', SPIT: 'spit' };

class ZombieAI {
    constructor() {
        this.zombies = [];
        this._moanTimer = 0;
        this._frameCount = 0;
        this._nextId = 0;
        this.activeBoss = null;
        this.toxicClouds = [];
        this.acidProjectiles = [];  // Spitter asit mermileri
        this.deadCorpses = [];      // Ceset dirilme sistemi: {x, y, timer}
        this.distractors = [];      // Sinyal karıştırıcıları
    }

    // Helper: Squared distance is much faster than Math.sqrt (Zero-Strain)
    _distSq(x1, y1, x2, y2) {
        const dx = x1 - x2, dy = y1 - y2;
        return dx * dx + dy * dy;
    }

    spawnZombie(typeName, x, y, difficultyMult = 1) {
        const base = ZOMBIE_TYPES[typeName] || ZOMBIE_TYPES.walker;
        
        // TWD "Rotten" Skin Palette
        const skins = ['#8a9a7a', '#7a8a6a', '#6a7a5a', '#5a6b4a', '#a1a191', '#8b8b7b', '#b0b0a0'];
        const clothes = ['#4a4a3a', '#3a2a1a', '#2a2a2a', '#5a4a2a', '#1a2a3a', '#3a1a0a', '#444444'];
        
        const hpMult = difficultyMult < 1
            ? (0.45 + difficultyMult * 0.55)
            : (1 + (difficultyMult - 1) * 0.34);
        const spdMult = difficultyMult < 1
            ? (0.72 + difficultyMult * 0.28)
            : (1 + (difficultyMult - 1) * 0.15);
        const dmgMult = difficultyMult < 1
            ? (0.5 + difficultyMult * 0.5)
            : (1 + (difficultyMult - 1) * 0.22);

        const scaledHP = Math.max(12, Math.round(base.health * hpMult));
        const z = {
            id: this._nextId++,
            x, y, angle: Math.random() * Math.PI * 2,
            ...base,
            health: scaledHP,
            maxHealth: scaledHP,
            speed: base.speed * spdMult,
            damage: Math.max(4, Math.round(base.damage * dmgMult)),
            _spawnDiff: difficultyMult,
            state: typeName === 'lurker' ? ZState.AMBUSH : ZState.IDLE,
            stateTimer: typeName === 'lurker' ? 9999 : randInt(30, 120),
            wanderAngle: Math.random() * Math.PI * 2,
            attackTimer: 0, hitTimer: 0, type: typeName,
            
            // TWD Visual Props
            skinColor: randPick(skins),
            clothColor: randPick(clothes),
            decayLevel: Math.random() * 0.5 + (difficultyMult - 1) * 0.1,
            limbDamage: { 
                leftArm: Math.random() < 0.15, 
                rightArm: Math.random() < 0.15 
            },
            bloodIntensity: Math.random() * 0.8,
            headTilt: (Math.random() - 0.5) * 0.45,
            shoulderDrop: (Math.random() - 0.5) * 0.25,
            mouthOpen: Math.random() * 0.5 + 0.2,

            _path: [], _pathIdx: 0, _lastPath: null, _oilSlowed: false,
            _abilityCooldown: 0,
            _chargeTarget: null,
            _isCharging: false,
            // Armored
            armorHP: base.armorHP || 0,
            maxArmorHP: base.armorHP || 0,
            // Spitter
            _spitCooldown: 0,
        };
        this.zombies.push(z);
        if (base.isBoss) this.activeBoss = z;
        return z;
    }

    spawnBoss(floor, x, y, difficultyMult) {
        const bossTypes = ['screamer', 'charger', 'toxic'];
        const type = bossTypes[Math.floor(Math.random() * bossTypes.length)];
        return this.spawnZombie(type, x, y, difficultyMult);
    }

    update(player, map, gunFired, audioManager, pathfinder, doors) {
        this._moanTimer++;
        this._frameCount++;

        // Zehir bulutu güncelle
        for (let i = this.toxicClouds.length - 1; i >= 0; i--) {
            this.toxicClouds[i].life--;
            this.toxicClouds[i].radius += 0.3;
            if (this.toxicClouds[i].life <= 0) { this.toxicClouds.splice(i, 1); continue; }
            if (this._distSq(player.x, player.y, this.toxicClouds[i].x, this.toxicClouds[i].y) < this.toxicClouds[i].radius * this.toxicClouds[i].radius) {
                const tc = this.toxicClouds[i];
                player.takeDamage(0.5, tc.x, tc.y, tc.isFire ? 'Alev Bulutu' : 'Zehirli Gaz Bulutu');
            }
        }

        // Asit projectile güncelle
        for (let i = this.acidProjectiles.length - 1; i >= 0; i--) {
            const p = this.acidProjectiles[i];
            p.x += p.dx * 3; p.y += p.dy * 3; p.life--;
            // Duvar ve kapalı kapı (10) çarpışması
            const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
            if (!map || !map.length || tx < 0 || tx >= map[0].length || ty < 0 || ty >= map.length || (map[ty][tx] !== 0 && map[ty][tx] !== 9)) {
                this.acidProjectiles.splice(i, 1); continue;
            }
            if (p.life <= 0) { this.acidProjectiles.splice(i, 1); continue; }
            // Oyuncu çarpışması
            if (distBetween(p.x, p.y, player.x, player.y) < 20) {
                player.takeDamage(p.damage, p.x, p.y, 'Spitter Asit Tükürüğü');
                this.acidProjectiles.splice(i, 1); continue;
            }
        }

        // Pozisyonel inleme
        if (this._moanTimer > 180 && this.zombies.length > 0) {
            this._moanTimer = 0;
            if (audioManager && Math.random() < 0.4) {
                const rz = this.zombies[Math.floor(Math.random() * this.zombies.length)];
                if (audioManager.playZombieMoan3D) audioManager.playZombieMoan3D(rz.x, rz.y);
            }
        }

        const silenced = gunFired ? (typeof gunFired === 'object' ? gunFired.silenced : false) : false;
        const effectiveSoundRange = silenced ? 0.3 : 1;

        // Ceset dirilme sistemi
        for (let i = this.deadCorpses.length - 1; i >= 0; i--) {
            const c = this.deadCorpses[i];
            if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) {
                this.deadCorpses.splice(i, 1);
                continue;
            }
            if (!Number.isFinite(c.timer)) c.timer = 0;
            else c.timer = Math.min(c.timer, 300) - 1;

            if (c.timer <= 0) {
                let spawnPos = null;
                if (map && map.length && map[0] && map[0].length) {
                    const mH = map.length, mW = map[0].length;
                    const cx = Math.floor(c.x / TILE), cy = Math.floor(c.y / TILE);
                    if (cx >= 0 && cx < mW && cy >= 0 && cy < mH && (map[cy][cx] === 0 || map[cy][cx] === 9)) {
                        spawnPos = { x: cx * TILE + TILE / 2, y: cy * TILE + TILE / 2 };
                    } else {
                        const offsets = [[1, 0], [-1, 0], [0, 1], [0, -1]];
                        for (const [ox, oy] of offsets) {
                            const nx = cx + ox, ny = cy + oy;
                            if (nx >= 0 && nx < mW && ny >= 0 && ny < mH && (map[ny][nx] === 0 || map[ny][nx] === 9)) {
                                spawnPos = { x: nx * TILE + TILE / 2, y: ny * TILE + TILE / 2 };
                                break;
                            }
                        }
                    }
                } else {
                    spawnPos = { x: c.x, y: c.y };
                }
                if (spawnPos) {
                    this.spawnZombie('revenant', spawnPos.x, spawnPos.y, c.diff || 1);
                }
                this.deadCorpses.splice(i, 1);
            }
        }

        // Sinyal karıştırıcı (distractor) güncelle
        for (let i = this.distractors.length - 1; i >= 0; i--) {
            const d = this.distractors[i];
            d.timer--;
            if (d.timer <= 0) {
                // Patlama: yarıçaptaki zombilere hasar
                for (const z of this.zombies) {
                    if (this._distSq(z.x, z.y, d.x, d.y) < d.radius * d.radius) this.damageZombie(z, d.damage);
                }
                this.distractors.splice(i, 1);
            }
        }

        // Alpha aura hesapla: hangi zombiler Alpha alanında?
        const alphaZombies = this.zombies.filter(z => z.specialType === 'alpha' && z.health > 0);

        for (const z of this.zombies) {
            if (z.health <= 0) continue;
            if (z.hitTimer > 0) z.hitTimer--;
            if (z.attackTimer > 0) z.attackTimer--;
            if (z._abilityCooldown > 0) z._abilityCooldown--;
            if (z._spitCooldown > 0) z._spitCooldown--;
            if (z._burnTimer > 0) {
                z._burnTimer--;
                this.damageZombie(z, 0.5); // Ateş DOT (zırh/hasar sistemi üzerinden)
                if (z.health <= 0) continue;
            }
            if (z._stunTimer > 0) { z._stunTimer--; continue; } // Şok → hareket edemez
            const distSq = this._distSq(z.x, z.y, player.x, player.y);
            const angle = Math.atan2(player.y - z.y, player.x - z.x);
            const oilMult = z._oilSlowed ? 0.3 : 1;

            // Alpha aura etkisi
            let auraSpdMult = 1, auraDmgMult = 1;
            if (z.specialType !== 'alpha') {
                for (const a of alphaZombies) {
                    const r = a.auraRange || 200;
                    if (this._distSq(z.x, z.y, a.x, a.y) < r * r) {
                        auraSpdMult = a.auraSpeedMult || 1.3;
                        auraDmgMult = a.auraDamageMult || 1.2;
                        break;
                    }
                }
            }

            // Distractor: zombi yakındaki distractor'a yönelir
            let distractTarget = null;
            for (const d of this.distractors) {
                if (this._distSq(z.x, z.y, d.x, d.y) < d.attractRange * d.attractRange) {
                    distractTarget = d;
                    break;
                }
            }

            // Boss yeteneği
            if (z.isBoss && z._abilityCooldown <= 0 && z.state === ZState.CHASE) {
                this._useBossAbility(z, player, distSq, audioManager, map);
            }

            // Charger mantığı
            if (z._isCharging) {
                const cSpd = z.lungeSpeed * 1.5 * oilMult;
                this._moveWithCollision(z, Math.cos(z.angle) * cSpd, Math.sin(z.angle) * cSpd, map, doors);
                z.stateTimer--;
                const hitR = z.radius + 25;
                if (distSq < hitR * hitR) { player.takeDamage(z.damage * 1.5, z.x, z.y, 'Boss Omuz Hücumu'); z._isCharging = false; z.state = ZState.CHASE; z.stateTimer = 60; }
                if (z.stateTimer <= 0) { z._isCharging = false; z.state = ZState.CHASE; z.stateTimer = 60; }
                continue;
            }

            switch (z.state) {
                case ZState.AMBUSH:
                    // Lurker: pusuya yatıyor, oyuncu yaklaşınca patlıyor
                    if (distSq < z.sightRange * z.sightRange || (gunFired && distSq < z.soundRange * effectiveSoundRange * 0.5 * z.soundRange * effectiveSoundRange * 0.5)) {
                        z.state = ZState.LUNGE; z.stateTimer = 20;
                        z.angle = angle;
                        z.speed *= 1.3; // Pusu bonusu
                        if (audioManager && audioManager.playZombieMoan3D) audioManager.playZombieMoan3D(z.x, z.y);
                    }
                    break;

                case ZState.SPIT:
                    // Spitter: dur ve tükür
                    z.angle = angle;
                    z.stateTimer--;
                    if (z.stateTimer <= 0) {
                        // Asit fırlat
                        const dx = Math.cos(angle), dy = Math.sin(angle);
                        this.acidProjectiles.push({ x: z.x, y: z.y, dx, dy, life: 90, damage: z.damage, color: '#44ff44' });
                        z._spitCooldown = z.attackCooldown;
                        z.state = ZState.CHASE; z.stateTimer = 60;
                    }
                    break;

                case ZState.IDLE:
                    z.stateTimer--;
                    if (distSq < z.sightRange * z.sightRange) { z.state = ZState.CHASE; z.stateTimer = 999; break; }
                    if (gunFired && distSq < (z.soundRange * effectiveSoundRange) * (z.soundRange * effectiveSoundRange)) { z.state = ZState.CHASE; z.stateTimer = 180; break; }
                    if (z.stateTimer <= 0) { z.state = ZState.WANDER; z.wanderAngle = Math.random() * Math.PI * 2; z.stateTimer = randInt(60, 180); }
                    break;

                case ZState.WANDER: {
                    z.stateTimer--;
                    let wSpd = z.speed * 0.4 * oilMult;
                    this._moveWithCollision(z, Math.cos(z.wanderAngle) * wSpd, Math.sin(z.wanderAngle) * wSpd, map, doors);
                    z.angle = z.wanderAngle;
                    if (distSq < z.sightRange * z.sightRange || (gunFired && distSq < (z.soundRange * effectiveSoundRange) * (z.soundRange * effectiveSoundRange))) { z.state = ZState.CHASE; z.stateTimer = 999; break; }
                    if (z.stateTimer <= 0) { z.state = ZState.IDLE; z.stateTimer = randInt(60, 150); }
                    break;
                }

                case ZState.CHASE: {
                    z.stateTimer--;
                    let cSpd = z.speed * oilMult * auraSpdMult;

                    // Distractor'a yönel
                    if (distractTarget) {
                        const da = Math.atan2(distractTarget.y - z.y, distractTarget.x - z.x);
                        z.angle = da;
                        this._moveWithCollision(z, Math.cos(da) * cSpd, Math.sin(da) * cSpd, map, doors);
                        break;
                    }

                    // Spitter: uzaktan tükür
                    if (z.specialType === 'spitter' && distSq < z.lungeRange * z.lungeRange && distSq > 6400 && z._spitCooldown <= 0) {
                        z.state = ZState.SPIT; z.stateTimer = 15; break;
                    }

                    if (pathfinder && distSq > (z.lungeRange * 1.5) * (z.lungeRange * 1.5)) {
                        const path = pathfinder.findPathCached(z.id, z.x, z.y, player.x, player.y, this._frameCount);
                        if (path && path.length > 0) {
                            if (path !== z._lastPath) {
                                z._lastPath = path;
                                z._pathIdx = 0;
                            }
                            if (z._pathIdx >= path.length) z._pathIdx = path.length - 1;
                            const reachSq = (TILE * 0.5) * (TILE * 0.5);
                            while (z._pathIdx < path.length - 1) {
                                const curWp = pathfinder.tileToWorld(path[z._pathIdx].x, path[z._pathIdx].y);
                                const curDSq = this._distSq(z.x, z.y, curWp.x, curWp.y);
                                if (curDSq < reachSq) {
                                    z._pathIdx++;
                                    continue;
                                }
                                const nextWp = pathfinder.tileToWorld(path[z._pathIdx + 1].x, path[z._pathIdx + 1].y);
                                if (this._distSq(z.x, z.y, nextWp.x, nextWp.y) < curDSq) {
                                    z._pathIdx++;
                                    continue;
                                }
                                break;
                            }
                            const target = pathfinder.tileToWorld(path[z._pathIdx].x, path[z._pathIdx].y);
                            const pathAngle = Math.atan2(target.y - z.y, target.x - z.x);
                            z.angle = pathAngle;
                            this._moveWithCollision(z, Math.cos(pathAngle) * cSpd, Math.sin(pathAngle) * cSpd, map, doors);
                        } else {
                            z.angle = angle;
                            this._moveWithCollision(z, Math.cos(angle) * cSpd, Math.sin(angle) * cSpd, map, doors);
                        }
                    } else {
                        z.angle = angle;
                        this._moveWithCollision(z, Math.cos(angle) * cSpd, Math.sin(angle) * cSpd, map, doors);
                    }
                    const lr = (z.specialType === 'spitter' ? 50 : z.lungeRange);
                    if (distSq < lr * lr) { z.state = ZState.LUNGE; z.stateTimer = 15; break; }
                    if (distSq > z.sightRange * z.sightRange * 4 && z.stateTimer <= 0) { z.state = ZState.IDLE; z.stateTimer = randInt(30, 90); }
                    break;
                }

                case ZState.LUNGE:
                    z.stateTimer--;
                    this._moveWithCollision(z, Math.cos(z.angle) * z.lungeSpeed * oilMult, Math.sin(z.angle) * z.lungeSpeed * oilMult, map, doors);
                    const biteR = z.radius + 20;
                    if (distSq < biteR * biteR) { z.state = ZState.BITE; z.stateTimer = 30; if (audioManager && audioManager.playZombieAttack3D) audioManager.playZombieAttack3D(z.x, z.y); break; }
                    if (z.stateTimer <= 0) { z.state = ZState.CHASE; z.stateTimer = 999; }
                    break;

                case ZState.BITE:
                    z.stateTimer--;
                    const biteHitR = z.radius + 25;
                    const biteReleaseR = z.radius + 40;
                    if (distSq < biteHitR * biteHitR && z.attackTimer <= 0) { player.takeDamage(Math.round(z.damage * auraDmgMult), z.x, z.y, z.isBoss ? (z._enraged ? 'Öfkeli Boss' : 'Boss') : z.type); z.attackTimer = z.attackCooldown; }
                    if (z.stateTimer <= 0 || distSq > biteReleaseR * biteReleaseR) { z.state = ZState.CHASE; z.stateTimer = 999; }
                    break;
            }

            // Zombi kapı kırma
            if (doors && (z.state === ZState.CHASE || z.state === ZState.LUNGE)) {
                const doorReach = TILE * 0.5 + (z.radius || 16) + 16;
                const doorReachSq = doorReach * doorReach;
                for (const door of doors) {
                    if (!door.destroyed && !door.open && this._distSq(z.x, z.y, door.x, door.y) < doorReachSq) {
                        // Brute kapıları anında kırar, normal zombiler yavaş kırar
                        const dmg = z.specialType === 'brute' ? 50 : 0.3;
                        door.hp -= dmg;
                        if (door.hp <= 0) { door.destroyed = true; door.open = true; map[door.ty][door.tx] = 0; }
                    }
                }
            }
        }
    }

    _useBossAbility(z, player, distSq, audioManager, map) {
        switch (z.bossAbility) {
            case 'scream':
                if (distSq < 160000) { // 400*400
                    z._abilityCooldown = 300;
                    if (audioManager && audioManager.playZombieMoan3D) audioManager.playZombieMoan3D(z.x, z.y);
                    for (const oz of this.zombies) { if (oz !== z && oz.state !== ZState.CHASE) { oz.state = ZState.CHASE; oz.stateTimer = 999; } }
                    for (let i = 0; i < 3; i++) {
                        let sx = z.x, sy = z.y;
                        if (map && map.length && map[0] && map[0].length) {
                            const mH = map.length, mW = map[0].length;
                            let placed = false;
                            for (let attempt = 0; attempt < 16; attempt++) {
                                const spawnAngle = Math.random() * Math.PI * 2;
                                const candX = z.x + Math.cos(spawnAngle) * 80;
                                const candY = z.y + Math.sin(spawnAngle) * 80;
                                const tx = Math.floor(candX / TILE), ty = Math.floor(candY / TILE);
                                if (tx >= 0 && tx < mW && ty >= 0 && ty < mH && map[ty][tx] === 0) {
                                    sx = tx * TILE + TILE / 2;
                                    sy = ty * TILE + TILE / 2;
                                    placed = true;
                                    break;
                                }
                            }
                            if (!placed) {
                                const btx = Math.floor(z.x / TILE), bty = Math.floor(z.y / TILE);
                                const offsets = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
                                for (const [ox, oy] of offsets) {
                                    const tx = btx + ox, ty = bty + oy;
                                    if (tx >= 0 && tx < mW && ty >= 0 && ty < mH && map[ty][tx] === 0) {
                                        sx = tx * TILE + TILE / 2;
                                        sy = ty * TILE + TILE / 2;
                                        break;
                                    }
                                }
                            }
                        } else {
                            const spawnAngle = Math.random() * Math.PI * 2;
                            sx = z.x + Math.cos(spawnAngle) * 80;
                            sy = z.y + Math.sin(spawnAngle) * 80;
                        }
                        this.spawnZombie('walker', sx, sy, 1.5);
                    }
                }
                break;
            case 'charge':
                if (distSq < 90000 && distSq > 6400) { // 300*300 and 80*80
                    z._abilityCooldown = 240;
                    z._isCharging = true;
                    z.angle = Math.atan2(player.y - z.y, player.x - z.x);
                    z.stateTimer = 30;
                }
                break;
            case 'toxicCloud':
                if (distSq < 90000) { // 300*300
                    z._abilityCooldown = 360;
                    this.toxicClouds.push({ x: z.x, y: z.y, radius: 30, life: 180, color: 'rgba(50,200,50,0.3)' });
                }
                break;
        }
    }

    _moveWithCollision(z, dx, dy, map, doors) {
        if (!map || !map.length || !map[0] || !map[0].length) return;
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
        const mW = map[0].length, mH = map.length;
        const r = Math.min(z.radius || 16, 24);
        const canPassTile = (tx, ty) => {
            if (tx < 0 || tx >= mW || ty < 0 || ty >= mH) return false;
            const t = map[ty][tx];
            // Kapalı kapı (10), duvarlar (1..6) ve kilitli terminal (11) katıdır; sadece 0 ve 9 geçilebilir
            return t === 0 || t === 9;
        };

        // Büyük itmelerde duvar atlamayı önlemek için adım adım uygula
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 12));
        const stepX = dx / steps;
        const stepY = dy / steps;

        for (let s = 0; s < steps; s++) {
            if (stepX !== 0) {
                const nX = z.x + stepX;
                const edgeTX = Math.floor((nX + (stepX > 0 ? r : -r)) / TILE);
                const y0 = Math.floor((z.y - r) / TILE);
                const y1 = Math.floor((z.y + r) / TILE);
                let okX = true;
                for (let ty = y0; ty <= y1; ty++) {
                    if (!canPassTile(edgeTX, ty)) { okX = false; break; }
                }
                if (okX) z.x = nX;
            }
            if (stepY !== 0) {
                const nY = z.y + stepY;
                const edgeTY = Math.floor((nY + (stepY > 0 ? r : -r)) / TILE);
                const x0 = Math.floor((z.x - r) / TILE);
                const x1 = Math.floor((z.x + r) / TILE);
                let okY = true;
                for (let tx = x0; tx <= x1; tx++) {
                    if (!canPassTile(tx, edgeTY)) { okY = false; break; }
                }
                if (okY) z.y = nY;
            }
        }
    }

    damageZombie(z, damage) {
        // Zırhlı zombi: önce zırhı kır
        if (z.armorHP > 0) {
            const absorbed = Math.min(z.armorHP, damage * 0.7);
            z.armorHP -= absorbed;
            damage -= absorbed;
            if (damage <= 0) { z.hitTimer = 6; return; }
        }
        z.health -= damage;
        z.hitTimer = 6;
        // Boss Faz 2 (Öfke Aşaması — %50 can altında hızlanır ve yetenekleri sıklaşır)
        if (z.isBoss && !z._enraged && z.health > 0 && z.health <= z.maxHealth * 0.5) {
            z._enraged = true;
            z.speed = (z.speed || 1) * 1.32;
            z._abilityCooldown = Math.min(z._abilityCooldown || 0, 50);
            this._pendingBossEnrage = z;
        }
        if (z.state === ZState.IDLE || z.state === ZState.WANDER || z.state === ZState.AMBUSH) { z.state = ZState.CHASE; z.stateTimer = 999; }
        const hp = z.health / z.maxHealth;
        if (hp < 0.5 && !z.limbDamage.rightArm) z.limbDamage.rightArm = true;
        if (hp < 0.25 && !z.limbDamage.leftArm) z.limbDamage.leftArm = true;
    }

    removeDeadZombies(audioManager) {
        let points = 0, kills = 0, dna = 0;
        const removed = [];
        for (let i = this.zombies.length - 1; i >= 0; i--) {
            if (this.zombies[i].health <= 0) {
                const z = this.zombies[i];
                points += z.points;
                kills++;
                dna += z.isBoss ? 5 : (z.specialType ? 2 : 1);
                removed.push({
                    id: z.id, x: z.x, y: z.y, type: z.type,
                    isKeycardHolder: !!z.isKeycardHolder,
                    isBoss: !!z.isBoss,
                    drawScale: z.drawScale || 1.0,
                    limbDamage: z.limbDamage ? { leftArm: !!z.limbDamage.leftArm, rightArm: !!z.limbDamage.rightArm } : null
                });
                if (z.bossAbility === 'toxicCloud') {
                    this.toxicClouds.push({ x: z.x, y: z.y, radius: 40, life: 300, color: 'rgba(50,200,50,0.4)' });
                }
                // Ceset dirilmesi: erken katlarda kapalı (diff >= 0.9 ~16. kattan itibaren kademeli %8 -> %20)
                const revChance = (z._spawnDiff || 1) < 0.9 ? 0 : Math.min(0.2, 0.08 + ((z._spawnDiff || 1) - 0.9) * 0.05);
                if (z.type !== 'revenant' && !z.isBoss && revChance > 0 && Math.random() < revChance) {
                    this.deadCorpses.push({ x: z.x, y: z.y, timer: 300, diff: z._spawnDiff || 1 });
                }
                if (z === this.activeBoss) this.activeBoss = null;
                if (audioManager && audioManager.playZombieDeath3D) audioManager.playZombieDeath3D(z.x, z.y);
                this.zombies.splice(i, 1);
            }
        }
        return { points, kills, dna, removed };
    }

    static pickType(floor) {
        const pool = [{ type: 'walker', weight: Math.max(20, 105 - floor) }];
        if (floor >= 12) pool.push({ type: 'crawler', weight: 9 });
        if (floor >= 20) {
            pool.push({ type: 'runner', weight: 18 });
            if (floor >= 26) pool.push({ type: 'wraith', weight: 6 });
        }
        if (floor >= 32) pool.push({ type: 'lurker', weight: 12 });
        if (floor >= 38) pool.push({ type: 'alpha', weight: 6 });
        if (floor >= 42) pool.push({ type: 'spitter', weight: 12 });
        if (floor >= 50) pool.push({ type: 'bloater', weight: 14 });
        if (floor >= 60) pool.push({ type: 'armored', weight: 10 });
        if (floor >= 70) pool.push({ type: 'brute', weight: 8 });

        let total = 0;
        for (const entry of pool) total += entry.weight;
        let r = Math.random() * total;
        for (const entry of pool) {
            r -= entry.weight;
            if (r < 0) return entry.type;
        }
        return pool[pool.length - 1].type;
    }

    static getZombieCount(floor, difficulty) {
        // Kat 1-3: 3 zombi, Kat 10: 5 zombi, Kat 20: 7 zombi, Kat 50: 16 zombi, Kat 100: 33 zombi
        return Math.max(3, Math.round(2.5 + floor * 0.18 + Math.pow(floor, 1.35) * 0.024));
    }
    static isBossFloor(floor) { return floor > 1 && floor % 10 === 0; }
}
