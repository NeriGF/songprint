export type WorldBiome = 'Dreamscape' | 'Crystal Cavern' | 'Space' | 'City' | 'Ocean' | 'Forest' | 'Unknown';

export interface TruthfulDNAStats {
  worldBiome: WorldBiome;
  aiPrompt: string;
  avgEnergy: number;
  bassDominance: string;
  brightness: string;
  dynamicRange: string;
  peakTimestamp: string;
  calmTimestamp: string;
  rhythmEstimate: string;
  dropCount: number;
  calmSectionCount: number;
}

interface FrameData {
  time: number;
  energy: number;
  bass: number;
  mid: number;
  high: number;
}

export class MusicAnalyzer {
  private history: FrameData[] = [];
  private totalFrames = 0;
  private dropCount = 0;
  private calmSectionCount = 0;
  private lastBassSpikeTime = 0;
  private bassIntervals: number[] = [];
  private lockedBiome: WorldBiome | null = null;
  private aiPrompt = '';
  private lockTime = 0;

  public analyzeFrame(dataArray: Uint8Array, currentTime: number) {
    this.totalFrames++;
    if (this.totalFrames % 5 !== 0) return;

    let bass = 0, mid = 0, high = 0, total = 0;
    for (let i = 0; i < 10; i++) bass += dataArray[i];
    for (let i = 10; i < 200; i++) mid += dataArray[i];
    for (let i = 200; i < dataArray.length; i++) high += dataArray[i];
    for (let i = 0; i < dataArray.length; i++) total += dataArray[i];

    const energy = total / dataArray.length;
    const normalizedBass = bass / 10;
    const normalizedMid = mid / 190;
    const normalizedHigh = high / (dataArray.length - 200);

    // Drop detection
    if (this.history.length > 10) {
      const recentAvg = this.history.slice(-5).reduce((a, b) => a + b.energy, 0) / 5;
      const olderAvg = this.history.slice(-10, -5).reduce((a, b) => a + b.energy, 0) / 5;
      if (recentAvg - olderAvg > 50) this.dropCount++;
    }

    // Interval detection
    if (normalizedBass > 200) {
      if (this.lastBassSpikeTime > 0) {
         const interval = currentTime - this.lastBassSpikeTime;
         if (interval > 0.2 && interval < 3.0) { // Limit interval bounds
           this.bassIntervals.push(interval);
         }
      }
      this.lastBassSpikeTime = currentTime;
    }

    this.history.push({ time: currentTime, energy, bass: normalizedBass, mid: normalizedMid, high: normalizedHigh });

    // Determine biome exactly at 5 seconds
    if (!this.lockedBiome && currentTime > 5.0 && this.lockTime === 0) {
      this.lockTime = currentTime;
      this.determineBiome();
    }
  }

