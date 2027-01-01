import { useState } from 'react';
import { ArrowLeft, Check, Copy, Download, FileCode2, Package } from 'lucide-react';
import { ANDROID_BLUEPRINT_FILES } from '../android/androidBlueprint';
import { audioManager } from '../audio/AudioManager';

interface AndroidSourceScreenProps {
  onBack: () => void;
}

const DENSITY_ROWS = [
  { bucket: 'mdpi', legacy: '48×48', adaptive: '108×108' },
  { bucket: 'hdpi', legacy: '72×72', adaptive: '162×162' },
  { bucket: 'xhdpi', legacy: '96×96', adaptive: '216×216' },
  { bucket: 'xxhdpi', legacy: '144×144', adaptive: '324×324' },
  { bucket: 'xxxhdpi', legacy: '192×192', adaptive: '432×432' },
];

export function AndroidSourceScreen({ onBack }: AndroidSourceScreenProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showIcons, setShowIcons] = useState(true);
  const [copied, setCopied] = useState(false);

  const file = ANDROID_BLUEPRINT_FILES[selectedIdx];

  const handleCopy = () => {
    void navigator.clipboard?.writeText(file.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() || 'source.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col bg-[#090b10] p-4 md:p-6">
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/12">
        <button
          type="button"
          onClick={() => {
            audioManager.playMenuSelect();
            onBack();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Menu
        </button>

        <div className="text-center min-w-0">
          <h2 className="font-display text-lg md:text-xl font-bold italic tracking-wider text-white uppercase truncate">
            Android Kotlin Blueprint & Icons
          </h2>
          <p className="text-[11px] text-slate-400 truncate">
            Native Kotlin · Jetpack Compose · Filament · Adaptive Launcher Icon Resources
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/api/download-source"
            download="ultimate-fighter-3d-v1.0.0-source.zip"
            onClick={() => audioManager.playMenuSelect()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-sky-400/50 bg-sky-600/20 hover:bg-sky-600/35 text-xs text-sky-300 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Source (.zip)
          </a>
          <a
            href="/android-icon-pack/ultimate-fighter-3d-android-icons.zip"
            download="ultimate-fighter-3d-android-icons.zip"
            onClick={() => audioManager.playMenuSelect()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-400/50 bg-emerald-600/20 hover:bg-emerald-600/35 text-xs text-emerald-300 cursor-pointer whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5" />
            Icon Pack (.zip)
          </a>
          {!showIcons && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/15 bg-slate-900 hover:border-amber-400/60 text-xs text-slate-200 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-amber-400/50 bg-amber-600/20 hover:bg-amber-600/35 text-xs text-amber-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download File
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-4 mt-4">
        {/* File tree sidebar */}
        <aside className="w-72 shrink-0 flex flex-col gap-1.5 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => {
              audioManager.playMenuHover();
              setShowIcons(true);
            }}
            className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
              showIcons
                ? 'border-emerald-400/70 bg-emerald-500/10 text-white'
                : 'border-white/10 bg-[#111520] text-slate-300 hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-mono truncate">
              <Package className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">res/mipmap-* (Launcher Icons)</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1 leading-snug">
              Official adaptive icons across mdpi to xxxhdpi, round icons & Play Store 512px PNG.
            </div>
          </button>

          {ANDROID_BLUEPRINT_FILES.map((item, idx) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                audioManager.playMenuHover();
                setShowIcons(false);
                setSelectedIdx(idx);
              }}
              className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                !showIcons && idx === selectedIdx
                  ? 'border-amber-400/70 bg-amber-500/10 text-white'
                  : 'border-white/10 bg-[#111520] text-slate-300 hover:border-white/25'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono truncate">
                <FileCode2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate">{item.path.split('/').pop()}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 leading-snug">
                {item.description}
              </div>
            </button>
          ))}
        </aside>

        {/* Main viewer */}
        {showIcons ? (
          <div className="flex-1 min-w-0 bg-[#0d111a] border border-white/12 rounded overflow-y-auto p-5 flex flex-col gap-5">
            <div>
              <h3 className="font-display text-sm font-bold text-amber-400 uppercase tracking-wider">
                Adaptive Launcher Icon Shape Verification
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Generated directly from your official artwork with zero replacement. Foreground is centered inside Android&apos;s 66dp safe zone over a matching midnight-navy radial background (#182C59 to #060A14).
              </p>
            </div>

            <div className="grid grid-cols-4 gap-4 max-w-2xl">
              <div className="flex flex-col items-center gap-2">
                <img
                  src="/icons/adaptive-viewport-288.png"
                  alt="Circle launcher icon preview"
                  className="w-24 h-24 rounded-full border border-white/15"
                />
                <span className="text-[11px] font-mono text-slate-300">Circle</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <img
                  src="/icons/adaptive-viewport-288.png"
                  alt="Squircle launcher icon preview"
                  className="w-24 h-24 rounded-[26px] border border-white/15"
                />
                <span className="text-[11px] font-mono text-slate-300">Squircle</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <img
                  src="/icons/adaptive-viewport-288.png"
                  alt="Rounded square launcher icon preview"
                  className="w-24 h-24 rounded-xl border border-white/15"
                />
                <span className="text-[11px] font-mono text-slate-300">Rounded Sq.</span>
              </div>
              <div className="flex flex-col items-center gap-2">
                <img
                  src="/icons/round-preview-288.png"
                  alt="Legacy round icon preview"
                  className="w-24 h-24 rounded-full"
                />
                <span className="text-[11px] font-mono text-slate-300">Legacy Round</span>
              </div>
            </div>

            <div className="bg-black/40 border border-white/10 rounded overflow-hidden">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-white/5 text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="px-3 py-2">Density</th>
                    <th className="px-3 py-2">ic_launcher / _round</th>
                    <th className="px-3 py-2">Foreground / Background</th>
                    <th className="px-3 py-2">Format</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {DENSITY_ROWS.map((row) => (
                    <tr key={row.bucket}>
                      <td className="px-3 py-1.5 text-amber-300">mipmap-{row.bucket}</td>
                      <td className="px-3 py-1.5">{row.legacy}</td>
                      <td className="px-3 py-1.5">{row.adaptive}</td>
                      <td className="px-3 py-1.5 text-slate-400">8-bit PNG (opt.)</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="px-3 py-1.5 text-emerald-300">Play Store</td>
                    <td className="px-3 py-1.5">512×512</td>
                    <td className="px-3 py-1.5">ic_launcher-playstore.png</td>
                    <td className="px-3 py-1.5 text-slate-400">8-bit PNG</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              This workspace runs the web preview without Java, Gradle, or the Android SDK, so it cannot compile an APK file directly inside project files. Use <span className="text-sky-300 font-mono">Source (.zip)</span> above for the complete updated web + native Android project, or push changes to GitHub to build and download <span className="text-amber-300 font-mono">UltimateFighter3D-debug-apk</span> from{' '}
              <a
                href="https://github.com/gauresh0001/Ultimate-Fighter-3D/actions/workflows/build-android-apk.yml"
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-300 underline hover:text-amber-200"
              >
                GitHub Actions
              </a>.
            </p>
          </div>
        ) : (
          <div className="flex-1 min-w-0 bg-[#0d111a] border border-white/12 rounded overflow-hidden flex flex-col">
            <div className="px-4 py-2 bg-black/50 border-b border-white/10 text-xs font-mono text-slate-400">
              {file.path}
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-slate-200 leading-relaxed select-text">
              <code>{file.content}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
