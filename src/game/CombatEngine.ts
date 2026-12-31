import {
  ARENA_HALF_WIDTH,
  ArenaId,
  ATTACK_DATA,
  AttackType,
  BLOCK_DAMAGE_FACTOR,
  CombatEvent,
  DifficultyLevel,
  EMPTY_INPUT,
  FIGHTERS,
  FighterId,
  FighterRuntimeInput,
  FighterState,
  MatchPhase,
  MatchSnapshot,
  MAX_ENERGY,
  MAX_HEALTH,
  PracticeOptions,
} from './types';

const GRAVITY = -26;
const MIN_FIGHTER_SEPARATION = 1.05;

export interface EngineConfig {
  mode: 'practice' | 'cpu' | 'online' | 'local2p';
  p1Fighter: FighterId;
  p2Fighter: FighterId;
  arenaId: ArenaId;
  difficulty: DifficultyLevel;
  roundTimeSeconds: number;
  roundsToWin: number;
  practiceOptions: PracticeOptions;
}

export class CombatEngine {
  public p1: FighterState;
  public p2: FighterState;
  public round = 1;
  public timer = 99;
  public phase: MatchPhase = 'countdown';
  public countdownTimer = 3.4;
  public countdownValue = 3;
  public roundOverTimer = 0;
  public winner: 1 | 2 | 'draw' | null = null;
  public statusBanner = 'ROUND 1';
  public lastHitText = '';
  public lastHitTimer = 0;
  public practiceDamageTotal = 0;
  public hitstopTimer = 0;
  public config: EngineConfig;

  private prevP1: FighterRuntimeInput = { ...EMPTY_INPUT };
  private prevP2: FighterRuntimeInput = { ...EMPTY_INPUT };
  private aiDecisionTimer = 0;
  private aiCachedInput: FighterRuntimeInput = { ...EMPTY_INPUT };
  private lastAnnouncedCountdown = -1;

  constructor(config: EngineConfig) {
    this.config = { ...config };
    this.p1 = this.createFighterState(config.p1Fighter, -2.5, 1);
    this.p2 = this.createFighterState(config.p2Fighter, 2.5, -1);
    this.timer = config.roundTimeSeconds;
    if (config.mode === 'practice') {
      this.phase = 'fighting';
      this.countdownValue = 0;
      this.statusBanner = 'PRACTICE MODE';
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 3.3;
      this.countdownValue = 3;
      this.statusBanner = 'ROUND 1';
    }
  }

  private createFighterState(id: FighterId, x: number, facing: 1 | -1): FighterState {
    return {
      id,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      health: MAX_HEALTH,
      displayHealth: MAX_HEALTH,
      energy: 25,
      state: 'idle',
      stateTime: 0,
      activeAttack: null,
      attackHitApplied: false,
      attackCooldown: 0,
      hitstun: 0,
      comboCount: 0,
      comboTimer: 0,
      lastDamageDealt: 0,
      damageFlash: 0,
      roundsWon: 0,
    };
  }

  public resetPositions(): void {
    this.p1.x = -2.5;
    this.p1.y = 0;
    this.p1.vx = 0;
    this.p1.vy = 0;
    this.p1.facing = 1;
    this.p1.state = 'idle';
    this.p1.stateTime = 0;
    this.p1.activeAttack = null;
    this.p1.hitstun = 0;

    this.p2.x = 2.5;
    this.p2.y = 0;
    this.p2.vx = 0;
    this.p2.vy = 0;
    this.p2.facing = -1;
    this.p2.state = 'idle';
    this.p2.stateTime = 0;
    this.p2.activeAttack = null;
    this.p2.hitstun = 0;
  }

