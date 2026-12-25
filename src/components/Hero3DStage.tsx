'use client';

import { Sparkles } from 'lucide-react';
import { MouseEvent, useEffect, useState } from 'react';
import { useTutor } from './TutorContext';

interface FormulaCard3D {
  id: string;
  display: string;
  unit: string;
  chapterId: string;
  question: string;
  glowClass: string;
  borderGlow: string;
  badgeColor: string;
  positionClass: string;
}

const HERO_FORMULAS: FormulaCard3D[] = [
  {
    id: 'fma',
    display: 'F = ma',
    unit: 'Unit 3',
    chapterId: 'unit-3',
    question: 'Explain Newton second law F = ma with a Class 11 numerical example',
    glowClass: 'formula-3d-cyan',
    borderGlow: 'border-cyan-400/70 shadow-[0_0_32px_rgba(34,211,238,0.45)]',
    badgeColor: 'text-cyan-300 bg-cyan-950/80',
    positionClass: 'left-3 top-3 sm:left-5 sm:top-5',
  },
  {
    id: 'kinematics',
    display: 'v² = u² + 2as',
    unit: 'Unit 2',
    chapterId: 'unit-2',
    question: 'Derive the kinematic equations of motion for constant acceleration',
    glowClass: 'formula-3d-violet',
    borderGlow: 'border-violet-400/70 shadow-[0_0_32px_rgba(167,139,250,0.45)]',
    badgeColor: 'text-violet-300 bg-violet-950/80',
    positionClass: 'right-3 top-3 sm:right-5 sm:top-5',
  },
  {
    id: 'escape',
    display: 'vₑ = √(2gR)',
    unit: 'Unit 6',
    chapterId: 'unit-6',
    question: 'Derive escape speed of earth gravitation and calculate 11.2 km/s',
    glowClass: 'formula-3d-amber',
    borderGlow: 'border-amber-400/70 shadow-[0_0_32px_rgba(251,191,36,0.45)]',
    badgeColor: 'text-amber-300 bg-amber-950/80',
    positionClass: 'bottom-10 left-3 sm:bottom-11 sm:left-5',
  },
  {
    id: 'carnot',
    display: 'η = 1 − T₂/T₁',
    unit: 'Unit 8',
    chapterId: 'unit-8',
    question: 'Explain Carnot heat engine efficiency and Kelvin conversion trap',
    glowClass: 'formula-3d-emerald',
    borderGlow: 'border-emerald-400/70 shadow-[0_0_32px_rgba(52,211,153,0.45)]',
    badgeColor: 'text-emerald-300 bg-emerald-950/80',
    positionClass: 'bottom-10 right-3 sm:bottom-11 sm:right-5',
  },
];

export function Hero3DStage() {
  const { openTutor } = useTutor();
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_FORMULAS.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 16, ry: x * 18 });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="formula-stage-3d relative flex min-h-[380px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-zinc-800 bg-black p-5 shadow-[0_20px_70px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)]"
    >
      {/* Subtle deep-space ambient spotlight strictly behind the atom */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle 140px at 50% 48%, rgba(56,189,248,0.18), rgba(99,102,241,0.08) 55%, transparent 80%)',
        }}
      />

      {/* Interactive 3D Space Layer: Center 3D Bohr Atom COMPLETELY UNOBSTRUCTED */}
      <div
        className="relative h-[320px] w-full"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
          transition: 'transform 0.22s ease-out',
        }}
      >
        {/* Center 3D Glowing Bohr Atom (100% visible, clear center stage!) */}
        <div
          className="pointer-events-none absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2"
          style={{ transform: 'translate(-50%, -50%) translateZ(24px)', transformStyle: 'preserve-3d' }}
        >
          <div className="relative h-44 w-44 sm:h-48 sm:w-48">
            {/* Outer aura */}
            <div className="absolute inset-6 rounded-full bg-cyan-500/10 blur-2xl" />
            {/* Golden glowing 3D nucleus */}
            <div className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-600 shadow-[0_0_40px_rgba(251,191,36,0.95),inset_-3px_-3px_8px_rgba(146,64,14,0.8)]" />
            {/* 3D Spinning Electron Orbits */}
            <div className="atom-orbit-1 absolute inset-0 rounded-full border-2 border-cyan-400/85 shadow-[0_0_22px_rgba(34,211,238,0.65)]">
              <span className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-cyan-200 shadow-[0_0_16px_#22d3ee]" />
            </div>
            <div className="atom-orbit-2 absolute inset-0 rounded-full border-2 border-violet-400/80 shadow-[0_0_22px_rgba(167,139,250,0.6)]">
              <span className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-violet-200 shadow-[0_0_16px_#a78bfa]" />
            </div>
            <div className="atom-orbit-3 absolute inset-0 rounded-full border-2 border-sky-400/70 shadow-[0_0_18px_rgba(56,189,248,0.5)]">
              <span className="absolute -left-1.5 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-amber-200 shadow-[0_0_14px_#fbbf24]" />
            </div>
          </div>
        </div>

        {/* 4 Separated 3D Formulas Orbiting the 4 Outer Corners (NEVER covering the atom!) */}
        {HERO_FORMULAS.map((f, idx) => {
          const isPopped = idx === activeIdx;
          return (
            <button
              key={f.id}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() =>
                openTutor({
                  question: f.question,
                  chapterId: f.chapterId,
                  autoSend: true,
                })
              }
              className={`absolute flex flex-col items-center rounded-2xl border px-3 py-2 text-center backdrop-blur-md transition-all duration-500 ${
                f.positionClass
              } ${
                isPopped
                  ? `z-30 bg-black/85 ${f.borderGlow} animate-formula-pop`
                  : 'z-20 border-zinc-800 bg-black/65 opacity-90 hover:opacity-100 animate-formula-float'
              }`}
            >
              <span
                className={`formula-3d-text text-base sm:text-xl ${f.glowClass}`}
              >
                {f.display}
              </span>
              <span
                className={`mt-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${f.badgeColor}`}
              >
                {f.unit}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom caption */}
      <div className="relative z-20 mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400">
        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
        <span>Tap any floating 3D formula to ask Your ClassMate AI</span>
      </div>
    </div>
  );
}
