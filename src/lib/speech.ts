/**
 * Converts LaTeX Physics formulas and symbols into clean spoken English
 * so the browser's speechSynthesis reads natural explanations instead of "backslash frac".
 */
export function stripLatexForSpeech(input: string): string {
  return input
    // Replace fractions: \frac{a}{b} -> a over b
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 over $2')
    // Replace square roots: \sqrt{x} -> square root of x
    .replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1')
    // Replace text blocks: \text{...} -> ...
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    // Common Greek & physics symbols
    .replace(/\\Delta/g, 'delta ')
    .replace(/\\pi/g, 'pi ')
    .replace(/\\theta/g, 'theta ')
    .replace(/\\omega/g, 'omega ')
    .replace(/\\alpha/g, 'alpha ')
    .replace(/\\eta/g, 'eta ')
    .replace(/\\rho/g, 'rho ')
    .replace(/\\mu/g, 'mu ')
    .replace(/\\lambda/g, 'lambda ')
    .replace(/\\times/g, ' times ')
    .replace(/\\cdot/g, ' dot ')
    .replace(/\\approx/g, ' approximately equals ')
    .replace(/\\vec\{([^{}]+)\}/g, 'vector $1')
    .replace(/\\quad|\\qquad/g, ', ')
    // Common superscripts
    .replace(/\^2/g, ' squared')
    .replace(/\^3/g, ' cubed')
    .replace(/\^\{([^{}]+)\}/g, ' to the power of $1')
    // Remove subscripts formatting & remaining LaTeX commands
    .replace(/_\{([^{}]+)\}/g, ' $1')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[${}]/g, '')
    .replace(/m\/s\s*squared/gi, 'meters per second squared')
    .replace(/m\/s/gi, 'meters per second')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
  );
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window;
}

export function speakText(text: string, onEnd?: () => void): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
  const clean = stripLatexForSpeech(text);
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = 'en-IN';
  utterance.rate = 0.96;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}
