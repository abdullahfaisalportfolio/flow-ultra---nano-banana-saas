
import React, { useState } from 'react';
import { Scene } from '../types';
import { parseScriptToScenes, generateVideo } from '../services/geminiService';
import { DEFAULT_INGREDIENTS } from '../constants';

interface BulkEngineProps {
  onComplete: (urls: string[]) => void;
}

export const BulkEngine: React.FC<BulkEngineProps> = ({ onComplete }) => {
  const [script, setScript] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const startBulkGeneration = async () => {
    if (!script.trim()) return;
    setIsProcessing(true);
    
    try {
      const parsedPrompts = await parseScriptToScenes(script);
      const initialScenes = parsedPrompts.map((p, idx) => ({
        id: idx,
        prompt: p,
        status: 'pending' as const
      }));
      setScenes(initialScenes);

      const generatedUrls: string[] = [];
      
      for (let i = 0; i < initialScenes.length; i++) {
        setScenes(prev => prev.map(s => s.id === i ? { ...s, status: 'generating' } : s));
        try {
          const url = await generateVideo(initialScenes[i].prompt, DEFAULT_INGREDIENTS);
          generatedUrls.push(url);
          setScenes(prev => prev.map(s => s.id === i ? { ...s, status: 'done', url } : s));
        } catch (error) {
          setScenes(prev => prev.map(s => s.id === i ? { ...s, status: 'error' } : s));
        }
      }
      
      onComplete(generatedUrls);
    } catch (error) {
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-4 bg-zinc-950 p-6 rounded-2xl border border-zinc-800">
      <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
        Bulk Scene Engine
      </h3>
      <textarea
        className="w-full h-40 bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
        placeholder="Paste your story script here... Gemini will automatically split it into cinematic scenes."
        value={script}
        onChange={(e) => setScript(e.target.value)}
        disabled={isProcessing}
      />
      <button
        onClick={startBulkGeneration}
        disabled={isProcessing || !script.trim()}
        className="w-full py-3 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl font-semibold hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
      >
        {isProcessing ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-play"></i>}
        {isProcessing ? 'Generating Bulk Scenes...' : 'Process & Generate Video Series'}
      </button>

      {scenes.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-3">
          {scenes.map((scene) => (
            <div key={scene.id} className="flex items-center gap-4 p-3 bg-zinc-900 rounded-lg border border-zinc-800">
              <div className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-800 text-xs font-bold">
                {scene.id + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate text-zinc-300">{scene.prompt}</p>
              </div>
              <div className="text-xs uppercase font-bold tracking-wider">
                {scene.status === 'pending' && <span className="text-zinc-500">Queued</span>}
                {scene.status === 'generating' && <span className="text-blue-500 animate-pulse">Generating...</span>}
                {scene.status === 'done' && <span className="text-green-500">Complete</span>}
                {scene.status === 'error' && <span className="text-red-500">Failed</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
