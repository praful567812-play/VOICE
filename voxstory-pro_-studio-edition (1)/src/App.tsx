import React, { useState, useRef, useEffect } from 'react';
import { 
  Mic, 
  Play, 
  Pause, 
  Download, 
  Sparkles, 
  Volume2, 
  Settings2, 
  MessageSquare,
  History,
  Trash2,
  Loader2,
  ChevronRight,
  Smile,
  Frown,
  Zap,
  Wind,
  Plus,
  X,
  BookOpen,
  Radio,
  Laugh,
  Clapperboard,
  GraduationCap,
  StopCircle,
  Fingerprint
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { generateSpeech, generateStory, VoiceName, CustomPronunciation } from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AudioHistoryItem {
  id: string;
  text: string;
  voice: VoiceName;
  emotion: string;
  audioUrl: string;
  timestamp: number;
}

interface SavedClone {
  id: string;
  name: string;
  audioData: string;
  timestamp: number;
}

const VOICES: { name: VoiceName; description: string; gender: 'Male' | 'Female'; niche: string }[] = [
  { name: 'Kore', description: 'Warm & Approachable', gender: 'Female', niche: 'Lifestyle / Vlogs' },
  { name: 'Puck', description: 'Energetic & Youthful', gender: 'Male', niche: 'Tech / Gaming' },
  { name: 'Charon', description: 'Deep & Authoritative', gender: 'Male', niche: 'Documentary / Facts' },
  { name: 'Fenrir', description: 'Mysterious & Gritty', gender: 'Male', niche: 'Mystery / Horror' },
  { name: 'Zephyr', description: 'Soft & Ethereal', gender: 'Female', niche: 'Meditation / Poetry' },
];

const EMOTIONS = [
  { id: 'neutral', label: 'Neutral', icon: Volume2 },
  { id: 'motivational', label: 'Motivational', icon: Zap },
  { id: 'mysterious', label: 'Mysterious', icon: Wind },
  { id: 'authoritative', label: 'Narrator', icon: Mic },
  { id: 'excited', label: 'High Energy', icon: Sparkles },
  { id: 'whispering', label: 'Whisper', icon: MessageSquare },
];

const MODES = [
  { id: 'motivation', label: 'Motivational', description: 'Powerful & Inspiring', icon: GraduationCap },
  { id: 'facts', label: 'Educator', description: 'Clear & Friendly', icon: BookOpen },
  { id: 'creator', label: 'YouTuber', description: 'Energetic & Engaging', icon: Clapperboard },
  { id: 'story', label: 'Storyteller', description: 'Cinematic & Dramatic', icon: Radio },
  { id: 'podcast', label: 'Podcast Host', description: 'Relaxed & Natural', icon: Mic },
  { id: 'comedy', label: 'Entertainer', description: 'Playful & Humorous', icon: Laugh },
];

const PRESETS = [
  { 
    id: 'hindi-motivation', 
    label: 'Hindi Motivational', 
    settings: { 
      mode: 'motivation', 
      emotion: 'motivational', 
      naturalness: 0.9, 
      stability: 0.6, 
      expressiveness: 1.0, 
      pauseDensity: 0.7, 
      hindiClarity: 1.0, 
      energyCurve: 'dynamic' 
    } 
  },
  { 
    id: 'calm-explainer', 
    label: 'Calm Explainer', 
    settings: { 
      mode: 'facts', 
      emotion: 'neutral', 
      naturalness: 0.8, 
      stability: 0.9, 
      expressiveness: 0.4, 
      pauseDensity: 0.4, 
      hindiClarity: 0.9, 
      energyCurve: 'steady' 
    } 
  },
  { 
    id: 'premium-documentary', 
    label: 'Premium Documentary', 
    settings: { 
      mode: 'story', 
      emotion: 'authoritative', 
      naturalness: 0.95, 
      stability: 0.8, 
      expressiveness: 0.7, 
      pauseDensity: 0.6, 
      hindiClarity: 0.9, 
      energyCurve: 'balanced' 
    } 
  },
  { 
    id: 'shorts-energetic', 
    label: 'Shorts Energetic', 
    settings: { 
      mode: 'creator', 
      emotion: 'excited', 
      naturalness: 0.7, 
      stability: 0.5, 
      expressiveness: 1.0, 
      pauseDensity: 0.2, 
      hindiClarity: 0.8, 
      energyCurve: 'dynamic' 
    } 
  },
];

export default function App() {
  const [text, setText] = useState('');
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>('Charon');
  const [selectedEmotion, setSelectedEmotion] = useState('authoritative');
  const [selectedMode, setSelectedMode] = useState('creator');
  const [useFillers, setUseFillers] = useState(true);
  const [styleIntensity, setStyleIntensity] = useState(0.7);
  const [customPronunciations, setCustomPronunciations] = useState<CustomPronunciation[]>([]);
  const [newWord, setNewWord] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  
  // Pro Creator Controls
  const [naturalness, setNaturalness] = useState(0.8);
  const [stability, setStability] = useState(0.7);
  const [expressiveness, setExpressiveness] = useState(0.8);
  const [pauseDensity, setPauseDensity] = useState(0.5);
  const [breathAmount, setBreathAmount] = useState(0.3);
  const [hindiClarity, setHindiClarity] = useState(0.9);
  const [energyCurve, setEnergyCurve] = useState('balanced');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isStoryLoading, setIsStoryLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [history, setHistory] = useState<AudioHistoryItem[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Voice Cloning State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [clonedVoiceAudio, setClonedVoiceAudio] = useState<string | null>(null);
  const [useClonedVoice, setUseClonedVoice] = useState(false);
  const [savedClones, setSavedClones] = useState<SavedClone[]>([]);
  const [cloneName, setCloneName] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load saved clones and history from localStorage
  useEffect(() => {
    const storedClones = localStorage.getItem('voxstory_clones');
    if (storedClones) setSavedClones(JSON.parse(storedClones));

    const storedHistory = localStorage.getItem('voxstory_history');
    if (storedHistory) {
      const parsedHistory = JSON.parse(storedHistory);
      // Note: Blobs from URL.createObjectURL don't persist across reloads
      // In a real app, we'd store the audio data or use a backend
      setHistory(parsedHistory);
    }
  }, []);

  // Persist clones
  useEffect(() => {
    localStorage.setItem('voxstory_clones', JSON.stringify(savedClones));
  }, [savedClones]);

  // Persist history (metadata only)
  useEffect(() => {
    const historyToStore = history.map(item => ({ ...item, audioUrl: '' }));
    localStorage.setItem('voxstory_history', JSON.stringify(historyToStore));
  }, [history]);

  const saveClone = () => {
    if (clonedVoiceAudio && cloneName.trim()) {
      const newClone: SavedClone = {
        id: Math.random().toString(36).substr(2, 9),
        name: cloneName.trim(),
        audioData: clonedVoiceAudio,
        timestamp: Date.now(),
      };
      setSavedClones(prev => [newClone, ...prev]);
      setCloneName('');
      alert("Voice clone saved successfully!");
    }
  };

  const deleteClone = (id: string) => {
    setSavedClones(prev => prev.filter(c => c.id !== id));
  };

  const selectClone = (clone: SavedClone) => {
    setClonedVoiceAudio(clone.audioData);
    setUseClonedVoice(true);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = () => {
          const base64data = (reader.result as string).split(',')[1];
          setClonedVoiceAudio(base64data);
          setUseClonedVoice(true);
        };
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Could not access microphone. Please ensure you have given permission.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleGenerateStory = async () => {
    if (!text.trim()) return;
    setIsStoryLoading(true);
    try {
      const story = await generateStory(text, selectedMode);
      setText(story);
    } catch (error) {
      console.error('Failed to generate story:', error);
    } finally {
      setIsStoryLoading(false);
    }
  };

  const handleGenerateSpeech = async () => {
    if (!text.trim()) return;
    setIsGenerating(true);
    try {
      const base64Audio = await generateSpeech({
        voiceName: selectedVoice,
        text,
        emotion: selectedEmotion === 'neutral' ? undefined : selectedEmotion,
        useFillers,
        styleIntensity,
        mode: selectedMode,
        customPronunciations,
        clonedVoiceAudio: useClonedVoice ? (clonedVoiceAudio || undefined) : undefined,
        naturalness,
        stability,
        expressiveness,
        pauseDensity,
        breathAmount,
        hindiClarity,
        energyCurve,
      });

      if (base64Audio) {
        const blob = await fetch(`data:audio/wav;base64,${base64Audio}`).then(r => r.blob());
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        
        const newItem: AudioHistoryItem = {
          id: Math.random().toString(36).substr(2, 9),
          text: text.slice(0, 50) + (text.length > 50 ? '...' : ''),
          voice: selectedVoice,
          emotion: selectedEmotion,
          audioUrl: url,
          timestamp: Date.now(),
        };
        setHistory(prev => [newItem, ...prev]);
      } else {
        throw new Error('No audio data received from the model.');
      }
    } catch (error: any) {
      console.error('Failed to generate speech:', error);
      alert(`Synthesis failed: ${error.message || 'Internal Server Error'}. Please try a shorter text or a different voice.`);
    } finally {
      setIsGenerating(false);
    }
  };

  const togglePlayback = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const deleteHistoryItem = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  const addPronunciation = () => {
    if (newWord.trim() && newPhonetic.trim()) {
      setCustomPronunciations(prev => [...prev, { word: newWord.trim(), phonetic: newPhonetic.trim() }]);
      setNewWord('');
      setNewPhonetic('');
    }
  };

  const removePronunciation = (index: number) => {
    setCustomPronunciations(prev => prev.filter((_, i) => i !== index));
  };

  const applyPreset = (preset: typeof PRESETS[0]) => {
    const s = preset.settings;
    setSelectedMode(s.mode);
    setSelectedEmotion(s.emotion);
    setNaturalness(s.naturalness);
    setStability(s.stability);
    setExpressiveness(s.expressiveness);
    setPauseDensity(s.pauseDensity);
    setHindiClarity(s.hindiClarity);
    setEnergyCurve(s.energyCurve);
  };

  const [bgMusic, setBgMusic] = useState(false);
  const [ducking, setDucking] = useState(true);

  return (
    <div className="min-h-screen bg-[#0a0502] text-[#e0d8d0] font-sans selection:bg-[#ff4e00]/30">
      {/* Immersive Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#3a1510] rounded-full blur-[120px] opacity-40 animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-[#ff4e00] rounded-full blur-[150px] opacity-10" />
      </div>

      <main className="relative z-10 max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Left Column: Input & Controls */}
        <div className="lg:col-span-7 space-y-8">
          <header className="space-y-2">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 text-[#ff4e00]"
            >
              <Mic className="w-6 h-6" />
              <span className="text-xs font-bold tracking-[0.2em] uppercase">Creator Studio v2.0</span>
            </motion.div>
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-6xl font-serif font-light tracking-tight flex items-center gap-4"
            >
              VoxStory <span className="italic text-[#ff4e00]">Pro</span>
              <span className="text-[10px] bg-[#ff4e00] text-white px-2 py-1 rounded-md font-bold uppercase tracking-tighter">Studio Edition</span>
            </motion.h1>
            <p className="text-white/40 font-serif italic text-lg">Ultra-Premium AI Voiceover Engine with Voice Cloning & Pro Controls.</p>
          </header>

          <section className="space-y-4">
            <div className="relative group">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type your story or a prompt here..."
                className="w-full h-64 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 text-xl font-serif leading-relaxed focus:outline-none focus:border-[#ff4e00]/50 transition-all resize-none placeholder:text-white/20"
              />
              <div className="absolute bottom-6 right-6 flex gap-3">
                <button
                  onClick={handleGenerateStory}
                  disabled={isStoryLoading || !text.trim()}
                  className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full text-sm font-medium transition-all disabled:opacity-50"
                >
                  {isStoryLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate Story
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Premium Presets */}
              <div className="md:col-span-2 space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <Sparkles className="w-3 h-3" /> Premium Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => applyPreset(preset)}
                      className="px-4 py-2 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold uppercase tracking-widest hover:bg-[#ff4e00] hover:border-[#ff4e00] hover:text-white transition-all"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice Cloning Section */}
              <div className="md:col-span-2 space-y-4">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <Fingerprint className="w-3 h-3" /> Voice Cloning
                </label>
                <div className="p-8 bg-white/5 border border-white/10 rounded-[32px] space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-xl font-serif font-light flex items-center gap-2">
                      🎙️ Create Your Voice Clone in 60 Seconds!
                    </h3>
                    <p className="text-sm text-white/40 leading-relaxed">
                      "Want the app to speak exactly like you? Just record your voice reading the text below for 1 minute. 
                      Our AI will capture your exact pronunciation, tone, and speaking style. Now, listen to anything in your own voice!"
                    </p>
                  </div>

                  <div className="p-6 bg-white/5 border border-dashed border-white/10 rounded-2xl text-center space-y-4">
                    {isRecording ? (
                      <div className="space-y-4">
                        <div className="text-3xl font-mono text-[#ff4e00] animate-pulse">
                          {formatTime(recordingTime)}
                        </div>
                        <p className="text-xs italic text-white/40">"The quick brown fox jumps over the lazy dog. Practice your natural Hindi and English flow..."</p>
                        <button
                          onClick={stopRecording}
                          className="flex items-center gap-2 mx-auto px-6 py-3 bg-red-500 text-white rounded-full font-bold hover:bg-red-600 transition-all"
                        >
                          <StopCircle className="w-5 h-5" />
                          Stop Recording
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {clonedVoiceAudio ? (
                          <div className="flex items-center justify-between bg-white/5 p-4 rounded-xl">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 bg-green-500/20 rounded-full flex items-center justify-center">
                                <Fingerprint className="w-4 h-4 text-green-500" />
                              </div>
                              <span className="text-sm font-medium">Voice Clone Ready</span>
                            </div>
                            <button
                              onClick={() => setUseClonedVoice(!useClonedVoice)}
                              className={cn(
                                "px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all",
                                useClonedVoice ? "bg-[#ff4e00] text-white" : "bg-white/10 text-white/40"
                              )}
                            >
                              {useClonedVoice ? 'Using Clone' : 'Use Clone'}
                            </button>
                            <button onClick={() => setClonedVoiceAudio(null)} className="p-2 hover:text-red-400">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={startRecording}
                            className="flex items-center gap-2 mx-auto px-6 py-3 bg-white text-black rounded-full font-bold hover:scale-105 transition-all"
                          >
                            <Mic className="w-5 h-5" />
                            Start 1-Minute Recording
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Save Clone Actions */}
                  {clonedVoiceAudio && !isRecording && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={cloneName}
                        onChange={(e) => setCloneName(e.target.value)}
                        placeholder="Name your clone (e.g., My Studio Voice)"
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#ff4e00]"
                      />
                      <button
                        onClick={saveClone}
                        disabled={!cloneName.trim()}
                        className="px-6 py-2 bg-[#ff4e00] text-white rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Save Clone
                      </button>
                    </motion.div>
                  )}

                  {/* Saved Clones List */}
                  {savedClones.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-white/10">
                      <label className="text-[10px] uppercase tracking-widest font-bold text-white/40">
                        Your Saved Clones
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {savedClones.map((clone) => (
                          <div 
                            key={clone.id}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer",
                              clonedVoiceAudio === clone.audioData && useClonedVoice
                                ? "bg-[#ff4e00]/10 border-[#ff4e00]" 
                                : "bg-white/5 border-white/10 hover:border-white/20"
                            )}
                            onClick={() => selectClone(clone)}
                          >
                            <div className="flex items-center gap-3 overflow-hidden">
                              <Fingerprint className="w-4 h-4 text-[#ff4e00] shrink-0" />
                              <span className="text-sm font-medium truncate">{clone.name}</span>
                            </div>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteClone(clone.id);
                              }}
                              className="p-1 hover:text-red-400 shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Creator Mode Selector */}
              <div className="md:col-span-2 space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <Sparkles className="w-3 h-3" /> Voice Style Mode
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {MODES.map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => setSelectedMode(mode.id)}
                      className={cn(
                        "flex flex-col items-start p-4 rounded-2xl border transition-all gap-1",
                        selectedMode === mode.id 
                          ? "bg-white/10 border-[#ff4e00] text-white" 
                          : "bg-white/5 border-white/10 hover:bg-white/10"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <mode.icon className={cn("w-3 h-3", selectedMode === mode.id ? "text-[#ff4e00]" : "text-white/40")} />
                        <span className="text-sm font-bold">{mode.label}</span>
                      </div>
                      <span className="text-[10px] opacity-40">{mode.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Pronunciations */}
              <div className="md:col-span-2 space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <MessageSquare className="w-3 h-3" /> Custom Pronunciations
                </label>
                <div className="p-6 bg-white/5 border border-white/10 rounded-3xl space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newWord}
                      onChange={(e) => setNewWord(e.target.value)}
                      placeholder="Word (e.g. AI)"
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#ff4e00]/50"
                    />
                    <input
                      type="text"
                      value={newPhonetic}
                      onChange={(e) => setNewPhonetic(e.target.value)}
                      placeholder="Pronunciation (e.g. Eye-Aye)"
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-[#ff4e00]/50"
                    />
                    <button
                      onClick={addPronunciation}
                      className="p-2 bg-[#ff4e00] text-white rounded-xl hover:scale-105 transition-all"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  
                  {customPronunciations.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {customPronunciations.map((p, i) => (
                        <div key={i} className="flex items-center gap-2 bg-white/10 border border-white/10 px-3 py-1 rounded-full text-[10px]">
                          <span className="font-bold">{p.word}</span>
                          <span className="opacity-40">→</span>
                          <span className="italic">{p.phonetic}</span>
                          <button onClick={() => removePronunciation(i)} className="hover:text-red-400">
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Pro Creator Controls */}
              <div className="md:col-span-2 space-y-4">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <Settings2 className="w-3 h-3" /> Pro Creator Controls
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-8 bg-white/5 border border-white/10 rounded-[32px]">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Naturalness</span>
                        <span className="text-[#ff4e00]">{Math.round(naturalness * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={naturalness} onChange={(e) => setNaturalness(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Stability</span>
                        <span className="text-[#ff4e00]">{Math.round(stability * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={stability} onChange={(e) => setStability(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Expressiveness</span>
                        <span className="text-[#ff4e00]">{Math.round(expressiveness * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={expressiveness} onChange={(e) => setExpressiveness(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Pause Density</span>
                        <span className="text-[#ff4e00]">{Math.round(pauseDensity * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={pauseDensity} onChange={(e) => setPauseDensity(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Hindi Clarity</span>
                        <span className="text-[#ff4e00]">{Math.round(hindiClarity * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={hindiClarity} onChange={(e) => setHindiClarity(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                        <span>Breath Amount</span>
                        <span className="text-[#ff4e00]">{Math.round(breathAmount * 100)}%</span>
                      </div>
                      <input type="range" min="0" max="1" step="0.05" value={breathAmount} onChange={(e) => setBreathAmount(parseFloat(e.target.value))} className="w-full accent-[#ff4e00]" />
                    </div>
                  </div>
                  <div className="md:col-span-2 flex gap-2">
                    {['balanced', 'dynamic', 'steady', 'dramatic'].map((curve) => (
                      <button
                        key={curve}
                        onClick={() => setEnergyCurve(curve)}
                        className={cn(
                          "flex-1 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all",
                          energyCurve === curve ? "bg-[#ff4e00] border-[#ff4e00] text-white" : "bg-white/5 border-white/10 text-white/40"
                        )}
                      >
                        {curve}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Voice Selector */}
              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                  <Settings2 className="w-3 h-3" /> Voice Profile
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {VOICES.map((voice) => (
                    <button
                      key={voice.name}
                      onClick={() => setSelectedVoice(voice.name)}
                      className={cn(
                        "flex items-center justify-between p-4 rounded-2xl border transition-all text-left",
                        selectedVoice === voice.name 
                          ? "bg-[#ff4e00] border-[#ff4e00] text-white shadow-[0_0_20px_rgba(255,78,0,0.3)]" 
                          : "bg-white/5 border-white/10 hover:bg-white/10"
                      )}
                    >
                      <div>
                        <div className="font-medium">{voice.name}</div>
                        <div className={cn("text-[10px]", selectedVoice === voice.name ? "text-white/80" : "text-white/40")}>
                          {voice.niche}
                        </div>
                      </div>
                      <div className={cn("text-[10px] px-2 py-1 rounded-full", selectedVoice === voice.name ? "bg-white/20" : "bg-white/5")}>
                        {voice.gender}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Advanced Controls */}
              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-white/40 flex items-center gap-2">
                    <Smile className="w-3 h-3" /> Emotional Inflection
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {EMOTIONS.map((emotion) => (
                      <button
                        key={emotion.id}
                        onClick={() => setSelectedEmotion(emotion.id)}
                        className={cn(
                          "flex flex-col items-center justify-center p-3 rounded-xl border transition-all gap-2",
                          selectedEmotion === emotion.id 
                            ? "bg-white/10 border-[#ff4e00] text-white" 
                            : "bg-white/5 border-white/10 hover:bg-white/10"
                        )}
                      >
                        <emotion.icon className={cn("w-4 h-4", selectedEmotion === emotion.id ? "text-[#ff4e00]" : "text-white/40")} />
                        <span className="text-[10px] font-medium">{emotion.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4 p-6 bg-white/5 border border-white/10 rounded-3xl">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="text-xs font-bold">Natural Fillers</div>
                      <div className="text-[10px] text-white/40">Adds "uhm", "well", breaths</div>
                    </div>
                    <button
                      onClick={() => setUseFillers(!useFillers)}
                      className={cn(
                        "w-12 h-6 rounded-full transition-all relative",
                        useFillers ? "bg-[#ff4e00]" : "bg-white/10"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                        useFillers ? "right-1" : "left-1"
                      )} />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold">Style Intensity</div>
                      <div className="text-[10px] text-[#ff4e00] font-bold">{Math.round(styleIntensity * 100)}%</div>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="1" 
                      step="0.1" 
                      value={styleIntensity}
                      onChange={(e) => setStyleIntensity(parseFloat(e.target.value))}
                      className="w-full accent-[#ff4e00]"
                    />
                  </div>
                </div>
                
                <div className="p-6 bg-[#ff4e00]/10 border border-[#ff4e00]/20 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Ready to synthesize?</span>
                    <button
                      onClick={handleGenerateSpeech}
                      disabled={isGenerating || !text.trim()}
                      className="group relative flex items-center gap-3 px-8 py-4 bg-[#ff4e00] text-white rounded-full font-bold transition-all hover:scale-105 active:scale-95 disabled:opacity-50 disabled:hover:scale-100 overflow-hidden"
                    >
                      <AnimatePresence mode="wait">
                        {isGenerating ? (
                          <motion.div
                            key="loading"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2"
                          >
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>Synthesizing...</span>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="ready"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2"
                          >
                            <Play className="w-5 h-5 fill-current" />
                            <span>Generate Audio</span>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Player & History */}
        <div className="lg:col-span-5 space-y-8">
          <div className="sticky top-12 space-y-8">
            {/* Active Player */}
            <AnimatePresence>
              {audioUrl && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-8 bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[40px] space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-[#ff4e00] rounded-full flex items-center justify-center">
                        <Volume2 className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-bold">Current Generation</h3>
                        <p className="text-xs text-white/40 uppercase tracking-widest">{selectedVoice} • {selectedEmotion}</p>
                      </div>
                    </div>
                    <a 
                      href={audioUrl} 
                      download="voxstory-audio.wav"
                      className="p-3 bg-white/5 hover:bg-white/10 rounded-full transition-all"
                    >
                      <Download className="w-5 h-5" />
                    </a>
                  </div>

                  <div className="space-y-4">
                    <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-[#ff4e00]"
                        animate={{ width: isPlaying ? '100%' : '0%' }}
                        transition={{ duration: 10, ease: "linear" }}
                      />
                    </div>

                    {/* YouTube Creator Tools */}
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setBgMusic(!bgMusic)}
                        className={cn(
                          "flex items-center justify-center gap-2 p-3 rounded-xl border transition-all text-[10px] font-bold uppercase tracking-widest",
                          bgMusic ? "bg-[#ff4e00]/20 border-[#ff4e00] text-[#ff4e00]" : "bg-white/5 border-white/10 text-white/40"
                        )}
                      >
                        <Volume2 className="w-3 h-3" />
                        BG Music {bgMusic ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => setDucking(!ducking)}
                        disabled={!bgMusic}
                        className={cn(
                          "flex items-center justify-center gap-2 p-3 rounded-xl border transition-all text-[10px] font-bold uppercase tracking-widest",
                          ducking && bgMusic ? "bg-[#ff4e00]/20 border-[#ff4e00] text-[#ff4e00]" : "bg-white/5 border-white/10 text-white/40",
                          !bgMusic && "opacity-20 cursor-not-allowed"
                        )}
                      >
                        <Zap className="w-3 h-3" />
                        Auto-Duck {ducking ? 'ON' : 'OFF'}
                      </button>
                    </div>
                    
                    <div className="flex items-center justify-center gap-8">
                      <button 
                        onClick={togglePlayback}
                        className="w-20 h-20 bg-white text-black rounded-full flex items-center justify-center hover:scale-105 transition-all"
                      >
                        {isPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
                      </button>
                    </div>
                  </div>

                  <audio 
                    ref={audioRef} 
                    src={audioUrl} 
                    onEnded={() => setIsPlaying(false)}
                    className="hidden"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* History */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                  <History className="w-4 h-4" /> Generation History
                </h3>
                {history.length > 0 && (
                  <button 
                    onClick={() => setHistory([])}
                    className="text-[10px] uppercase tracking-widest hover:text-[#ff4e00] transition-all"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                <AnimatePresence initial={false}>
                  {history.length === 0 ? (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="p-12 border border-dashed border-white/10 rounded-3xl text-center text-white/20"
                    >
                      <MessageSquare className="w-8 h-8 mx-auto mb-3 opacity-20" />
                      <p className="text-sm italic font-serif">Your generated audio will appear here</p>
                    </motion.div>
                  ) : (
                    history.map((item) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="group p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between hover:bg-white/10 transition-all"
                      >
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <button 
                            onClick={() => {
                              setAudioUrl(item.audioUrl);
                              setIsPlaying(true);
                              setTimeout(() => audioRef.current?.play(), 100);
                            }}
                            className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-[#ff4e00] transition-all"
                          >
                            <Play className="w-4 h-4 fill-current" />
                          </button>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-serif truncate pr-4">{item.text}</p>
                            <p className="text-[10px] text-white/40 uppercase tracking-widest">
                              {item.voice} • {item.emotion} • {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <a 
                            href={item.audioUrl} 
                            download={`voxstory-${item.id}.wav`}
                            className="p-2 opacity-0 group-hover:opacity-100 hover:text-white transition-all"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                          <button 
                            onClick={() => deleteHistoryItem(item.id)}
                            className="p-2 opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </motion.div>
                    ))
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 78, 0, 0.3);
        }
      `}</style>
    </div>
  );
}
