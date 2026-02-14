
import React, { useState, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import { AppMode, AppView, IngredientOptions, GeneratedMedia } from './types';
import { STYLES, MOTIONS, MOODS, DEFAULT_INGREDIENTS } from './constants';
import { Uploader } from './components/Uploader';
import { BulkEngine } from './components/BulkEngine';
import { generateImage, generateVideo, parseScriptToScenes, expandPrompt } from './services/geminiService';

const Logo: React.FC<{ className?: string }> = ({ className }) => (
  <div className={`flex items-center gap-1 ${className}`} style={{ fontFamily: "'Product Sans', 'Inter', sans-serif" }}>
    <span className="text-white font-medium tracking-tight">AboutWebb</span>
    <span className="text-white/40 font-light text-sm italic">Beta</span>
  </div>
);

const Section: React.FC<{ children: React.ReactNode; className?: string; id?: string }> = ({ children, className = "", id }) => (
  <section id={id} className={`py-24 px-8 max-w-7xl mx-auto w-full ${className}`}>
    {children}
  </section>
);

const CompactUploader: React.FC<{ onUpload: (s: string) => void, preview: string }> = ({ onUpload, preview }) => (
  <label className="w-12 h-12 rounded-2xl bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 hover:border-zinc-500 flex items-center justify-center cursor-pointer transition-all relative overflow-hidden group">
    <input type="file" accept="image/*" className="hidden" onChange={(e) => {
        const file = e.target.files?.[0];
        if(file) {
            const reader = new FileReader();
            reader.onloadend = () => onUpload(reader.result as string);
            reader.readAsDataURL(file);
        }
    }} />
    {preview ? (
        <>
            <img src={preview} className="w-full h-full object-cover opacity-70 group-hover:opacity-100" alt="Preview" />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100">
                <i className="fas fa-sync-alt text-white text-xs"></i>
            </div>
        </>
    ) : (
        <i className="fas fa-plus text-zinc-400 text-lg group-hover:text-white"></i>
    )}
  </label>
);

const SettingsPopup: React.FC<{ 
  settings: { aspectRatio: string, outputs: number, model: string }, 
  onUpdate: (s: any) => void,
  onClose: () => void 
}> = ({ settings, onUpdate, onClose }) => {
  return (
    <div className="absolute bottom-full mb-4 left-0 w-full md:w-[480px] bg-[#1a1a1a] border border-zinc-800 rounded-2xl p-4 shadow-2xl z-50 text-left" onClick={(e) => e.stopPropagation()}>
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="space-y-2">
           <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Aspect Ratio</label>
           <div className="relative">
             <select 
                value={settings.aspectRatio}
                onChange={(e) => onUpdate({ ...settings, aspectRatio: e.target.value })}
                className="w-full bg-[#2a2a2a] text-zinc-200 text-xs p-3 rounded-lg appearance-none outline-none border border-transparent focus:border-zinc-600"
             >
               <option value="16:9">Landscape (16:9)</option>
               <option value="9:16">Portrait (9:16)</option>
             </select>
             <i className="fas fa-chevron-down absolute right-3 top-3.5 text-xs text-zinc-500 pointer-events-none"></i>
           </div>
        </div>
        <div className="space-y-2">
           <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Outputs per prompt</label>
           <div className="relative">
             <select 
                value={settings.outputs}
                onChange={(e) => onUpdate({ ...settings, outputs: parseInt(e.target.value) })}
                className="w-full bg-[#2a2a2a] text-zinc-200 text-xs p-3 rounded-lg appearance-none outline-none border border-transparent focus:border-zinc-600"
             >
               {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
             </select>
             <i className="fas fa-chevron-down absolute right-3 top-3.5 text-xs text-zinc-500 pointer-events-none"></i>
           </div>
        </div>
      </div>

      <div className="space-y-2 mb-6">
         <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Model</label>
         <div className="relative">
           <select 
              value={settings.model}
              onChange={(e) => onUpdate({ ...settings, model: e.target.value })}
              className="w-full bg-[#2a2a2a] text-zinc-200 text-xs p-3 rounded-lg appearance-none outline-none border border-transparent focus:border-zinc-600"
           >
             <option value="Veo 3.1 - Fast Beta Audio">Veo 3.1 - Fast Beta Audio</option>
             <option value="Veo 3.1 - Quality Beta Audio">Veo 3.1 - Quality Beta Audio</option>
             <option value="Veo 2 - Fast No Audio">Veo 2 - Fast No Audio</option>
             <option value="Veo 2 - Quality No Audio">Veo 2 - Quality - No Audio</option>
           </select>
           <i className="fas fa-chevron-down absolute right-3 top-3.5 text-xs text-zinc-500 pointer-events-none"></i>
         </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-zinc-500 border-t border-zinc-800 pt-3">
         <span>Each generation uses <span className="text-white font-bold underline">{20 * settings.outputs} credits</span> based on your current settings.</span>
      </div>
    </div>
  );
};

const FlowDashboard: React.FC<{ onNewProject: () => void }> = ({ onNewProject }) => {
  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-white/20">
      {/* Dashboard Header */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-zinc-900 bg-black/50 backdrop-blur-sm sticky top-0 z-50">
         <div className="text-lg font-medium tracking-tight text-white">Flow</div>
         
         <div className="flex items-center gap-6">
            <div className="flex items-center gap-5 text-zinc-500">
              <i className="fas fa-volume-up cursor-pointer hover:text-white transition-colors"></i>
              <a href="https://discord.gg/xWG6G7khwa" target="_blank" rel="noreferrer" className="hover:text-white transition-colors" title="Join Discord">
                <i className="fab fa-discord"></i>
              </a>
              <a href="https://t.me/aboutwebb/" target="_blank" rel="noreferrer" className="hover:text-white transition-colors" title="Join Telegram">
                <i className="fab fa-telegram"></i>
              </a>
              <i className="far fa-question-circle cursor-pointer hover:text-white transition-colors"></i>
              <i className="fas fa-ellipsis-v cursor-pointer hover:text-white transition-colors"></i>
            </div>
            
            <div className="flex items-center gap-3 pl-2 border-l border-zinc-800">
               <span className="px-1.5 py-0.5 border border-zinc-700 rounded text-[9px] font-bold text-zinc-400 tracking-wider">ULTRA</span>
               <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-xs font-medium text-white shadow-inner ring-1 ring-white/10">
                 U
               </div>
            </div>
         </div>
      </nav>

      <div className="max-w-[1400px] mx-auto px-8 py-12 space-y-16">
         {/* Hero Banner */}
         <div className="relative rounded-[2rem] overflow-hidden h-[450px] w-full group border border-zinc-800">
            {/* Background Image */}
            <img 
              src="https://images.unsplash.com/photo-1534447677768-be436bb09401?q=80&w=2994&auto=format&fit=crop" 
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
              alt="Flow Banner" 
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/40 to-transparent"></div>
            
            {/* Content */}
            <div className="absolute inset-0 p-16 flex flex-col justify-center max-w-2xl space-y-8">
               <div className="space-y-4">
                 <h1 className="text-6xl font-normal tracking-tight text-white leading-tight">
                    Veo 3.1 Pro<br/>Has Arrived!
                 </h1>
                 <p className="text-zinc-300 text-lg font-light leading-relaxed max-w-lg">
                   Unlock improved precision editing and control, state of the art video rendering and more with Google's latest video model. Available in all paid plans.
                 </p>
               </div>
               <div>
                 <button 
                  onClick={onNewProject}
                  className="px-8 py-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full text-xs font-bold uppercase tracking-widest text-white hover:bg-white hover:text-black transition-all"
                 >
                   See it in action
                 </button>
               </div>
            </div>
         </div>

         {/* Actions Grid */}
         <div className="flex justify-center w-full">
            <button 
              onClick={onNewProject}
              className="w-80 h-64 bg-zinc-900/50 rounded-[2rem] border border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900 transition-all flex flex-col items-center justify-center gap-6 group cursor-pointer"
            >
               <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center group-hover:bg-zinc-700 transition-colors">
                  <i className="fas fa-plus text-2xl text-zinc-500 group-hover:text-white transition-colors"></i>
               </div>
               <span className="text-base font-medium text-zinc-400 group-hover:text-white transition-colors">New project</span>
            </button>
         </div>
      </div>
    </div>
  );
};

const FAQPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="min-h-screen bg-black text-white p-8 md:p-24 selection:bg-white/20">
    <header className="fixed top-0 left-0 w-full px-8 py-6 flex justify-between items-center z-50 bg-black/80 backdrop-blur-md border-b border-zinc-900">
      <Logo />
      <button onClick={onBack} className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
        Close
      </button>
    </header>
    <div className="max-w-3xl mx-auto space-y-12 pt-20">
      <div className="space-y-4">
        <h1 className="text-4xl md:text-6xl font-light">FAQ</h1>
        <p className="text-zinc-500 text-sm">Frequently Asked Questions</p>
      </div>
      <div className="space-y-8">
        <div className="space-y-2 border-b border-zinc-900 pb-8">
          <h3 className="text-xl font-medium text-white">What is Flow?</h3>
          <p className="text-zinc-400 font-light leading-relaxed">
            Flow is our premier video generation tool powered by Google's Veo model. It allows you to create cinematic 1080p videos with control over style, mood, and motion.
          </p>
        </div>
        <div className="space-y-2 border-b border-zinc-900 pb-8">
          <h3 className="text-xl font-medium text-white">What is Whisk?</h3>
          <p className="text-zinc-400 font-light leading-relaxed">
            Whisk is our high-fidelity image generation engine powered by Gemini. It's perfect for creating storyboards, assets, and artistic edits.
          </p>
        </div>
        <div className="space-y-2 border-b border-zinc-900 pb-8">
          <h3 className="text-xl font-medium text-white">How do credits work?</h3>
          <p className="text-zinc-400 font-light leading-relaxed">
            Credits are used for each generation. Video generations typically cost more credits than image generations. Your credits reset every 15 days based on your subscription plan.
          </p>
        </div>
        <div className="space-y-2 border-b border-zinc-900 pb-8">
          <h3 className="text-xl font-medium text-white">Can I use the generated content commercially?</h3>
          <p className="text-zinc-400 font-light leading-relaxed">
            Yes, you own the rights to the content you generate on the AboutWebb platform, subject to our Terms of Service.
          </p>
        </div>
        <div className="space-y-2">
           <h3 className="text-xl font-medium text-white">Do I need an API Key?</h3>
           <p className="text-zinc-400 font-light leading-relaxed">
             Yes, during the Beta period, you must connect your own Google Cloud Project API key to access the generative models.
           </p>
        </div>
      </div>
    </div>
  </div>
);

const PrivacyPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="min-h-screen bg-black text-white p-8 md:p-24 selection:bg-white/20">
    <header className="fixed top-0 left-0 w-full px-8 py-6 flex justify-between items-center z-50 bg-black/80 backdrop-blur-md border-b border-zinc-900">
      <Logo />
      <button onClick={onBack} className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
        Close
      </button>
    </header>
    <div className="max-w-3xl mx-auto space-y-12 pt-20">
      <div className="space-y-4">
        <h1 className="text-4xl md:text-6xl font-light">Privacy Policy</h1>
        <p className="text-zinc-500 text-sm">Last updated: October 27, 2023</p>
      </div>
      <div className="space-y-8 text-zinc-300 font-light leading-relaxed text-lg">
        <p>
          At AboutWebb, we take your privacy seriously. This Privacy Policy explains how we collect, use, disclosure, and safeguard your information when you use our AI video and image generation platform.
        </p>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Information We Collect</h2>
          <p>
            We collect information that you provide directly to us when you register for an account, create content using our AI tools, or communicate with us. This may include your email address, generated content prompts, and uploaded reference images.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">How We Use Your Information</h2>
          <p>
            We use the information we collect to operate, maintain, and improve our services. Specifically, we use your inputs to generate the requested video or image content via Google's Gemini and Veo models.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Data Security</h2>
          <p>
            We implement appropriate technical and organizational measures to protect the security of your personal information. However, please note that no method of transmission over the Internet or method of electronic storage is 100% secure.
          </p>
        </div>
      </div>
    </div>
  </div>
);

