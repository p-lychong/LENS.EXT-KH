import React, { useState, useRef, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import ReactCrop, { type Crop, PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { 
  Camera, 
  Upload, 
  Copy, 
  Check, 
  Trash2, 
  FileText, 
  Terminal, 
  Code2, 
  Cpu,
  Download,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Maximize2,
  Crop as CropIcon,
  X,
  Sun,
  Moon,
  Play,
  Pause,
  Video
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const LANGUAGES = [
  { code: 'auto', name: 'Detect language' },
  { code: 'km', name: 'Khmer' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'ru', name: 'Russian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'it', name: 'Italian' },
  { code: 'ar', name: 'Arabic' },
];

const PYTHON_CODE = `import os
import cv2
import argparse
import google.generativeai as genai
from PIL import Image

# Configure the Gemini API key
# Note: You can set the GEMINI_API_KEY environment variable, or substitute your key directly.
genai.configure(api_key=os.environ.get("GEMINI_API_KEY", "YOUR_API_KEY"))

def extract_text(media_path, timestamp_ms=None, language="Detect language"):
    """
    Extracts text from an image or video frame using Gemini 1.5 Flash.
    
    Parameters:
        media_path (str): Path to the image or video file.
        timestamp_ms (int, optional): Timestamp in milliseconds of the video frame to analyze.
        language (str): Target language for OCR (e.g., 'Khmer', 'English', or 'Detect language').
    """
    # Initialize the Gemini Flash model
    model = genai.GenerativeModel('gemini-1.5-flash')
    
    # Set up language prompt instructions
    if language == "Detect language":
        prompt_instruction = "Identify and extract all text from this image accurately, automatically detecting the language."
    else:
        prompt_instruction = f"Extract all text from this image accurately in {language}."
        
    full_prompt = f"{prompt_instruction} Maintain the original layout and formatting. If there is no text, return an empty string."

    # Check if media path is a video based on common extensions
    is_video = any(media_path.lower().endswith(ext) for ext in ['.mp4', '.avi', '.mov', '.mkv', '.webm'])
    temp_frame_path = None

    if is_video:
        if timestamp_ms is None:
            timestamp_ms = 0  # Default to beginning of the video
            
        print(f"[*] Parsing video protocol... Seeking frame at {timestamp_ms} ms.")
        cap = cv2.VideoCapture(media_path)
        cap.set(cv2.CAP_PROP_POS_MSEC, float(timestamp_ms))
        success, frame = cap.read()
        cap.release()
        
        if not success:
            raise ValueError(f"Unable to read video stream or extract frame at timestamp {timestamp_ms} ms from: {media_path}")
            
        temp_frame_path = "temp_lenstext_frame.jpg"
        cv2.imwrite(temp_frame_path, frame)
        img = Image.open(temp_frame_path)
    else:
        img = Image.open(media_path)

    try:
        print("[*] Dispatching frame payload to Gemini OCR engine...")
        response = model.generate_content([full_prompt, img])
        return response.text
    finally:
        # Cleanup temp files
        if temp_frame_path and os.path.exists(temp_frame_path):
            try:
                os.remove(temp_frame_path)
            except Exception:
                pass

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="LensText - AI-Powered Video & Image OCR CLI Engine")
    parser.add_argument("media", help="Local filesystem path to the image or video file")
    parser.add_argument("--ms", type=int, default=None, help="Video frame timestamp offset in milliseconds (required for videos)")
    parser.add_argument("--lang", default="Detect language", help="OCR target language (e.g. 'Khmer', 'English', 'Spanish', 'Detect language')")
    
    args = parser.parse_args()
    
    try:
        print(f"\\n[!] Initiating LensText OCR Engine on target: {args.media}")
        text = extract_text(args.media, timestamp_ms=args.ms, language=args.lang)
        print("\\n" + "="*30 + " EXTRACTED BUFFER " + "="*30)
        print(text if text else "[No text detected or empty buffer response]")
        print("="*78 + "\\n")
    except Exception as e:
        print(f"[!] Engine Error: {e}")`;

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [progress, setProgress] = useState(0);
  const imgRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'extract' | 'code' | 'history'>('extract');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState('Khmer');
  const [history, setHistory] = useState<{ id: string, text: string, timestamp: number, language: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persistence effects
  React.useEffect(() => {
    const savedHistory = localStorage.getItem('lensTextHistory');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to load history', e);
      }
    }
  }, []);

  React.useEffect(() => {
    localStorage.setItem('lensTextHistory', JSON.stringify(history));
  }, [history]);

  // Theme effects
  React.useEffect(() => {
    if (!isDarkMode) {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, [isDarkMode]);

  // Simulated progress
  React.useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isExtracting) {
      setProgress(0);
      interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 98) return prev;
          const jump = Math.random() * 8;
          return Math.min(prev + jump, 98);
        });
      }, 300);
    } else {
      setProgress(0);
    }
    return () => clearInterval(interval);
  }, [isExtracting]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const resultData = event.target?.result as string;
        setImage(resultData);
        setOriginalImage(resultData);
        setVideoUrl(null);
        setResult(null);
        setError(null);
        setIsCropping(false);
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setImage(null);
      setOriginalImage(null);
      setResult(null);
      setError(null);
      setIsCropping(false);
    } else {
      setError('Unsupported file type. Please upload an image or video.');
    }
  };

  const captureFrame = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setImage(dataUrl);
        setOriginalImage(dataUrl);
        // Do not clear videoUrl so user can go back
      }
    }
  };

  const applyCrop = async () => {
    if (imgRef.current && completedCrop) {
      const canvas = document.createElement('canvas');
      const scaleX = imgRef.current.naturalWidth / imgRef.current.width;
      const scaleY = imgRef.current.naturalHeight / imgRef.current.height;
      
      // Calculate dimensions based on original image scale and local zoom
      canvas.width = completedCrop.width * scaleX;
      canvas.height = completedCrop.height * scaleY;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(
          imgRef.current,
          completedCrop.x * scaleX,
          completedCrop.y * scaleY,
          completedCrop.width * scaleX,
          completedCrop.height * scaleY,
          0,
          0,
          canvas.width,
          canvas.height
        );
      }

      const croppedBase64 = canvas.toDataURL('image/jpeg', 1.0);
      setImage(croppedBase64);
      setIsCropping(false);
      setZoom(1);
    }
  };

  const cancelCrop = () => {
    setIsCropping(false);
    setImage(originalImage);
    setZoom(1);
  };

  const resetToOriginal = () => {
    setImage(originalImage);
    setResult(null);
    setIsCropping(false);
    setZoom(1);
  };

  const extractText = async () => {
    if (!image) return;
    setIsExtracting(true);
    setError(null);
    try {
      const base64Data = image.split(',')[1];
      const isAutoDetect = selectedLanguage === 'Detect language';
      const promptInstruction = isAutoDetect
        ? "Identify and extract all text from this image accurately, automatically detecting the language."
        : `Extract all text from this image accurately in ${selectedLanguage}.`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              { text: `${promptInstruction} Maintain the original layout and formatting. Output only the extracted text. If there is no text, say 'No text found'.` },
              { inlineData: { mimeType: "image/jpeg", data: base64Data } }
            ]
          }
        ]
      });
      
      const text = response.text;
      setResult(text || "No text could be extracted.");
      
      if (text) {
        const newEntry = {
          id: crypto.randomUUID(),
          text,
          timestamp: Date.now(),
          language: selectedLanguage
        };
        setHistory(prev => [newEntry, ...prev].slice(0, 50)); // Keep last 50
      }
    } catch (err) {
      console.error(err);
      setError('Failed to extract text. Please try a different image or check your connection.');
    } finally {
      setIsExtracting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadText = () => {
    if (!result) return;
    const blob = new Blob([result], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'extracted-text.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadScript = () => {
    const blob = new Blob([PYTHON_CODE], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lenstext_ocr.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteHistoryItem = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const clearHistory = () => {
    if (confirm('Permanently wipe protocol history?')) {
      setHistory([]);
    }
  };

  return (
    <div className="min-h-screen bg-bg-dark text-text-main font-sans selection:bg-accent selection:text-black p-6 md:p-12 transition-colors duration-300" id="app-root">
      <div className="max-w-7xl mx-auto" id="app-container">
        
        {/* Header - Heavy Brutalist Style */}
        <header className="flex flex-col md:flex-row items-baseline justify-between mb-12 border-b border-border-subtle pb-10 gap-6" id="app-header">
          <div className="flex items-center gap-6" id="header-logo-group">
            <h1 className="text-8xl md:text-9xl font-black tracking-tighter leading-none" id="app-title">
              LENS<span className="text-accent">.</span>EXT
            </h1>
            <button 
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-3 border-2 border-border-subtle hover:border-accent transition-all group"
              id="theme-toggle"
              title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDarkMode ? (
                <Sun className="w-6 h-6 text-accent group-hover:scale-110 transition-transform" />
              ) : (
                <Moon className="w-6 h-6 text-accent group-hover:scale-110 transition-transform" />
              )}
            </button>
          </div>
          
          <div className="text-left md:text-right uppercase" id="header-meta">
            <p className="text-accent font-mono text-[10px] tracking-[0.4em] mb-2" id="sys-version">ENGINE VERSION 4.0.2 // STABLE</p>
            <p className="text-2xl md:text-4xl font-black tracking-tight" id="sys-title">IMAGE TO TEXT PROCESSOR</p>
            
            <nav className="flex mt-6 gap-2" id="mode-switcher">
              <button 
                onClick={() => setViewMode('extract')}
                className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-2 ${viewMode === 'extract' ? 'bg-accent border-accent text-black' : 'border-border-subtle text-text-main hover:bg-white/5'}`}
                id="btn-mode-extract"
              >
                Extraction
              </button>
              <button 
                onClick={() => setViewMode('code')}
                className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-2 ${viewMode === 'code' ? 'bg-accent border-accent text-black' : 'border-border-subtle text-text-main hover:bg-white/5'}`}
                id="btn-mode-code"
              >
                Python Snippet
              </button>
              <button 
                onClick={() => setViewMode('history')}
                className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-2 ${viewMode === 'history' ? 'bg-accent border-accent text-black' : 'border-border-subtle text-text-main hover:bg-white/5'}`}
                id="btn-mode-history"
              >
                History Protocol
              </button>
            </nav>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-10" id="main-grid">
          
          <AnimatePresence mode="wait">
            {viewMode === 'extract' ? (
              <motion.div 
                key="extract-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-10"
                id="extract-grid"
              >
                {/* Left controls/info */}
                <div className="lg:col-span-3 flex flex-col justify-between gap-8" id="sidebar-controls">
                  <div className="space-y-8" id="sidebar-top">
                    <div className="border-l-4 border-accent pl-6 group" id="status-indicator">
                      <label className="block text-[10px] tracking-[0.2em] text-text-muted mb-2 uppercase font-bold">Source Status</label>
                      <p className={`text-2xl font-black tracking-tighter ${image || videoUrl ? 'text-accent' : 'text-text-main'}`}>
                        {videoUrl && !image ? 'VIDEO_STREAM_ACTIVE' : image ? 'BUFFER_LOCKED' : 'WAITING_FOR_INPUT'}
                      </p>
                    </div>

                    <div className="space-y-4" id="language-selector">
                      <label className="block text-[10px] tracking-[0.2em] text-text-muted uppercase font-bold">Target Language</label>
                      <div className="relative group">
                        <select 
                          value={selectedLanguage}
                          onChange={(e) => setSelectedLanguage(e.target.value)}
                          className="w-full bg-bg-secondary border-2 border-border-subtle group-hover:border-accent text-text-main p-4 text-xs font-black uppercase tracking-widest appearance-none cursor-pointer focus:outline-none transition-all"
                          id="select-lang"
                        >
                          {LANGUAGES.map(lang => (
                            <option key={lang.code} value={lang.name} className="bg-bg-dark">
                              {lang.name}
                            </option>
                          ))}
                        </select>
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-accent">
                          <ChevronRight className="w-4 h-4 rotate-90" />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4" id="sidebar-actions">
                      {videoUrl && !image && !isExtracting && (
                        <button 
                          onClick={captureFrame}
                          className="w-full py-5 bg-accent text-black text-sm font-black uppercase tracking-[0.2em] hover:bg-white transition-all active:scale-95 flex items-center justify-center gap-2"
                          id="btn-capture-frame"
                        >
                          <Camera className="w-4 h-4" />
                          Capture Frame
                        </button>
                      )}

                      {image && !isExtracting && !isCropping && (
                        <button 
                          onClick={() => {
                            setOriginalImage(image);
                            setIsCropping(true);
                            setCrop({ unit: '%', width: 80, height: 80, x: 10, y: 10 });
                          }}
                          className="w-full py-5 border border-accent text-accent text-sm font-black uppercase tracking-[0.2em] hover:bg-accent hover:text-black transition-all active:scale-95 flex items-center justify-center gap-2"
                          id="btn-crop-mode"
                        >
                          <CropIcon className="w-4 h-4" />
                          Set Crop Area
                        </button>
                      )}
                      
                      {isCropping ? (
                        <>
                          <div className="space-y-4 mb-6 bg-white/5 p-6 border border-border-subtle" id="zoom-controls">
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-[10px] font-black uppercase tracking-widest text-text-muted">Zoom Level</span>
                              <span className="text-xs font-mono text-accent">{zoom.toFixed(1)}x</span>
                            </div>
                            <input 
                              type="range" 
                              min="1" 
                              max="3" 
                              step="0.1" 
                              value={zoom} 
                              onChange={(e) => setZoom(parseFloat(e.target.value))}
                              className="w-full h-1 bg-bg-dark rounded-lg appearance-none cursor-pointer accent-accent"
                              id="zoom-slider"
                            />
                            <div className="flex justify-between text-[8px] font-mono opacity-30 mt-1">
                              <span>1.0X</span>
                              <span>2.0X</span>
                              <span>3.0X</span>
                            </div>
                          </div>
                          
                          <button 
                            onClick={applyCrop}
                            className="w-full py-5 bg-accent text-black text-sm font-black uppercase tracking-[0.2em] hover:bg-white transition-all active:scale-95"
                            id="btn-apply-crop"
                          >
                            Apply Selection
                          </button>
                          <button 
                            onClick={cancelCrop}
                            className="w-full py-5 border border-border-subtle text-sm font-black uppercase tracking-[0.2em] hover:bg-white/5 transition-all active:scale-95 flex items-center justify-center gap-2"
                            id="btn-cancel-crop"
                          >
                            <X className="w-4 h-4" />
                            Discard
                          </button>
                        </>
                      ) : (
                        <>
                          <button 
                            disabled={!image || isExtracting}
                            onClick={extractText}
                            className={`w-full py-5 text-sm font-black uppercase tracking-[0.2em] transition-all relative overflow-hidden group/btn border-2 ${
                              !image ? 'bg-white/5 text-text-muted cursor-not-allowed border-border-subtle' : 'bg-accent text-black hover:bg-white active:scale-95 border-accent'
                            }`}
                            id="btn-process"
                          >
                            {isExtracting && (
                              <motion.div 
                                initial={{ x: '-100%' }}
                                animate={{ x: `${progress - 100}%` }}
                                transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
                                className="absolute inset-0 bg-black/10 z-0"
                                id="btn-progress-fill"
                              />
                            )}
                            <span className="relative z-10">
                              {isExtracting ? `PROCESSSING [${Math.floor(progress)}%]` : 'RUN EXTRACTION'}
                            </span>
                          </button>
                          <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full py-5 border border-border-subtle text-sm font-black uppercase tracking-[0.2em] hover:bg-white/5 transition-all active:scale-95"
                            id="btn-select-source"
                          >
                            Select Media
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="bg-white/5 p-8 border-t border-border-subtle" id="stats-box">
                    <div className="mb-6">
                      <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mb-1">Processing Engine</p>
                      <p className="text-xl font-black text-accent font-mono">GEMINI_3_FLASH</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mb-1">State</p>
                        <p className="font-mono text-xs uppercase">{isExtracting ? 'Busy' : 'Idle'}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest mb-1">Latency</p>
                        <p className="font-mono text-xs">~240ms</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Center Visual Area */}
                <div className="lg:col-span-5 flex flex-col gap-4" id="visual-area">
                  <div className="flex items-center justify-between px-2" id="source-label-row">
                    <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-text-muted">Visual Source</span>
                    {(image || videoUrl) && (
                      <div className="flex gap-4">
                        {videoUrl && image && (
                            <button 
                            onClick={() => { setImage(null); setIsCropping(false); setZoom(1); }}
                            className="text-[10px] uppercase font-mono text-accent hover:text-white transition-colors underline underline-offset-4"
                            id="btn-back-to-video"
                            >
                            Back To Stream
                            </button>
                        )}
                        {!isCropping && image && image !== originalImage && (
                          <button 
                            onClick={resetToOriginal}
                            className="text-[10px] uppercase font-mono text-text-muted hover:text-accent transition-colors underline underline-offset-4"
                            id="btn-reset"
                          >
                            Reset
                          </button>
                        )}
                        <button 
                          onClick={() => { setImage(null); setOriginalImage(null); setResult(null); setIsCropping(false); }}
                          className="text-[10px] uppercase font-mono text-text-muted hover:text-accent transition-colors underline underline-offset-4"
                          id="btn-clear"
                        >
                          Purge
                        </button>
                      </div>
                    )}
                  </div>
                  
                  <div 
                    className={`flex-grow border-2 relative group overflow-hidden bg-white/5 transition-all duration-700 min-h-[400px] ${
                      image || videoUrl ? 'border-accent/40' : 'border-border-subtle'
                    }`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    id="media-viewport"
                  >
                    {!image && !videoUrl && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center opacity-40 pointer-events-none" id="wireframe-placeholder">
                        <div className="w-48 h-48 border border-border-subtle flex flex-col items-center justify-center relative">
                          <div className="absolute inset-0 border-t border-accent/20 translate-y-1/2 animate-pulse"></div>
                          <Upload className="w-10 h-10 mb-4 opacity-50" />
                          <p className="font-mono text-[10px] tracking-widest uppercase">Null_Input</p>
                        </div>
                        <p className="mt-8 text-xs font-mono uppercase tracking-[0.2em] text-center px-10">Drop Image or Video Protocol Here</p>
                      </div>
                    )}
                    
                    {videoUrl && !image && (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4">
                        <video 
                          ref={videoRef}
                          src={videoUrl} 
                          controls 
                          className="max-w-full max-h-[60vh] object-contain border border-border-subtle"
                          id="preview-video"
                        />
                        <div className="mt-4 flex items-center gap-4 text-text-muted font-mono text-[9px] uppercase tracking-widest">
                           <Video className="w-3 h-3 text-accent" />
                           Dynamic Stream Detected // Scrub To Desired Frame
                        </div>
                      </div>
                    )}

                    {image && (
                      <div className="w-full h-full flex items-center justify-center p-4">
                        {isCropping && originalImage ? (
                          <div className="max-w-full max-h-[60vh] overflow-auto custom-scrollbar flex items-center justify-center p-8 bg-black/20" id="crop-viewport">
                            <ReactCrop
                              crop={crop}
                              onChange={(c) => setCrop(c)}
                              onComplete={(c) => setCompletedCrop(c)}
                              className="transition-transform duration-200 ease-out"
                              style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                            >
                              <img 
                                ref={imgRef}
                                src={originalImage} 
                                alt="Crop Target" 
                                className="max-w-none object-contain" 
                                id="crop-image" 
                                style={{ maxHeight: '50vh' }}
                              />
                            </ReactCrop>
                          </div>
                        ) : (
                          <img 
                            src={image} 
                            alt="Target" 
                            className="max-w-full max-h-[60vh] object-contain" 
                            id="preview-image" 
                          />
                        )}
                      </div>
                    )}
                    
                    {(image || videoUrl) && (
                      <div className="absolute top-4 left-4 bg-accent text-black text-[10px] font-black px-3 py-1 uppercase tracking-tighter" id="source-tag">
                        {videoUrl && !image ? 'VID_STREAM' : 'IMG_BUFFER'}
                      </div>
                    )}
                  </div>
                  
                  {error && (
                    <div className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 text-[10px] font-mono uppercase tracking-widest flex items-center gap-2" id="error-alert">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {error}
                    </div>
                  )}
                </div>

                {/* Right Result Area */}
                <div className="lg:col-span-4 flex flex-col gap-4" id="output-area">
                  <div className="flex items-center justify-between px-2" id="output-label-row">
                    <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-text-muted">Extracted Buffer</span>
                    {result && (
                       <button 
                       onClick={() => copyToClipboard(result)}
                       className={`text-[10px] uppercase font-mono transition-all flex items-center gap-2 ${copied ? 'text-accent' : 'text-text-muted hover:text-text-main underline underline-offset-4'}`}
                       id="btn-copy-result"
                     >
                       {copied ? 'BUFFER_COPIED' : 'CLONE_DATA'}
                     </button>
                    )}
                  </div>

                  <div className="flex-grow border border-border-subtle p-10 bg-bg-secondary relative overflow-hidden flex flex-col" id="result-display">
                    {isExtracting && (
                      <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-10 border-2 border-accent" id="processing-loader">
                        <div className="w-full max-w-sm px-10" id="loader-content">
                          <div className="flex justify-between items-end mb-3 font-mono text-[10px] font-black uppercase tracking-[0.3em]" id="loader-meta">
                            <span>Matrix_Analysis</span>
                            <span className="text-accent">{Math.floor(progress)}%</span>
                          </div>
                          <div className="h-4 w-full border border-white/20 bg-bg-dark relative overflow-hidden" id="loader-bar-outer">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              className="h-full bg-accent relative"
                              id="loader-bar-inner"
                            >
                              <div className="absolute inset-0 overflow-hidden" id="bar-glitch-line">
                                <div className="w-full h-full bg-white/20 animate-[slide_2s_infinite]" id="glitch-anim"></div>
                              </div>
                            </motion.div>
                          </div>
                          <div className="mt-6 flex flex-col gap-1" id="loader-log">
                            <div className="font-mono text-[9px] uppercase tracking-widest text-accent/60 animate-pulse" id="log-1">
                              &gt; ATTACHING_GEMINI_V3_CORE
                            </div>
                            <div className="font-mono text-[9px] uppercase tracking-widest text-white/20" id="log-2">
                              &gt; SCANNING_PIXELS_FOR_GLYPHS
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex-grow font-mono text-sm leading-relaxed text-text-main/80 overflow-auto custom-scrollbar whitespace-pre-wrap select-text" id="result-content-wrap">
                      {result || (
                        <div className="h-full flex items-center justify-center opacity-20 uppercase font-black text-4xl tracking-tighter select-none" id="result-placeholder">
                          Void
                        </div>
                      )}
                    </div>

                    {result && (
                      <div className="mt-8 flex flex-wrap gap-4" id="result-footer-actions">
                        <button 
                          onClick={() => copyToClipboard(result)}
                          className={`px-6 py-3 text-[10px] font-black uppercase tracking-widest transition-all border-2 flex items-center gap-2 ${
                            copied ? 'bg-accent border-accent text-black' : 'border-accent text-accent hover:bg-accent hover:text-black'
                          }`}
                          id="btn-copy-prominent"
                        >
                          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copied ? 'BUFFER_CLONED' : 'COPY_TEXT_RESULT'}
                        </button>
                        
                        <button 
                          onClick={downloadText}
                          className="px-6 py-3 border border-border-subtle text-[10px] font-black uppercase tracking-widest text-text-muted hover:text-text-main transition-colors flex items-center gap-2"
                          id="btn-download-raw"
                        >
                          <Download className="w-3 h-3" />
                          SAVE_PROTOCOL
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  className="hidden" 
                  accept="image/*,video/*"
                  id="hidden-input"
                />
              </motion.div>
            ) : viewMode === 'code' ? (
              <motion.div 
                key="code-view"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -30 }}
                className="lg:col-span-12 flex flex-col gap-10"
                id="code-view-grid"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-10" id="code-content">
                  <div className="md:col-span-8 bg-bg-secondary p-12 relative overflow-hidden border border-border-subtle" id="code-block-container">
                    <div className="absolute top-6 right-8 flex items-center gap-4" id="code-header-actions">
                      <span className="text-[10px] text-text-muted uppercase tracking-[0.5em] font-mono">Python 3.11 Snippet</span>
                      <button 
                        onClick={() => copyToClipboard(PYTHON_CODE)}
                        className={`p-2 px-3 transition-all border border-border-subtle hover:border-accent group flex items-center gap-2 ${copied ? 'border-accent text-accent' : 'text-text-muted hover:text-text-main'}`}
                        id="btn-copy-code-top"
                        title="Copy Code"
                      >
                        {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span className="text-[8px] font-black uppercase tracking-widest">{copied ? 'COPIED' : 'COPY'}</span>
                      </button>
                    </div>
                    <pre className="text-sm font-mono overflow-x-auto text-text-main/60 custom-scrollbar mt-4" id="python-code-pre">
                      <code>
                        {PYTHON_CODE.split('\n').map((line, i) => {
                          // Simple keyword highlighting for common python terms
                          const highlighted = line
                            .replace(/(import|from|def|return|as)/g, '<span class="text-accent">$1</span>')
                            .replace(/(\".*?\")/g, '<span class="text-lime-400 font-bold">$1</span>')
                            .replace(/(\(.*?\))/g, '<span class="text-blue-400">$1</span>')
                            .replace(/(#.*)/g, '<span class="text-text-muted italic">$1</span>');
                          return (
                            <div key={i} className="leading-relaxed hover:bg-white/5 px-2 -mx-2 transition-colors" dangerouslySetInnerHTML={{ __html: highlighted }} />
                          );
                        })}
                      </code>
                    </pre>

                    <div className="absolute bottom-6 right-8 flex items-center gap-4" id="code-actions">
                      <button 
                        onClick={downloadScript}
                        className="px-8 py-3 text-[10px] font-black uppercase tracking-widest bg-accent text-black hover:bg-white transition-all flex items-center gap-2"
                        id="btn-download-full-script"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Script
                      </button>
                      <button 
                        onClick={() => copyToClipboard(PYTHON_CODE)}
                        className={`px-8 py-3 text-[10px] font-black uppercase tracking-widest transition-all ${
                          copied ? 'bg-accent/80 text-black' : 'bg-white/10 text-text-muted hover:bg-white/20 hover:text-text-main'
                        }`}
                        id="btn-copy-full-script"
                      >
                        {copied ? 'CLONED' : 'CLONE SCRIPT'}
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-10" id="code-sidebar">
                    <div className="space-y-6" id="setup-guide">
                      <h3 className="text-4xl font-black tracking-tighter uppercase leading-none" id="guide-title">
                        SYSTEM<br /><span className="text-accent">SETUP</span>
                      </h3>
                      <div className="space-y-4" id="guide-steps">
                        {[
                          { title: "Dependency Injection", val: "pip install google-generativeai" },
                          { title: "Visual Engine", val: "pip install Pillow" },
                          { title: "Auth Header", val: "Replace YOUR_API_KEY with Gemini Secret" }
                        ].map((step, i) => (
                          <div key={i} className="border-l-2 border-border-subtle pl-6 py-2" id={`guide-step-${i}`}>
                            <p className="text-[10px] uppercase font-bold text-text-muted mb-1 tracking-widest">{step.title}</p>
                            <p className="text-xs font-mono text-text-main/80">{step.val}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-8 bg-accent text-black shadow-xl" id="code-pda">
                      <Terminal className="w-10 h-10 mb-4" />
                      <p className="text-xl font-black tracking-tighter leading-tight uppercase mb-4" id="pda-msg">
                        READY FOR CROSS-PLATFORM INTEGRATION
                      </p>
                      <p className="text-[10px] font-mono font-bold tracking-widest opacity-60" id="pda-hint">
                        SECURE_KEY: REQUIRED
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="history-view"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="lg:col-span-12 flex flex-col gap-10"
                id="history-view-grid"
              >
                <div className="flex justify-between items-end border-b border-border-subtle pb-6" id="history-header">
                  <div>
                    <h2 className="text-6xl md:text-7xl font-black tracking-tighter uppercase" id="history-title">Protocol<br /><span className="text-accent">Archives</span></h2>
                    <p className="font-mono text-[10px] tracking-widest text-text-muted uppercase mt-4">Local database of past extractions</p>
                  </div>
                  {history.length > 0 && (
                    <button 
                      onClick={clearHistory}
                      className="px-8 py-3 text-[10px] font-black uppercase tracking-widest bg-red-500/10 text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white transition-all flex items-center gap-2"
                      id="btn-clear-history"
                    >
                      <Trash2 className="w-3 h-3" />
                      System Wipe
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="history-list">
                  {history.length === 0 ? (
                    <div className="col-span-full py-32 border-2 border-dashed border-border-subtle flex flex-col items-center justify-center text-text-muted opacity-30" id="history-empty">
                      <Cpu className="w-16 h-16 mb-4" />
                      <p className="font-black text-4xl uppercase tracking-tighter">Database Void</p>
                    </div>
                  ) : (
                    history.map((item) => (
                      <motion.div 
                        layout
                        key={item.id} 
                        className="bg-bg-secondary border border-border-subtle p-6 flex flex-col h-64 hover:border-accent transition-colors group relative"
                        id={`history-item-${item.id}`}
                      >
                        <div className="flex justify-between items-start mb-4" id="item-header">
                          <div id="item-meta">
                            <span className="text-[10px] font-bold text-accent font-mono uppercase tracking-widest block mb-1">[{item.language}]</span>
                            <span className="text-[9px] text-text-muted font-mono">{new Date(item.timestamp).toLocaleString()}</span>
                          </div>
                          <button 
                            onClick={() => deleteHistoryItem(item.id)}
                            className="p-2 text-text-muted hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                            id={`btn-del-${item.id}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        
                        <div className="flex-grow font-mono text-xs text-text-main/60 overflow-hidden line-clamp-6 mask-fade" id="item-text-preview text-wrapper">
                          {item.text}
                        </div>

                        <div className="mt-6 flex gap-2" id="item-actions">
                          <button 
                            onClick={() => {
                              setViewMode('extract');
                              setResult(item.text);
                            }}
                            className="flex-grow py-3 border border-border-subtle text-[10px] font-black uppercase tracking-widest hover:bg-white/5 transition-all text-text-main"
                            id={`btn-view-${item.id}`}
                          >
                            Restore To Buffer
                          </button>
                          <button 
                            onClick={() => copyToClipboard(item.text)}
                            className="px-4 py-3 border border-accent text-accent hover:bg-accent hover:text-black transition-all"
                            id={`btn-copy-${item.id}`}
                            title="Clone Data"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                        
                        {/* Status lines decoration */}
                        <div className="absolute top-0 right-0 w-12 h-12 overflow-hidden opacity-10 pointer-events-none">
                           <div className="absolute top-0 right-0 w-full h-[1px] bg-accent rotate-45 translate-x-1/2"></div>
                           <div className="absolute top-2 right-0 w-full h-[1px] bg-accent rotate-45 translate-x-1/2"></div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <footer className="mt-20 flex flex-col md:flex-row justify-between items-center text-[10px] font-mono tracking-[0.2em] text-text-muted border-t border-border-subtle py-10" id="app-footer">
          <div className="flex flex-wrap justify-center gap-10 mb-6 md:mb-0" id="footer-specs">
            <span id="spec-1" className="flex items-center gap-2">
              <span className="w-1 h-1 bg-accent rounded-full"></span>
              GEMINI_OCR_ACTIVE
            </span>
            <span id="spec-2" className="flex items-center gap-2">
              <span className="w-1 h-1 bg-accent rounded-full"></span>
              CUDA_READY
            </span>
            <span id="spec-3" className="flex items-center gap-2">
              <span className="w-1 h-1 bg-accent rounded-full"></span>
              MEM: ~512MB
            </span>
          </div>
          <div className="text-text-main font-black tracking-widest" id="footer-session">
            SESSION_BUFFER: 0x822-LENS-009
          </div>
        </footer>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slide {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
      `}} />
    </div>
  );
}
