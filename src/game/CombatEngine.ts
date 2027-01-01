import {
  ARENA_HALF_WIDTH,
  ArenaId,
  ATTACK_DATA,
  AttackType,
  AuraIntensityState,
  BLOCK_DAMAGE_FACTOR,
  CombatEvent,
  DifficultyLevel,
  EMPTY_INPUT,
  FIGHTER_ULTIMATES,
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
  p1Name?: string;
  p2Name?: string;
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
  public burstFlashTimer = 0;
  public burstFlashColor: string | null = null;
  public activeUltimateBanner: { fighterId: FighterId; title: string; playerName: string } | null = null;
  public ultimateBannerTimer = 0;
  public config: EngineConfig;

  private prevP1: FighterRuntimeInput = { ...EMPTY_INPUT };
  private prevP2: FighterRuntimeInput = { ...EMPTY_INPUT };
  private aiDecisionTimer = 0;
  private aiCachedInput: FighterRuntimeInput = { ...EMPTY_INPUT };
  private lastAnnouncedCountdown = -1;
  private p1ComboChainTimer = 0;
  private p2ComboChainTimer = 0;
  private p1SpecialBuffer = 0;
  private p2SpecialBuffer = 0;

  constructor(config: EngineConfig) {
    this.config = { ...config };
    const p1Name = config.p1Name || 'PLAYER 1';
    const p2Name =
      config.p2Name ||
      (config.mode === 'cpu' ? 'CPU' : config.mode === 'practice' ? 'TRAINING DUMMY' : 'PLAYER 2');
    this.p1 = this.createFighterState(config.p1Fighter, p1Name, -2.5, 1, config.mode === 'practice' ? 35 : 0);
    this.p2 = this.createFighterState(config.p2Fighter, p2Name, 2.5, -1, 0);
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

  public setPlayerNames(p1Name: string, p2Name?: string): void {
    this.p1.playerName = p1Name;
    this.config.p1Name = p1Name;
    if (p2Name !== undefined) {
      this.p2.playerName = p2Name;
      this.config.p2Name = p2Name;
    }
  }

  /**
   * Queues a Special Ability press so very fast touch/keyboard taps between frames
   * or slightly before landing/recovery are never lost.
   */
  public queueSpecial(slot: 1 | 2): void {
    if (slot === 1) this.p1SpecialBuffer = 0.32;
    else this.p2SpecialBuffer = 0.32;
  }

  private createFighterState(
    id: FighterId,
    playerName: string,
    x: number,
    facing: 1 | -1,
    initialEnergy = 0,
  ): FighterState {
    return {
      id,
      playerName,
      x,
      y: 0,
      vx: 0,
      vy: 0,
      facing,
      health: MAX_HEALTH,
      displayHealth: MAX_HEALTH,
      energy: initialEnergy,
      energyReady: initialEnergy >= MAX_ENERGY,
      state: 'idle',
      stateTime: 0,
      activeAttack: null,
      attackVariant: 0,
      attackHitApplied: false,
      specialHitsApplied: 0,
      specialPhase: 'none',
      specialTimer: 0,
      specialDuration: 0,
      auraIntensity: initialEnergy >= MAX_ENERGY ? 'idle' : 'off',
      auraLevel: initialEnergy >= MAX_ENERGY ? 1 : 0,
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
    this.p1.specialPhase = 'none';
    this.p1.hitstun = 0;

    this.p2.x = 2.5;
    this.p2.y = 0;
    this.p2.vx = 0;
    this.p2.vy = 0;
    this.p2.facing = -1;
    this.p2.state = 'idle';
    this.p2.stateTime = 0;
    this.p2.activeAttack = null;
    this.p2.specialPhase = 'none';
    this.p2.hitstun = 0;
    this.burstFlashTimer = 0;
    this.burstFlashColor = null;
    this.activeUltimateBanner = null;
  }

  public restartMatch(): void {
    const p1Name = this.p1.playerName;
    const p2Name = this.p2.playerName;
    this.p1 = this.createFighterState(
      this.config.p1Fighter,
      p1Name,
      -2.5,
      1,
      this.config.mode === 'practice' ? 35 : 0,
    );
    this.p2 = this.createFighterState(this.config.p2Fighter, p2Name, 2.5, -1, 0);
    this.round = 1;
    this.timer = this.config.roundTimeSeconds;
    this.winner = null;
    this.practiceDamageTotal = 0;
    this.lastHitText = '';
    this.lastHitTimer = 0;
    this.hitstopTimer = 0;
    this.burstFlashTimer = 0;
    this.burstFlashColor = null;
    this.activeUltimateBanner = null;
    this.ultimateBannerTimer = 0;
    this.p1SpecialBuffer = 0;
    this.p2SpecialBuffer = 0;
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
    const p1Name = this.p1.playerName;
    const p2Name = this.p2.playerName;
    const p1CarryEnergy = Math.min(40, this.p1.energy * 0.4);
    const p2CarryEnergy = Math.min(40, this.p2.energy * 0.4);
    this.p1 = this.createFighterState(this.config.p1Fighter, p1Name, -2.5, 1, p1CarryEnergy);
    this.p2 = this.createFighterState(this.config.p2Fighter, p2Name, 2.5, -1, p2CarryEnergy);
    this.p1.roundsWon = p1Wins;
    this.p2.roundsWon = p2Wins;
    this.round += 1;
    this.timer = this.config.roundTimeSeconds;
    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.countdownValue = 3;
    this.burstFlashTimer = 0;
    this.burstFlashColor = null;
    this.activeUltimateBanner = null;
    this.p1SpecialBuffer = 0;
    this.p2SpecialBuffer = 0;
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

    // Smooth visual bars & flash timers even during hitstop/pause
    this.p1.displayHealth += (this.p1.health - this.p1.displayHealth) * Math.min(1, safeDt * 6);
    this.p2.displayHealth += (this.p2.health - this.p2.displayHealth) * Math.min(1, safeDt * 6);
    this.p1.damageFlash = Math.max(0, this.p1.damageFlash - safeDt * 4.5);
    this.p2.damageFlash = Math.max(0, this.p2.damageFlash - safeDt * 4.5);

    if (this.burstFlashTimer > 0) {
      this.burstFlashTimer = Math.max(0, this.burstFlashTimer - safeDt);
      if (this.burstFlashTimer === 0) this.burstFlashColor = null;
    }
    if (this.ultimateBannerTimer > 0) {
      this.ultimateBannerTimer = Math.max(0, this.ultimateBannerTimer - safeDt);
      if (this.ultimateBannerTimer === 0) this.activeUltimateBanner = null;
    }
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
      this.updateAuraIntensity(this.p1, safeDt);
      this.updateAuraIntensity(this.p2, safeDt);
      if (this.roundOverTimer <= 0) {
        if (
          this.p1.roundsWon >= this.config.roundsToWin ||
          this.p2.roundsWon >= this.config.roundsToWin
        ) {
          this.phase = 'match_over';
          this.winner = this.p1.roundsWon > this.p2.roundsWon ? 1 : 2;
          const winFighter = this.winner === 1 ? this.p1 : this.p2;
          this.statusBanner = `${winFighter.playerName} WINS`;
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
      this.updateAuraIntensity(this.p1, safeDt);
      this.updateAuraIntensity(this.p2, safeDt);
      return events;
    }

    // Active fighting phase
    if (this.config.mode !== 'practice') {
      this.timer = Math.max(0, this.timer - safeDt);
    }

    this.p1ComboChainTimer = Math.max(0, this.p1ComboChainTimer - safeDt);
    this.p2ComboChainTimer = Math.max(0, this.p2ComboChainTimer - safeDt);
    this.p1SpecialBuffer = Math.max(0, this.p1SpecialBuffer - safeDt);
    this.p2SpecialBuffer = Math.max(0, this.p2SpecialBuffer - safeDt);

    if (rawP1Input.special && !this.prevP1.special) this.p1SpecialBuffer = 0.32;

    const p2Input =
      this.config.mode === 'cpu'
        ? this.computeAI(safeDt)
        : this.config.mode === 'practice' && this.config.practiceOptions.stationaryDummy
          ? EMPTY_INPUT
          : rawP2Input;

    if (p2Input.special && !this.prevP2.special) this.p2SpecialBuffer = 0.32;

    // Maintain facing when both fighters are grounded and neutral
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

    this.updateAuraIntensity(this.p1, safeDt);
    this.updateAuraIntensity(this.p2, safeDt);

    // Practice unlimited health options
    if (this.config.mode === 'practice') {
      if (this.config.practiceOptions.unlimitedPlayerHealth && this.p1.health < MAX_HEALTH) {
        this.p1.health = Math.min(MAX_HEALTH, this.p1.health + safeDt * 55);
      }
      if (this.config.practiceOptions.unlimitedDummyHealth && this.p2.health < MAX_HEALTH) {
        this.p2.health = Math.min(MAX_HEALTH, this.p2.health + safeDt * 65);
      }
    } else {
      if (this.p1.health <= 0 || this.p2.health <= 0 || this.timer <= 0) {
        this.finishRound(events);
      }
    }

    this.prevP1 = { ...rawP1Input };
    this.prevP2 = { ...p2Input };
    return events;
  }

  private addEnergy(f: FighterState, amount: number, slot: 1 | 2, events: CombatEvent[]): void {
    const wasReady = f.energy >= MAX_ENERGY;
    const next = Math.min(MAX_ENERGY, f.energy + Math.round(amount));
    f.energy = next >= MAX_ENERGY - 0.5 ? MAX_ENERGY : Math.max(0, next);
    const nowReady = f.energy >= MAX_ENERGY;
    f.energyReady = nowReady;
    if (!wasReady && nowReady) {
      events.push({ type: 'energy_ready', x: f.x, y: f.y + 1.2, attacker: slot, fighterId: f.id });
    }
  }

  private updateAuraIntensity(f: FighterState, dt: number): void {
    let targetState: AuraIntensityState = 'off';
    let targetLevel = 0;

    if (f.specialPhase !== 'none' && f.specialPhase !== 'recovery') {
      targetState = 'special';
      targetLevel = f.specialPhase === 'burst' ? 2.2 : f.specialPhase === 'attack' ? 1.85 : 1.55;
    } else if (f.specialPhase === 'recovery') {
      targetState = 'idle';
      targetLevel = 0.25;
    } else if (f.energy >= MAX_ENERGY && f.health > 0) {
      if (f.state === 'heavy_punch' || f.state === 'heavy_kick') {
        targetState = 'heavy';
        targetLevel = 1.4;
      } else if (f.state === 'punch' || f.state === 'kick' || f.state === 'jump_attack') {
        targetState = 'attack';
        targetLevel = 1.25;
      } else if (f.state === 'run') {
        targetState = 'run';
        targetLevel = 1.28;
      } else if (f.state === 'walk' || f.state === 'back' || f.state === 'jump') {
        targetState = 'move';
        targetLevel = 1.1;
      } else {
        targetState = 'idle';
        targetLevel = 0.92;
      }
    }

    f.auraIntensity = targetState;
    f.auraLevel += (targetLevel - f.auraLevel) * Math.min(1, dt * (targetLevel > f.auraLevel ? 10 : 5));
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
      f.specialPhase = 'none';
      this.applyGravityAndBounds(f, dt, events);
      return;
    }

    // Active 5-phase Special Ability cinematic sequence (locks normal inputs!)
    if (f.activeAttack === 'special' && f.specialPhase !== 'none') {
      this.updateSpecialSequence(f, opp, dt, slot, events);
      return;
    }

    // Hitstun / knockback lock
    if (f.hitstun > 0) {
      f.hitstun = Math.max(0, f.hitstun - dt);
      f.activeAttack = null;
      f.specialPhase = 'none';
      f.vx *= Math.pow(0.08, dt);
      f.state = Math.abs(f.vx) > 4.2 ? 'knockback' : 'hit';
      this.applyGravityAndBounds(f, dt, events);
      return;
    }

    const hasBufferedSpecial = slot === 1 ? this.p1SpecialBuffer > 0 : this.p2SpecialBuffer > 0;
    const wantsSpecial = (hasBufferedSpecial || (input.special && !prev.special)) && f.energy >= MAX_ENERGY;

    // Normal attack execution (allow cancelling into Special Ability at 100% energy!)
    if (f.activeAttack) {
      if (wantsSpecial && f.y <= 0.12) {
        if (slot === 1) this.p1SpecialBuffer = 0;
        else this.p2SpecialBuffer = 0;
        this.startSpecialSequence(f, opp, slot, events);
        return;
      }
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

    // Special Ability takes top priority whenever energy is 100% (even overriding block or ending cooldown)
    if (wantsSpecial && f.y <= 0.12) {
      if (slot === 1) this.p1SpecialBuffer = 0;
      else this.p2SpecialBuffer = 0;
      this.startSpecialSequence(f, opp, slot, events);
      return;
    }

    // Edge-triggered standard attacks
    const pressedHeavyKick = input.heavyKick && !prev.heavyKick;
    const pressedHeavyPunch = input.heavyPunch && !prev.heavyPunch;
    const pressedKick = input.kick && !prev.kick;
    const pressedPunch = input.punch && !prev.punch;

    if (f.attackCooldown <= 0) {
      if (f.y > 0.08 && (pressedPunch || pressedKick || pressedHeavyPunch || pressedHeavyKick)) {
        this.startAttack(f, 'jump_attack', slot);
        this.applyGravityAndBounds(f, dt, events);
        return;
      }
      if (f.y <= 0.02) {
        if (pressedHeavyKick) {
          f.vx = f.facing * 1.65;
          this.startAttack(f, 'heavy_kick', slot);
          return;
        }
        if (pressedHeavyPunch) {
          f.vx = f.facing * 1.75;
          this.startAttack(f, 'heavy_punch', slot);
          return;
        }
        if (pressedKick) {
          f.vx = f.facing * 0.6;
          this.startAttack(f, 'kick', slot);
          return;
        }
        if (pressedPunch) {
          f.vx = f.facing * 0.55;
          this.startAttack(f, 'punch', slot);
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

    // Horizontal movement (supports diagonal jump + move smoothly)
    const moveDir = Math.abs(input.moveX) > 0.14 ? Math.sign(input.moveX) : 0;
    const isForward = moveDir === f.facing;
    if (moveDir !== 0) {
      const speedFactor = isForward ? 1.0 : 0.78;
      f.vx = moveDir * spec.moveSpeed * speedFactor * Math.min(1, Math.abs(input.moveX) + 0.16);
      if (f.y <= 0.02) {
        f.state = isForward ? (Math.abs(input.moveX) > 0.78 ? 'run' : 'walk') : 'back';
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

  private startSpecialSequence(
    f: FighterState,
    opp: FighterState,
    slot: 1 | 2,
    events: CombatEvent[],
  ): void {
    const ult = FIGHTER_ULTIMATES[f.id];
    // Always snap facing toward opponent when launching the ultimate
    f.facing = opp.x >= f.x ? 1 : -1;
    f.activeAttack = 'special';
    f.state = 'special';
    f.stateTime = 0;
    f.specialPhase = 'prep';
    f.specialTimer = 0;
    f.specialDuration =
      ult.prepDuration + ult.chargeDuration + ult.burstDuration + ult.attackDuration + ult.recoveryDuration;
    f.attackHitApplied = false;
    f.specialHitsApplied = 0;
    f.hitstun = 0;
    f.vx = 0;
    f.attackCooldown = f.specialDuration * 0.96;
    this.activeUltimateBanner = {
      fighterId: f.id,
      title: ult.name,
      playerName: f.playerName,
    };
    this.ultimateBannerTimer = f.specialDuration;
    events.push({ type: 'special', x: f.x, y: 1.2, attacker: slot, fighterId: f.id });
  }

  private updateSpecialSequence(
    f: FighterState,
    opp: FighterState,
    dt: number,
    slot: 1 | 2,
    events: CombatEvent[],
  ): void {
    const ult = FIGHTER_ULTIMATES[f.id];
    f.specialTimer += dt;
    const t = f.specialTimer;

    const tCharge = ult.prepDuration;
    const tBurst = tCharge + ult.chargeDuration;
    const tAttack = tBurst + ult.burstDuration;
    const tRecovery = tAttack + ult.attackDuration;

    // PHASE 1: PREP (re-track opponent so jump-overs don't whiff)
    if (t < tCharge) {
      f.specialPhase = 'prep';
      f.facing = opp.x >= f.x ? 1 : -1;
      f.vx *= Math.pow(0.04, dt);
    }
    // PHASE 2: CHARGE
    else if (t < tBurst) {
      if (f.specialPhase !== 'charge') {
        f.specialPhase = 'charge';
        events.push({ type: 'special_charge', x: f.x, y: 1.2, attacker: slot, fighterId: f.id });
      }
      f.facing = opp.x >= f.x ? 1 : -1;
      f.vx *= Math.pow(0.04, dt);
    }
    // PHASE 3: ENERGY BURST
    else if (t < tAttack) {
      if (f.specialPhase !== 'burst') {
        f.specialPhase = 'burst';
        f.facing = opp.x >= f.x ? 1 : -1;
        this.burstFlashTimer = 0.24;
        this.burstFlashColor = ult.auraSecondary;
        events.push({ type: 'special_burst', x: f.x, y: 1.15, attacker: slot, fighterId: f.id });
      }
      f.vx *= Math.pow(0.04, dt);
    }
    // PHASE 4: UNIQUE ULTIMATE ATTACK MOTION
    else if (t < tRecovery) {
      const atkT = t - tAttack;
      const p = Math.max(0, Math.min(1, atkT / ult.attackDuration));
      if (f.specialPhase !== 'attack') {
        f.specialPhase = 'attack';
        f.facing = opp.x >= f.x ? 1 : -1;
        events.push({ type: 'special_ultimate', x: f.x, y: 1.1, attacker: slot, fighterId: f.id });
        // Distinct per-fighter launch physics
        if (f.id === 'nova' && f.y <= 0.05) {
          f.vy = 9.0; // soaring spinning crescent kick
        } else if (f.id === 'titan' && f.y <= 0.05) {
          f.vy = 4.2; // heavy leap before smashing the ground
        }
      }

      // Smoothly drain energy meter down to 0% as the ultimate unleashes
      f.energy = Math.max(0, Math.round(MAX_ENERGY * (1 - p)));
      f.energyReady = false;

      const distToOpp = Math.abs(opp.x - f.x);
      const dirToOpp = opp.x >= f.x ? 1 : -1;
      if (f.id === 'blaze') {
        // Inferno Strike: explosive forward flaming punch lunge that closes mid-screen gaps
        const lungeSpeed = Math.min(13.5, Math.max(7.2, distToOpp * 3.1));
        f.vx = p < 0.58 && distToOpp > 1.25 ? dirToOpp * lungeSpeed : f.vx * Math.pow(0.05, dt);
      } else if (f.id === 'shadow') {
        // Shadow Dash: ultra-fast ninja dash closing straight into opponent for 3-hit flurry
        const dashSpeed = Math.min(18.0, Math.max(10.5, distToOpp * 4.2));
        f.vx = p < 0.68 && distToOpp > 1.15 ? dirToOpp * dashSpeed : f.vx * Math.pow(0.04, dt);
      } else if (f.id === 'titan') {
        // Earthquake Smash: heavy leap forward into massive ground shockwave slam
        const hopSpeed = Math.min(8.5, Math.max(4.0, distToOpp * 2.2));
        f.vx = p < 0.44 && distToOpp > 1.45 ? dirToOpp * hopSpeed : f.vx * Math.pow(0.02, dt);
      } else if (f.id === 'nova') {
        // Lightning Kick: airborne spinning advance chasing the opponent
        const airSpeed = Math.min(14.0, Math.max(7.8, distToOpp * 3.2));
        f.vx = p < 0.72 && distToOpp > 1.25 ? dirToOpp * airSpeed : f.vx * Math.pow(0.08, dt);
      }
    }
    // PHASE 5: RECOVERY & ENERGY RESET
    else if (t < f.specialDuration) {
      if (f.specialPhase !== 'recovery') {
        f.specialPhase = 'recovery';
        f.energy = 0;
        f.energyReady = false;
      }
      f.vx *= Math.pow(0.04, dt);
    } else {
      f.activeAttack = null;
      f.specialPhase = 'none';
      f.specialTimer = 0;
      f.attackHitApplied = false;
      f.specialHitsApplied = 0;
      f.energy = 0;
      f.energyReady = false;
      f.state = f.y > 0.01 ? 'jump' : 'idle';
      f.stateTime = 0;
    }

    this.applyGravityAndBounds(f, dt, events);
  }

  private startAttack(f: FighterState, attack: AttackType, slot: 1 | 2): void {
    const data = ATTACK_DATA[attack];
    const chainTimer = slot === 1 ? this.p1ComboChainTimer : this.p2ComboChainTimer;
    if (chainTimer > 0 && (attack === 'punch' || attack === 'kick')) {
      f.attackVariant = (f.attackVariant + 1) % 3;
    } else if (attack === 'punch' || attack === 'kick') {
      f.attackVariant = 0;
    } else {
      f.attackVariant = 0;
    }
    if (slot === 1) this.p1ComboChainTimer = 1.05;
    else this.p2ComboChainTimer = 1.05;

    f.activeAttack = attack;
    f.attackHitApplied = false;
    f.state = attack;
    f.stateTime = 0;
    f.attackCooldown = data.startup + data.active + data.recovery * 0.62;
  }

  private checkAttackHit(
    attacker: FighterState,
    defender: FighterState,
    attackerSlot: 1 | 2,
    events: CombatEvent[],
  ): void {
    if (!attacker.activeAttack || defender.health <= 0) return;

    // Special Attack multi-hit / exact phase hitbox timing
    if (attacker.activeAttack === 'special') {
      if (attacker.specialPhase !== 'attack') return;
      const ult = FIGHTER_ULTIMATES[attacker.id];
      const tStart = ult.prepDuration + ult.chargeDuration + ult.burstDuration;
      const atkProgress = (attacker.specialTimer - tStart) / ult.attackDuration;

      // Exact hit trigger windows per unique fighter ultimate (generous window so hits connect cleanly!)
      let shouldHit = false;
      if (ult.hitCount === 1) {
        const triggerP = attacker.id === 'titan' ? 0.48 : 0.32;
        shouldHit = attacker.specialHitsApplied === 0 && atkProgress >= triggerP;
      } else if (ult.hitCount === 2) {
        // Nova Lightning Kick: 2 rapid aerial strikes
        shouldHit =
          (attacker.specialHitsApplied === 0 && atkProgress >= 0.25) ||
          (attacker.specialHitsApplied === 1 && atkProgress >= 0.56);
      } else {
        // Shadow Dash: 3 rapid ninja strikes + spinning kick finish
        shouldHit =
          (attacker.specialHitsApplied === 0 && atkProgress >= 0.2) ||
          (attacker.specialHitsApplied === 1 && atkProgress >= 0.42) ||
          (attacker.specialHitsApplied === 2 && atkProgress >= 0.66);
      }

      if (!shouldHit) return;

      const dx = defender.x - attacker.x;
      const dist = Math.abs(dx);
      const effectiveRange = ult.range + (attacker.id === 'titan' ? 0.8 : 0.45);
      const inFront = Math.sign(dx) === attacker.facing || dist < 1.65 || attacker.id === 'titan';
      if (!inFront || dist > effectiveRange) return;

      attacker.specialHitsApplied += 1;
      const attackerSpec = FIGHTERS[attacker.id];
      const defenderSpec = FIGHTERS[defender.id];
      const perHitRaw = (ult.totalDamage / ult.hitCount) * attackerSpec.damageMultiplier * (1 - defenderSpec.defenseReduction);
      const finalDmg = Math.max(4, Math.round(perHitRaw));
      const isFinalHit = attacker.specialHitsApplied >= ult.hitCount;

      defender.health = Math.max(0, defender.health - finalDmg);
      defender.damageFlash = 1;
      defender.vx = attacker.facing * (isFinalHit ? ult.knockback : ult.knockback * 0.25);
      defender.hitstun = isFinalHit ? 0.66 : 0.38;
      defender.activeAttack = null;
      defender.specialPhase = 'none';

      attacker.comboCount += 1;
      attacker.comboTimer = 2.4;
      attacker.lastDamageDealt = finalDmg;
      if (attackerSlot === 1) this.practiceDamageTotal += finalDmg;

      this.hitstopTimer = isFinalHit ? 0.085 : 0.032;
      this.lastHitText = isFinalHit
        ? `${ult.name}! ${attacker.comboCount >= 2 ? `${attacker.comboCount} HIT COMBO` : `-${finalDmg}`}`
        : `${attacker.comboCount} HIT COMBO! (-${finalDmg})`;
      this.lastHitTimer = 1.4;

      events.push({
        type: 'hit',
        x: (attacker.x + defender.x) / 2,
        y: attacker.id === 'titan' ? 0.35 : defender.y + 1.25,
        damage: finalDmg,
        blocked: false,
        attacker: attackerSlot,
        fighterId: attacker.id,
        attackType: 'special',
        combo: attacker.comboCount,
      });
      return;
    }

    // Standard attacks
    if (attacker.attackHitApplied) return;
    const data = ATTACK_DATA[attacker.activeAttack];
    if (attacker.stateTime < data.startup || attacker.stateTime > data.startup + data.active) {
      return;
    }

    const dx = defender.x - attacker.x;
    const inFront = Math.sign(dx) === attacker.facing || Math.abs(dx) < 0.85;
    const dist = Math.abs(dx);
    const dy = Math.abs(defender.y - attacker.y);

    if (!inFront || dist > data.range || dy > 1.8) return;

    attacker.attackHitApplied = true;
    const attackerSpec = FIGHTERS[attacker.id];
    const defenderSpec = FIGHTERS[defender.id];

    const defenderHasSuperArmor =
      defender.activeAttack === 'special' &&
      defender.specialPhase !== 'none' &&
      defender.specialPhase !== 'recovery';

    const isBlocked = defender.state === 'block' && defender.y <= 0.05;

    let dmg = data.baseDamage * attackerSpec.damageMultiplier * (1 - defenderSpec.defenseReduction);
    if (isBlocked || defenderHasSuperArmor) {
      dmg *= BLOCK_DAMAGE_FACTOR;
    }
    const finalDmg = Math.max(1, Math.round(dmg));

    defender.health = Math.max(0, defender.health - finalDmg);
    defender.damageFlash = 1;
    if (!defenderHasSuperArmor) {
      defender.vx = attacker.facing * (isBlocked ? data.knockback * 0.4 : data.knockback);
      defender.hitstun = isBlocked ? data.hitstun * 0.4 : data.hitstun;
      defender.activeAttack = null;
      defender.specialPhase = 'none';
    }

    if (!isBlocked) {
      attacker.comboCount += 1;
      attacker.comboTimer = 2.15;
      attacker.lastDamageDealt = finalDmg;
      this.addEnergy(attacker, data.energyGain, attackerSlot, events);
      this.addEnergy(defender, data.energyGain * 0.42, attackerSlot === 1 ? 2 : 1, events);
      if (attackerSlot === 1) {
        this.practiceDamageTotal += finalDmg;
      }
      if (attacker.activeAttack === 'heavy_punch' || attacker.activeAttack === 'heavy_kick') {
        this.hitstopTimer = 0.048;
      }
      this.lastHitText =
        attacker.comboCount >= 2 ? `${attacker.comboCount} HIT COMBO! (-${finalDmg})` : `-${finalDmg} HP`;
      this.lastHitTimer = 1.15;
    } else {
      this.addEnergy(attacker, 6, attackerSlot, events);
      this.addEnergy(defender, 10, attackerSlot === 1 ? 2 : 1, events);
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
      fighterId: attacker.id,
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
      out.moveX = toward * (diff === 'hard' ? 1 : 0.8);
      if (diff !== 'easy' && Math.random() < 0.08) out.jump = true;
      if (diff === 'hard' && this.p2.energy >= MAX_ENERGY && dist < 3.6 && Math.random() < 0.4) {
        out.special = true;
      }
    } else {
      const r = Math.random();
      if (this.p2.energy >= MAX_ENERGY && r < (diff === 'hard' ? 0.34 : diff === 'medium' ? 0.18 : 0.08)) {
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
        out.moveX = -toward * 0.75;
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
      burstFlashColor: this.burstFlashColor,
      activeUltimateBanner: this.activeUltimateBanner ? { ...this.activeUltimateBanner } : null,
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
    this.burstFlashColor = snap.burstFlashColor;
    this.activeUltimateBanner = snap.activeUltimateBanner ? { ...snap.activeUltimateBanner } : null;
  }
}
