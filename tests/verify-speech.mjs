import assert from 'node:assert/strict';

// Verify LaTeX-to-speech cleaning logic directly
function stripLatexForSpeech(input) {
  return input
    .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '$1 over $2')
    .replace(/\\sqrt\{([^{}]+)\}/g, 'square root of $1')
    .replace(/\\text\{([^{}]+)\}/g, '$1')
    .replace(/\\Delta/g, 'delta ')
    .replace(/\\pi/g, 'pi ')
    .replace(/\^2/g, ' squared')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[${}]/g, '')
    .replace(/m\/s\s*squared/gi, 'meters per second squared')
    .replace(/m\/s/gi, 'meters per second')
    .replace(/\s+/g, ' ')
    .trim();
}

const spoken1 = stripLatexForSpeech('v^2 = u^2 + 2as');
assert.equal(spoken1, 'v squared = u squared + 2as');

const spoken2 = stripLatexForSpeech('\\sqrt{2gR}');
assert.equal(spoken2, 'square root of 2gR');

const spoken3 = stripLatexForSpeech('\\frac{F}{m_1 + m_2}');
assert.equal(spoken3, 'F over m_1 + m_2');

const spoken4 = stripLatexForSpeech('a = 4 m/s^2');
assert.equal(spoken4, 'a = 4 meters per second squared');

console.log('PASS: Speech LaTeX cleaner assertions passed!');
console.log('  1:', spoken1);
console.log('  2:', spoken2);
console.log('  3:', spoken3);
console.log('  4:', spoken4);
