import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Square, 
  Disc, 
  Download
} from 'lucide-react';
import './App.css';
import LiquidVisualizer from './components/LiquidVisualizer';
import { AudioAnalyzerManager } from './utils/audioAnalyzer';

function App() {
  // Audio state
  const [pitch, setPitch] = useState(-1);
  const [volume, setVolume] = useState(0);
  const [note, setNote] = useState('');
  
  // Status state
  const [isMicOn, setIsMicOn] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingBlob, setRecordingBlob] = useState(null);
  const [selectedMimeType, setSelectedMimeType] = useState('');
  
  // Audio context and recorder refs
  const analyzerRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const animationFrameRef = useRef(null);

  // Initialize AudioAnalyzer on mount
  useEffect(() => {
    analyzerRef.current = new AudioAnalyzerManager();

    // Clean up resources on unmount
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (analyzerRef.current) {
        analyzerRef.current.close();
      }
    };
  }, []);

  // Poll analysis data from the analyser node
  const startPolling = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const poll = () => {
      if (analyzerRef.current) {
        const data = analyzerRef.current.getAnalysisData();
        setPitch(data.pitch);
        setVolume(data.volume);
        setNote(data.note);
      }
      animationFrameRef.current = requestAnimationFrame(poll);
    };

    poll();
  };

  const stopPolling = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setPitch(-1);
    setVolume(0);
    setNote('');
  };

  // Turn microphone on or off
  const toggleMic = async () => {
    try {
      if (isMicOn) {
        if (isRecording) {
          stopRecording();
        }
        analyzerRef.current.stopMic();
        setIsMicOn(false);
        stopPolling();
      } else {
        await analyzerRef.current.startMic();
        setIsMicOn(true);
        startPolling();
      }
    } catch (err) {
      console.error("Microphone activation failed:", err);
      alert("Microphone connection failed. Please enable mic permissions in your browser.");
    }
  };

  // Start MediaRecorder audio capture
  const startRecording = () => {
    if (!isMicOn) return;
    setRecordingBlob(null);
    audioChunksRef.current = [];

    try {
      const stream = analyzerRef.current.micStream;

      // Identify supported browser container codecs
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/ogg',
        'audio/mp4;codecs=mp4a',
        'audio/mp4',
        'audio/aac'
      ];
      
      let bestMimeType = '';
      let options = {};
      for (const mime of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mime)) {
          bestMimeType = mime;
          options = { mimeType: mime };
          break;
        }
      }

      setSelectedMimeType(bestMimeType);
      console.log("Recorder initialized with codec:", bestMimeType);

      mediaRecorderRef.current = new MediaRecorder(stream, options);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const mime = bestMimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        setRecordingBlob(blob);
        setIsRecording(false);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start MediaRecorder:", err);
    }
  };

  // Stop MediaRecorder capture
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  // Download the recorded audio file directly to the user's system
  const downloadRecording = () => {
    if (!recordingBlob) return;

    // Detect correct file extension based on selected MIME type
    let ext = 'webm';
    if (selectedMimeType.includes('mp4')) {
      ext = 'mp4';
    } else if (selectedMimeType.includes('ogg')) {
      ext = 'ogg';
    } else if (selectedMimeType.includes('aac')) {
      ext = 'aac';
    }

    const url = URL.createObjectURL(recordingBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stimulation-${Date.now()}.${ext}`;
    
    document.body.appendChild(link);
    link.click();
    
    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fullscreen-app">
      {/* Dynamic Ambient Background Glow */}
      <div 
        className="ambient-bg-glow"
        style={{
          transform: `scale(${1 + volume * 0.4})`,
          opacity: 0.15 + volume * 0.35
        }}
      />

      {/* Futuristic Spaced Text Header */}
      <header className="minimal-header">
        <span className="spaced-title">V O I C E &nbsp; S T I M U L A T I O N</span>
        {pitch > 0 && (
          <div className="hud-readout">
            <span>{Math.round(pitch)} Hz</span>
            <span className="hud-divider">|</span>
            <span>Note: {note}</span>
          </div>
        )}
      </header>

      {/* Floating Glassmorphic Fluid Orb Canvas */}
      <main className="orb-viewport">
        <LiquidVisualizer 
          pitch={pitch} 
          volume={volume} 
          isActive={isMicOn} 
        />
      </main>

      {/* Floating Glassmorphic Bottom Control Panel */}
      <footer className="controls-floating-bar">
        {/* Toggle Mic Button */}
        <button 
          id="btn-mic-toggle"
          className={`control-circle-btn ${isMicOn ? 'active' : ''}`}
          onClick={toggleMic}
          title={isMicOn ? 'Mute Microphone' : 'Enable Microphone'}
        >
          {isMicOn ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        {/* Record/Stop Button */}
        <button 
          id="btn-record-toggle"
          className={`control-circle-btn btn-record-accent ${isRecording ? 'recording' : ''} ${!isMicOn ? 'disabled' : ''}`}
          onClick={isRecording ? stopRecording : startRecording}
          disabled={!isMicOn}
          title={isRecording ? 'Stop Recording' : 'Start Recording'}
          style={
            isRecording 
              ? {
                  transform: `scale(${1 + volume * 0.3})`,
                  boxShadow: `0 0 ${15 + volume * 45}px rgba(239, 68, 68, ${0.5 + volume * 0.5})`
                }
              : {}
          }
        >
          {isRecording ? <Square size={16} /> : <Disc size={20} />}
        </button>

        {/* Download Button */}
        <button 
          id="btn-download-action"
          className={`control-circle-btn btn-download-accent ${!recordingBlob ? 'disabled' : ''}`}
          onClick={downloadRecording}
          disabled={!recordingBlob}
          title="Download Stimulation Audio"
        >
          <Download size={20} />
        </button>
      </footer>
    </div>
  );
}

export default App;