const TermsPage: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="min-h-screen bg-black text-white p-8 md:p-24 selection:bg-white/20">
    <header className="fixed top-0 left-0 w-full px-8 py-6 flex justify-between items-center z-50 bg-black/80 backdrop-blur-md border-b border-zinc-900">
      <Logo />
      <button onClick={onBack} className="text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors">
        Close
      </button>
    </header>
    <div className="max-w-3xl mx-auto space-y-12 pt-20">
      <div className="space-y-4">
        <h1 className="text-4xl md:text-6xl font-light">Terms of Service</h1>
        <p className="text-zinc-500 text-sm">Last updated: October 27, 2023</p>
      </div>
      <div className="space-y-8 text-zinc-300 font-light leading-relaxed text-lg">
        <p>
          Please read these Terms of Service ("Terms") carefully before using the AboutWebb platform operated by us.
        </p>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Acceptance of Terms</h2>
          <p>
            By accessing or using our Service, you agree to be bound by these Terms. If you disagree with any part of the terms, then you may not access the Service.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Generative AI Content</h2>
          <p>
            You retain ownership of the prompts you input into the Service. Regarding the output generated by the Service ("Generations"), we assign to you all our rights, title, and interest in and to such Generations for your personal or commercial use, subject to these Terms.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Prohibited Uses</h2>
          <p>
            You agree not to use the Service to generate content that is unlawful, harmful, threatening, abusive, harassing, defamatory, vulgar, obscene, or otherwise objectionable. We reserve the right to suspend your account for violations of this policy.
          </p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-medium text-white">Subscriptions</h2>
          <p>
            Some parts of the Service are billed on a subscription basis. You will be billed in advance on a recurring and periodic basis (such as every 15 days) as specified in your plan.
          </p>
        </div>
      </div>
    </div>
  </div>
);