  public restartMatch(): void {
    const p1Id = this.config.p1Fighter;
    const p2Id = this.config.p2Fighter;
    this.p1 = this.createFighterState(p1Id, -2.5, 1);
    this.p2 = this.createFighterState(p2Id, 2.5, -1);
    this.round = 1;
    this.timer = this.config.roundTimeSeconds;
    this.winner = null;
    this.practiceDamageTotal = 0;
    this.lastHitText = '';
    this.lastHitTimer = 0;
    this.hitstopTimer = 0;
    this.lastAnnouncedCountdown = -1;
    if (this.config.mode === 'practice') {
      this.phase = 'fighting';
      this.statusBanner = 'PRACTICE MODE';
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 3.3;
      this.countdownValue = 3;
      this.statusBanner = 'ROUND 1';
    }
  }

  public startNextRound(): void {
    const p1Wins = this.p1.roundsWon;
    const p2Wins = this.p2.roundsWon;
    this.p1 = this.createFighterState(this.config.p1Fighter, -2.5, 1);
    this.p2 = this.createFighterState(this.config.p2Fighter, 2.5, -1);
    this.p1.roundsWon = p1Wins;
    this.p2.roundsWon = p2Wins;
    this.round += 1;
    this.timer = this.config.roundTimeSeconds;
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.countdownValue = 3;
    this.lastAnnouncedCountdown = -1;
    this.statusBanner = `ROUND ${this.round}`;
  }

  public step(
    dt: number,
    rawP1Input: FighterRuntimeInput,
    rawP2Input: FighterRuntimeInput,
  ): CombatEvent[] {
    const events: CombatEvent[] = [];
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Smooth trailing health bar animation even during hitstop/pause
    this.p1.displayHealth += (this.p1.health - this.p1.displayHealth) * Math.min(1, safeDt * 6);
    this.p2.displayHealth += (this.p2.health - this.p2.displayHealth) * Math.min(1, safeDt * 6);
    this.p1.damageFlash = Math.max(0, this.p1.damageFlash - safeDt * 4.5);
    this.p2.damageFlash = Math.max(0, this.p2.damageFlash - safeDt * 4.5);
    if (this.lastHitTimer > 0) {
      this.lastHitTimer = Math.max(0, this.lastHitTimer - safeDt);
      if (this.lastHitTimer === 0) this.lastHitText = '';
    }

    if (this.phase === 'paused') {
      return events;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - safeDt);
      return events;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= safeDt;
      const val = Math.ceil(this.countdownTimer - 0.3);
      this.countdownValue = Math.max(0, val);
      if (val !== this.lastAnnouncedCountdown && val >= 0 && val <= 3) {
        this.lastAnnouncedCountdown = val;
        events.push({ type: val > 0 ? 'countdown' : 'fight', x: 0, y: 1.5, countdownVal: val });
        this.statusBanner = val > 0 ? String(val) : 'FIGHT!';
      }
      this.p1.stateTime += safeDt;
      this.p2.stateTime += safeDt;
      if (this.countdownTimer <= 0) {
        this.phase = 'fighting';
        this.statusBanner = '';
      }
      return events;
    }

    if (this.phase === 'round_over') {
      this.roundOverTimer -= safeDt;
      this.p1.stateTime += safeDt;
      this.p2.stateTime += safeDt;
      this.applyGravityAndBounds(this.p1, safeDt, events);
      this.applyGravityAndBounds(this.p2, safeDt, events);
      if (this.roundOverTimer <= 0) {
        if (
          this.p1.roundsWon >= this.config.roundsToWin ||
          this.p2.roundsWon >= this.config.roundsToWin
        ) {
          this.phase = 'match_over';
          this.winner = this.p1.roundsWon > this.p2.roundsWon ? 1 : 2;
          this.statusBanner = `${this.winner === 1 ? FIGHTERS[this.p1.id].name : FIGHTERS[this.p2.id].name} WINS`;
          events.push({ type: 'victory', x: 0, y: 1.5 });
        } else {
          this.startNextRound();
        }
      }
      return events;
    }

    if (this.phase === 'match_over') {
      this.p1.stateTime += safeDt;
      this.p2.stateTime += safeDt;
      return events;
    }

