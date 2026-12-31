package com.ultimatefighter3d.ui

import android.app.Activity
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ultimatefighter3d.game.AttackType
import com.ultimatefighter3d.game.CombatSystem
import com.ultimatefighter3d.graphics.QualityTier
import com.ultimatefighter3d.network.LanGuestClient
import com.ultimatefighter3d.network.LanHostServer
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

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
    val attackMult: Float,
    val defense: Float,
)

private val FIGHTER_ROSTER = listOf(
    FighterSpec("blaze", "BLAZE", "Flame Karate", Color(0xFFEF4444), 1.08f, 0.08f),
    FighterSpec("shadow", "SHADOW", "Shadow Ninjutsu", Color(0xFF38BDF8), 1.04f, 0.06f),
    FighterSpec("titan", "TITAN", "Iron Wrestling", Color(0xFFF59E0B), 1.15f, 0.16f),
    FighterSpec("nova", "NOVA", "Plasma Taekwondo", Color(0xFFA855F7), 1.06f, 0.10f),
)

private val BgDark = Color(0xFF060A14)
private val SurfaceCard = Color(0xFF101726)
private val AccentRed = Color(0xFFDC2626)
private val AccentGold = Color(0xFFE6A01E)
private val TextPrimary = Color(0xFFF1F5F9)
private val TextMuted = Color(0xFF94A3B8)

@Composable
fun UltimateFighterApp() {
    val context = LocalContext.current
    var screen by remember { mutableStateOf(GameScreen.STARTUP) }
    var mode by remember { mutableStateOf(GameMode.VS_CPU) }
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
                    onSelectMode = { chosen ->
                        mode = chosen
                        screen = GameScreen.CHARACTER_SELECT
                    },
                    onOpenMultiplayer = { screen = GameScreen.MULTIPLAYER },
                    onOpenSettings = { screen = GameScreen.SETTINGS },
                    onOpenExit = { screen = GameScreen.EXIT_CONFIRM },
                )

                GameScreen.CHARACTER_SELECT -> CharacterSelectLayout(
                    mode = mode,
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
                    p1 = selectedP1,
                    p2 = selectedP2,
                    isTempleArena = isTempleArena,
                    qualityTier = qualityTier,
                    onBack = { screen = GameScreen.MAIN_MENU },
                )

                GameScreen.MULTIPLAYER -> MultiplayerLayout(
                    status = lanStatus,
                    roomCode = activeRoomCode,
                    onHostRoom = { code ->
                        hostServer.value?.stop()
                        activeRoomCode = code
                        lanStatus = "Hosting room $code on port 45454"
                        val server = LanHostServer(roomCode = code)
                        hostServer.value = server
                        server.start(
                            onGuestMessage = {},
                            onGuestConnected = { ip -> lanStatus = "Opponent joined from $ip" },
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
                            onState = {},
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
        }
    }
}

