package com.ultimatefighter3d.ui

import android.app.Activity
import android.content.Context
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ultimatefighter3d.game.AttackType
import com.ultimatefighter3d.game.CombatSystem
import com.ultimatefighter3d.game.EnergyState
import com.ultimatefighter3d.graphics.QualityTier
import com.ultimatefighter3d.network.LanGuestClient
import com.ultimatefighter3d.network.LanHostServer
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

enum class GameScreen {
    STARTUP,
    MAIN_MENU,
    CHARACTER_SELECT,
    ARENA,
    MULTIPLAYER,
    SETTINGS,
    EXIT_CONFIRM,
}

enum class GameMode { PRACTICE, VS_CPU, LAN_HOST, LAN_GUEST }

data class FighterSpec(
    val id: String,
    val name: String,
    val style: String,
    val color: Color,
    val auraSecondary: Color,
    val attackMult: Float,
    val defense: Float,
)

private val FIGHTER_ROSTER = listOf(
    FighterSpec("blaze", "BLAZE", "Dragon Karate", Color(0xFFEF4444), Color(0xFFF97316), 1.0f, 0.05f),
    FighterSpec("shadow", "SHADOW", "Night Fang Ninjutsu", Color(0xFF7C3AED), Color(0xFFC084FC), 0.94f, 0.0f),
    FighterSpec("titan", "TITAN", "Iron Forged Boxing", Color(0xFFD97706), Color(0xFFFBBF24), 1.2f, 0.14f),
    FighterSpec("nova", "NOVA", "Tempest Taekwondo", Color(0xFF0284C7), Color(0xFF38BDF8), 1.02f, 0.04f),
)

private const val PREFS_NAME = "uf3d_profile_prefs"
private const val KEY_PLAYER_NAME = "player_name"

private val BgDark = Color(0xFF060A14)
private val SurfaceCard = Color(0xFF101726)
private val AccentRed = Color(0xFFDC2626)
private val AccentGold = Color(0xFFE6A01E)
private val TextPrimary = Color(0xFFF1F5F9)
private val TextMuted = Color(0xFF94A3B8)

private fun loadSavedPlayerName(context: Context): String {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val stored = prefs.getString(KEY_PLAYER_NAME, "PLAYER 1") ?: "PLAYER 1"
    val (valid, result) = CombatSystem.validatePlayerName(stored)
    return if (valid) result else "PLAYER 1"
}

private fun savePlayerName(context: Context, name: String) {
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(KEY_PLAYER_NAME, name)
        .apply()
}

