/**
 * Physics Formula & Equation Formatter
 * Ensures formulas and equations from textbook chunks or LLM outputs are normalized
 * into clean LaTeX ($...$ / $$...$$) for KaTeX rendering.
 */

const CANONICAL_FORMULAS: Array<{ pattern: RegExp; latex: string; label: string }> = [
  { pattern: /\bescape\s+(speed|velocity)\b/i, latex: 'v_e = \\sqrt{2gR} \\approx 11.2\\ \\text{km/s}', label: 'Escape Speed' },
  { pattern: /\bparallel\s+axis\b/i, latex: 'I = I_c + Md^2', label: 'Parallel Axis Theorem' },
  { pattern: /\bperpendicular\s+axis\b/i, latex: 'I_z = I_x + I_y', label: 'Perpendicular Axis Theorem' },
  { pattern: /\bcarnot\b.*\befficiency\b|\befficiency\b.*\bcarnot\b/i, latex: '\\eta = 1 - \\frac{T_2}{T_1}', label: 'Carnot Efficiency' },
  { pattern: /\bmayer'?s?\s+relation\b/i, latex: 'C_p - C_v = R', label: 'Mayer’s Relation' },
  { pattern: /\bfirst\s+law\s+of\s+thermodynamics\b/i, latex: '\\Delta Q = \\Delta U + \\Delta W', label: 'First Law of Thermodynamics' },
  { pattern: /\bsimple\s+pendulum\b/i, latex: 'T = 2\\pi\\sqrt{\\frac{l}{g}}', label: 'Simple Pendulum Time Period' },
  { pattern: /\bwork[\s–-]+energy\s+theorem\b/i, latex: 'W = \\Delta KE = \\frac{1}{2}mv^2 - \\frac{1}{2}mu^2', label: 'Work–Energy Theorem' },
  { pattern: /\bbernoulli/i, latex: 'P + \\frac{1}{2}\\rho v^2 + \\rho g h = \\text{constant}', label: 'Bernoulli’s Equation' },
  { pattern: /\bexcess\s+pressure\b.*\b(drop|bubble)\b/i, latex: '\\Delta P_{\\text{drop}} = \\frac{2T}{R}, \\quad \\Delta P_{\\text{bubble}} = \\frac{4T}{R}', label: 'Excess Pressure' },
  { pattern: /\bbanking\s+of\s+(roads|tracks)\b/i, latex: 'v = \\sqrt{rg\\tan\\theta}', label: 'Banking of Tracks' },
  { pattern: /\bprojectile\b.*\brange\b|\bhorizontal\s+range\b/i, latex: 'R = \\frac{u^2 \\sin 2\\theta}{g}', label: 'Projectile Horizontal Range' },
  { pattern: /\bdoppler\s+effect\b/i, latex: 'f\' = f\\left(\\frac{v \\pm v_o}{v \\mp v_s}\\right)', label: 'Doppler Effect' },
  { pattern: /\bideal\s+gas\b.*\bpressure\b|\bkinetic\s+theory\b.*\bpressure\b/i, latex: 'P = \\frac{1}{3}\\rho v_{\\text{rms}}^2', label: 'Ideal Gas Pressure' },
  { pattern: /\bkinematic\s+equations?\b/i, latex: 'v = u + at, \\quad s = ut + \\frac{1}{2}at^2, \\quad v^2 = u^2 + 2as', label: 'Kinematic Equations' },
];

/**
 * Normalize common broken PDF-extracted math glyphs & plain-text equations into clean LaTeX.
 */
export function normalizeEquationsToLatex(text: string): string {
  return text
    // Clean broken PDF spacing around operators
    .replace(/\u2212/g, '-')
    // Common inline plain-text physics equations -> $...$
    .replace(/\bF\s*=\s*ma\b/g, '$F = ma$')
    .replace(/\bv\s*=\s*u\s*\+\s*at\b/g, '$v = u + at$')
    .replace(/\bv2\s*=\s*u2\s*\+\s*2as\b/gi, '$v^2 = u^2 + 2as$')
    .replace(/\bCp\s*-\s*Cv\s*=\s*R\b/g, '$C_p - C_v = R$')
    .replace(/\bI\s*=\s*Ic\s*\+\s*Md2\b/gi, '$I = I_c + Md^2$')
    .replace(/\bT\s*=\s*2π\s*√\(l\/g\)/g, '$T = 2\\pi\\sqrt{\\frac{l}{g}}$')
    .replace(/\bve\s*=\s*√\(2gR\)/gi, '$v_e = \\sqrt{2gR}$')
    .replace(/\bm\/s2\b/g, '$\\text{m/s}^2$')
    .replace(/\bm\/s\^2\b/g, '$\\text{m/s}^2$');
}

/**
 * Extract canonical display LaTeX formulas relevant to the query + retrieved textbook text.
 */
export function extractCanonicalFormula(query: string, retrievedText: string): string | undefined {
  const combined = `${query} ${retrievedText.slice(0, 600)}`;
  for (const item of CANONICAL_FORMULAS) {
    if (item.pattern.test(combined)) {
      return item.latex;
    }
  }
  return undefined;
}
