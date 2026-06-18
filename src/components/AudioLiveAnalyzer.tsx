import React, { useEffect, useRef } from 'react';
import { MusicAnalyzer, TruthfulDNAStats } from '../lib/music-dna';

interface AudioLiveAnalyzerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  onStatsUpdate: (stats: TruthfulDNAStats) => void;
  resetTrigger?: number;
}

export default function AudioLiveAnalyzer({ analyser, isPlaying, onStatsUpdate, resetTrigger = 0 }: AudioLiveAnalyzerProps) {
  const reqIdRef = useRef<number>(0);
  const analyzer = useRef(new MusicAnalyzer());
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    if (resetTrigger > 0) {
      analyzer.current.reset();
    }
  }, [resetTrigger]);

  useEffect(() => {
    if (!isPlaying || !analyser) {
      cancelAnimationFrame(reqIdRef.current);
      return;
    }

    const loop = () => {
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(dataArray);
      
      const currentTime = analyser.context.currentTime;
      analyzer.current.analyzeFrame(dataArray, currentTime);
      
      const now = Date.now();
      if (now - lastUpdateRef.current > 500) {
         onStatsUpdate(analyzer.current.getDNA());
         lastUpdateRef.current = now;
      }

      reqIdRef.current = requestAnimationFrame(loop);
    };

    loop();

    return () => cancelAnimationFrame(reqIdRef.current);
  }, [isPlaying, analyser, onStatsUpdate]);

  return null; // Invisible component
}
