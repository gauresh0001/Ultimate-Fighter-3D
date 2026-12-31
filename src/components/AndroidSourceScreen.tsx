import { useState } from 'react';
import { ArrowLeft, Check, Copy, Download, FileCode2 } from 'lucide-react';
import { ANDROID_BLUEPRINT_FILES } from '../android/androidBlueprint';
import { audioManager } from '../audio/AudioManager';

interface AndroidSourceScreenProps {
  onBack: () => void;
}

export function AndroidSourceScreen({ onBack }: AndroidSourceScreenProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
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
          className="flex items-center gap-2 px-3 py-1.5 rounded border border-white/15 bg-black/60 hover:border-white/35 text-xs font-medium text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Menu
        </button>

        <div className="text-center">
          <h2 className="font-display text-lg md:text-xl font-bold italic tracking-wider text-white uppercase">
            Android Kotlin Blueprint
          </h2>
          <p className="text-[11px] text-slate-400">
            Reference native Kotlin · Jetpack Compose · Google Filament · Wi-Fi LAN Socket modules
          </p>
        </div>

        <div className="flex items-center gap-2">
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
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-4 mt-4">
        {/* File tree sidebar */}
        <aside className="w-72 shrink-0 flex flex-col gap-1.5 overflow-y-auto pr-1">
          {ANDROID_BLUEPRINT_FILES.map((item, idx) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                audioManager.playMenuHover();
                setSelectedIdx(idx);
              }}
              className={`text-left p-2.5 rounded border transition-colors cursor-pointer ${
                idx === selectedIdx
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

        {/* Source viewer */}
        <div className="flex-1 min-w-0 bg-[#0d111a] border border-white/12 rounded overflow-hidden flex flex-col">
          <div className="px-4 py-2 bg-black/50 border-b border-white/10 text-xs font-mono text-slate-400">
            {file.path}
          </div>
          <pre className="flex-1 overflow-auto p-4 text-xs font-mono text-slate-200 leading-relaxed select-text">
            <code>{file.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