  private determineBiome() {
    let sumE = 0, sumB = 0, sumM = 0, sumH = 0;
    for (const f of this.history) {
      sumE += f.energy; sumB += f.bass; sumM += f.mid; sumH += f.high;
    }
    const len = this.history.length;
    if (len === 0) { this.lockedBiome = 'Unknown'; return; }
    
    const avgE = sumE / len;
    const avgB = sumB / len;
    const avgM = sumM / len;
    const avgH = sumH / len;

    let isBassHeavy = avgB > 150;
    let isBright = avgH > 100;
    let isCalm = avgE < 60;
    let isFast = this.bassIntervals.length > 5 && (this.bassIntervals.reduce((a,b)=>a+b,0)/this.bassIntervals.length) < 0.6;
    let isOrchestral = avgM > 120 && !isBassHeavy && avgE > 50;

    const baseStyle = "cinematic, dreamy, modern masterpiece, highly detailed digital painting, 8k resolution, dramatic lighting. ";

    const getRandom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

    if (isBassHeavy && !isBright) {
      this.lockedBiome = 'Crystal Cavern';
      const concepts = [
        'A glowing bioluminescent cavern creature living inside a massive underground crystal cave.',
        'A mysterious night desert traveler walking under a huge glowing moon.',
        'A cyberpunk drummer performing in a dark alleyway.',
        'A sprawling underground crystal city with neon lights.',
        'A colossal stormy ocean guardian rising from dark waters.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Dark, moody, heavy atmosphere.';
    } else if (isBright && !isBassHeavy) {
      this.lockedBiome = 'Space';
      const concepts = [
        'A glowing cosmic spirit bird flying through a massive nebula.',
        'A breathtaking floating island village in the sky.',
        'A gentle, glowing forest spirit surrounded by fireflies.',
        'A majestic cosmic whale swimming through the stars.',
        'A surreal, vibrant dream garden with floating geometric flowers.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Bright, ethereal, uplifting atmosphere.';
    } else if (isFast && avgE > 100) {
      this.lockedBiome = 'City';
      const concepts = [
        'A fast, sleek cybernetic entity racing through a glowing neon city.',
        'A massive, vibrant festival crowd dancing under laser lights.',
        'A highly detailed dancing robot character in a futuristic club.',
        'A cyber-bird racing through a neon-lit sky.',
        'A colorful street parade with massive glowing floats.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' High energy, dynamic motion, vibrant colors.';
    } else if (isCalm && avgB > 50) {
      this.lockedBiome = 'Ocean';
      const concepts = [
        'A majestic glowing deep sea leviathan swimming slowly.',
        'An ancient sunken statue at the bottom of the ocean.',
        'A glowing jellyfish forest in the deep abyss.',
        'A solitary diver discovering a glowing underwater rune.',
        'A serene mermaid resting on a glowing coral reef.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Calm, flowing, deep blue hues.';
    } else if (isCalm && avgB <= 50) {
      this.lockedBiome = 'Forest';
      const concepts = [
        'A gentle, transparent forest spirit resting in a serene floating garden.',
        'A quiet misty forest at dawn with sun rays piercing through.',
        'A tiny glowing fairy sleeping inside a magical flower.',
        'An ancient tree with glowing runes carved into its bark.',
        'A peaceful monk meditating on a floating rock in the sky.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Tranquil, soft lighting, peaceful nature.';
    } else if (isOrchestral) {
      this.lockedBiome = 'Space';
      const concepts = [
        'A massive, ancient glowing titan standing over a beautiful fantasy kingdom.',
        'An epic castle floating in the clouds during a golden sunset.',
        'A lone knight facing a massive dragon in an orchestral, epic setting.',
        'A sprawling, majestic mountain range with a glowing aurora.',
        'A grand symphony of glowing energy weaving through the cosmos.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Epic scale, orchestral mood, soaring, golden hour.';
    } else {
      this.lockedBiome = 'Dreamscape';
      const concepts = [
        'A surreal, floating abstract entity surrounded by impossible floating geometry.',
        'A massive hourglass dripping glowing sand into a galaxy.',
        'A character walking on a mirror-like ocean reflecting the cosmos.',
        'A door floating in the middle of a swirling galaxy.',
        'A city made entirely of glowing, transparent glass and light.'
      ];
      this.aiPrompt = baseStyle + getRandom(concepts) + ' Vibrant, unpredictable, surreal dreamscape.';
    }
  }

  public getLockedBiome(): WorldBiome | null {
    return this.lockedBiome;
  }

  private formatTime(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  public getDNA(): TruthfulDNAStats {
    let maxE = 0, minE = 999;
    let maxTime = 0, minTime = 0;
    let sumE = 0, sumB = 0, sumH = 0;
    let inCalm = false;
    let calmSections = 0;
    
    for (const f of this.history) {
      sumE += f.energy;
      sumB += f.bass;
      sumH += f.high;
      if (f.energy > maxE) { maxE = f.energy; maxTime = f.time; }
      if (f.energy < minE && f.time > 0.5) { minE = f.energy; minTime = f.time; } // Skip 0 timestamp silence

      if (f.energy < 40 && !inCalm) { calmSections++; inCalm = true; } 
      else if (f.energy >= 40) { inCalm = false; }
    }
    
    const len = this.history.length > 0 ? this.history.length : 1;
    const avgE = sumE / len;
    const avgB = sumB / len;
    const avgH = sumH / len;

    // Interval Math
    let rhythmEstimate = 'No clear rhythm';
    if (this.bassIntervals.length > 3) {
      const sumInt = this.bassIntervals.reduce((a, b) => a + b, 0);
      const avgInt = sumInt / this.bassIntervals.length;
      const bpm = Math.round(60 / avgInt);
      
      const exactMatches = this.bassIntervals.filter(i => Math.abs(i - avgInt) < 0.1).length;
      if (exactMatches / this.bassIntervals.length > 0.5) {
        rhythmEstimate = `${bpm} BPM repeating pulse`;
      } else {
        rhythmEstimate = `Erratic (~${bpm} BPM)`;
      }
    }

    const dynamicRange = (maxE - minE) > 100 ? 'Wide (High Dynamics)' : 'Narrow (Compressed)';
    const bassDominance = avgB > 180 ? 'Heavy' : avgB > 100 ? 'Moderate' : 'Low';
    const brightness = avgH > 150 ? 'Very Bright' : avgH > 80 ? 'Balanced' : 'Dark/Muted';

    return {
      worldBiome: this.lockedBiome || 'Unknown',
      aiPrompt: this.aiPrompt || 'Waiting for sufficient data...',
      avgEnergy: Math.round(avgE),
      bassDominance,
      brightness,
      dynamicRange,
      peakTimestamp: this.formatTime(maxTime),
      calmTimestamp: this.formatTime(minTime),
      rhythmEstimate,
      dropCount: this.dropCount,
      calmSectionCount: calmSections
    };
  }

  public reset() {
    this.history = [];
    this.totalFrames = 0;
    this.dropCount = 0;
    this.calmSectionCount = 0;
    this.lastBassSpikeTime = 0;
    this.bassIntervals = [];
    this.lockedBiome = null;
    this.aiPrompt = '';
    this.lockTime = 0;
  }
}