@Composable
private fun MainMenuLayout(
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
            Text(
                text = "VER 1.0 • LANDSCAPE",
                color = AccentGold,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 2.sp,
            )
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
            Text("SELECT FIGHTER — ${mode.name.replace('_', ' ')}", color = TextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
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
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .height(132.dp)
                        .background(SurfaceCard, RoundedCornerShape(10.dp))
                        .border(
                            width = if (isSelected) 2.dp else 1.dp,
                            color = if (isSelected) fighter.color else Color(0xFF28344A),
                            shape = RoundedCornerShape(10.dp),
                        )
                        .clickable {
                            onSelectP1(fighter)
                            if (p2.id == fighter.id) {
                                onSelectP2(FIGHTER_ROSTER.first { it.id != fighter.id })
                            }
                        }
                        .padding(14.dp),
                    verticalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(fighter.name, color = fighter.color, fontSize = 18.sp, fontWeight = FontWeight.Black)
                    Text(fighter.style, color = TextMuted, fontSize = 12.sp)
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
    p1: FighterSpec,
    p2: FighterSpec,
    isTempleArena: Boolean,
    qualityTier: QualityTier,
    onBack: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    var p1Hp by remember { mutableIntStateOf(100) }
    var p2Hp by remember { mutableIntStateOf(100) }
    var p1Energy by remember { mutableIntStateOf(40) }
    var lastLog by remember { mutableStateOf("READY — ${if (isTempleArena) "ANCIENT TEMPLE" else "NIGHT CITY"} ($qualityTier)") }

    fun performAttack(attack: AttackType) {
        if (attack == AttackType.SPECIAL && p1Energy < 100) {
            lastLog = "Need 100% energy for SPECIAL"
            return
        }
        val dmg = CombatSystem.calculateDamage(
            attack = attack,
            attackerMultiplier = p1.attackMult,
            defenderDefense = p2.defense,
            defenderBlocking = false,
        )
        p2Hp = if (mode == GameMode.PRACTICE) (p2Hp - dmg).coerceAtLeast(10) else (p2Hp - dmg).coerceAtLeast(0)
        p1Energy = if (attack == AttackType.SPECIAL) 0 else (p1Energy + attack.energyGain).coerceAtMost(100)
        lastLog = "${p1.name} landed ${attack.name} for $dmg DMG"

        if (mode == GameMode.VS_CPU && p2Hp > 0) {
            scope.launch {
                delay(450L)
                val replyDmg = CombatSystem.calculateDamage(AttackType.PUNCH, p2.attackMult, p1.defense, false)
                p1Hp = (p1Hp - replyDmg).coerceAtLeast(0)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(20.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            Column(modifier = Modifier.weight(1f)) {
                Text("${p1.name} — $p1Hp HP", color = p1.color, fontWeight = FontWeight.Bold)
                LinearProgressIndicator(progress = { p1Hp / 100f }, modifier = Modifier.fillMaxWidth().height(10.dp), color = p1.color)
                Spacer(Modifier.height(4.dp))
                Text("ENERGY $p1Energy%", color = AccentGold, fontSize = 11.sp)
            }
            Column(modifier = Modifier.weight(1f), horizontalAlignment = Alignment.End) {
                Text("${p2.name} — $p2Hp HP", color = p2.color, fontWeight = FontWeight.Bold)
                LinearProgressIndicator(progress = { p2Hp / 100f }, modifier = Modifier.fillMaxWidth().height(10.dp), color = p2.color)
            }
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
            Text(
                text = when {
                    p2Hp <= 0 -> "${p1.name} WINS!"
                    p1Hp <= 0 -> "${p2.name} WINS!"
                    else -> lastLog
                },
                color = TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
            )
            Text("Filament GLB/IBL pipeline bound via FilamentAdvancedRenderer", color = TextMuted, fontSize = 11.sp)
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = onBack) { Text("MENU") }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { performAttack(AttackType.PUNCH) }) { Text("PUNCH") }
                Button(onClick = { performAttack(AttackType.HEAVY_PUNCH) }) { Text("HEAVY") }
                Button(onClick = { performAttack(AttackType.KICK) }) { Text("KICK") }
                Button(
                    onClick = { performAttack(AttackType.SPECIAL) },
                    colors = ButtonDefaults.buttonColors(containerColor = AccentGold),
                ) { Text("SPECIAL", color = Color.Black) }
            }
            if (p1Hp <= 0 || p2Hp <= 0) {
                Button(onClick = {
                    p1Hp = 100
                    p2Hp = 100
                    p1Energy = 40
                    lastLog = "REMATCH STARTED"
                }) { Text("REMATCH") }
            }
        }
    }
}

@Composable
private fun MultiplayerLayout(
    status: String,
    roomCode: String,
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
        Text("LOCAL WI-FI LAN MULTIPLAYER", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(18.dp)) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .background(SurfaceCard, RoundedCornerShape(10.dp))
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text("HOST ROOM", color = AccentGold, fontWeight = FontWeight.Bold)
                Text("Code: $codeInput", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Black)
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
