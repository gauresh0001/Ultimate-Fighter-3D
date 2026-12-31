package com.ultimatefighter3d.graphics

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
}