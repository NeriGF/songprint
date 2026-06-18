export type AudioSourceType = 'uploaded_file' | 'microphone' | 'system_audio_placeholder';

export class AudioSourceManager {
  private audioCtx: AudioContext | null = null;
  public analyser: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private gainNode: GainNode | null = null;

  async initialize(type: AudioSourceType, file?: File | null, onEnded?: () => void): Promise<AnalyserNode> {
    this.cleanup();

    this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    
    this.gainNode = this.audioCtx.createGain();

    if (type === 'microphone') {
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);
        
        // Boost microphone gain significantly
        this.gainNode.gain.value = 5.0; 
        
        this.sourceNode.connect(this.gainNode);
        this.gainNode.connect(this.analyser);
      } catch (err) {
        console.error('Microphone access denied', err);
        throw new Error("Microphone access denied.");
      }
    } else if (type === 'uploaded_file' && file) {
      this.audioElement = new Audio(URL.createObjectURL(file));
      this.audioElement.crossOrigin = 'anonymous';
      if (onEnded) {
         this.audioElement.onended = onEnded;
      }
      this.sourceNode = this.audioCtx.createMediaElementSource(this.audioElement);
      
      this.gainNode.gain.value = 1.0;
      
      this.sourceNode.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.audioElement.play();
    } else if (type === 'system_audio_placeholder') {
      throw new Error("System Audio capture requires a desktop app (e.g. Electron/Tauri) and a virtual audio cable (e.g. BlackHole) on macOS.");
    }

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    return this.analyser;
  }

  getAudioElement() {
    return this.audioElement;
  }

  cleanup() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
      this.audioElement = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
  }
}
