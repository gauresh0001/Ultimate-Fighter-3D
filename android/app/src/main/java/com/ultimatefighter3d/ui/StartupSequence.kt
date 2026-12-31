package com.ultimatefighter3d.ui

import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

enum class StartupStage { STUDIO_INTRO, GAME_LOGO, COMPLETE }

/**
 * Plays once per fresh Activity launch (remembered in ViewModel/savedInstanceState).
 * Never replays when returning to Main Menu or switching game modes.
 */
@Composable
fun StartupCoordinator(
    onPlayStudioSweep: () -> Unit,
    onPlayLogoImpact: () -> Unit,
    onFinished: () -> Unit,
) {
    var stage by remember { mutableStateOf(StartupStage.STUDIO_INTRO) }

    LaunchedEffect(Unit) {
        delay(1000L)
        onPlayStudioSweep()
        delay(3600L)
        stage = StartupStage.GAME_LOGO
        delay(950L)
        onPlayLogoImpact()
        delay(3550L)
        stage = StartupStage.COMPLETE
        onFinished()
    }

    when (stage) {
        StartupStage.STUDIO_INTRO -> GaureshGamesIntroScreen()
        StartupStage.GAME_LOGO -> LogoRevealScreen()
        StartupStage.COMPLETE -> Unit
    }
}

@Composable
fun GaureshGamesIntroScreen() {
    val studioAlpha = remember { Animatable(0f) }
    val presentsAlpha = remember { Animatable(0f) }

    LaunchedEffect(Unit) {
        delay(1000L)
        studioAlpha.animateTo(1f, tween(900, easing = FastOutSlowInEasing))
        presentsAlpha.animateTo(1f, tween(700, easing = FastOutSlowInEasing))
        delay(1600L)
        presentsAlpha.animateTo(0f, tween(500))
        studioAlpha.animateTo(0f, tween(500))
    }

    val metallicBrush = Brush.linearGradient(
        colors = listOf(Color(0xFFB8C0CC), Color(0xFFF5F7FA), Color(0xFFD6B97A), Color(0xFF9AA3B0))
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = "GAURESH GAMES",
                modifier = Modifier.alpha(studioAlpha.value),
                style = TextStyle(
                    brush = metallicBrush,
                    fontSize = 42.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 8.sp,
                ),
            )
            Spacer(modifier = Modifier.height(10.dp))
            Text(
                text = "PRESENTS",
                modifier = Modifier.alpha(presentsAlpha.value),
                color = Color(0xFFC8CED8),
                fontSize = 15.sp,
                letterSpacing = 10.sp,
            )
        }
    }
}

@Composable
fun LogoRevealScreen() {
    val scale = remember { Animatable(0.84f) }
    val alpha = remember { Animatable(0f) }

    LaunchedEffect(Unit) {
        alpha.animateTo(1f, tween(600, easing = FastOutSlowInEasing))
        scale.animateTo(1f, tween(900, easing = FastOutSlowInEasing))
        delay(2200L)
        alpha.animateTo(0f, tween(650))
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0x55A31621), Color(0xFF07080B), Color.Black)
                )
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .alpha(alpha.value)
                .graphicsLayer(scaleX = scale.value, scaleY = scale.value),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = "ULTIMATE",
                color = Color(0xFFE5EAF2),
                fontSize = 54.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 4.sp,
            )
            Text(
                text = "FIGHTER 3D",
                color = Color(0xFFE11D48),
                fontSize = 58.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 6.sp,
            )
        }
    }
}

@Composable
fun DeveloperCreditFooter(modifier: Modifier = Modifier) {
    Text(
        text = "DEVELOPED BY GAURESH GAMES",
        modifier = modifier,
        color = Color(0xFFC7CDD6),
        fontSize = 10.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 2.4.sp,
    )
}