@Composable
fun UltimateFighterApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var screen by remember { mutableStateOf(GameScreen.STARTUP) }
    var mode by remember { mutableStateOf(GameMode.VS_CPU) }
    var playerName by remember { mutableStateOf(loadSavedPlayerName(context)) }
    var opponentName by remember { mutableStateOf("CPU") }
    var showEditNameDialog by remember { mutableStateOf(false) }
    var nameToast by remember { mutableStateOf<String?>(null) }

    var selectedP1 by remember { mutableStateOf(FIGHTER_ROSTER[0]) }
    var selectedP2 by remember { mutableStateOf(FIGHTER_ROSTER[1]) }
    var isTempleArena by remember { mutableStateOf(false) }
    var qualityTier by remember { mutableStateOf(QualityTier.MEDIUM) }
    var activeRoomCode by remember { mutableStateOf("") }
    var lanStatus by remember { mutableStateOf("Idle") }

    val hostServer = remember { mutableStateOf<LanHostServer?>(null) }
    val guestClient = remember { mutableStateOf<LanGuestClient?>(null) }

    DisposableEffect(Unit) {
        onDispose {
            hostServer.value?.stop()
            guestClient.value?.disconnect()
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = AccentRed,
            secondary = AccentGold,
            background = BgDark,
            surface = SurfaceCard,
            onBackground = TextPrimary,
            onSurface = TextPrimary,
        )
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.radialGradient(
                        colors = listOf(Color(0xFF141E36), BgDark, Color.Black)
                    )
                )
        ) {
            when (screen) {
                GameScreen.STARTUP -> {
                    StartupCoordinator(
                        onPlayStudioSweep = {},
                        onPlayLogoImpact = {},
                        onFinished = { screen = GameScreen.MAIN_MENU },
                    )
                }

                GameScreen.MAIN_MENU -> MainMenuLayout(
                    playerName = playerName,
                    onEditPlayerName = { showEditNameDialog = true },
                    onSelectMode = { chosen ->
                        mode = chosen
                        opponentName = when (chosen) {
                            GameMode.PRACTICE -> "DUMMY"
                            GameMode.VS_CPU -> "CPU"
                            else -> "OPPONENT"
                        }
                        screen = GameScreen.CHARACTER_SELECT
                    },
                    onOpenMultiplayer = { screen = GameScreen.MULTIPLAYER },
                    onOpenSettings = { screen = GameScreen.SETTINGS },
                    onOpenExit = { screen = GameScreen.EXIT_CONFIRM },
                )

                GameScreen.CHARACTER_SELECT -> CharacterSelectLayout(
                    mode = mode,
                    playerName = playerName,
                    p1 = selectedP1,
                    p2 = selectedP2,
                    isTempleArena = isTempleArena,
                    onSelectP1 = { selectedP1 = it },
                    onSelectP2 = { selectedP2 = it },
                    onToggleArena = { isTempleArena = it },
                    onStartFight = { screen = GameScreen.ARENA },
                    onBack = { screen = GameScreen.MAIN_MENU },
                )

                GameScreen.ARENA -> ArenaLayout(
                    mode = mode,
                    playerName = playerName,
                    opponentName = opponentName,
                    p1 = selectedP1,
                    p2 = selectedP2,
                    isTempleArena = isTempleArena,
                    qualityTier = qualityTier,
                    onBack = { screen = GameScreen.MAIN_MENU },
                )

                GameScreen.MULTIPLAYER -> MultiplayerLayout(
                    playerName = playerName,
                    opponentName = opponentName,
                    status = lanStatus,
                    roomCode = activeRoomCode,
                    onEditPlayerName = { showEditNameDialog = true },
                    onHostRoom = { code ->
                        hostServer.value?.stop()
                        activeRoomCode = code
                        lanStatus = "Hosting room $code on port 45454"
                        val server = LanHostServer(roomCode = code)
                        hostServer.value = server
                        server.start(
                            onGuestMessage = { msg ->
                                if (msg.startsWith("NAME:")) {
                                    val candidate = msg.removePrefix("NAME:")
                                    val (ok, cleaned) = CombatSystem.validatePlayerName(candidate)
                                    if (ok) opponentName = cleaned
                                }
                            },
                            onGuestConnected = { ip ->
                                lanStatus = "Opponent joined from $ip"
                                server.sendState("NAME:$playerName")
                            },
                            onDisconnect = { lanStatus = "Opponent disconnected" },
                        )
                    },
                    onJoinRoom = { ip, code ->
                        guestClient.value?.disconnect()
                        activeRoomCode = code
                        lanStatus = "Connecting to $ip..."
                        val client = LanGuestClient()
                        guestClient.value = client
                        client.connect(
                            hostIp = ip,
                            roomCode = code,
                            onConnected = { client.sendName(playerName) },
                            onState = { msg ->
                                if (msg.startsWith("NAME:")) {
                                    val candidate = msg.removePrefix("NAME:")
                                    val (ok, cleaned) = CombatSystem.validatePlayerName(candidate)
                                    if (ok) opponentName = cleaned
                                }
                            },
                            onError = { err -> lanStatus = "Error: $err" },
                            onDisconnect = { lanStatus = "Disconnected from host" },
                        )
                    },
                    onEnterLobby = {
                        mode = if (hostServer.value != null) GameMode.LAN_HOST else GameMode.LAN_GUEST
                        screen = GameScreen.CHARACTER_SELECT
                    },
                    onBack = { screen = GameScreen.MAIN_MENU },
                )

                GameScreen.SETTINGS -> SettingsLayout(
                    qualityTier = qualityTier,
                    onSelectQuality = { qualityTier = it },
                    onBack = { screen = GameScreen.MAIN_MENU },
                )

                GameScreen.EXIT_CONFIRM -> ExitConfirmLayout(
                    onConfirmExit = {
                        hostServer.value?.stop()
                        guestClient.value?.disconnect()
                        (context as? Activity)?.finish()
                    },
                    onCancel = { screen = GameScreen.MAIN_MENU },
                )
            }

            if (showEditNameDialog) {
                EditPlayerNameDialog(
                    currentName = playerName,
                    onSave = { newName ->
                        playerName = newName
                        savePlayerName(context, newName)
                        hostServer.value?.sendState("NAME:$newName")
                        guestClient.value?.sendName(newName)
                        showEditNameDialog = false
                        nameToast = "Player name updated to $newName"
                        scope.launch {
                            delay(2400L)
                            nameToast = null
                        }
                    },
                    onDismiss = { showEditNameDialog = false },
                )
            }

            nameToast?.let { msg ->
                Box(
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(top = 12.dp)
                        .background(Color(0xE60B291E), RoundedCornerShape(6.dp))
                        .border(1.dp, Color(0xFF34D399), RoundedCornerShape(6.dp))
                        .padding(horizontal = 16.dp, vertical = 8.dp)
                ) {
                    Text(msg, color = Color(0xFF6EE7B7), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun EditPlayerNameDialog(
    currentName: String,
    onSave: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var draft by remember { mutableStateOf(currentName) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF10141F),
        title = {
            Column {
                Text("PLAYER PROFILE", color = AccentGold, fontSize = 11.sp, letterSpacing = 2.sp)
                Text("Edit Player Name", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Black)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Current: $currentName", color = TextMuted, fontSize = 12.sp)
                OutlinedTextField(
                    value = draft,
                    onValueChange = { next ->
                        if (next.length <= CombatSystem.MAX_PLAYER_NAME_LENGTH) {
                            draft = next
                            errorMsg = null
                        }
                    },
                    label = { Text("New Player Name (${draft.length}/${CombatSystem.MAX_PLAYER_NAME_LENGTH})") },
                    singleLine = true,
                )
                errorMsg?.let { err ->
                    Text(err, color = Color(0xFFFB7185), fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                colors = ButtonDefaults.buttonColors(containerColor = AccentRed),
                onClick = {
                    val (valid, result) = CombatSystem.validatePlayerName(draft)
                    if (!valid) {
                        errorMsg = result
                    } else {
                        onSave(result)
                    }
                },
            ) {
                Text("SAVE", fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            OutlinedButton(onClick = onDismiss) {
                Text("CANCEL")
            }
        },
    )
}

@Composable
private fun PencilIconCanvas(color: Color, size: Dp = 14.dp) {
    Canvas(modifier = Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val path = Path().apply {
            moveTo(w * 0.18f, h * 0.82f)
            lineTo(w * 0.28f, h * 0.56f)
            lineTo(w * 0.72f, h * 0.12f)
            lineTo(w * 0.88f, h * 0.28f)
            lineTo(w * 0.44f, h * 0.72f)
            close()
        }
        drawPath(path, color = color, style = Stroke(width = w * 0.1f, join = StrokeJoin.Round))
        drawLine(
            color = color,
            start = Offset(w * 0.15f, h * 0.9f),
            end = Offset(w * 0.88f, h * 0.9f),
            strokeWidth = w * 0.09f,
            cap = StrokeCap.Round,
        )
    }
}

@Composable
private fun MainMenuLayout(
    playerName: String,
    onEditPlayerName: () -> Unit,
    onSelectMode: (GameMode) -> Unit,
    onOpenMultiplayer: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenExit: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 36.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text(
                    text = "ULTIMATE",
                    color = TextPrimary,
                    fontSize = 32.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 3.sp,
                )
                Text(
                    text = "FIGHTER 3D",
                    color = AccentRed,
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 5.sp,
                )
            }

            Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(
                    modifier = Modifier
                        .background(Color(0xB3000000), RoundedCornerShape(6.dp))
                        .border(1.dp, AccentGold.copy(alpha = 0.55f), RoundedCornerShape(6.dp))
                        .clickable(onClick = onEditPlayerName)
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Column(horizontalAlignment = Alignment.End) {
                        Text("PLAYER PROFILE", color = AccentGold, fontSize = 9.sp, letterSpacing = 1.6.sp)
                        Text(playerName, color = TextPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    }
                    PencilIconCanvas(color = AccentGold, size = 15.dp)
                }
                Text(
                    text = "VER 1.0 • LANDSCAPE",
                    color = AccentGold,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 2.sp,
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            MenuActionButton("PRACTICE", "Unlimited stamina & combo lab", Color(0xFF1E293B), Modifier.weight(1f)) {
                onSelectMode(GameMode.PRACTICE)
            }
            MenuActionButton("VS COMPUTER", "Battle adaptive AI fighters", AccentRed, Modifier.weight(1f)) {
                onSelectMode(GameMode.VS_CPU)
            }
            MenuActionButton("MULTIPLAYER", "Local Wi-Fi LAN room match", Color(0xFF1D4ED8), Modifier.weight(1f)) {
                onOpenMultiplayer()
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedButton(onClick = onOpenSettings) {
                    Text("SETTINGS", color = TextPrimary, letterSpacing = 1.5.sp)
                }
                OutlinedButton(onClick = onOpenExit) {
                    Text("EXIT GAME", color = AccentRed, letterSpacing = 1.5.sp)
                }
            }
            DeveloperCreditFooter()
        }
    }
}

@Composable
private fun MenuActionButton(
    title: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Column(
        modifier = modifier
            .height(104.dp)
            .background(SurfaceCard, RoundedCornerShape(12.dp))
            .border(1.dp, accent.copy(alpha = 0.7f), RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(16.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text(title, color = TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 2.sp)
        Spacer(Modifier.height(6.dp))
        Text(subtitle, color = TextMuted, fontSize = 12.sp)
    }
}

@Composable
private fun CharacterSelectLayout(
    mode: GameMode,
    playerName: String,
    p1: FighterSpec,
    p2: FighterSpec,
    isTempleArena: Boolean,
    onSelectP1: (FighterSpec) -> Unit,
    onSelectP2: (FighterSpec) -> Unit,
    onToggleArena: (Boolean) -> Unit,
    onStartFight: () -> Unit,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 32.dp, vertical = 18.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column {
                Text("SELECT FIGHTER — ${mode.name.replace('_', ' ')}", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("Player: $playerName", color = AccentGold, fontSize = 11.sp)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                FilterChip(
                    selected = !isTempleArena,
                    onClick = { onToggleArena(false) },
                    label = { Text("NIGHT CITY") },
                )
                FilterChip(
                    selected = isTempleArena,
                    onClick = { onToggleArena(true) },
                    label = { Text("ANCIENT TEMPLE") },
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            FIGHTER_ROSTER.forEach { fighter ->
                val isSelected = fighter.id == p1.id
                val ultimate = CombatSystem.ULTIMATES[fighter.id]
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .height(140.dp)
                        .background(SurfaceCard, RoundedCornerShape(10.dp))
                        .border(
                            width = if (isSelected) 2.dp else 1.dp,
                            color = if (isSelected) fighter.auraSecondary else Color(0xFF28344A),
                            shape = RoundedCornerShape(10.dp),
                        )
                        .clickable {
                            onSelectP1(fighter)
                            if (p2.id == fighter.id) {
                                onSelectP2(FIGHTER_ROSTER.first { it.id != fighter.id })
                            }
                        }
                        .padding(12.dp),
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(fighter.name, color = fighter.auraSecondary, fontSize = 18.sp, fontWeight = FontWeight.Black)
                    Text(fighter.style, color = TextMuted, fontSize = 11.sp)
                    Text("ULT: ${ultimate?.name ?: "SPECIAL"}", color = AccentGold, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Text("ATK ${(fighter.attackMult * 100).toInt()}% • DEF ${(fighter.defense * 100).toInt()}%", color = TextPrimary, fontSize = 11.sp)
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = onBack) { Text("BACK") }
            DeveloperCreditFooter()
            Button(
                onClick = onStartFight,
                colors = ButtonDefaults.buttonColors(containerColor = AccentRed),
            ) {
                Text("FIGHT", fontWeight = FontWeight.Bold, letterSpacing = 2.sp)
            }
        }
    }
}

@Composable
private fun ArenaLayout(
    mode: GameMode,
    playerName: String,
    opponentName: String,
    p1: FighterSpec,
    p2: FighterSpec,
    isTempleArena: Boolean,
    qualityTier: QualityTier,
    onBack: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var p1Hp by remember { mutableIntStateOf(100) }
    var p2Hp by remember { mutableIntStateOf(100) }
    var p1Energy by remember { mutableIntStateOf(if (mode == GameMode.PRACTICE) 35 else 0) }
    var comboCount by remember { mutableIntStateOf(0) }
    var ultBanner by remember { mutableStateOf<String?>(null) }
    var lastLog by remember { mutableStateOf("READY — ${if (isTempleArena) "ANCIENT TEMPLE" else "NIGHT CITY"} ($qualityTier)") }
    var joystickX by remember { mutableFloatStateOf(0f) }

    val energyState = CombatSystem.energyState(p1Energy)
    val specialReady = energyState == EnergyState.READY
    val p1Ult = CombatSystem.ULTIMATES[p1.id]

    val pulseTransition = rememberInfiniteTransition(label = "special_pulse")
    val specialScale by pulseTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.07f,
        animationSpec = infiniteRepeatable(
            animation = tween(600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "special_scale",
    )

    fun performAttack(attack: AttackType) {
        if (attack == AttackType.SPECIAL && !specialReady) {
            lastLog = "Need 100% energy for ${p1Ult?.name ?: "SPECIAL"}"
            return
        }
        comboCount += 1
        val dmg = CombatSystem.calculateDamage(
            attack = attack,
            attackerMultiplier = p1.attackMult,
            defenderDefense = p2.defense,
            defenderBlocking = false,
            comboCount = comboCount,
        )
        p2Hp = if (mode == GameMode.PRACTICE) (p2Hp - dmg).coerceAtLeast(10) else (p2Hp - dmg).coerceAtLeast(0)

        if (attack == AttackType.SPECIAL) {
            p1Energy = 0
            ultBanner = p1Ult?.name ?: "ULTIMATE STRIKE"
            lastLog = "$playerName unleashed ${ultBanner} for $dmg DMG!"
            scope.launch {
                delay(1400L)
                ultBanner = null
            }
        } else {
            p1Energy = (p1Energy + attack.energyGain).coerceAtMost(CombatSystem.MAX_ENERGY)
            lastLog = "$playerName landed ${attack.name.replace('_', ' ')} for $dmg DMG"
        }

        if (mode == GameMode.VS_CPU && p2Hp > 0) {
            scope.launch {
                delay(480L)
                val replyDmg = CombatSystem.calculateDamage(AttackType.PUNCH, p2.attackMult, p1.defense, false)
                p1Hp = (p1Hp - replyDmg).coerceAtLeast(0)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        // TOP HUD: Player names, Fighter names, HP, Energy 0-100%
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
            Column(modifier = Modifier.weight(1f)) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("$playerName · ${p1.name}", color = AccentGold, fontWeight = FontWeight.Black, fontSize = 13.sp)
                    Text("$p1Hp HP", color = TextPrimary, fontSize = 12.sp)
                }
                LinearProgressIndicator(
                    progress = { p1Hp / 100f },
                    modifier = Modifier.fillMaxWidth().height(10.dp),
                    color = p1.color,
                )
                Spacer(Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        text = if (specialReady) "SPECIAL READY" else energyState.label,
                        color = if (specialReady) Color(0xFFFDE047) else p1.auraSecondary,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text("$p1Energy%", color = TextPrimary, fontSize = 10.sp)
                }
                LinearProgressIndicator(
                    progress = { p1Energy / 100f },
                    modifier = Modifier.fillMaxWidth().height(6.dp),
                    color = if (specialReady) Color(0xFFFDE047) else p1.auraSecondary,
                )
            }
            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("$p2Hp HP", color = TextPrimary, fontSize = 12.sp)
                    Text("${p2.name} · $opponentName", color = Color(0xFF7DD3FC), fontWeight = FontWeight.Black, fontSize = 13.sp)
                }
                LinearProgressIndicator(
                    progress = { p2Hp / 100f },
                    modifier = Modifier.fillMaxWidth().height(10.dp),
                    color = p2.auraSecondary,
                )
            }
        }

        // CENTER COMBAT BANNER + COMBO READOUT
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            if (ultBanner != null) {
                Text(
                    text = ultBanner!!,
                    color = p1.auraSecondary,
                    fontSize = 28.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 3.sp,
                )
            }
            if (comboCount >= 2) {
                Text(
                    text = "$comboCount HIT COMBO",
                    color = Color(0xFFFDE047),
                    fontSize = 15.sp,
                    fontWeight = FontWeight.ExtraBold,
                )
            }
            Text(
                text = when {
                    p2Hp <= 0 -> "$playerName WINS!"
                    p1Hp <= 0 -> "$opponentName WINS!"
                    else -> lastLog
                },
                color = TextPrimary,
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
            )
            Text("Move X: ${"%.2f".format(joystickX)} • Aura: ${p1Ult?.auraLabel ?: "Energy"}", color = TextMuted, fontSize = 10.sp)
        }

        // BOTTOM PROFESSIONAL MOBILE CONTROLS: Joystick Left + Circular Vector Buttons Right
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Bottom,
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.Bottom) {
                VirtualJoystick(onMoveX = { joystickX = it })
                OutlinedButton(onClick = onBack) { Text("MENU", fontSize = 11.sp) }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                // Enlarged Glowing Special Button
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .scale(if (specialReady) specialScale else 1f)
                        .clip(CircleShape)
                        .background(
                            if (specialReady) {
                                Brush.radialGradient(listOf(p1.auraSecondary, p1.color, Color(0xFF0F172A)))
                            } else {
                                Brush.radialGradient(listOf(Color(0xFF334155), Color(0xFF0F172A)))
                            }
                        )
                        .border(
                            width = 2.dp,
                            color = if (specialReady) Color(0xFFFDE047) else Color(0x44FFFFFF),
                            shape = CircleShape,
                        )
                        .clickable { performAttack(AttackType.SPECIAL) },
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        LightningIconCanvas(
                            color = if (specialReady) Color.White else Color(0x80E2E8F0),
                            size = 26.dp,
                        )
                        Text(
                            text = if (specialReady) "READY" else "$p1Energy%",
                            color = if (specialReady) Color(0xFFFDE047) else TextMuted,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Black,
                        )
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        RoundCombatButton("JUMP", Color(0xFF334155)) { lastLog = "$playerName jumped!" }
                        RoundCombatButton("BLK", Color(0xFF0369A1)) { lastLog = "$playerName blocking" }
                        RoundCombatButton("H.P", Color(0xFF991B1B)) { performAttack(AttackType.HEAVY_PUNCH) }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        RoundCombatButton("LP", Color(0xFFBE123C)) { performAttack(AttackType.PUNCH) }
                        RoundCombatButton("LK", Color(0xFFB45309)) { performAttack(AttackType.KICK) }
                        RoundCombatButton("H.K", Color(0xFF9A3412)) { performAttack(AttackType.HEAVY_KICK) }
                    }
                }
            }
        }
    }
}

@Composable
private fun VirtualJoystick(onMoveX: (Float) -> Unit) {
    var knob by remember { mutableStateOf(Offset.Zero) }
    val maxRadius = 42f
    Box(
        modifier = Modifier
            .size(104.dp)
            .clip(CircleShape)
            .background(Color(0x80090D16))
            .border(2.dp, AccentGold.copy(alpha = 0.5f), CircleShape)
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragEnd = {
                        knob = Offset.Zero
                        onMoveX(0f)
                    },
                    onDragCancel = {
                        knob = Offset.Zero
                        onMoveX(0f)
                    },
                    onDrag = { change, dragAmount ->
                        change.consume()
                        val raw = knob + dragAmount
                        val dist = hypot(raw.x, raw.y)
                        val clamped = min(dist, maxRadius)
                        val angle = atan2(raw.y, raw.x)
                        knob = Offset(cos(angle) * clamped, sin(angle) * clamped)
                        onMoveX((knob.x / maxRadius).coerceIn(-1f, 1f))
                    },
                )
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .offset { IntOffset(knob.x.roundToInt(), knob.y.roundToInt()) }
                .size(44.dp)
                .clip(CircleShape)
                .background(Brush.verticalGradient(listOf(Color(0xFF64748B), Color(0xFF1E293B))))
                .border(1.5.dp, AccentGold.copy(alpha = 0.8f), CircleShape)
        )
    }
}

@Composable
private fun RoundCombatButton(label: String, tint: Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(50.dp)
            .clip(CircleShape)
            .background(Brush.verticalGradient(listOf(tint, Color(0xFF0B0F1A))))
            .border(1.5.dp, Color(0x66FFFFFF), CircleShape)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, color = Color.White, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun LightningIconCanvas(color: Color, size: Dp = 24.dp) {
    Canvas(modifier = Modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val bolt = Path().apply {
            moveTo(w * 0.58f, h * 0.08f)
            lineTo(w * 0.22f, h * 0.55f)
            lineTo(w * 0.48f, h * 0.55f)
            lineTo(w * 0.42f, h * 0.92f)
            lineTo(w * 0.78f, h * 0.44f)
            lineTo(w * 0.52f, h * 0.44f)
            close()
        }
        drawPath(bolt, color = color)
    }
}

@Composable
private fun MultiplayerLayout(
    playerName: String,
    opponentName: String,
    status: String,
    roomCode: String,
    onEditPlayerName: () -> Unit,
    onHostRoom: (String) -> Unit,
    onJoinRoom: (String, String) -> Unit,
    onEnterLobby: () -> Unit,
    onBack: () -> Unit,
) {
    var ipInput by remember { mutableStateOf("192.168.43.1") }
    var codeInput by remember { mutableStateOf(roomCode.ifEmpty { "482910" }) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 32.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("LOCAL WI-FI LAN MULTIPLAYER", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Row(
                modifier = Modifier
                    .background(Color(0x80000000), RoundedCornerShape(6.dp))
                    .border(1.dp, AccentGold.copy(alpha = 0.5f), RoundedCornerShape(6.dp))
                    .clickable(onClick = onEditPlayerName)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(playerName, color = AccentGold, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                PencilIconCanvas(color = AccentGold, size = 12.dp)
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .background(SurfaceCard, RoundedCornerShape(10.dp))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("HOST ROOM — $playerName", color = AccentGold, fontWeight = FontWeight.Bold)
                Text("Code: $codeInput", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Black)
                Text("Opponent: $opponentName", color = TextMuted, fontSize = 12.sp)
                Button(onClick = { onHostRoom(codeInput) }) { Text("START HOST SERVER") }
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .background(SurfaceCard, RoundedCornerShape(10.dp))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("JOIN ROOM", color = Color(0xFF38BDF8), fontWeight = FontWeight.Bold)
                OutlinedTextField(value = ipInput, onValueChange = { ipInput = it }, label = { Text("Host IP") }, singleLine = true)
                OutlinedTextField(value = codeInput, onValueChange = { codeInput = it }, label = { Text("6-Digit Code") }, singleLine = true)
                Button(onClick = { onJoinRoom(ipInput, codeInput) }) { Text("CONNECT") }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = onBack) { Text("BACK") }
            Text(status, color = TextMuted, fontSize = 12.sp)
            Button(onClick = onEnterLobby) { Text("LOBBY") }
        }

        DeveloperCreditFooter(modifier = Modifier.align(Alignment.CenterHorizontally))
    }
}

@Composable
private fun SettingsLayout(
    qualityTier: QualityTier,
    onSelectQuality: (QualityTier) -> Unit,
    onBack: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 32.dp, vertical = 22.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Text("GRAPHICS & PERFORMANCE SETTINGS", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Rendering Quality Preset (Filament PCF / SSAO / Bloom / Dynamic Resolution)", color = TextMuted, fontSize = 13.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf(QualityTier.LOW, QualityTier.MEDIUM, QualityTier.HIGH).forEach { tier ->
                    FilterChip(
                        selected = qualityTier == tier,
                        onClick = { onSelectQuality(tier) },
                        label = { Text(tier.name) },
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = onBack) { Text("BACK") }
            DeveloperCreditFooter()
        }
    }
}

@Composable
private fun ExitConfirmLayout(
    onConfirmExit: () -> Unit,
    onCancel: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text("EXIT ULTIMATE FIGHTER 3D?", color = TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Black)
        Spacer(Modifier.height(18.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            OutlinedButton(onClick = onCancel) { Text("CANCEL") }
            Button(
                onClick = onConfirmExit,
                colors = ButtonDefaults.buttonColors(containerColor = AccentRed),
            ) { Text("EXIT GAME") }
        }
        Spacer(Modifier.height(32.dp))
        DeveloperCreditFooter()
    }
}
