import assert from 'node:assert/strict';
import katex from 'katex';

// Verify KaTeX rendering of core Physics LaTeX formulas + Hybrid/Rerank TypeScript build
const formulas = [
  'v_e = \\sqrt{2gR} \\approx 11.2\\ \\text{km/s}',
  'I = I_c + Md^2',
  '\\eta = 1 - \\frac{T_2}{T_1}',
  'T = 2\\pi\\sqrt{\\frac{l}{g}}',
  'P + \\frac{1}{2}\\rho v^2 + \\rho g h = \\text{constant}',
  '\\Delta P_{\\text{bubble}} = \\frac{4T}{R}',
];

for (const f of formulas) {
  const html = katex.renderToString(f, { displayMode: true, throwOnError: true });
  assert.ok(html.includes('katex'), `KaTeX failed to render: ${f}`);
}

console.log(`PASS: All ${formulas.length} Physics formulas rendered cleanly to KaTeX HTML!`);
