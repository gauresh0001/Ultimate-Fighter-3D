package com.ultimatefighter3d.game

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

enum class AttackType(
    val baseDamage: Int,
    val range: Float,
    val knockback: Float,
    val energyGain: Int,
    val energyCost: Int = 0,
) {
    PUNCH(5, 1.85f, 2.0f, 14),
    HEAVY_PUNCH(10, 2.10f, 4.8f, 22),
    KICK(8, 2.30f, 3.4f, 18),
    HEAVY_KICK(12, 2.50f, 6.2f, 26),
    SPECIAL(28, 4.00f, 9.2f, 0, energyCost = 100),
    JUMP_ATTACK(9, 2.20f, 4.2f, 18),
}

enum class EnergyState(val label: String) {
    LOW("LOW ENERGY"),
    CHARGING("CHARGING"),
    HIGH("HIGH ENERGY"),
    ALMOST_READY("ALMOST READY"),
    READY("SPECIAL ABILITY READY"),
}

data class FighterUltimate(
    val name: String,
    val auraLabel: String,
    val hitCount: Int,
    val totalDamage: Int,
    val knockback: Float,
    val range: Float,
)

object CombatSystem {
    const val MAX_ENERGY = 100
    const val MAX_PLAYER_NAME_LENGTH = 16
    private const val BLOCK_MULTIPLIER = 0.30f
    private val NAME_REGEX = Regex("^[A-Za-z0-9 _-]+$")

    val ULTIMATES: Map<String, FighterUltimate> = mapOf(
        "blaze" to FighterUltimate("INFERNO STRIKE", "Fire Aura", 1, 28, 9.5f, 3.8f),
        "shadow" to FighterUltimate("SHADOW DASH", "Dark Purple Aura", 3, 27, 8.6f, 4.5f),
        "titan" to FighterUltimate("EARTHQUAKE SMASH", "Golden Earth Aura", 1, 32, 10.8f, 4.4f),
        "nova" to FighterUltimate("LIGHTNING KICK", "Blue Lightning Aura", 2, 28, 9.2f, 4.0f),
    )

    fun energyState(energy: Int): EnergyState = when {
        energy >= 100 -> EnergyState.READY
        energy >= 76 -> EnergyState.ALMOST_READY
        energy >= 51 -> EnergyState.HIGH
        energy >= 26 -> EnergyState.CHARGING
        else -> EnergyState.LOW
    }

    fun validatePlayerName(raw: String): Pair<Boolean, String> {
        val collapsed = raw.trim().replace(Regex("\\s+"), " ")
        return when {
            collapsed.isEmpty() -> false to "Player name cannot be empty."
            collapsed.length > MAX_PLAYER_NAME_LENGTH ->
                false to "Maximum length is $MAX_PLAYER_NAME_LENGTH characters."
            !NAME_REGEX.matches(collapsed) ->
                false to "Use only letters, numbers, spaces, - or _."
            else -> true to collapsed
        }
    }

    fun calculateDamage(
        attack: AttackType,
        attackerMultiplier: Float,
        defenderDefense: Float,
        defenderBlocking: Boolean,
        comboCount: Int = 1,
    ): Int {
        val comboBonus = 1f + ((comboCount - 1).coerceIn(0, 5) * 0.04f)
        var dmg = attack.baseDamage * attackerMultiplier * comboBonus * (1f - defenderDefense)
        if (defenderBlocking && attack != AttackType.SPECIAL) {
            dmg *= BLOCK_MULTIPLIER
        }
        return max(1, dmg.roundToInt())
    }

    fun isInHitRange(attackerX: Float, attackerFacing: Int, defenderX: Float, range: Float): Boolean {
        val dx = defenderX - attackerX
        return (dx * attackerFacing >= -0.2f) && abs(dx) <= range
    }
}