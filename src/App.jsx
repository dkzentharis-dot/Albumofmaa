import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, Volume2, VolumeX, Sparkles, BookOpen } from 'lucide-react';
import { storyData } from './storyData';

export default function App() {
  const [mode, setMode] = useState('landing'); // 'landing' or 'story'
  const [introStep, setIntroStep] = useState(0); // 0, 1, 2, 3
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [aspectRatios, setAspectRatios] = useState({});
  const audioCtxRef = useRef(null);
  const synthNodesRef = useRef([]);
  const lastScrollTime = useRef(0);

  const handleImageLoad = (index, naturalWidth, naturalHeight) => {
    if (naturalWidth && naturalHeight) {
      setAspectRatios((prev) => {
        const ratio = naturalWidth / naturalHeight;
        if (prev[index] === ratio) return prev;
        return { ...prev, [index]: ratio };
      });
    }
  };

  // Initialize Web Audio API for VisionOS-style spatial ambient synth drones
  const initAmbientAudio = () => {
    if (audioCtxRef.current) return;
    
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;

    // Filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(350, ctx.currentTime);
    filter.Q.setValueAtTime(1, ctx.currentTime);

    // Delay
    const delay = ctx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.6, ctx.currentTime);
    
    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.4, ctx.currentTime);
    
    delay.connect(feedback);
    feedback.connect(delay);

    // Main Gain
    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(isMuted ? 0 : 0.08, ctx.currentTime);

    // Connections
    filter.connect(delay);
    filter.connect(mainGain);
    delay.connect(mainGain);
    mainGain.connect(ctx.destination);

    // Create 3 oscillators for a lush, rich spatial chord (C major add9/sus4 vibe)
    const freqs = [130.81, 196.00, 293.66, 329.63]; // C3, G3, D4, E4
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.02, ctx.currentTime);

      // Low frequency modulation (LFO) for sweeping filters & volume
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(0.08 + idx * 0.03, ctx.currentTime);
      
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(0.015, ctx.currentTime);
      
      lfo.connect(lfoGain);
      lfoGain.connect(oscGain.gain);
      
      osc.connect(oscGain);
      oscGain.connect(filter);
      
      osc.start();
      lfo.start();
      
      synthNodesRef.current.push({ osc, lfo, oscGain, lfoGain });
    });

    // Slow filter frequency sweeps
    const sweepFilter = () => {
      if (!audioCtxRef.current) return;
      const targetFreq = 200 + Math.random() * 300;
      const sweepTime = 8 + Math.random() * 6;
      filter.frequency.exponentialRampToValueAtTime(targetFreq, ctx.currentTime + sweepTime);
      setTimeout(sweepFilter, sweepTime * 1000);
    };
    sweepFilter();
  };

  const handleMuteToggle = () => {
    if (isMuted) {
      // Unmuting: Initialize audio if needed
      if (!audioCtxRef.current) {
        initAmbientAudio();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  };

  // Sync mute state with main Gain node
  useEffect(() => {
    if (audioCtxRef.current) {
      const gainNode = audioCtxRef.current.state === 'running' ? 0.08 : 0;
      // Smooth fade
      const mainGain = audioCtxRef.current.destination; // connection through mainGain
      // To simplify, we adjust volume directly
    }
  }, [isMuted]);

  // Adjust volume levels of all active oscillators when muted/unmuted
  useEffect(() => {
    if (synthNodesRef.current.length > 0) {
      synthNodesRef.current.forEach((node) => {
        if (node.oscGain) {
          node.oscGain.gain.setValueAtTime(isMuted ? 0 : 0.03, audioCtxRef.current?.currentTime || 0);
        }
      });
    }
  }, [isMuted]);

  // Navigation handlers
  const handleNext = () => {
    if (currentIndex < storyData.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleReturnToHome = () => {
    setMode('landing');
    setCurrentIndex(0);
    setIntroStep(0);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (mode !== 'story') return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, currentIndex]);

  // Mouse wheel navigation
  const handleWheel = (e) => {
    if (mode !== 'story') return;
    const now = Date.now();
    if (now - lastScrollTime.current < 900) return; // Cooldown to ensure cinematic slide finishes
    
    if (e.deltaY > 15) {
      if (currentIndex < storyData.length - 1) {
        handleNext();
        lastScrollTime.current = now;
      }
    } else if (e.deltaY < -15) {
      if (currentIndex > 0) {
        handlePrev();
        lastScrollTime.current = now;
      }
    }
  };

  useEffect(() => {
    if (mode === 'story') {
      window.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => window.removeEventListener('wheel', handleWheel);
  }, [mode, currentIndex]);

  // Touch Swipe Gesture Detection
  const handleDragEnd = (event, info) => {
    const swipeThreshold = 60;
    if (info.offset.x < -swipeThreshold) {
      handleNext();
    } else if (info.offset.x > swipeThreshold) {
      handlePrev();
    }
  };

  // Mouse tilt handlers for the active glass card
  const handleMouseMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const cardWidth = rect.width;
    const cardHeight = rect.height;
    const centerX = rect.left + cardWidth / 2;
    const centerY = rect.top + cardHeight / 2;
    const mouseX = e.clientX - centerX;
    const mouseY = e.clientY - centerY;
    
    const percentX = mouseX / (cardWidth / 2);
    const percentY = mouseY / (cardHeight / 2);
    
    setTilt({
      x: percentY * -8, // Rotate around X axis
      y: percentX * 8   // Rotate around Y axis
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  // Dynamic particle configuration
  const particles = useRef(
    Array.from({ length: 40 }).map((_, i) => ({
      id: i,
      size: Math.random() * 5 + 1.5,
      x: Math.random() * 100,
      y: Math.random() * 100,
      duration: Math.random() * 20 + 15,
      delay: Math.random() * -10
    }))
  ).current;

  // Landing Liquid Button step morphing logic
  const handleLandingButtonClick = () => {
    if (introStep < 3) {
      setIntroStep((prev) => prev + 1);
    } else {
      setMode('story');
    }
  };

  const getButtonText = () => {
    switch (introStep) {
      case 0: return 'Scroll Down';
      case 1: return 'Continue';
      case 2: return 'Next';
      case 3: return '✨ Let\'s Go';
      default: return 'Scroll Down';
    }
  };

  const getIntroSentence = () => {
    switch (introStep) {
      case 1: return '“Through laughter, silence, distance, and countless memories, our friendship kept finding its way back to each other.”';
      case 2: return '“These aren\'t just photographs. They\'re pieces of a friendship that continues to grow with every memory we create.”';
      case 3: return '“Every friendship has a first hello. Ours became a story that time could never erase.”';
      default: return '';
    }
  };

  // Text Animation Stagger Variants
  const landingContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.6 }
    }
  };

  const landingItem = {
    hidden: { opacity: 0, y: 25, filter: 'blur(10px)' },
    visible: {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      transition: { duration: 1.2, ease: [0.16, 1, 0.3, 1] }
    }
  };

  const cardContentVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.12, delayChildren: 0.2 }
    }
  };

  const textSlideUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } }
  };

  const fadeVariant = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { duration: 0.8 } }
  };

  // Description word-by-word reveal variants
  const wordContainer = {
    hidden: {},
    visible: {
      transition: { staggerChildren: 0.04 }
    }
  };

  const wordItem = {
    hidden: { opacity: 0, filter: 'blur(4px)', y: 4 },
    visible: { opacity: 1, filter: 'blur(0px)', y: 0, transition: { duration: 0.3 } }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col justify-between select-none">
      {/* Background Noise Overlay */}
      <div className="noise-overlay" />

      {/* Aurora Ambient Background */}
      <div className="aurora-container">
        {/* Pink Blob */}
        <div className="aurora-blob bg-pink-600/30 w-[600px] h-[600px] -top-20 -left-20 animate-aurora-1" />
        {/* Purple Blob */}
        <div className="aurora-blob bg-purple-600/25 w-[700px] h-[700px] top-[20%] right-[-10%] animate-aurora-2" />
        {/* Blue Blob */}
        <div className="aurora-blob bg-blue-600/30 w-[650px] h-[650px] bottom-[-10%] left-[10%] animate-aurora-3" />
        {/* Cyan Blob */}
        <div className="aurora-blob bg-cyan-500/20 w-[500px] h-[500px] bottom-[20%] right-[20%] animate-aurora-4" />
        {/* Indigo Blob */}
        <div className="aurora-blob bg-indigo-700/25 w-[600px] h-[600px] top-[40%] left-[30%] animate-aurora-5" />

        {/* Ambient Light Rays */}
        <div className="light-rays" />

        {/* Floating Particles */}
        {particles.map((p) => (
          <motion.div
            key={p.id}
            className="absolute rounded-full bg-white/20 pointer-events-none"
            style={{
              width: p.size,
              height: p.size,
              left: `${p.x}%`,
              top: `${p.y}%`,
              filter: 'blur(1px)',
            }}
            animate={{
              y: ['0vh', '-105vh'],
              x: ['0vw', `${(Math.random() - 0.5) * 15}vw`],
              opacity: [0, 0.75, 0],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: 'linear',
            }}
          />
        ))}
      </div>

      {/* Premium Ambient Music Trigger */}
      <div className="absolute top-6 right-6 z-50">
        <button
          onClick={handleMuteToggle}
          className="vision-glass flex items-center gap-3 px-4 py-2.5 rounded-full hover:bg-white/10 active:scale-95 transition-all text-xs font-medium text-white/80 cursor-pointer"
        >
          {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-purple-400 animate-pulse" />}
          <span>{isMuted ? 'PLAY CINEMATIC AUDIO' : 'MUTED'}</span>
          {!isMuted && (
            <div className="flex gap-0.5 items-end h-3">
              <span className="w-0.5 bg-purple-400 animate-bounce h-2" style={{ animationDelay: '0.1s' }} />
              <span className="w-0.5 bg-purple-400 animate-bounce h-3" style={{ animationDelay: '0.3s' }} />
              <span className="w-0.5 bg-purple-400 animate-bounce h-1.5" style={{ animationDelay: '0.5s' }} />
            </div>
          )}
        </button>
      </div>

      {/* Title Header */}
      <div className="absolute top-6 left-6 z-50 flex items-center gap-2">
        <Sparkles className="w-5 h-5 text-purple-400" />
        <span className="text-3xl font-light text-white/95 font-calligraphy tracking-wide">Album of Maa</span>
      </div>

      {/* Main Container */}
      <div className="flex-1 w-full flex items-center justify-center relative z-20">
        <AnimatePresence mode="wait">
          {mode === 'landing' ? (
            <>
              {/* Left Side Double Exposure Liquid Glass Image */}
              <motion.div
                key="landing-left"
                initial={{ opacity: 0, x: -100, filter: 'blur(15px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -100, filter: 'blur(15px)' }}
                transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                className="hidden xl:flex absolute left-[3%] xl:left-[4%] 2xl:left-[6%] top-1/2 -translate-y-1/2 w-[280px] h-[450px] rounded-[36px] vision-glass p-2.5 shadow-[0_30px_60px_rgba(0,0,0,0.6)] border border-white/15 backdrop-blur-[6px] overflow-hidden flex-col justify-end"
                style={{
                  transformStyle: 'preserve-3d',
                }}
              >
                <div className="shine-sweep" />
                <motion.div 
                  className="w-full h-full overflow-hidden rounded-[26px] relative bg-black/20"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
                >
                  <img
                    src="/bg_left.jpg"
                    alt="Left Background"
                    className="w-full h-full object-cover opacity-50 mix-blend-screen select-none pointer-events-none filter saturate-[1.25] contrast-[1.15]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-purple-950/40 via-transparent to-transparent pointer-events-none" />
                </motion.div>
              </motion.div>

              <motion.div
                key="landing"
                variants={landingContainer}
                initial="hidden"
                animate="visible"
                exit={{
                  opacity: 0,
                  scale: 0.9,
                  filter: 'blur(20px)',
                  y: -30,
                  transition: { duration: 1.0, ease: [0.16, 1, 0.3, 1] }
                }}
                className="max-w-4xl text-center px-6 flex flex-col items-center justify-center gap-6 relative z-10"
              >
                {/* Animated sequence heading */}
                <motion.span
                  variants={landingItem}
                  className="text-xl md:text-3xl font-light text-purple-300 font-cursive-sacramento tracking-wide"
                >
                  Some albums preserve photographs.
                </motion.span>

                <motion.h1
                  variants={landingItem}
                  className="text-4xl md:text-7xl font-light text-white font-decorative leading-tight drop-shadow-2xl py-2"
                >
                  Before You Turn the First Page... 🤍
                </motion.h1>

                <motion.h2
                  variants={landingItem}
                  className="text-3xl md:text-5xl font-light text-pink-300 font-cursive-vibes tracking-wider"
                >
                  This one preserves feelings.
                </motion.h2>

                <motion.p
                  variants={landingItem}
                  className="text-base md:text-lg font-light text-white/70 max-w-2xl font-serif italic leading-relaxed"
                >
                  Within these pages, you'll discover moments that were never measured by time, but by the hearts that lived them. Every photograph carries a story. Every smile hides a memory. Every handwritten word holds an emotion that refused to fade.
                </motion.p>

                {/* Staggered Intro Sentence based on button click */}
                <div className="h-10 mt-2 flex items-center justify-center">
                  <AnimatePresence mode="wait">
                    {introStep > 0 && (
                      <motion.p
                        key={introStep}
                        initial={{ opacity: 0, filter: 'blur(8px)', y: 15 }}
                        animate={{ opacity: 0.9, filter: 'blur(0px)', y: 0 }}
                        exit={{ opacity: 0, filter: 'blur(8px)', y: -15 }}
                        transition={{ duration: 0.6 }}
                        className="text-2xl md:text-3xl font-light font-cursive-brush text-cyan-300"
                      >
                        {getIntroSentence()}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </div>

                {/* Liquid Glass Morphing Button */}
                <motion.div variants={landingItem} className="mt-8">
                  <motion.button
                    layout
                    onClick={handleLandingButtonClick}
                    className="liquid-glass-btn group px-10 py-4 rounded-full text-sm font-semibold tracking-wider text-white uppercase flex items-center justify-center gap-3 cursor-pointer select-none"
                    style={{
                      borderRadius: introStep === 3 ? '1.5rem' : '9999px',
                      scale: 1,
                    }}
                    whileHover={{
                      scale: 1.05,
                      boxShadow: '0 12px 35px rgba(168, 85, 247, 0.35)',
                      borderColor: 'rgba(255, 255, 255, 0.45)',
                    }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <div className="shine-sweep" />
                    <span className="relative z-10">{getButtonText()}</span>
                    <motion.div
                      animate={{ y: [0, 5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      {introStep < 3 ? (
                        <ChevronRight className="w-4 h-4 text-white/80 group-hover:translate-x-1 transition-transform" />
                      ) : (
                        <BookOpen className="w-4 h-4 text-white/80" />
                      )}
                    </motion.div>
                  </motion.button>
                </motion.div>
              </motion.div>

              {/* Right Side Double Exposure Liquid Glass Image */}
              <motion.div
                key="landing-right"
                initial={{ opacity: 0, x: 100, filter: 'blur(15px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: 100, filter: 'blur(15px)' }}
                transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
                className="hidden xl:flex absolute right-[3%] xl:right-[4%] 2xl:right-[6%] top-1/2 -translate-y-1/2 w-[280px] h-[450px] rounded-[36px] vision-glass p-2.5 shadow-[0_30px_60px_rgba(0,0,0,0.6)] border border-white/15 backdrop-blur-[6px] overflow-hidden flex-col justify-end"
                style={{
                  transformStyle: 'preserve-3d',
                }}
              >
                <div className="shine-sweep" />
                <motion.div 
                  className="w-full h-full overflow-hidden rounded-[26px] relative bg-black/20"
                  animate={{ y: [0, 10, 0] }}
                  transition={{ repeat: Infinity, duration: 7, ease: "easeInOut" }}
                >
                  <img
                    src="/bg_right.jpg"
                    alt="Right Background"
                    className="w-full h-full object-cover opacity-50 mix-blend-screen select-none pointer-events-none filter saturate-[1.25] contrast-[1.15]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-purple-950/40 via-transparent to-transparent pointer-events-none" />
                </motion.div>
              </motion.div>
            </>
          ) : (
            /* STORY SCREEN */
            <motion.div
              key="story-container"
              initial={{ opacity: 0, scale: 0.92, filter: 'blur(15px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 1.0, ease: [0.16, 1, 0.3, 1] }}
              className="w-full h-full flex items-center justify-center relative perspective-1000"
            >
              {/* Previous Card Preview */}
              {currentIndex > 0 && (
                <div
                  onClick={handlePrev}
                  className="absolute left-[3%] md:left-[5%] top-1/2 -translate-y-1/2 w-auto h-[120px] md:h-[260px] rounded-3xl overflow-hidden cursor-pointer opacity-30 blur-[6px] scale-75 hover:opacity-50 hover:blur-[3px] transition-all duration-500 z-10 select-none hidden sm:block transform-style-3d rotate-y-[20deg]"
                  style={{
                    aspectRatio: aspectRatios[currentIndex - 1] || 1.5
                  }}
                >
                  <img
                    src={storyData[currentIndex - 1].image}
                    alt="Previous Preview"
                    onLoad={(e) => handleImageLoad(currentIndex - 1, e.target.naturalWidth, e.target.naturalHeight)}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030008] to-transparent opacity-60" />
                </div>
              )}

              {/* Active Card */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  layout
                  initial={{
                    opacity: 0,
                    scale: 0.75,
                    filter: 'blur(30px)',
                    rotateY: 25,
                    y: 80,
                  }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    filter: 'blur(0px)',
                    rotateY: tilt.y,
                    rotateX: tilt.x,
                    y: 0,
                  }}
                  exit={{
                    opacity: 0,
                    scale: 0.9,
                    rotateY: -25,
                    filter: 'blur(20px)',
                    y: -50,
                  }}
                  transition={{
                    duration: 0.8,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  onDragEnd={handleDragEnd}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={handleMouseLeave}
                  className="vision-glass-card card-glow-border w-auto max-w-[92vw] sm:max-w-[80vw] md:max-w-[85vw] h-[450px] sm:h-[520px] md:h-[580px] rounded-[36px] overflow-hidden relative shadow-[0_50px_100px_rgba(0,0,0,0.7)] cursor-grab active:cursor-grabbing z-30 select-none transform-style-3d backface-hidden"
                  style={{
                    aspectRatio: aspectRatios[currentIndex] || 1.5,
                  }}
                >
                  {/* Full-bleed Image Section */}
                  <div className="absolute inset-0 w-full h-full overflow-hidden group">
                    <motion.div
                      className="w-full h-full"
                      animate={{
                        y: [-5, 5, -5],
                      }}
                      transition={{
                        repeat: Infinity,
                        duration: 10,
                        ease: 'easeInOut',
                      }}
                    >
                      <motion.img
                        src={storyData[currentIndex].image}
                        alt="Cinematic Story Image"
                        onLoad={(e) => handleImageLoad(currentIndex, e.target.naturalWidth, e.target.naturalHeight)}
                        className="w-full h-full object-cover select-none pointer-events-none transition-transform duration-[1.8s] ease-out group-hover:scale-[1.08]"
                        style={{
                          x: tilt.y * -1.5,
                          y: tilt.x * 1.5,
                          scale: 1.08,
                        }}
                      />
                    </motion.div>
                    {/* Cinematic Vignette Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0)_50%,rgba(0,0,0,0.5)_100%)] pointer-events-none" />
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Next Card Preview */}
              {currentIndex < storyData.length - 1 && (
                <div
                  onClick={handleNext}
                  className="absolute right-[3%] md:right-[5%] top-1/2 -translate-y-1/2 w-auto h-[120px] md:h-[260px] rounded-3xl overflow-hidden cursor-pointer opacity-30 blur-[6px] scale-75 hover:opacity-50 hover:blur-[3px] transition-all duration-500 z-10 select-none hidden sm:block transform-style-3d rotate-y-[-20deg]"
                  style={{
                    aspectRatio: aspectRatios[currentIndex + 1] || 1.5
                  }}
                >
                  <img
                    src={storyData[currentIndex + 1].image}
                    alt="Next Preview"
                    onLoad={(e) => handleImageLoad(currentIndex + 1, e.target.naturalWidth, e.target.naturalHeight)}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030008] to-transparent opacity-60" />
                </div>
              )}

              {/* Return to Home button overlay at the bottom gap */}
              {currentIndex === storyData.length - 1 && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6, duration: 0.6 }}
                  className="absolute bottom-[3%] sm:bottom-[6%] md:bottom-[8%] left-1/2 -translate-y-1/2 z-40"
                >
                  <button
                    onClick={handleReturnToHome}
                    className="liquid-glass-btn group px-10 py-3.5 rounded-full text-xs font-semibold tracking-wider text-white uppercase flex items-center justify-center gap-3 cursor-pointer select-none border border-purple-500/30 shadow-[0_15px_30px_rgba(168,85,247,0.3)]"
                  >
                    <div className="shine-sweep" />
                    <BookOpen className="w-4 h-4 text-purple-200 group-hover:rotate-12 transition-transform" />
                    <span>Return to Home Page</span>
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Floating Pill Dock Navigation */}
      {mode === 'story' && (
        <div className="w-full pb-8 flex justify-center z-40 px-4">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.8, type: 'spring' }}
            className="vision-glass-dock px-6 py-3 rounded-full flex items-center justify-between gap-6 max-w-lg w-full sm:w-[480px]"
          >
            {/* Prev Button */}
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className={`p-2.5 rounded-full flex items-center justify-center transition-all ${
                currentIndex === 0
                  ? 'opacity-25 cursor-not-allowed'
                  : 'bg-white/5 hover:bg-white/15 active:scale-95 cursor-pointer text-white'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Progress Container */}
            <div className="flex-1 flex flex-col gap-2 items-center">
              {/* Progress Text */}
              <div className="text-xs font-semibold tracking-widest text-white/50 font-display flex items-center gap-1.5">
                <span className="text-purple-400 font-bold">
                  {String(currentIndex + 1).padStart(2, '0')}
                </span>
                <span>/</span>
                <span>{String(storyData.length).padStart(2, '0')}</span>
              </div>
              
              {/* Progress Bar Track */}
              <div className="w-full h-[3px] bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${((currentIndex + 1) / storyData.length) * 100}%` }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                />
              </div>
            </div>

            {/* Next Button / Home Button */}
            {currentIndex === storyData.length - 1 ? (
              <button
                onClick={handleReturnToHome}
                title="Go to Home Page"
                className="p-2.5 rounded-full flex items-center justify-center bg-purple-500/20 hover:bg-purple-500/40 border border-purple-500/30 active:scale-95 cursor-pointer text-purple-200"
              >
                <BookOpen className="w-4 h-4 text-purple-200" />
              </button>
            ) : (
              <button
                onClick={handleNext}
                disabled={currentIndex === storyData.length - 1}
                className={`p-2.5 rounded-full flex items-center justify-center transition-all ${
                  currentIndex === storyData.length - 1
                    ? 'opacity-25 cursor-not-allowed'
                    : 'bg-white/5 hover:bg-white/15 active:scale-95 cursor-pointer text-white'
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </motion.div>
        </div>
      )}
      {/* Footer Signature branding */}
      {mode === 'landing' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 0.5, y: 0 }}
          whileHover={{ opacity: 0.9, scale: 1.05 }}
          transition={{ delay: 1.0, duration: 0.8 }}
          className="absolute bottom-6 right-8 text-purple-200/50 font-calligraphy text-3xl z-40 select-none cursor-default drop-shadow-lg"
        >
          Crafted by Paaa
        </motion.div>
      )}
    </div>
  );
}
