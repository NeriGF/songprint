'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { TruthfulDNAStats, WorldBiome } from '../lib/music-dna';
import { AudioSourceManager, AudioSourceType } from '../lib/audio-source-manager';
import { saveToHistory } from '../lib/history-store';
import AudioLiveAnalyzer from '../components/AudioLiveAnalyzer';
import CanvasPainter, { BrushDebugInfo } from '../components/CanvasPainter';

export default function Home() {
  const [isClient, setIsClient] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [debugInfo, setDebugInfo] = useState<BrushDebugInfo | null>(null);
  const [liveStats, setLiveStats] = useState<TruthfulDNAStats | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  
  const [baseImage, setBaseImage] = useState<string | null>(null);
  const [isGeneratingArt, setIsGeneratingArt] = useState(false);
  const [artPrompt, setArtPrompt] = useState('');
  const hasTriggeredArt = useRef(false);
  
  const [sourceType, setSourceType] = useState<AudioSourceType>('microphone');
  const [testFile, setTestFile] = useState<File | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [clearTrigger, setClearTrigger] = useState(0);
  
  const [motionIntensity, setMotionIntensity] = useState(100);
  const [glowIntensity, setGlowIntensity] = useState(100);
  const [particleIntensity, setParticleIntensity] = useState(100);
  
  const [showDebug, setShowDebug] = useState(false);
  
  const audioManager = useRef<AudioSourceManager | null>(null);

  useEffect(() => {
    setIsClient(true);
    audioManager.current = new AudioSourceManager();
    return () => {
      audioManager.current?.cleanup();
    };
  }, []);

  const startListening = async () => {
    setErrorMsg('');
    if (clearTrigger === 0) {
      setLiveStats(null);
    }
    setIsLocked(false);
    setDebugInfo(null);
    setBaseImage(null);
    hasTriggeredArt.current = false;
    setArtPrompt('');

    try {
      if (sourceType === 'uploaded_file') {
        if (!testFile) {
          setErrorMsg('Please select a file first.');
          return;
        }
        const node = await audioManager.current?.initialize('uploaded_file', testFile, handleStopMusic);
        if (node) {
          setAnalyser(node);
          setIsPlaying(true);
        }
      } else {
        const node = await audioManager.current?.initialize(sourceType, null);
        if (node) {
          setAnalyser(node);
          setIsPlaying(true);
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to start audio source.');
    }
  };

  const handleStopMusic = () => {
    if (!isPlaying) return;
    setIsPlaying(false);
    audioManager.current?.cleanup();
  };

  const handleLockArt = () => {
    setIsLocked(true);
    
    // Save to localStorage quietly
    if (liveStats) {
      let imageUrl = '';
      const canvas = document.querySelector('canvas');
      if (canvas) {
         try { imageUrl = canvas.toDataURL('image/jpeg', 0.8); } catch(e) {}
      }
      saveToHistory({
        id: Date.now().toString(),
        fingerprintName: testFile ? testFile.name : `Live Session ${new Date().toLocaleTimeString()}`,
        stats: liveStats,
        imageUrl
      });
    }
  };

  const handleContinuePainting = () => {
    // Kept for backward compatibility if needed, but not used since button becomes unclickable
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Share link copied to clipboard!');
  };

  const handleDownload = () => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
      try {
        const url = canvas.toDataURL('image/jpeg', 0.9);
        const a = document.createElement('a');
        a.href = url;
        a.download = `songprint-world-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } catch(e) {
        alert('Failed to download image (CORS or canvas error).');
      }
    }
  };

  const handleRecordDemo = () => {
    alert('Recording feature is coming soon!');
  };

  const handleClearWorld = () => {
    handleStopMusic();
    setClearTrigger(prev => prev + 1);
    setAnalyser(null);
    setLiveStats(null);
    setIsLocked(false);
  };

  const handleStartNewWorld = () => {
    handleClearWorld();
    setBaseImage(null);
    hasTriggeredArt.current = false;
    startListening();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setTestFile(selected);
      setSourceType('uploaded_file');
      handleClearWorld();
      setBaseImage(null);
      hasTriggeredArt.current = false;
    }
  };

  const handleStatsUpdate = useCallback((stats: TruthfulDNAStats) => {
    setLiveStats(stats);
    
    // Trigger AI Generation ONCE when biome locks
    if (stats.worldBiome !== 'Unknown' && stats.aiPrompt && !hasTriggeredArt.current && !baseImage && isPlaying) {
      hasTriggeredArt.current = true;
      setIsGeneratingArt(true);
      
      fetch('/api/generate-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: stats.aiPrompt })
      })
      .then(res => res.json())
      .then(data => {
        setIsGeneratingArt(false);
        if (data.error) {
           setErrorMsg("AI world generation is temporarily unavailable.");
        } else {
           setBaseImage(data.imageUrl);
           setArtPrompt(data.finalPrompt);
        }
      })
      .catch(err => {
        setIsGeneratingArt(false);
        console.error("Art Error:", err);
      });
    }
  }, [isPlaying, baseImage]);

  if (!isClient) return null;

  return (
    <main style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', background: '#02040a', overflow: 'hidden', fontFamily: 'system-ui, sans-serif' }}>
      
      {/* HEADER */}
      <header style={{ padding: '1.5rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,0,0,0.5)', borderBottom: '1px solid rgba(255,255,255,0.1)', zIndex: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.8rem', color: '#fff', letterSpacing: '1px' }}>SongPrint</h1>
          <p style={{ margin: 0, color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Turn music into living AI worlds</p>
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'rgba(255,255,255,0.6)', fontSize: '0.8rem', cursor: 'pointer', marginRight: '1rem' }}>
            <input type="checkbox" checked={showDebug} onChange={(e) => setShowDebug(e.target.checked)} style={{ cursor: 'pointer' }} />
            Show Analytics & Debug
          </label>
          <select 
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as AudioSourceType)}
            disabled={isPlaying}
            style={{ padding: '0.5rem 1rem', background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', outline: 'none' }}
          >
            <option value="microphone">Microphone</option>
            <option value="uploaded_file">MP3 / WAV File</option>
          </select>
          
          {sourceType === 'uploaded_file' && (
            <label style={{ padding: '0.5rem 1rem', background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '8px', cursor: 'pointer' }}>
              {testFile ? testFile.name.substring(0,20) : 'Select File'}
              <input type="file" accept="audio/*" onChange={handleFileUpload} style={{ display: 'none' }} disabled={isPlaying} />
            </label>
          )}

          {!isPlaying ? (
            <button onClick={startListening} style={{ padding: '0.5rem 2rem', background: '#45f3ff', color: '#000', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}>GENERATE WORLD FROM SONG</button>
          ) : (
            <button onClick={handleStopMusic} style={{ padding: '0.5rem 2rem', background: '#ff4444', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 800, cursor: 'pointer' }}>STOP MUSIC</button>
          )}
        </div>
      </header>

      {errorMsg && (
        <div style={{ background: 'rgba(255,0,0,0.8)', color: '#fff', padding: '0.5rem', textAlign: 'center', fontSize: '0.9rem', zIndex: 20 }}>
          {errorMsg}
        </div>
      )}

      {/* AUDIO PROCESSOR */}
      <AudioLiveAnalyzer analyser={analyser} isPlaying={isPlaying} onStatsUpdate={handleStatsUpdate} resetTrigger={clearTrigger} />

      {/* MAIN CONTENT AREA */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        
        {/* LEFT PANEL: Canvas */}
        <div style={{ flex: 1, position: 'relative', borderRight: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column' }}>
          
          <div style={{ flex: 1, position: 'relative' }}>
            <CanvasPainter 
               analyser={analyser} 
               isPlaying={isPlaying} 
               clearTrigger={clearTrigger} 
               biome={liveStats?.worldBiome || 'Unknown'} 
               isLocked={isLocked}
               baseImage={baseImage} 
               motionIntensity={motionIntensity}
               glowIntensity={glowIntensity}
               particleIntensity={particleIntensity}
               onDebugUpdate={setDebugInfo}
            />
            
            {/* AI LOADING OVERLAY */}
            {isGeneratingArt && (
              <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 20, background: 'rgba(0,0,0,0.8)' }}>
                 <div style={{ width: '40px', height: '40px', border: '3px solid rgba(69, 243, 255, 0.3)', borderTopColor: '#45f3ff', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                 <div style={{ color: '#45f3ff', marginTop: '1rem', letterSpacing: '3px', textTransform: 'uppercase' }}>Summoning AI World...</div>
                 <div style={{ color: 'rgba(255,255,255,0.5)', marginTop: '0.5rem', fontSize: '0.8rem' }}>Painting the base character concept</div>
              </div>
            )}
            
          </div>

          {/* CONTROLS */}
          <div style={{ padding: '1rem', background: 'rgba(0,0,0,0.8)', display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            
            {/* SLIDERS */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '8px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                  <span>Motion</span>
                  <span>{motionIntensity}%</span>
                </div>
                <input type="range" min="0" max="200" value={motionIntensity} onChange={(e) => setMotionIntensity(Number(e.target.value))} style={{ width: '100%', cursor: 'pointer', accentColor: '#45f3ff' }} />
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                  <span>Glow</span>
                  <span>{glowIntensity}%</span>
                </div>
                <input type="range" min="0" max="200" value={glowIntensity} onChange={(e) => setGlowIntensity(Number(e.target.value))} style={{ width: '100%', cursor: 'pointer', accentColor: '#45f3ff' }} />
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                  <span>Particles</span>
                  <span>{particleIntensity}%</span>
                </div>
                <input type="range" min="0" max="200" value={particleIntensity} onChange={(e) => setParticleIntensity(Number(e.target.value))} style={{ width: '100%', cursor: 'pointer', accentColor: '#45f3ff' }} />
              </div>
            </div>

            {/* MAIN BUTTONS */}
            <div style={{ display: 'flex', gap: '1rem' }}>
              {!isLocked ? (
                 <button onClick={handleLockArt} disabled={!isPlaying && !liveStats} style={{ flex: 1, padding: '0.8rem', background: '#45f3ff', border: 'none', color: '#000', borderRadius: '8px', cursor: 'pointer', fontWeight: 800 }}>LOCK ART</button>
              ) : (
                 <button style={{ flex: 1, padding: '0.8rem', background: 'transparent', border: '1px solid #45f3ff', color: '#45f3ff', borderRadius: '8px', cursor: 'default', fontWeight: 800 }}>ART DANCING</button>
              )}

              <button onClick={handleStartNewWorld} style={{ padding: '0.8rem', background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: '#fff', borderRadius: '8px', cursor: 'pointer' }}>START NEW SONG/WORLD</button>
              <button onClick={handleClearWorld} style={{ padding: '0.8rem', background: 'transparent', border: '1px solid rgba(255,0,0,0.3)', color: '#ff4444', borderRadius: '8px', cursor: 'pointer' }}>CLEAR WORLD</button>
            </div>

            {/* SHARE & EXPORT BUTTONS (ONLY SHOW WHEN LOCKED) */}
            {isLocked && (
              <div style={{ display: 'flex', gap: '1rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                <button onClick={handleCopyLink} style={{ flex: 1, padding: '0.6rem', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>Copy Share Link</button>
                <button onClick={handleDownload} style={{ flex: 1, padding: '0.6rem', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>Download Preview Image</button>
                <button onClick={handleRecordDemo} style={{ flex: 1, padding: '0.6rem', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>Record Demo Clip</button>
              </div>
            )}
            
          </div>

        </div>

        {/* RIGHT PANEL: Truthful DNA */}
        {showDebug && (
          <div style={{ width: '450px', background: 'rgba(10, 10, 15, 0.95)', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', overflowY: 'auto', borderLeft: '1px solid rgba(255,255,255,0.1)' }}>
          
          <div>
            <h2 style={{ color: '#fff', fontSize: '1.5rem', margin: '0 0 0.5rem 0' }}>Discovered Biome</h2>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: liveStats?.worldBiome === 'Unknown' ? 'rgba(255,255,255,0.2)' : '#45f3ff', textTransform: 'uppercase', letterSpacing: '2px' }}>
              {liveStats?.worldBiome || 'Waiting...'}
            </div>
            {artPrompt && (
               <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(69, 243, 255, 0.1)', borderLeft: '4px solid #45f3ff', color: '#fff', fontSize: '0.9rem', lineHeight: '1.5', fontStyle: 'italic' }}>
                 "{artPrompt}"
               </div>
            )}
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1.5rem' }}>
            <h2 style={{ color: '#fff', fontSize: '1.2rem', margin: '0 0 1rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <svg width="20" height="20" fill="none" stroke="#ffd24d" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              Truthful DNA Analytics
            </h2>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Average Energy</div>
                <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>{liveStats ? liveStats.avgEnergy : '0'}</div>
              </div>
              
              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Dynamic Range</div>
                <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>{liveStats?.dynamicRange || '--'}</div>
              </div>
              
              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Bass Dominance</div>
                <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>{liveStats?.bassDominance || '--'}</div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '0.3rem' }}>Brightness</div>
                <div style={{ color: '#fff', fontSize: '1.1rem', fontWeight: 600 }}>{liveStats?.brightness || '--'}</div>
              </div>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Strongest Peak At</span>
                <span style={{ color: '#fff', fontWeight: 600 }}>{liveStats?.peakTimestamp || '0:00'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Calmest Valley At</span>
                <span style={{ color: '#fff', fontWeight: 600 }}>{liveStats?.calmTimestamp || '0:00'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem' }}>Rhythm Estimate</span>
                <span style={{ color: '#ffd24d', fontWeight: 600 }}>{liveStats?.rhythmEstimate || 'Detecting...'}</span>
              </div>
            </div>
            
            <div style={{ marginTop: '1.5rem', background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', marginBottom: '1rem', letterSpacing: '1px', display: 'flex', alignItems: 'center' }}>
                <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" style={{ marginRight: '6px' }}><path strokeLinecap="round" strokeLinejoin="round" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" /></svg>
                Engine Debug Panel
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: 'rgba(255,255,255,0.4)' }}>Current Brush:</span>
                  <div style={{ color: debugInfo?.activeBrushes.length ? '#45f3ff' : 'rgba(255,255,255,0.3)', fontWeight: 600 }}>
                    {debugInfo?.activeBrushes.length ? debugInfo.activeBrushes.join(', ') : 'Waiting...'}
                  </div>
                </div>
                <div>
                  <span style={{ color: 'rgba(255,255,255,0.4)' }}>Target Zone:</span>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{debugInfo?.zone || '--'}</div>
                </div>
              </div>

              <div style={{ marginTop: '0.8rem', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', fontSize: '0.8rem', textAlign: 'center' }}>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.5rem', borderRadius: '6px' }}>
                  <div style={{ color: 'rgba(255,255,255,0.4)' }}>BASS</div>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{debugInfo?.bass || 0}</div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.5rem', borderRadius: '6px' }}>
                  <div style={{ color: 'rgba(255,255,255,0.4)' }}>MID</div>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{debugInfo?.mid || 0}</div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.3)', padding: '0.5rem', borderRadius: '6px' }}>
                  <div style={{ color: 'rgba(255,255,255,0.4)' }}>HIGH</div>
                  <div style={{ color: '#fff', fontWeight: 600 }}>{debugInfo?.high || 0}</div>
                </div>
              </div>

              <div style={{ marginTop: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
                <span style={{ color: 'rgba(255,255,255,0.4)' }}>Energy Spike Detected:</span>
                <span style={{ color: debugInfo?.spike ? '#ff4444' : 'rgba(255,255,255,0.3)', fontWeight: 600 }}>
                  {debugInfo?.spike ? 'YES (Burst)' : 'NO'}
                </span>
              </div>
            </div>
            
          </div>
        </div>
        )}
      </div>
    </main>
  );
}
