package com.ultimatefighter3d.game

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

enum class AttackType(val baseDamage: Int, val range: Float, val knockback: Float, val energyGain: Int) {
    PUNCH(5, 1.75f, 2.0f, 10),
    HEAVY_PUNCH(10, 2.05f, 4.8f, 16),
    KICK(8, 2.25f, 3.4f, 14),
    HEAVY_KICK(12, 2.45f, 6.2f, 20),
    SPECIAL(20, 3.10f, 8.2f, 0),
    JUMP_ATTACK(9, 2.10f, 4.2f, 14),
}

object CombatSystem {
    private const val BLOCK_MULTIPLIER = 0.30f

    fun calculateDamage(
        attack: AttackType,
        attackerMultiplier: Float,
        defenderDefense: Float,
        defenderBlocking: Boolean,
    ): Int {
        var dmg = attack.baseDamage * attackerMultiplier * (1f - defenderDefense)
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