const LandingPage: React.FC<{ onStart: (mode: AppMode) => void, onViewChange: (view: AppView) => void }> = ({ onStart, onViewChange }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToPricing = () => {
    const pricingEl = document.getElementById('pricing-section');
    pricingEl?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-black text-white selection:bg-white/20">
      {/* Header */}
      <header className="fixed top-0 w-full px-8 py-6 flex justify-between items-center z-50 mix-blend-difference">
        <Logo />
        <div className="flex items-center gap-6">
          <a href="#" className="text-white hover:text-zinc-300 transition-colors">
            <i className="fab fa-discord text-xl"></i>
          </a>
          <button className="text-white">
            <i className="fas fa-ellipsis-v"></i>
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <div className="relative h-screen w-full flex flex-col items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <video 
            autoPlay muted loop playsInline
            className="w-full h-full object-cover opacity-60 scale-105"
          >
            <source src="https://assets.mixkit.co/videos/preview/mixkit-abstract-tunnel-of-light-circles-3135-large.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black"></div>
        </div>

        <div className="relative z-10 text-center space-y-8 max-w-4xl px-4">
          <h1 className="text-[12rem] font-light leading-none tracking-tighter">Flow</h1>
          <p className="text-2xl font-light text-white/90">Where the next wave of storytelling happens with Veo</p>
          <div className="flex flex-col items-center gap-6 pt-8">
            <div className="flex flex-col md:flex-row gap-4">
              <button 
                onClick={() => onStart(AppMode.FLOW_ULTRA)}
                className="px-12 py-4 bg-white/20 backdrop-blur-xl border border-white/30 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all"
              >
                Create with Flow
              </button>
              <button 
                onClick={() => onStart(AppMode.NANO_BANANA)}
                className="px-12 py-4 bg-zinc-900/50 backdrop-blur-xl border border-zinc-700 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-white hover:text-black transition-all"
              >
                Create with Whisk
              </button>
            </div>
            
            <div className="text-[10px] text-white/40 uppercase mt-2">
              Explore <button onClick={scrollToPricing} className="underline hover:text-white">AboutWebb Beta Subscriptions</button>. <button onClick={() => onViewChange(AppView.FAQ)} className="underline hover:text-white">See FAQ</button>.
            </div>
          </div>
        </div>

        <div className="absolute bottom-12 flex flex-col items-center gap-4 opacity-40">
          <span className="text-[9px] uppercase tracking-[0.4em] font-bold">Scroll to Explore</span>
          <div className="w-[1px] h-12 bg-white"></div>
        </div>
      </div>

      {/* Intro Section */}
      <Section className="text-center space-y-12 py-48">
        <h2 className="text-6xl md:text-8xl font-light leading-tight max-w-5xl mx-auto tracking-tight">
          Flow is an AI filmmaking tool built with and for creatives.
        </h2>
        <p className="text-xl md:text-2xl text-zinc-500 font-light max-w-3xl mx-auto leading-relaxed">
          Seamlessly create cinematic clips, scenes and stories using Google's most capable generative AI models.
        </p>
      </Section>

      {/* Flow/Whisk Showcase */}
      <Section className="space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[800px] lg:h-[700px]">
          {/* Flow Card */}
          <div 
            onClick={() => onStart(AppMode.FLOW_ULTRA)}
            className="relative rounded-[3rem] overflow-hidden group border border-zinc-800 bg-zinc-900 cursor-pointer h-full"
          >
            <video 
              autoPlay muted loop playsInline 
              className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-80 transition-all duration-700 group-hover:scale-105"
              src="https://assets.mixkit.co/videos/preview/mixkit-stars-in-space-background-1610-large.mp4"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
            
            <div className="absolute top-8 left-8 z-10">
              <div className="px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 inline-flex items-center gap-2">
                <i className="fas fa-video text-white text-xs"></i>
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">Veo Video Model</span>
              </div>
            </div>

            <div className="absolute bottom-12 left-12 right-12 space-y-6 z-10">
              <h3 className="text-6xl font-light tracking-tighter">Flow</h3>
              <p className="text-zinc-400 max-w-sm text-lg leading-relaxed">
                Powered by <strong>Veo 3.1</strong>. Create cinematic sequences with precise camera control and temporal consistency.
              </p>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">
                <span>Start Creating</span>
                <i className="fas fa-arrow-right"></i>
              </div>
            </div>
          </div>

          {/* Whisk Card */}
          <div 
            onClick={() => onStart(AppMode.NANO_BANANA)}
            className="relative rounded-[3rem] overflow-hidden group border border-zinc-800 bg-zinc-900 cursor-pointer h-full"
          >
            <img 
              src="https://images.unsplash.com/photo-1618172193763-c511deb635ca?auto=format&fit=crop&q=80&w=1000" 
              className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-80 transition-all duration-700 group-hover:scale-105"
              alt="Whisk"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>

            <div className="absolute top-8 left-8 z-10">
              <div className="px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 inline-flex items-center gap-2">
                <i className="fas fa-image text-white text-xs"></i>
                <span className="text-[10px] font-bold uppercase tracking-widest text-white">Gemini Image Model</span>
              </div>
            </div>

            <div className="absolute bottom-12 left-12 right-12 space-y-6 z-10">
              <h3 className="text-6xl font-light tracking-tighter">Whisk</h3>
              <p className="text-zinc-400 max-w-sm text-lg leading-relaxed">
                Powered by <strong>Gemini</strong>. Rapidly iterate on visual concepts, textures, and storyboards.
              </p>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/60 group-hover:text-white transition-colors">
                <span>Start Designing</span>
                <i className="fas fa-arrow-right"></i>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Tri-Features */}
      <Section className="grid grid-cols-1 md:grid-cols-3 gap-16 py-32 border-b border-zinc-900">
        <div className="space-y-6">
          <h3 className="text-4xl font-light tracking-tight">Consistent</h3>
          <p className="text-zinc-500 font-light leading-relaxed">Bring your own assets, or generate them in Flow. Then easily manage and reference them as you start to generate clips.</p>
        </div>
        <div className="space-y-6 opacity-30">
          <h3 className="text-4xl font-light tracking-tight">Seamless</h3>
          <p className="text-zinc-500 font-light leading-relaxed">Integrated workflows that connect your vision directly to the rendering engine without friction.</p>
        </div>
        <div className="space-y-6 opacity-30">
          <h3 className="text-4xl font-light tracking-tight">Cinematic</h3>
          <p className="text-zinc-500 font-light leading-relaxed">Unrivaled visual fidelity with 4K upscaling and professional grade lighting controls.</p>
        </div>
      </Section>

      {/* Artist Section */}
      <Section className="py-48 text-center space-y-12">
        <p className="text-[10px] uppercase tracking-[0.5em] font-bold text-zinc-500">See how filmmakers are using Flow</p>
        <div className="space-y-4">
          <h3 className="text-[12rem] md:text-[14rem] font-light leading-none tracking-tighter text-white">Junie Lau</h3>
          <h3 className="text-[12rem] md:text-[14rem] font-light leading-none tracking-tighter text-zinc-800">Dave Clark</h3>
          <h3 className="text-[12rem] md:text-[14rem] font-light leading-none tracking-tighter text-zinc-800">Henry Daubrez</h3>
        </div>
        <button className="px-10 py-4 border border-zinc-700 rounded-full text-[10px] font-bold uppercase tracking-widest hover:border-white transition-colors">
          <i className="fas fa-play mr-2 text-[8px]"></i> Watch Short Films
        </button>
      </Section>

      {/* Gallery Grid */}
      <Section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          { title: "FIT CHECK", img: "https://images.unsplash.com/photo-1550684848-fac1c5b4e853" },
          { title: "PASSENGERS", img: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe" },
          { title: "OFF SEASON SANTA", img: "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e" },
          { title: "THE DEGENERATES", img: "https://images.unsplash.com/photo-1633356122544-f134324a6cee" },
          { title: "IT'S ALL YARN", img: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b" },
          { title: "MUNDO QUESO", img: "https://images.unsplash.com/photo-1534067783941-51c9c23ecefd" }
        ].map((item, idx) => (
          <div key={idx} className="group space-y-4">
            <div className="aspect-[16/9] bg-zinc-900 rounded-2xl overflow-hidden grayscale group-hover:grayscale-0 transition-all duration-700">
               <img src={item.img} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" alt={item.title} />
            </div>
            <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 text-center">{item.title}</p>
          </div>
        ))}
      </Section>

      {/* Pricing Section */}
      <Section id="pricing-section" className="py-48 text-center space-y-24 border-t border-zinc-900">
        <div className="space-y-4">
          <h2 className="text-7xl font-light">Start creating</h2>
          <p className="text-zinc-500">180 monthly credits free of charge or upgrade to one of our plans below.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-zinc-900 max-w-5xl mx-auto rounded-[3rem] overflow-hidden border border-zinc-900">
          {/* Pro Plan */}
          <div className="bg-black p-16 flex flex-col items-center text-center space-y-12">
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">AboutWebb Pro</h4>
              <div className="flex flex-col">
                <span className="text-7xl font-light">$15<span className="text-2xl">/15 days</span></span>
              </div>
            </div>
            
            <ul className="space-y-4 text-sm font-medium text-zinc-400">
              <li className="font-bold text-white">300 Video Generations / 15 days</li>
              <li>Nano Banana Pro</li>
              <li>Veo 3.1</li>
              <li>Text to Video</li>
              <li>Frames to Video</li>
              <li>Ingredients to Video</li>
              <li>Video extension</li>
              <li>Insert Object</li>
              <li>Scenebuilder</li>
              <li>1080p upscaling</li>
            </ul>
          </div>

          {/* Advanced Plan */}
          <div className="bg-black p-16 flex flex-col items-center text-center space-y-12 relative overflow-hidden">
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-white">AboutWebb Advanced</h4>
              <div className="flex flex-col">
                <span className="text-7xl font-light">$20<span className="text-2xl">/15 days</span></span>
              </div>
            </div>

            <ul className="space-y-4 text-sm font-medium text-white/80">
              <li className="font-bold text-white">Unlimited Video Generations</li>
              <li>Everything in AboutWebb Pro</li>
              <li>Highest generation speeds</li>
              <li>Top-up credits available</li>
              <li>Veo 3.1 Fast generations</li>
              <li>4k upscaling</li>
            </ul>
          </div>
        </div>

        <div className="space-y-8 flex flex-col items-center">
          <button className="px-12 py-4 bg-white text-black rounded-full text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all">
            Get Offer
          </button>
          <p className="text-[10px] text-zinc-600">Available in over 149 countries. See <a href="#" className="underline">FAQ</a>.</p>
          <div className="pt-12">
             <p className="text-zinc-400 font-light">Looking for AI solutions for your<br/>business or work account? <a href="#" className="underline text-white">Get started</a></p>
          </div>
        </div>
      </Section>

      {/* Footer */}
      <footer className="py-24 px-8 border-t border-zinc-900 max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-12">
        <div className="text-[9px] text-zinc-700 uppercase tracking-[0.4em] text-center md:text-left">
           Disclaimer: AI outputs may be offensive or inaccurate.
        </div>
        <div className="flex gap-8 text-[10px] font-bold text-zinc-600 uppercase tracking-widest">
           <button onClick={() => onViewChange(AppView.PRIVACY)} className="hover:text-white transition-colors">Privacy</button>
           <button onClick={() => onViewChange(AppView.TERMS)} className="hover:text-white transition-colors">Terms of Service</button>
        </div>
      </footer>
    </div>
  );
};

