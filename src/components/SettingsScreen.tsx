import { useRef } from 'react';
import { ArrowLeft, Box, RotateCcw, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { audioManager } from '../audio/AudioManager';
import { StudioCredit } from './StudioCredit';
import {
  FIGHTER_LIST,
  FighterId,
  GameSettings,
  GRAPHICS_PRESETS,
  GraphicsQuality,
  RenderScale,
  TextureQuality,
  TierOption,
} from '../game/types';
import {
  clearTripoGlb,
  getImportedTripoModel,
  registerTripoGlb,
} from '../graphics/TripoAssetLoader';
import { DEFAULT_SETTINGS } from '../storage/SettingsRepository';

interface SettingsScreenProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onTripoChanged: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  onChange,
  onTripoChanged,
  onBack,
}: SettingsScreenProps) {
  const fileInputsRef = useRef<Partial<Record<FighterId, HTMLInputElement | null>>>({});

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const applyPreset = (preset: GraphicsQuality) => {
    audioManager.playMenuSelect();
    onChange({
      ...settings,
      graphicsQuality: preset,
      ...GRAPHICS_PRESETS[preset],
    });
  };

  const renderTierSelector = (
    label: string,
    value: TierOption,
    onSelect: (v: TierOption) => void,
    options: TierOption[] = ['off', 'low', 'medium', 'high'],
  ) => (
    <div>
      <div className="text-[11px] text-slate-300 mb-1">{label}</div>
      <div className={`grid gap-1 ${options.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => {
              audioManager.playMenuHover();
              onSelect(opt);
            }}
            className={`py-1 rounded-xs border text-[10px] font-display font-bold uppercase cursor-pointer transition-colors ${
              value === opt
                ? 'border-amber-400 bg-amber-500 text-black'
                : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/30'
            }`}
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-6 bg-[#090b10]/95 overflow-y-auto">
      <div className="flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            audioManager.playMenuSelect();
            onBack();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Menu
        </button>
        <h2 className="font-display text-xl md:text-2xl font-bold italic tracking-wider text-white uppercase">
          Settings & Graphics Pipeline
        </h2>
        <button
          type="button"
          onClick={() => {
            audioManager.playMenuSelect();
            onChange({ ...DEFAULT_SETTINGS });
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/15 text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4 flex-1 min-h-0 overflow-y-auto">
        {/* Column 1: Advanced Graphics Pipeline */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-4 flex flex-col gap-3">
          <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider">
            Rendering Presets & Effects
          </h3>

          <div>
            <div className="text-[11px] text-slate-300 mb-1">Graphics Quality Preset</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => applyPreset(q)}
                  className={`py-1.5 rounded-xs border text-xs font-display font-bold uppercase cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'border-rose-400 bg-rose-600 text-white'
                      : 'border-white/15 bg-black/40 text-slate-300 hover:border-white/30'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {renderTierSelector('Shadow Quality (PCF Soft)', settings.shadowQuality, (v) =>
            update({ shadowQuality: v }),
          )}
          {renderTierSelector('Ambient Occlusion', settings.aoQuality, (v) =>
            update({ aoQuality: v }),
          )}
          {renderTierSelector('Emissive Bloom', settings.bloomQuality, (v) =>
            update({ bloomQuality: v }),
          )}

          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-[11px] text-slate-200 font-medium">HDR Environment Lighting</div>
              <div className="text-[10px] text-slate-500">Per-arena PMREM HDRI reflections</div>
            </div>
            <button
              type="button"
              onClick={() => {
                audioManager.playMenuSelect();
                update({ hdrEnvironment: !settings.hdrEnvironment });
              }}
              className={`px-3 py-1 rounded-xs border text-[11px] font-display font-bold uppercase cursor-pointer ${
                settings.hdrEnvironment
                  ? 'border-sky-400 bg-sky-600 text-white'
                  : 'border-white/15 bg-black/40 text-slate-400'
              }`}
            >
              {settings.hdrEnvironment ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Column 2: Performance, Audio & Controls */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-4 flex flex-col gap-3">
          <h3 className="font-display text-sm font-bold text-sky-400 uppercase tracking-wider">
            GPU Tuning & Match Rules
          </h3>

          {renderTierSelector(
            'Texture Quality (Albedo / PBR Maps)',
            settings.textureQuality,
            (v) => update({ textureQuality: v as TextureQuality }),
            ['low', 'medium', 'high'],
          )}

          <div>
            <div className="text-[11px] text-slate-300 mb-1">Render Resolution Scale</div>
            <div className="grid grid-cols-3 gap-1">
              {([0.65, 0.85, 1.0] as RenderScale[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => update({ renderScale: s })}
                  className={`py-1 rounded-xs border text-[11px] font-mono cursor-pointer ${
                    settings.renderScale === s
                      ? 'border-sky-400 bg-sky-600 text-white'
                      : 'border-white/15 bg-black/40 text-slate-300'
                  }`}
                >
                  {Math.round(s * 100)}%
                </button>
              ))}
            </div>
          </div>

          {renderTierSelector(
            'Effects Quality (Particles / Weather)',
            settings.effectsQuality,
            (v) => update({ effectsQuality: v as GraphicsQuality }),
            ['low', 'medium', 'high'],
          )}

          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-bold uppercase tracking-wider text-slate-200">
                Audio
              </span>
              <button
                type="button"
                onClick={() => update({ muted: !settings.muted })}
                className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                  settings.muted
                    ? 'border-rose-500/60 bg-rose-950/60 text-rose-300'
                    : 'border-white/15 bg-black/40 text-slate-200'
                }`}
              >
                {settings.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                {settings.muted ? 'Muted' : 'On'}
              </button>
            </div>
            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Music</span>
                <span className="font-mono tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update({ musicVolume: Number(e.target.value) })}
                className="w-full accent-rose-500"
              />
            </label>
            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>SFX</span>
                <span className="font-mono tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <div className="text-[10px] text-slate-400 mb-1">Touch Controls</div>
              <div className="grid grid-cols-3 gap-1">
                {(['auto', 'always', 'off'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => update({ showTouchControls: t })}
                    className={`py-1 rounded-xs border text-[10px] uppercase cursor-pointer ${
                      settings.showTouchControls === t
                        ? 'border-sky-400 bg-sky-600 text-white'
                        : 'border-white/15 bg-black/40 text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 mb-1">Match Format</div>
              <div className="grid grid-cols-3 gap-1">
                {[1, 2, 3].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => update({ roundsToWin: r })}
                    className={`py-1 rounded-xs border text-[10px] font-mono cursor-pointer ${
                      settings.roundsToWin === r
                        ? 'border-rose-400 bg-rose-600 text-white'
                        : 'border-white/15 bg-black/40 text-slate-300'
                    }`}
                  >
                    BO{r * 2 - 1}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Column 3: Tripo GLB / glTF Asset-Import Pipeline */}
        <div className="bg-[#111520] border border-white/12 rounded-md p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-emerald-400" />
            <h3 className="font-display text-sm font-bold text-emerald-400 uppercase tracking-wider">
              Tripo GLB / glTF Import
            </h3>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Import your own Tripo-generated <span className="font-mono text-slate-200">.glb</span> or{' '}
            <span className="font-mono text-slate-200">.gltf</span> fighter models from disk. Models are normalized, grounded, and PBR-lit live in the arena; otherwise procedural 3D fighters are used.
          </p>

          <div className="space-y-2">
            {FIGHTER_LIST.map((f) => {
              const imported = getImportedTripoModel(f.id);
              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 p-2 rounded border border-white/10 bg-black/40"
                >
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold text-white">{f.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {imported ? imported.fileName : 'Procedural 3D rig'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      ref={(el) => {
                        fileInputsRef.current[f.id] = el;
                      }}
                      type="file"
                      accept=".glb,.gltf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          registerTripoGlb(f.id, file);
                          onTripoChanged();
                        }
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputsRef.current[f.id]?.click()}
                      className="flex items-center gap-1 px-2 py-1 rounded border border-white/20 bg-slate-800 hover:border-emerald-400 text-[10px] text-slate-200 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      Load
                    </button>
                    {imported && (
                      <button
                        type="button"
                        onClick={() => {
                          clearTripoGlb(f.id);
                          onTripoChanged();
                        }}
                        className="p-1 rounded border border-rose-500/40 text-rose-400 hover:bg-rose-950/60 cursor-pointer"
                        aria-label={`Remove custom model for ${f.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500 shrink-0">
        <span>Graphics changes apply live without restarting. Preferences save automatically on this device.</span>
        <StudioCredit className="opacity-75 shrink-0" />
      </div>
    </div>
  );
}