    // Active fighting phase
    if (this.config.mode !== 'practice') {
      this.timer = Math.max(0, this.timer - safeDt);
    }

    const p2Input =
      this.config.mode === 'cpu'
        ? this.computeAI(safeDt)
        : this.config.mode === 'practice' && this.config.practiceOptions.stationaryDummy
          ? EMPTY_INPUT
          : rawP2Input;

    // Maintain facing when both fighters are grounded and idle/moving
    if (!this.p1.activeAttack && this.p1.y === 0 && this.p1.health > 0) {
      this.p1.facing = this.p2.x >= this.p1.x ? 1 : -1;
    }
    if (!this.p2.activeAttack && this.p2.y === 0 && this.p2.health > 0) {
      this.p2.facing = this.p1.x >= this.p2.x ? 1 : -1;
    }

    this.updateFighter(this.p1, this.p2, rawP1Input, this.prevP1, safeDt, 1, events);
    this.updateFighter(this.p2, this.p1, p2Input, this.prevP2, safeDt, 2, events);

    this.resolveFighterOverlap();
    this.checkAttackHit(this.p1, this.p2, 1, events);
    this.checkAttackHit(this.p2, this.p1, 2, events);

    // Practice unlimited health options
    if (this.config.mode === 'practice') {
      if (this.config.practiceOptions.unlimitedPlayerHealth && this.p1.health < MAX_HEALTH) {
        this.p1.health = Math.min(MAX_HEALTH, this.p1.health + safeDt * 55);
      }
      if (this.config.practiceOptions.unlimitedDummyHealth && this.p2.health < MAX_HEALTH) {
        this.p2.health = Math.min(MAX_HEALTH, this.p2.health + safeDt * 65);
      }
    } else {
      // Check K.O. or time out
      if (this.p1.health <= 0 || this.p2.health <= 0 || this.timer <= 0) {
        this.finishRound(events);
      }
    }