const App: React.FC = () => {
  const [view, setView] = useState<AppView>(AppView.LANDING);
  const [mode, setMode] = useState<AppMode>(AppMode.FLOW_ULTRA);
  const [hasKey, setHasKey] = useState(false);
  
  // Generation state
  const [projectName, setProjectName] = useState('Untitled Project');
  const [prompt, setPrompt] = useState('');
  const [image, setImage] = useState<string>('');
  const [image2, setImage2] = useState<string>(''); // State for the ending frame
  const [ingredients, setIngredients] = useState<IngredientOptions>(DEFAULT_INGREDIENTS);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedMedia, setGeneratedMedia] = useState<GeneratedMedia[]>([]);
  const [generationMode, setGenerationMode] = useState<'SINGLE' | 'BULK'>('SINGLE');
  const [videoInputMode, setVideoInputMode] = useState<'TEXT' | 'INGREDIENTS' | 'FRAMES'>('TEXT');
  const [showModeDropdown, setShowModeDropdown] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<string>('');
  
  // New UI States
  const [isInputCollapsed, setIsInputCollapsed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 6;

  // Settings State
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({
    aspectRatio: '16:9',
    outputs: 1,
    model: 'Veo 3.1 - Fast Beta Audio'
  });

  // Search & Favorites
  const [searchQuery, setSearchQuery] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (window.aistudio) {
        const has = await window.aistudio.hasSelectedApiKey();
        setHasKey(has);
      } else {
        setHasKey(false);
      }
    };
    init();
  }, []);

  const handleStart = (selectedMode: AppMode) => {
    setMode(selectedMode);
    if (selectedMode === AppMode.FLOW_ULTRA) {
      setView(AppView.FLOW_DASHBOARD);
    } else {
      setView(AppView.GENERATOR);
      const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' });
      setProjectName(`${dateStr}`);
    }
  };

  const handleNewProject = () => {
    const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    setProjectName(`${dateStr}`);
    setView(AppView.GENERATOR);
  };

  const handleApiKeySelect = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      setHasKey(true);
    } else {
      alert("AI Studio environment not detected.");
    }
  };

  const handleExpandPrompt = async () => {
    if (!prompt.trim()) return;
    try {
      const expanded = await expandPrompt(prompt);
      setPrompt(expanded);
    } catch (e) {
      console.error("Failed to expand prompt", e);
    }
  };

  const handleZipDownload = async () => {
    const filesToZip = generatedMedia.filter(m => m.category === 'BULK');
    if (filesToZip.length === 0) return;

    setIsZipping(true);
    const zip = new JSZip();

    try {
        const promises = filesToZip.map(async (media, index) => {
            const response = await fetch(media.url);
            const blob = await response.blob();
            const extension = media.type === 'video' ? 'mp4' : 'png';
            zip.file(`video_${index + 1}.${extension}`, blob);
        });

        await Promise.all(promises);

        const content = await zip.generateAsync({ type: "blob" });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(content);
        link.download = `bulk_videos_${Date.now()}.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (e) {
        console.error("Zip failed", e);
        alert("Failed to create zip file");
    } finally {
        setIsZipping(false);
    }
  };

  const toggleFavorite = (id: string) => {
    setGeneratedMedia(prev => prev.map(m => 
        m.id === id ? { ...m, isFavorite: !m.isFavorite } : m
    ));
  };

  const handleRecreate = async (media: GeneratedMedia) => {
      // Set regenerating state
      setGeneratedMedia(prev => prev.map(m => m.id === media.id ? { ...m, isRecreating: true } : m));
      
      try {
        // Re-use parameters from media item or fallback to defaults if not present
        const promptToUse = media.prompt;
        const ingredientsToUse = media.ingredients || DEFAULT_INGREDIENTS;
        const settingsToUse = media.settings || { aspectRatio: '16:9', model: 'Veo 3.1 - Fast Beta Audio' };
        
        const url = await generateVideo(
            promptToUse, 
            ingredientsToUse, 
            undefined, // We don't have the original base64 for image inputs stored in GeneratedMedia here, assuming text-only recreate for now or simple re-prompt
            undefined, 
            {
                aspectRatio: settingsToUse.aspectRatio,
                model: settingsToUse.model
            }
        );

        // Add new item to top (Recreated version)
        setGeneratedMedia(prev => [{
            id: Date.now().toString() + Math.random(),
            type: 'video',
            category: media.category,
            url,
            prompt: promptToUse,
            timestamp: Date.now(),
            isFavorite: false,
            ingredients: ingredientsToUse,
            settings: settingsToUse
        }, ...prev.map(m => m.id === media.id ? { ...m, isRecreating: false } : m)]);

      } catch (e) {
          console.error("Recreate failed", e);
          alert("Failed to recreate video");
          setGeneratedMedia(prev => prev.map(m => m.id === media.id ? { ...m, isRecreating: false } : m));
      }
  };

  const handleGenerate = async () => {
    if (!prompt && videoInputMode !== 'FRAMES') return;
    setIsGenerating(true);
    setShowSettings(false);
    
    // Auto collapse input on generate to show results
    setIsInputCollapsed(true);
    
    try {
      if (generationMode === 'BULK' && mode === AppMode.FLOW_ULTRA) {
        const lines = prompt.split('\n').filter(line => line.trim().length > 0);
        
        if (lines.length === 0) {
            alert("Please enter at least one prompt line");
            setIsGenerating(false);
            setIsInputCollapsed(false); // Re-open if error
            return;
        }

        setBulkStatus(`Generating ${lines.length} videos...`);
        
        for (const linePrompt of lines) {
             const url = await generateVideo(linePrompt, ingredients, undefined, undefined, {
               aspectRatio: settings.aspectRatio,
               model: settings.model
             });
             setGeneratedMedia(prev => [{
                id: Date.now().toString() + Math.random(),
                type: 'video',
                category: 'BULK',
                url,
                prompt: linePrompt,
                timestamp: Date.now(),
                isFavorite: false,
                settings: {
                    aspectRatio: settings.aspectRatio,
                    model: settings.model
                },
                ingredients: ingredients
             }, ...prev]);
        }
        setBulkStatus('');
      } else {
        let type: 'video' | 'image' = 'image';
        
        if (mode === AppMode.NANO_BANANA) {
          const url = await generateImage(prompt, image);
          setGeneratedMedia(prev => [{
            id: Date.now().toString(),
            type: 'image',
            category: 'SINGLE',
            url,
            prompt,
            timestamp: Date.now(),
            isFavorite: false
          }, ...prev]);
        } else {
          const currentIngredients = videoInputMode === 'INGREDIENTS' ? ingredients : DEFAULT_INGREDIENTS;
          const currentImage = videoInputMode === 'FRAMES' ? image : '';
          const currentEndImage = videoInputMode === 'FRAMES' ? image2 : '';

          const outputCount = settings.outputs || 1;
          for (let i = 0; i < outputCount; i++) {
             const url = await generateVideo(prompt || 'Scene based on frames', currentIngredients, currentImage, currentEndImage, {
               aspectRatio: settings.aspectRatio,
               model: settings.model
             });
             
             setGeneratedMedia(prev => [{
               id: Date.now().toString() + i,
               type: 'video',
               category: 'SINGLE',
               url,
               prompt,
               timestamp: Date.now(),
               isFavorite: false,
               ingredients: currentIngredients,
               settings: {
                 aspectRatio: settings.aspectRatio,
                 model: settings.model
               }
             }, ...prev]);
          }
        }
      }
    } catch (error) {
      console.error(error);
      alert("Generation failed. Please try again.");
      setBulkStatus('');
      setIsInputCollapsed(false);
    } finally {
      setIsGenerating(false);
    }
  };
  
  if (view === AppView.LANDING) {
    return <LandingPage onStart={handleStart} onViewChange={setView} />;
  }

  if (view === AppView.FLOW_DASHBOARD) {
    return <FlowDashboard onNewProject={handleNewProject} />;
  }

  if (view === AppView.PRIVACY) {
    return <PrivacyPage onBack={() => setView(AppView.LANDING)} />;
  }

  if (view === AppView.TERMS) {
    return <TermsPage onBack={() => setView(AppView.LANDING)} />;
  }

  if (view === AppView.FAQ) {
    return <FAQPage onBack={() => setView(AppView.LANDING)} />;
  }

  // API Key Gate
  if (!hasKey) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-8 text-center space-y-6">
        <Logo className="scale-150 mb-8" />
        <h2 className="text-3xl font-light">API Key Required</h2>
        <p className="text-zinc-400 max-w-md">
          To use Flow and Whisk, you need to select a paid API key from Google Cloud Project.
        </p>
        <button 
          onClick={handleApiKeySelect}
          className="px-8 py-3 bg-white text-black rounded-full font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors"
        >
          Select API Key
        </button>
        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="text-xs text-zinc-500 underline">
          Read about Billing & API Keys
        </a>
      </div>
    );
  }

  // Filter & Pagination Logic
  const filteredMedia = generatedMedia.filter(media => {
    const isModeMatch = media.category === generationMode;
    const isSearchMatch = media.prompt.toLowerCase().includes(searchQuery.toLowerCase());
    const isFavMatch = showFavorites ? media.isFavorite : true;
    return isModeMatch && isSearchMatch && isFavMatch;
  });

  const totalPages = Math.ceil(filteredMedia.length / ITEMS_PER_PAGE);
  const displayedMedia = filteredMedia.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE
  );

  const handlePageChange = (newPage: number) => {
      if (newPage > 0 && newPage <= totalPages) {
          setCurrentPage(newPage);
      }
  };

  // Generator View
  return (
    <div className="h-screen bg-black text-white font-sans overflow-hidden flex flex-col" onClick={() => { setShowModeDropdown(false); setShowSettings(false); }}>
        {/* Header */}
        <header className="h-16 px-6 flex items-center justify-between border-b border-zinc-900 bg-black z-50">
           <div className="flex items-center gap-4 text-sm text-zinc-400">
             <span className="font-medium text-zinc-300">Flow</span>
             <i className="fas fa-chevron-right text-[10px] text-zinc-600"></i>
             <div className="flex items-center gap-2 group">
               <input 
                 value={projectName}
                 onChange={(e) => setProjectName(e.target.value)}
                 className="bg-transparent border-none outline-none text-zinc-200 w-32 focus:w-48 transition-all font-medium"
               />
               <i className="fas fa-pencil-alt text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"></i>
             </div>
             <i className="fas fa-chevron-right text-[10px] text-zinc-600"></i>
             <span 
                onClick={() => setGenerationMode('BULK')}
                className={`cursor-pointer transition-colors ${generationMode === 'BULK' ? 'text-white font-medium' : 'text-zinc-600 hover:text-zinc-300'}`}
             >
                Scenebuilder
             </span>
           </div>

           <div className="flex items-center gap-6">
              <i className="fas fa-volume-up text-zinc-400 hover:text-white cursor-pointer transition-colors"></i>
              <a href="https://discord.gg/xWG6G7khwa" target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white transition-colors">
                 <i className="fab fa-discord"></i>
              </a>
              <a href="https://twitter.com" target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white transition-colors">
                 <i className="fab fa-x-twitter"></i>
              </a>
              <i className="far fa-question-circle text-zinc-400 hover:text-white cursor-pointer transition-colors"></i>
              <i className="fas fa-ellipsis-v text-zinc-400 hover:text-white cursor-pointer transition-colors"></i>
              
              <div className="flex items-center gap-3 pl-2 border-l border-zinc-800">
               <span className="px-1.5 py-0.5 border border-zinc-700 rounded text-[9px] font-bold text-zinc-400 tracking-wider">PRO</span>
               <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center text-xs font-medium text-white shadow-inner ring-1 ring-white/10">
                 C
               </div>
              </div>
           </div>
        </header>

        {/* Mode Toggle */}
        <div className="absolute top-20 left-6 z-40">
           <div className="flex bg-zinc-900 rounded-full p-1 border border-zinc-800">
              <button 
                onClick={() => setGenerationMode('SINGLE')}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-2 ${generationMode === 'SINGLE' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                <i className="fas fa-video"></i> Videos
              </button>
              <button 
                onClick={() => setGenerationMode('BULK')}
                 className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-2 ${generationMode === 'BULK' ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}`}
              >
                <i className="fas fa-layer-group"></i> Bulk Videos
              </button>
           </div>
        </div>
        
        {/* Main Canvas Area */}
        <main className="flex-1 relative flex flex-col">
            {/* Search Top Right */}
            <div className="absolute top-4 right-6 flex items-center gap-4 z-40">
               <div className="relative">
                  <i className="fas fa-search absolute left-3 top-2.5 text-zinc-500 text-xs"></i>
                  <input 
                    type="text" 
                    placeholder="Search for a clip" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 rounded-full pl-8 pr-4 py-2 text-xs text-zinc-300 w-48 focus:w-64 transition-all outline-none focus:border-zinc-700" 
                  />
               </div>
               <div className="flex bg-zinc-900 rounded-lg p-1 border border-zinc-800">
                  <button className="p-1.5 rounded text-zinc-300 bg-zinc-800"><i className="fas fa-th-large text-xs"></i></button>
                  <button className="p-1.5 rounded text-zinc-500 hover:text-zinc-300"><i className="fas fa-th text-xs"></i></button>
               </div>
               <button 
                onClick={() => setShowFavorites(!showFavorites)}
                className={`w-8 h-8 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center transition-colors ${showFavorites ? 'text-red-500 border-red-900' : 'text-zinc-500 hover:text-red-500'}`}
               >
                  <i className={`${showFavorites ? 'fas' : 'far'} fa-heart text-xs`}></i>
               </button>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto p-24 custom-scrollbar pb-40">
                {/* Bulk Download Header */}
                {generationMode === 'BULK' && filteredMedia.length > 0 && (
                    <div className="flex items-center justify-between mb-8 pb-4 border-b border-zinc-900">
                        <div className="flex items-center gap-3">
                            <h3 className="text-xl font-light text-white">Bulk Output</h3>
                            <span className="text-xs text-zinc-500 bg-zinc-900 px-2 py-1 rounded-full">{filteredMedia.length} videos</span>
                        </div>
                        <button 
                            onClick={handleZipDownload}
                            disabled={isZipping}
                            className="px-4 py-2 bg-white text-black rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-all disabled:opacity-50 flex items-center gap-2"
                        >
                            {isZipping ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-file-archive"></i>}
                            Download all .zip
                        </button>
                    </div>
                )}

                {filteredMedia.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-4">
                     <p className="text-lg font-light">
                        {searchQuery ? "No results found for your search" : "Type in the prompt box to start"}
                     </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {displayedMedia.map((media) => (
                        <div key={media.id} className="group relative aspect-video bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 shadow-lg hover:border-zinc-600 transition-all">
                            {media.isRecreating && (
                                <div className="absolute inset-0 bg-black/80 z-20 flex items-center justify-center flex-col gap-2">
                                    <i className="fas fa-sync-alt fa-spin text-white"></i>
                                    <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Recreating...</span>
                                </div>
                            )}
                            <video src={media.url} controls className="w-full h-full object-cover" />
                            
                            {/* Action Buttons */}
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                                <button 
                                    onClick={() => handleRecreate(media)}
                                    className="w-8 h-8 rounded bg-black/50 backdrop-blur-sm flex items-center justify-center hover:bg-black transition-colors text-white"
                                    title="Recreate"
                                >
                                    <i className="fas fa-sync-alt text-[10px]"></i>
                                </button>
                                <button 
                                    onClick={() => toggleFavorite(media.id)}
                                    className={`w-8 h-8 rounded bg-black/50 backdrop-blur-sm flex items-center justify-center hover:bg-black transition-colors ${media.isFavorite ? 'text-red-500' : 'text-white'}`}
                                >
                                    <i className={`${media.isFavorite ? 'fas' : 'far'} fa-heart text-[10px]`}></i>
                                </button>
                                <a 
                                    href={media.url}
                                    download
                                    className="w-8 h-8 rounded bg-black/50 backdrop-blur-sm text-white flex items-center justify-center hover:bg-black"
                                >
                                    <i className="fas fa-download text-[10px]"></i>
                                </a>
                            </div>

                            <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/90 to-transparent">
                                <p className="text-[10px] text-zinc-300 truncate">{media.prompt}</p>
                            </div>
                        </div>
                        ))}
                    </div>

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-4 mt-8 pb-8">
                            <button 
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                                className="w-8 h-8 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-50 flex items-center justify-center"
                            >
                                <i className="fas fa-chevron-left text-xs"></i>
                            </button>
                            <span className="text-xs text-zinc-500">Page {currentPage} of {totalPages}</span>
                            <button 
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className="w-8 h-8 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white disabled:opacity-50 flex items-center justify-center"
                            >
                                <i className="fas fa-chevron-right text-xs"></i>
                            </button>
                        </div>
                    )}
                  </>
                )}
            </div>

            {/* Bottom Floating Input Bar */}
            <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-3xl px-4 z-50">
               {showSettings && (
                  <SettingsPopup 
                    settings={settings} 
                    onUpdate={setSettings} 
                    onClose={() => setShowSettings(false)} 
                  />
               )}

               <div 
                 className={`bg-zinc-900/90 backdrop-blur-xl border border-zinc-700/50 rounded-3xl p-1 shadow-2xl flex flex-col gap-1 transition-all ${isInputCollapsed ? 'w-1/2 mx-auto' : 'w-full'}`}
                 onClick={(e) => e.stopPropagation()}
               >
                   
                  {/* Minimized Header */}
                  {isInputCollapsed ? (
                       <div 
                        onClick={() => setIsInputCollapsed(false)}
                        className="flex items-center justify-between px-6 py-3 cursor-pointer group"
                       >
                           <span className="text-xs text-zinc-500 group-hover:text-white">New generation...</span>
                           <i className="fas fa-chevron-up text-xs text-zinc-500"></i>
                       </div>
                  ) : (
                  <>
                    {/* Input Header controls */}
                    <div className="flex items-center justify-between px-4 pt-3 pb-1">
                        <div className="relative">
                            <button 
                            onClick={() => setShowModeDropdown(!showModeDropdown)}
                            className="flex items-center gap-2 text-xs font-medium text-white bg-zinc-800 px-3 py-1.5 rounded-lg border border-zinc-700 hover:border-zinc-500 transition-colors"
                            >
                            {generationMode === 'BULK' ? 'Bulk Script to Video' : 
                                (videoInputMode === 'TEXT' ? 'Text to Video' : 
                                videoInputMode === 'INGREDIENTS' ? 'Ingredient to Video' : 'Frames to Video')}
                            {generationMode !== 'BULK' && <i className="fas fa-chevron-down text-[10px] text-zinc-500"></i>}
                            </button>

                            {/* Dropdown Menu */}
                            {showModeDropdown && generationMode === 'SINGLE' && (
                            <div className="absolute top-full mt-2 left-0 w-48 bg-zinc-900 border border-zinc-800 rounded-xl shadow-xl overflow-hidden z-50 flex flex-col py-1">
                                <button 
                                onClick={() => { setVideoInputMode('TEXT'); setShowModeDropdown(false); }}
                                className="px-4 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
                                >
                                Text to Video
                                </button>
                                <button 
                                onClick={() => { setVideoInputMode('INGREDIENTS'); setShowModeDropdown(false); }}
                                className="px-4 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
                                >
                                Ingredient to Video
                                </button>
                                <button 
                                onClick={() => { setVideoInputMode('FRAMES'); setShowModeDropdown(false); }}
                                className="px-4 py-2 text-left text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
                                >
                                Frames to Video
                                </button>
                            </div>
                            )}
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                            <div 
                            onClick={() => setShowSettings(!showSettings)}
                            className="flex items-center gap-2 text-zinc-400 bg-black/30 px-3 py-1.5 rounded-lg border border-zinc-800 cursor-pointer hover:bg-black/50 hover:text-white transition-all"
                            >
                            <i className="fas fa-volume-up text-[10px]"></i>
                            <span className="font-mono truncate max-w-[120px]">{settings.model}</span>
                            </div>
                            <div className="flex items-center gap-1 text-zinc-500">
                            <span className="font-mono">x{settings.outputs}</span>
                            </div>
                            <i 
                            onClick={() => setShowSettings(!showSettings)}
                            className="fas fa-sliders-h text-zinc-500 hover:text-white cursor-pointer"
                            ></i>
                            <i 
                                onClick={() => setIsInputCollapsed(true)}
                                className="fas fa-chevron-down text-zinc-500 hover:text-white cursor-pointer ml-2"
                            ></i>
                        </div>
                    </div>

                    {/* Mode Specific Controls */}
                    {generationMode === 'SINGLE' && videoInputMode === 'INGREDIENTS' && (
                        <div className="px-4 py-2 grid grid-cols-3 gap-2 border-b border-zinc-800/50">
                            <select 
                            value={ingredients.style}
                            onChange={(e) => setIngredients(prev => ({ ...prev, style: e.target.value }))}
                            className="bg-zinc-800 text-zinc-300 text-[10px] rounded p-1 border border-zinc-700 outline-none"
                            >
                            {STYLES.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <select 
                            value={ingredients.mood}
                            onChange={(e) => setIngredients(prev => ({ ...prev, mood: e.target.value }))}
                            className="bg-zinc-800 text-zinc-300 text-[10px] rounded p-1 border border-zinc-700 outline-none"
                            >
                            {MOODS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <select 
                            value={ingredients.motion}
                            onChange={(e) => setIngredients(prev => ({ ...prev, motion: e.target.value }))}
                            className="bg-zinc-800 text-zinc-300 text-[10px] rounded p-1 border border-zinc-700 outline-none"
                            >
                            {MOTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                    )}

                    {/* Text Area */}
                    <div className="px-2">
                        <textarea 
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleGenerate();
                            }
                        }}
                        placeholder={
                            generationMode === 'BULK' ? "One prompt per line..." : 
                            videoInputMode === 'FRAMES' ? "Generate a video with text and frames..." :
                            "Generate a video with text..."
                        }
                        className="w-full bg-transparent border-none outline-none text-sm text-zinc-200 placeholder-zinc-600 min-h-[60px] max-h-[200px] resize-none p-3 rounded-xl"
                        />
                    </div>
                    
                    {/* Input Footer actions */}
                    <div className="flex items-center justify-between px-3 pb-2">
                        <div className="flex items-center gap-2 pl-1">
                            {generationMode === 'SINGLE' && videoInputMode === 'FRAMES' ? (
                                <div className="flex items-center gap-3">
                                    <CompactUploader onUpload={setImage} preview={image} />
                                    <i className="fas fa-exchange-alt text-zinc-600 text-xs"></i>
                                    <CompactUploader onUpload={setImage2} preview={image2} />
                                </div>
                            ) : (
                            <div className="text-xs text-zinc-500 pl-2">
                                {bulkStatus && <span className="text-blue-400 animate-pulse">{bulkStatus}</span>}
                            </div>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button 
                            onClick={handleExpandPrompt}
                            disabled={!prompt}
                            className="p-2 text-zinc-500 hover:text-white transition-colors text-xs flex items-center gap-1"
                            >
                            <i className="fas fa-magic"></i> Expand
                            </button>
                            <button 
                            onClick={handleGenerate}
                            disabled={isGenerating || (!prompt && videoInputMode !== 'FRAMES')}
                            className="w-8 h-8 rounded-full bg-zinc-200 text-black flex items-center justify-center hover:bg-white hover:scale-105 transition-all disabled:opacity-50 disabled:scale-100"
                            >
                            {isGenerating ? <i className="fas fa-spinner fa-spin text-xs"></i> : <i className="fas fa-arrow-up text-xs"></i>}
                            </button>
                        </div>
                    </div>
                  </>
                  )}
               </div>
               
               <p className={`text-center text-[10px] text-zinc-600 mt-4 transition-opacity ${isInputCollapsed ? 'opacity-0' : 'opacity-100'}`}>Flow can make mistakes, so double check it</p>
            </div>
        </main>
    </div>
  );
};

export default App;
