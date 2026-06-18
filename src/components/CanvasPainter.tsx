import React, { useRef, useEffect } from 'react';
import { WorldBiome } from '../lib/music-dna';

export interface BrushDebugInfo {
  activeBrushes: string[];
  zone: string;
  bass: number;
  mid: number;
  high: number;
  spike: boolean;
}

interface CanvasPainterProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  clearTrigger: number;
  biome: WorldBiome | null;
  isLocked: boolean;
  baseImage: string | null;
  motionIntensity: number;
  glowIntensity: number;
  particleIntensity: number;
  onDebugUpdate?: (debug: BrushDebugInfo) => void;
}

export default function CanvasPainter({ 
  analyser, isPlaying, clearTrigger, biome, isLocked, baseImage, 
  motionIntensity, glowIntensity, particleIntensity, onDebugUpdate 
}: CanvasPainterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reqIdRef = useRef<number>(0);
  
  const time = useRef(0);
  const imageObj = useRef<HTMLImageElement | null>(null);
  
  // Camera animation state
  const targetScale = useRef(1.0);
  const currentScale = useRef(1.0);
  const targetOffsetX = useRef(0);
  const currentOffsetX = useRef(0);
  const targetOffsetY = useRef(0);
  const currentOffsetY = useRef(0);
  const shakeX = useRef(0);
  const shakeY = useRef(0);
  const lightWaveAlpha = useRef(0);

  // Particles state
  const particles = useRef<Array<{x: number, y: number, vx: number, vy: number, life: number, maxLife: number, type: 'spark' | 'dust'}>>([]);

  useEffect(() => {
    if (baseImage) {
      const img = new Image();
      img.src = baseImage;
      img.onload = () => {
        imageObj.current = img;
        targetScale.current = 1.0;
        currentScale.current = 1.0;
        currentOffsetX.current = 0;
        targetOffsetX.current = 0;
        currentOffsetY.current = 0;
        targetOffsetY.current = 0;
      };
    } else {
      imageObj.current = null;
    }
  }, [baseImage]);

  const initCanvas = () => {
    if (canvasRef.current) {
      const parent = canvasRef.current.parentElement;
      if (parent) {
        canvasRef.current.width = parent.clientWidth;
        canvasRef.current.height = parent.clientHeight;
      }
    }
  };

  useEffect(() => {
    initCanvas();
    window.addEventListener('resize', initCanvas);
    return () => window.removeEventListener('resize', initCanvas);
  }, []);

  useEffect(() => {
    if (clearTrigger > 0) {
      time.current = 0;
      imageObj.current = null;
      particles.current = [];
    }
  }, [clearTrigger]);

  useEffect(() => {
    if (!analyser || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const draw = () => {
      analyser.getByteFrequencyData(dataArray);

      let bass = 0, mid = 0, high = 0, total = 0;
      for (let i = 0; i < 10; i++) bass += dataArray[i];
      for (let i = 10; i < 200; i++) mid += dataArray[i];
      for (let i = 200; i < 512; i++) high += dataArray[i];
      for (let i = 0; i < dataArray.length; i++) total += dataArray[i];

      const avgBass = bass / 10;
      const avgMid = mid / 190;
      const avgHigh = high / 312;
      const vol = total / dataArray.length;

      time.current += isPlaying ? 0.016 : 0.01;

      const activeEffects: string[] = [];
      let isSpike = avgBass > 230 && vol > 100;

      ctx.fillStyle = '#02040a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (imageObj.current) {
        const imgRatio = imageObj.current.width / imageObj.current.height;
        const canvasRatio = canvas.width / canvas.height;
        let drawWidth = canvas.width;
        let drawHeight = canvas.height;

        if (canvasRatio > imgRatio) {
            drawHeight = canvas.width / imgRatio;
        } else {
            drawWidth = canvas.height * imgRatio;
        }

        // --- CAMERA LOGIC ---
        // Notice we REMOVED the `!isLocked` check so art dances even when locked.
        if (isPlaying) {
           const motionMult = motionIntensity / 50; // Normalize 1.0 at 50%

           if (isSpike) {
              // Violent shake and massive zoom
              targetScale.current = 1.08 + Math.random() * 0.05 * motionMult;
              shakeX.current = (Math.random() - 0.5) * 40 * motionMult;
              shakeY.current = (Math.random() - 0.5) * 40 * motionMult;
              lightWaveAlpha.current = 0.8 * (glowIntensity / 100);
           } else if (avgBass > 180) {
              // Heavy bass scale pulse
              targetScale.current = 1.04 + (avgBass/255) * 0.04 * motionMult;
              shakeX.current = 0; shakeY.current = 0;
           } else if (vol < 60) {
              // Calm breathing zoom
              targetScale.current = 1.02 + Math.sin(time.current) * 0.02 * motionMult;
              shakeX.current = 0; shakeY.current = 0;
           } else {
              // Baseline
              targetScale.current = 1.0 + (avgBass/255) * 0.02 * motionMult;
              shakeX.current = 0; shakeY.current = 0;
           }

           // Mids: Slow continuous panning
           if (avgMid > 80) {
              targetOffsetX.current = Math.sin(time.current * 0.5) * 50 * motionMult;
              targetOffsetY.current = Math.cos(time.current * 0.3) * 30 * motionMult;
           }
        }

        // Smooth camera interpolation
        currentScale.current += (targetScale.current - currentScale.current) * 0.15;
        currentOffsetX.current += (targetOffsetX.current - currentOffsetX.current) * 0.05;
        currentOffsetY.current += (targetOffsetY.current - currentOffsetY.current) * 0.05;

        // Decay light waves & shakes
        lightWaveAlpha.current *= 0.9;
        shakeX.current *= 0.8;
        shakeY.current *= 0.8;

        if (currentScale.current > 1.02) activeEffects.push('Camera Zoom/Pan');
        if (Math.abs(shakeX.current) > 5) activeEffects.push('Camera Shake');

        const scaledW = drawWidth * currentScale.current;
        const scaledH = drawHeight * currentScale.current;
        const baseOffsetX = (canvas.width - scaledW) / 2;
        const baseOffsetY = (canvas.height - scaledH) / 2;

        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(
            imageObj.current, 
            baseOffsetX + currentOffsetX.current + shakeX.current, 
            baseOffsetY + currentOffsetY.current + shakeY.current, 
            scaledW, 
            scaledH
        );

        // --- OVERLAYS ---
        if (isPlaying) {
           const glowMult = glowIntensity / 100;
           const partMult = particleIntensity / 100;

           // 1. Light Wave Distortion (Spikes)
           if (lightWaveAlpha.current > 0.01) {
              activeEffects.push('Light Wave Bloom');
              ctx.globalCompositeOperation = 'hard-light';
              const waveGrad = ctx.createLinearGradient(
                 0, canvas.height/2 + Math.sin(time.current*10)*100, 
                 canvas.width, canvas.height/2 + Math.cos(time.current*10)*100
              );
              waveGrad.addColorStop(0, `hsla(${time.current*50}, 100%, 70%, ${lightWaveAlpha.current})`);
              waveGrad.addColorStop(0.5, 'transparent');
              waveGrad.addColorStop(1, `hsla(${time.current*50 + 180}, 100%, 70%, ${lightWaveAlpha.current})`);
              ctx.fillStyle = waveGrad;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
           }

           // 2. Glow Pulse (Bass)
           if (avgBass > 150) {
              activeEffects.push('Glow Pulse');
              ctx.globalCompositeOperation = 'screen';
              const pulseGrad = ctx.createRadialGradient(canvas.width/2, canvas.height/2, 0, canvas.width/2, canvas.height/2, canvas.width);
              pulseGrad.addColorStop(0, `rgba(255,255,255,${(avgBass/255) * 0.25 * glowMult})`);
              pulseGrad.addColorStop(1, 'transparent');
              ctx.fillStyle = pulseGrad;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
           }

           // 3. Shimmer (Mids)
           if (avgMid > 100) {
              activeEffects.push('Shimmer Wash');
              ctx.globalCompositeOperation = 'overlay';
              const shimmer = Math.random() * (avgMid / 255) * 0.4 * glowMult;
              ctx.fillStyle = `hsla(${(time.current * 40) % 360}, 60%, 50%, ${shimmer})`;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
           }

           // 4. Fog Drift (Calm / Mids)
           if (vol < 80) {
              activeEffects.push('Fog Drift');
              ctx.globalCompositeOperation = 'screen';
              const fogPulse = Math.sin(time.current * 2) * 0.3 * glowMult;
              const fogGrad = ctx.createLinearGradient(0, canvas.height, 0, canvas.height * 0.2);
              fogGrad.addColorStop(0, `rgba(180, 210, 255, ${0.15 + fogPulse})`);
              fogGrad.addColorStop(1, 'transparent');
              ctx.fillStyle = fogGrad;
              ctx.fillRect(0, 0, canvas.width, canvas.height);
           }

           // 5. Sparks and Glowing Dust (Highs & Spikes)
           if (avgHigh > 60 && partMult > 0) {
              activeEffects.push('Sparks & Dust');
              ctx.globalCompositeOperation = 'screen';
              const spawnCount = Math.floor((avgHigh/20) * partMult);
              for(let i=0; i<spawnCount; i++) {
                 const isSpark = Math.random() > 0.5;
                 particles.current.push({
                    x: Math.random() * canvas.width,
                    y: isSpark ? canvas.height + 10 : Math.random() * canvas.height,
                    vx: isSpark ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 1,
                    vy: isSpark ? -(Math.random() * 5 + 3) : (Math.random() - 0.5) * 1 - 1,
                    life: 0,
                    maxLife: Math.random() * 100 + 50,
                    type: isSpark ? 'spark' : 'dust'
                 });
              }
           }
        }
      }

      // Update & Draw Particles (Always running if particles exist)
      if (particles.current.length > 0) {
         ctx.globalCompositeOperation = 'screen';
         for (let i = particles.current.length - 1; i >= 0; i--) {
            const p = particles.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life++;
            if (p.life > p.maxLife) {
               particles.current.splice(i, 1);
            } else {
               const alpha = 1 - (p.life / p.maxLife);
               ctx.globalAlpha = alpha;
               
               if (p.type === 'spark') {
                  ctx.fillStyle = `rgba(255, 230, 150, ${alpha})`;
                  ctx.fillRect(p.x, p.y, 3, 3);
               } else {
                  ctx.fillStyle = `rgba(100, 200, 255, ${alpha * 0.5})`;
                  ctx.beginPath();
                  ctx.arc(p.x, p.y, 4, 0, Math.PI*2);
                  ctx.fill();
               }
            }
         }
         ctx.globalAlpha = 1.0;
      }

      ctx.globalCompositeOperation = 'source-over';

      if (onDebugUpdate) {
        onDebugUpdate({
          activeBrushes: activeEffects.length > 0 ? activeEffects : ['None'],
          zone: 'Living Art',
          bass: Math.round(avgBass),
          mid: Math.round(avgMid),
          high: Math.round(avgHigh),
          spike: isSpike
        });
      }

      reqIdRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(reqIdRef.current);
  }, [isPlaying, analyser, biome, baseImage, motionIntensity, glowIntensity, particleIntensity, onDebugUpdate]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {!baseImage && biome === 'Unknown' && isPlaying && !isLocked && (
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 10, background: 'rgba(0,0,0,0.8)' }}>
           <div style={{ width: '40px', height: '40px', border: '3px solid rgba(69, 243, 255, 0.3)', borderTopColor: '#45f3ff', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
           <div style={{ color: '#45f3ff', marginTop: '1rem', letterSpacing: '3px', textTransform: 'uppercase' }}>Discovering Biome...</div>
           <div style={{ color: 'rgba(255,255,255,0.5)', marginTop: '0.5rem', fontSize: '0.8rem' }}>Listening to foundational patterns</div>
           <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
      )}
      <canvas 
        ref={canvasRef} 
        style={{ 
          width: '100%', 
          height: '100%', 
          display: 'block',
          boxShadow: 'inset 0 0 100px rgba(0,0,0,0.9)'
        }} 
      />
    </div>
  );
}
