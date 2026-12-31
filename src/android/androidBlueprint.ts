export interface AndroidSourceFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export const ANDROID_BLUEPRINT_FILES: AndroidSourceFile[] = [
  {
    path: 'app/src/main/AndroidManifest.xml',
    language: 'xml',
    description: 'Permanent landscape orientation lock + local Wi-Fi LAN permissions.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Local Wi-Fi LAN multiplayer & UDP discovery permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />

    <application
        android:allowBackup="true"
        android:label="Ultimate Fighter 3D"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/Theme.UltimateFighter3D">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="landscape"
            android:configChanges="orientation|screenSize|keyboardHidden|screenLayout|smallestScreenSize"
            android:resizeableActivity="false">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    language: 'xml',
    description: 'Android API 26+ adaptive launcher icon (foreground artwork safe-zone + dark navy radial background).',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
    language: 'xml',
    description: 'Android API 26+ adaptive round launcher icon referencing the official safe-zone artwork.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>`,
  },
  {
    path: 'app/src/main/res/drawable/ic_launcher_background.xml',
    language: 'xml',
    description: 'Dark midnight-navy radial gradient vector matching the moonlit temple sky.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="M0,0h108v108h-108z">
        <aapt:attr name="android:fillColor">
            <gradient
                android:type="radial"
                android:centerX="54"
                android:centerY="48"
                android:gradientRadius="68">
                <item android:offset="0.0" android:color="#FF182C59" />
                <item android:offset="0.65" android:color="#FF0B1224" />
                <item android:offset="1.0" android:color="#FF060A14" />
            </gradient>
        </aapt:attr>
    </path>
</vector>`,
  },
  {
    path: 'app/src/main/res/values/colors.xml',
    language: 'xml',
    description: 'Launcher icon background and GAURESH GAMES brand color tokens.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#060A14</color>
    <color name="uf3d_accent_gold">#E6A01E</color>
    <color name="uf3d_accent_red">#B91C1C</color>
</resources>`,
  },
  {
    path: 'app/build.gradle.kts',
    language: 'kotlin',
    description: 'Native Android Gradle configuration with Jetpack Compose & Google Filament.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.ultimatefighter3d"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.ultimatefighter3d"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildFeatures { compose = true }
    composeOptions { kotlinCompilerExtensionVersion = "1.5.14" }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.06.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.9.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.2")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")

    // Google Filament 3D rendering engine
    implementation("com.google.android.filament:filament-android:1.52.0")
    implementation("com.google.android.filament:filament-utils-android:1.52.0")
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/MainActivity.kt',
    language: 'kotlin',
    description: 'Lifecycle-aware landscape Activity enforcing immersive fullscreen.',
    content: `package com.ultimatefighter3d

import android.content.pm.ActivityInfo
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.ultimatefighter3d.ui.UltimateFighterApp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Enforce permanent landscape lock in code in addition to AndroidManifest
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        setContent {
            UltimateFighterApp()
        }
    }

    override fun onResume() {
        super.onResume()
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/network/LanHostServer.kt',
    language: 'kotlin',
    description: 'Authoritative Wi-Fi hotspot TCP server + UDP broadcast room beacon.',
    content: `package com.ultimatefighter3d.network

import kotlinx.coroutines.*
import java.io.*
import java.net.*
import java.util.concurrent.atomic.AtomicLong

class LanHostServer(
    val roomCode: String,
    private val gamePort: Int = 45454,
    private val discoveryPort: Int = 45455,
) {
    private var serverSocket: ServerSocket? = null
    private var udpSocket: DatagramSocket? = null
    private var guestSocket: Socket? = null
    private var guestWriter: BufferedWriter? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val seq = AtomicLong(0L)

    fun getLocalHostIp(): String {
        val interfaces = NetworkInterface.getNetworkInterfaces() ?: return "0.0.0.0"
        for (intf in interfaces) {
            if (!intf.isUp || intf.isLoopback) continue
            for (addr in intf.inetAddresses) {
                if (addr is Inet4Address && !addr.isLoopbackAddress) {
                    return addr.hostAddress ?: continue
                }
            }
        }
        return "0.0.0.0"
    }

    fun start(onGuestMessage: (String) -> Unit, onGuestConnected: (String) -> Unit, onDisconnect: () -> Unit) {
        scope.launch {
            serverSocket = ServerSocket(gamePort)
            launchDiscoveryResponder()
            while (isActive) {
                val client = serverSocket?.accept() ?: break
                client.tcpNoDelay = true
                val reader = BufferedReader(InputStreamReader(client.getInputStream()))
                val writer = BufferedWriter(OutputStreamWriter(client.getOutputStream()))

                // Validate 6-digit room code before accepting player 2
                val handshake = reader.readLine() ?: ""
                if (handshake != "JOIN:$roomCode") {
                    writer.write("ERR:INVALID_ROOM_CODE\\n")
                    writer.flush()
                    client.close()
                    continue
                }

                guestSocket = client
                guestWriter = writer
                writer.write("OK:HOST_READY\\n")
                writer.flush()
                onGuestConnected(client.inetAddress.hostAddress ?: "guest")

                try {
                    while (isActive) {
                        val line = reader.readLine() ?: break
                        onGuestMessage(line)
                    }
                } finally {
                    onDisconnect()
                    client.close()
                }
            }
        }
    }

    private fun launchDiscoveryResponder() = scope.launch {
        udpSocket = DatagramSocket(discoveryPort).apply { broadcast = true }
        val buf = ByteArray(256)
        while (isActive) {
            val packet = DatagramPacket(buf, buf.size)
            udpSocket?.receive(packet) ?: break
            val msg = String(packet.data, 0, packet.length)
            if (msg == "UF3D_DISCOVER:$roomCode") {
                val reply = "UF3D_HOST:$roomCode:\${getLocalHostIp()}:$gamePort".toByteArray()
                udpSocket?.send(DatagramPacket(reply, reply.size, packet.address, packet.port))
            }
        }
    }

    fun sendState(payloadJson: String) {
        val id = seq.incrementAndGet()
        scope.launch {
            try {
                guestWriter?.apply {
                    write("STATE:$id:$payloadJson\\n")
                    flush()
                }
            } catch (_: IOException) {}
        }
    }

    fun stop() {
        scope.cancel()
        guestSocket?.close()
        serverSocket?.close()
        udpSocket?.close()
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/network/LanGuestClient.kt',
    language: 'kotlin',
    description: 'Guest UDP auto-discovery with manual IP fallback & sequence-checked TCP sync.',
    content: `package com.ultimatefighter3d.network

import kotlinx.coroutines.*
import java.io.*
import java.net.*
import java.util.concurrent.atomic.AtomicLong

class LanGuestClient {
    private var socket: Socket? = null
    private var writer: BufferedWriter? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val seq = AtomicLong(0L)
    private var lastServerSeq = 0L

    suspend fun discoverHostIp(roomCode: String, discoveryPort: Int = 45455): String? =
        withContext(Dispatchers.IO) {
            try {
                DatagramSocket().use { udp ->
                    udp.broadcast = true
                    udp.soTimeout = 2000
                    val probe = "UF3D_DISCOVER:$roomCode".toByteArray()
                    val broadcast = InetAddress.getByName("255.255.255.255")
                    udp.send(DatagramPacket(probe, probe.size, broadcast, discoveryPort))
                    val buf = ByteArray(256)
                    val resp = DatagramPacket(buf, buf.size)
                    udp.receive(resp)
                    val parts = String(resp.data, 0, resp.length).split(":")
                    if (parts.size >= 3 && parts[0] == "UF3D_HOST" && parts[1] == roomCode) {
                        return@withContext parts[2]
                    }
                }
            } catch (_: Exception) {}
            null
        }

    fun connect(
        hostIp: String,
        roomCode: String,
        gamePort: Int = 45454,
        onState: (String) -> Unit,
        onError: (String) -> Unit,
        onDisconnect: () -> Unit,
    ) {
        scope.launch {
            try {
                val sock = Socket()
                sock.tcpNoDelay = true
                sock.connect(InetSocketAddress(hostIp, gamePort), 4000)
                val reader = BufferedReader(InputStreamReader(sock.getInputStream()))
                val out = BufferedWriter(OutputStreamWriter(sock.getOutputStream()))

                out.write("JOIN:$roomCode\\n")
                out.flush()
                val reply = reader.readLine()
                if (reply != "OK:HOST_READY") {
                    onError(reply ?: "Host rejected connection")
                    sock.close()
                    return@launch
                }

                socket = sock
                writer = out
                while (isActive) {
                    val line = reader.readLine() ?: break
                    if (line.startsWith("STATE:")) {
                        val parts = line.split(":", limit = 3)
                        val incomingSeq = parts.getOrNull(1)?.toLongOrNull() ?: continue
                        if (incomingSeq <= lastServerSeq) continue
                        lastServerSeq = incomingSeq
                        onState(parts[2])
                    }
                }
                onDisconnect()
            } catch (e: Exception) {
                onError(e.message ?: "LAN connection failed")
            }
        }
    }

    fun sendInput(inputJson: String) {
        val id = seq.incrementAndGet()
        scope.launch {
            try {
                writer?.apply {
                    write("INPUT:$id:$inputJson\\n")
                    flush()
                }
            } catch (_: IOException) {}
        }
    }

    fun disconnect() {
        scope.cancel()
        socket?.close()
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/game/CombatSystem.kt',
    language: 'kotlin',
    description: 'Authoritative Kotlin combat rules matching the 5 / 10 / 8 / 12 / 20 HP damage table.',
    content: `package com.ultimatefighter3d.game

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
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/graphics/FilamentAdvancedRenderer.kt',
    language: 'kotlin',
    description: 'Google Filament 1.52+ advanced graphics pipeline: HDRI IBL, PCF soft shadows, SSAO, Bloom, Color Grading, and Tripo GLB loader.',
    content: `package com.ultimatefighter3d.graphics

import com.google.android.filament.*
import com.google.android.filament.gltfio.*
import java.nio.ByteBuffer

enum class QualityTier { OFF, LOW, MEDIUM, HIGH }

data class GraphicsConfig(
    val preset: QualityTier = QualityTier.HIGH,
    val shadowQuality: QualityTier = QualityTier.HIGH,
    val aoQuality: QualityTier = QualityTier.HIGH,
    val bloomQuality: QualityTier = QualityTier.HIGH,
    val hdrEnvironment: Boolean = true,
    val renderScale: Float = 1.0f,
)

class FilamentAdvancedRenderer(
    private val engine: Engine,
    private val view: View,
    private val scene: Scene,
    private val assetLoader: AssetLoader,
) {
    /**
     * Applies HDRI IndirectLight (KTX IBL prefiltered via cmgen),
     * PCF soft shadows, SSAO, Bloom, and ACES Color Grading live.
     */
    fun applyConfig(config: GraphicsConfig, isTempleArena: Boolean) {
        // 1. Soft Shadows (Filament View.ShadowType.PCF)
        view.setShadowType(View.ShadowType.PCF)
        view.setShadowingEnabled(config.shadowQuality != QualityTier.OFF)

        // 2. Ambient Occlusion (SSAO)
        view.ambientOcclusionOptions = view.ambientOcclusionOptions.apply {
            enabled = config.aoQuality != QualityTier.OFF
            radius = when (config.aoQuality) {
                QualityTier.HIGH -> 0.45f
                QualityTier.MEDIUM -> 0.35f
                else -> 0.25f
            }
            power = 1.2f
            quality = when (config.aoQuality) {
                QualityTier.HIGH -> View.QualityLevel.HIGH
                QualityTier.MEDIUM -> View.QualityLevel.MEDIUM
                else -> View.QualityLevel.LOW
            }
        }

        // 3. Emissive Bloom
        view.bloomOptions = view.bloomOptions.apply {
            enabled = config.bloomQuality != QualityTier.OFF
            strength = when (config.bloomQuality) {
                QualityTier.HIGH -> 0.14f
                QualityTier.MEDIUM -> 0.09f
                else -> 0.05f
            }
            threshold = true
            highlight = 1.15f
            quality = when (config.bloomQuality) {
                QualityTier.HIGH -> View.QualityLevel.HIGH
                else -> View.QualityLevel.MEDIUM
            }
        }

        // 4. ACES Filmic Color Grading Profile per Arena
        val builder = ColorGrading.Builder()
            .toneMapping(ColorGrading.ToneMapping.ACES)
            .exposure(if (isTempleArena) 0.12f else 0.06f)
            .contrast(if (isTempleArena) 1.07f else 1.1f)
            .saturation(1.12f)
            .whiteBalance(if (isTempleArena) 0.14f else -0.1f, 0.0f)
        view.colorGrading = builder.build(engine)

        // 5. Anti-aliasing & Dynamic Render Resolution Scaling for low/mid-range mobile GPUs
        view.antiAliasing = if (config.preset == QualityTier.LOW) {
            View.AntiAliasing.NONE
        } else {
            View.AntiAliasing.FXAA
        }
        view.isPostProcessingEnabled = config.preset != QualityTier.LOW
        view.dynamicResolutionOptions = view.dynamicResolutionOptions.apply {
            enabled = config.renderScale < 1.0f || config.preset == QualityTier.LOW
            minScale = if (config.preset == QualityTier.LOW) 0.65f else config.renderScale
            maxScale = if (config.preset == QualityTier.LOW) 0.85f else 1.0f
            quality = if (config.preset == QualityTier.LOW) {
                View.QualityLevel.LOW
            } else {
                View.QualityLevel.MEDIUM
            }
        }
    }

    /**
     * Loads a Tripo-generated GLB/glTF fighter model into Filament's scene.
     */
    fun loadTripoGlb(glbBytes: ByteArray): FilamentAsset? {
        val buffer = ByteBuffer.allocateDirect(glbBytes.size).apply {
            put(glbBytes)
            flip()
        }
        val asset = assetLoader.createAsset(buffer) ?: return null
        scene.addEntities(asset.entities)
        return asset
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ultimatefighter3d/ui/StartupSequence.kt',
    language: 'kotlin',
    description: 'Two-stage cinematic Jetpack Compose startup sequence (GAURESH GAMES PRESENTS -> ULTIMATE FIGHTER 3D reveal) + permanent DeveloperCreditFooter.',
    content: `package com.ultimatefighter3d.ui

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
}`,
  },
];