    this.prevP1 = { ...rawP1Input };
    this.prevP2 = { ...p2Input };
    return events;
  }

  private updateFighter(
    f: FighterState,
    opp: FighterState,
    input: FighterRuntimeInput,
    prev: FighterRuntimeInput,
    dt: number,
    slot: 1 | 2,
    events: CombatEvent[],
  ): void {
    const spec = FIGHTERS[f.id];
    f.stateTime += dt;
    f.attackCooldown = Math.max(0, f.attackCooldown - dt);
    if (f.comboTimer > 0) {
      f.comboTimer = Math.max(0, f.comboTimer - dt);
      if (f.comboTimer === 0) f.comboCount = 0;
    }

    if (f.health <= 0) {
      f.state = 'ko';
      this.applyGravityAndBounds(f, dt, events);
      return;
    }

    // Hitstun / knockback lock
    if (f.hitstun > 0) {
      f.hitstun = Math.max(0, f.hitstun - dt);
      f.activeAttack = null;
      f.vx *= Math.pow(0.08, dt);
      f.state = Math.abs(f.vx) > 4.2 ? 'knockback' : 'hit';
      this.applyGravityAndBounds(f, dt, events);
      return;
    }

    // Currently executing an attack animation
    if (f.activeAttack) {
      const data = ATTACK_DATA[f.activeAttack];
      const totalDuration = data.startup + data.active + data.recovery;
      f.vx *= Math.pow(0.06, dt);
      this.applyGravityAndBounds(f, dt, events);
      if (f.stateTime >= totalDuration) {
        f.activeAttack = null;
        f.attackHitApplied = false;
        f.state = f.y > 0.01 ? 'jump' : 'idle';
        f.stateTime = 0;
      }
      return;
    }

    // Edge-triggered attacks (no infinite spam holding button)
    const pressedSpecial = input.special && !prev.special && f.energy >= ATTACK_DATA.special.energyCost;
    const pressedHeavyKick = input.heavyKick && !prev.heavyKick;
    const pressedHeavyPunch = input.heavyPunch && !prev.heavyPunch;
    const pressedKick = input.kick && !prev.kick;
    const pressedPunch = input.punch && !prev.punch;

    if (f.attackCooldown <= 0) {
      if (f.y > 0.08 && (pressedPunch || pressedKick || pressedHeavyPunch || pressedHeavyKick)) {
        this.startAttack(f, 'jump_attack', slot, events);
        this.applyGravityAndBounds(f, dt, events);
        return;
      }
      if (f.y <= 0.02) {
        if (pressedSpecial) {
          f.energy = Math.max(0, f.energy - ATTACK_DATA.special.energyCost);
          f.vx = f.facing * 2.2;
          this.startAttack(f, 'special', slot, events);
          events.push({ type: 'special', x: f.x, y: 1.1, attacker: slot });
          return;
        }
        if (pressedHeavyKick) {
          f.vx = f.facing * 1.4;
          this.startAttack(f, 'heavy_kick', slot, events);
          return;
        }
        if (pressedHeavyPunch) {
          f.vx = f.facing * 1.6;
          this.startAttack(f, 'heavy_punch', slot, events);
          return;
        }
        if (pressedKick) {
          this.startAttack(f, 'kick', slot, events);
          return;
        }
        if (pressedPunch) {
          this.startAttack(f, 'punch', slot, events);
          return;
        }
      }
    }

    // Blocking (grounded)
    if (input.block && f.y <= 0.02) {
      f.state = 'block';
      f.vx *= Math.pow(0.05, dt);
      this.applyGravityAndBounds(f, dt, events);
      return;
    }

    // Jumping
    if (input.jump && !prev.jump && f.y <= 0.02) {
      f.vy = spec.jumpVelocity;
      f.state = 'jump';
      f.stateTime = 0;
      events.push({ type: 'jump', x: f.x, y: 0.1 });
    }

    // Horizontal movement
    const moveDir = Math.abs(input.moveX) > 0.15 ? Math.sign(input.moveX) : 0;
    const isForward = moveDir === f.facing;
    if (moveDir !== 0) {
      const speedFactor = isForward ? 1.0 : 0.78;
      f.vx = moveDir * spec.moveSpeed * speedFactor * Math.min(1, Math.abs(input.moveX) + 0.15);
      if (f.y <= 0.02) {
        f.state = isForward ? (Math.abs(input.moveX) > 0.85 ? 'run' : 'walk') : 'back';
      }
    } else {
      f.vx *= Math.pow(0.002, dt);
      if (Math.abs(f.vx) < 0.08) f.vx = 0;
      if (f.y <= 0.02 && opp.health > 0) {
        f.state = 'idle';
      }
    }

    this.applyGravityAndBounds(f, dt, events);
  }

  private startAttack(
    f: FighterState,
    attack: AttackType,
    _slot: 1 | 2,
    _events: CombatEvent[],
  ): void {
    const data = ATTACK_DATA[attack];
    f.activeAttack = attack;
    f.attackHitApplied = false;
    f.state = attack;
    f.stateTime = 0;
    f.attackCooldown = data.startup + data.active + data.recovery * 0.65;
  }

  private checkAttackHit(
    attacker: FighterState,
    defender: FighterState,
    attackerSlot: 1 | 2,
    events: CombatEvent[],
  ): void {
    if (!attacker.activeAttack || attacker.attackHitApplied || defender.health <= 0) return;

    const data = ATTACK_DATA[attacker.activeAttack];
    if (attacker.stateTime < data.startup || attacker.stateTime > data.startup + data.active) {
      return;
    }

    const dx = defender.x - attacker.x;
    const inFront = Math.sign(dx) === attacker.facing || Math.abs(dx) < 0.8;
    const dist = Math.abs(dx);
    const dy = Math.abs(defender.y - attacker.y);

    if (!inFront || dist > data.range || dy > 1.75) return;

    attacker.attackHitApplied = true;
    const attackerSpec = FIGHTERS[attacker.id];
    const defenderSpec = FIGHTERS[defender.id];

    const isBlocked =
      defender.state === 'block' &&
      defender.y <= 0.05 &&
      attacker.activeAttack !== 'special';

    let dmg = data.baseDamage * attackerSpec.damageMultiplier * (1 - defenderSpec.defenseReduction);
    if (isBlocked) {
      dmg *= BLOCK_DAMAGE_FACTOR;
    }
    const finalDmg = Math.max(1, Math.round(dmg));

    defender.health = Math.max(0, defender.health - finalDmg);
    defender.damageFlash = 1;
    defender.vx = attacker.facing * (isBlocked ? data.knockback * 0.4 : data.knockback);
    defender.hitstun = isBlocked ? data.hitstun * 0.4 : data.hitstun;
    defender.activeAttack = null;

    if (!isBlocked) {
      attacker.comboCount += 1;
      attacker.comboTimer = 2.0;
      attacker.lastDamageDealt = finalDmg;
      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + data.energyGain);
      defender.energy = Math.min(MAX_ENERGY, defender.energy + data.energyGain * 0.45);
      if (attackerSlot === 1) {
        this.practiceDamageTotal += finalDmg;
      }
      if (
        attacker.activeAttack === 'heavy_punch' ||
        attacker.activeAttack === 'heavy_kick' ||
        attacker.activeAttack === 'special'
      ) {
        this.hitstopTimer = attacker.activeAttack === 'special' ? 0.075 : 0.045;
      }
      this.lastHitText =
        attacker.comboCount >= 2
          ? `${attacker.comboCount} HIT COMBO! (-${finalDmg})`
          : attacker.activeAttack === 'special'
            ? `SPECIAL HIT (-${finalDmg})`
            : `-${finalDmg} HP`;
      this.lastHitTimer = 1.15;
    } else {
      attacker.energy = Math.min(MAX_ENERGY, attacker.energy + 4);
      defender.energy = Math.min(MAX_ENERGY, defender.energy + 8);
      this.lastHitText = `BLOCKED (-${finalDmg})`;
      this.lastHitTimer = 0.7;
    }

    events.push({
      type: isBlocked ? 'block' : 'hit',
      x: (attacker.x + defender.x) / 2,
      y: defender.y + 1.25,
      damage: finalDmg,
      blocked: isBlocked,
      attacker: attackerSlot,
      attackType: attacker.activeAttack,
      combo: attacker.comboCount,
    });
  }

  private applyGravityAndBounds(f: FighterState, dt: number, events: CombatEvent[]): void {
    const wasAir = f.y > 0.01;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y > 0 || f.vy > 0) {
      f.vy += GRAVITY * dt;
    }
    if (f.y <= 0) {
      f.y = 0;
      f.vy = 0;
      if (wasAir) {
        events.push({ type: 'land', x: f.x, y: 0.05 });
        if (f.health > 0 && f.hitstun <= 0 && !f.activeAttack) {
          f.state = 'idle';
        }
      }
    }
    f.x = Math.max(-ARENA_HALF_WIDTH, Math.min(ARENA_HALF_WIDTH, f.x));
  }

  private resolveFighterOverlap(): void {
    const dx = this.p2.x - this.p1.x;
    const dist = Math.abs(dx);
    if (dist < MIN_FIGHTER_SEPARATION && Math.abs(this.p1.y - this.p2.y) < 1.2) {
      const push = (MIN_FIGHTER_SEPARATION - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(-ARENA_HALF_WIDTH, this.p1.x - dir * push);
      this.p2.x = Math.min(ARENA_HALF_WIDTH, this.p2.x + dir * push);
    }
  }

  private finishRound(events: CombatEvent[]): void {
    this.phase = 'round_over';
    this.roundOverTimer = 2.4;
    if (this.p1.health > this.p2.health) {
      this.p1.roundsWon += 1;
      this.p1.state = 'victory';
      this.p1.stateTime = 0;
      this.p2.state = this.p2.health <= 0 ? 'ko' : 'idle';
      this.statusBanner = this.p2.health <= 0 ? 'K.O.!' : 'TIME OVER';
      events.push({ type: 'ko', x: this.p2.x, y: 1.1 });
    } else if (this.p2.health > this.p1.health) {
      this.p2.roundsWon += 1;
      this.p2.state = 'victory';
      this.p2.stateTime = 0;
      this.p1.state = this.p1.health <= 0 ? 'ko' : 'idle';
      this.statusBanner = this.p1.health <= 0 ? 'K.O.!' : 'TIME OVER';
      events.push({ type: 'ko', x: this.p1.x, y: 1.1 });
    } else {
      this.statusBanner = 'DRAW ROUND';
      events.push({ type: 'ko', x: 0, y: 1.1 });
    }
  }

  private computeAI(dt: number): FighterRuntimeInput {
    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer > 0) {
      return this.aiCachedInput;
    }

    const diff = this.config.difficulty;
    const reactionDelay = diff === 'easy' ? 0.42 : diff === 'medium' ? 0.22 : 0.1;
    this.aiDecisionTimer = reactionDelay + Math.random() * 0.08;

    const dx = this.p1.x - this.p2.x;
    const dist = Math.abs(dx);
    const toward = dx >= 0 ? 1 : -1;
    const out: FighterRuntimeInput = { ...EMPTY_INPUT };

    // Defensive blocking when player attacks nearby
    const blockChance = diff === 'easy' ? 0.18 : diff === 'medium' ? 0.42 : 0.68;
    if (this.p1.activeAttack && dist < 2.8 && Math.random() < blockChance) {
      out.block = true;
      this.aiCachedInput = out;
      return out;
    }

    if (dist > 2.3) {
      // Approach player (hard AI rushes faster)
      out.moveX = toward * (diff === 'hard' ? 1 : 0.8);
      if (diff !== 'easy' && Math.random() < 0.08) out.jump = true;
      if (diff === 'hard' && this.p2.energy >= 50 && dist < 3.0 && Math.random() < 0.35) {
        out.special = true;
      }
    } else {
      // In combat range
      const r = Math.random();
      if (this.p2.energy >= 50 && r < (diff === 'hard' ? 0.28 : diff === 'medium' ? 0.14 : 0.05)) {
        out.special = true;
      } else if (r < 0.32) {
        out.punch = true;
      } else if (r < 0.52) {
        out.kick = true;
      } else if (r < 0.66) {
        out.heavyPunch = true;
      } else if (r < 0.78) {
        out.heavyKick = true;
      } else if (r < 0.88) {
        out.block = true;
      } else {
        out.moveX = -toward * 0.75; // tactical backstep
      }
    }

    this.aiCachedInput = out;
    return out;
  }

  public getSnapshot(): MatchSnapshot {
    return {
      p1: { ...this.p1 },
      p2: { ...this.p2 },
      round: this.round,
      timer: Math.ceil(this.timer),
      phase: this.phase,
      countdownValue: this.countdownValue,
      winner: this.winner,
      statusBanner: this.statusBanner,
      arenaId: this.config.arenaId,
      mode: this.config.mode,
      lastHitText: this.lastHitText,
      practiceDamageTotal: this.practiceDamageTotal,
    };
  }

  public applyRemoteSnapshot(snap: MatchSnapshot): void {
    this.p1 = { ...snap.p1 };
    this.p2 = { ...snap.p2 };
    this.round = snap.round;
    this.timer = snap.timer;
    this.phase = snap.phase;
    this.countdownValue = snap.countdownValue;
    this.winner = snap.winner;
    this.statusBanner = snap.statusBanner;
    this.lastHitText = snap.lastHitText;
    this.practiceDamageTotal = snap.practiceDamageTotal;
  }
}
