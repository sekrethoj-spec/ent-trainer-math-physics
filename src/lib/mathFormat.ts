/**
 * Converts unambiguous raw math/physics expressions into KaTeX LaTeX strings
 * WITHOUT modifying the source dataset (`src/data/questions.json`).
 *
 * Russian prose stays plain text; only pure formula tokens/expressions
 * are sent to KaTeX.
 */

export interface MathSegment {
  type: 'text' | 'math';
  value: string;
}

const UNICODE_TO_TEX: Array<[RegExp, string]> = [
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/⁴/g, '^4'],
  [/°/g, '^\\circ'],
  [/≥/g, '\\ge '],
  [/≤/g, '\\le '],
  [/≠/g, '\\ne '],
  [/≈/g, '\\approx '],
  [/∪/g, '\\cup '],
  [/∈/g, '\\in '],
  [/∞/g, '\\infty'],
  [/π/g, '\\pi '],
  [/α/g, '\\alpha '],
  [/β/g, '\\beta '],
  [/γ/g, '\\gamma '],
  [/λ/g, '\\lambda '],
  [/ν/g, '\\nu '],
  [/μ/g, '\\mu '],
  [/ρ/g, '\\rho '],
  [/η/g, '\\eta '],
  [/ε/g, '\\varepsilon '],
  [/Δ/g, '\\Delta '],
  [/Φ/g, '\\Phi '],
  [/Σ/g, '\\Sigma '],
  [/·/g, '\\cdot '],
  [/=>/g, '\\Rightarrow '],
];

/** Exact formula overrides for tricky expressions containing Cyrillic subscripts or integral bounds */
const EXACT_OVERRIDES: Array<[string, string]> = [
  ['∫(от 0 до 2) 3x² dx', '\\int_{0}^{2} 3x^2\\,dx'],
  ['∫(от 1 до 3) (2x + 1) dx', '\\int_{1}^{3} (2x + 1)\\,dx'],
  ['∫4x³dx = x⁴', '\\int 4x^3\\,dx = x^4'],
  ['∫cos(x)dx = sin(x)', '\\int \\cos x\\,dx = \\sin x'],
  ['(2^5 * 2^(-2)) / 2^1', '\\dfrac{2^5 \\cdot 2^{-2}}{2^1}'],
  ['(27^(2/3)) + (16^(3/4))', '27^{2/3} + 16^{3/4}'],
  ['2^(5-2-1) = 2^2 = 4', '2^{5-2-1} = 2^2 = 4'],
  ['3^(x-1) > 9', '3^{x-1} > 9'],
  ['log_2(32) - log_3(9)', '\\log_2 32 - \\log_3 9'],
  ['log_5(x - 2) = 1', '\\log_5(x - 2) = 1'],
  ['log_3(5 - x)', '\\log_3(5 - x)'],
  ['log_4(8) + log_4(2)', '\\log_4 8 + \\log_4 2'],
  ['log_4(8*2) = log_4(16) = 2', '\\log_4(8\\cdot 2) = \\log_4 16 = 2'],
  ['log_3(x) = 2', '\\log_3 x = 2'],
  ['log_2(1/8)', '\\log_2\\!\\left(\\tfrac{1}{8}\\right)'],
  ['log_2(2^-3) = -3', '\\log_2(2^{-3}) = -3'],
  ['5^0 + 2^(-1)', '5^0 + 2^{-1}'],
  ['2e^(2x) - sin(x)', '2e^{2x} - \\sin x'],
  ['e^(2x) - sin(x)', 'e^{2x} - \\sin x'],
  ['2e^(2x) + sin(x)', '2e^{2x} + \\sin x'],
  ['e^(2x) + sin(x)', 'e^{2x} + \\sin x'],
  ['e^(2x) + cos(x)', 'e^{2x} + \\cos x'],
  ["(e^(2x))' = 2e^(2x)", "(e^{2x})' = 2e^{2x}"],
  ['(1 - cos²α) / sinα', '\\dfrac{1 - \\cos^2\\alpha}{\\sin\\alpha}'],
  ['sin²α / sinα = sinα', '\\dfrac{\\sin^2\\alpha}{\\sin\\alpha} = \\sin\\alpha'],
  ['(a² - 9) / (a² - 6a + 9)', '\\dfrac{a^2 - 9}{a^2 - 6a + 9}'],
  ['((a-3)(a+3)) / (a-3)² = (a+3)/(a-3)', '\\dfrac{(a-3)(a+3)}{(a-3)^2} = \\dfrac{a+3}{a-3}'],
  ['(a+3)/(a-3)', '\\dfrac{a+3}{a-3}'],
  ['(a-3)/(a+3)', '\\dfrac{a-3}{a+3}'],
  ['((a+b)/2)*h', '\\dfrac{a+b}{2}\\cdot h'],
  ['(1/2)*P*l', '\\tfrac{1}{2} P l'],
  ['(1/3)*S_осн*H', '\\tfrac{1}{3} S_{\\text{осн}} H'],
  ['S_бок = πRl', 'S_{\\text{бок}} = \\pi R l'],
  ['S_полн', 'S_{\\text{полн}}'],
  ['I_кз = ε / r', 'I_{\\text{кз}} = \\dfrac{\\varepsilon}{r}'],
  ['F_тр = μmg', 'F_{\\text{тр}} = \\mu m g'],
  ['F_Л = |q|vBsinα', 'F_{\\text{Л}} = |q| v B \\sin\\alpha'],
  ['hν = A_вых + E_k(max)', 'h\\nu = A_{\\text{вых}} + E_{k,\\max}'],
  ['hν = A_вых - E_k(max)', 'h\\nu = A_{\\text{вых}} - E_{k,\\max}'],
  ['hν = A_вых * E_k(max)', 'h\\nu = A_{\\text{вых}} \\cdot E_{k,\\max}'],
  ['(1/3)m0*n*v²', '\\tfrac{1}{3} m_0 n v^2'],
  ['p = (1/3)m0nv²', 'p = \\tfrac{1}{3} m_0 n v^2'],
  ['(4/3)πR³', '\\tfrac{4}{3}\\pi R^3'],
  ['(1/3)πR²H', '\\tfrac{1}{3}\\pi R^2 H'],
  ['(3/2)νRT', '\\tfrac{3}{2}\\nu R T'],
  ['(5/2)νRT', '\\tfrac{5}{2}\\nu R T'],
  ['1/cos²(α)', '\\dfrac{1}{\\cos^2\\alpha}'],
  ['1/sin²(α)', '\\dfrac{1}{\\sin^2\\alpha}'],
  ['(-∞; -4] ∪ [4; +∞)', '(-\\infty; -4] \\cup [4; +\\infty)'],
  ['(-∞; -5] ∪ [2; +∞)', '(-\\infty; -5] \\cup [2; +\\infty)'],
  ['F = k|q1||q2|/r²', 'F = k\\dfrac{|q_1||q_2|}{r^2}'],
  ['T = 2π√(l/g)', 'T = 2\\pi\\sqrt{\\dfrac{l}{g}}'],
  ['T = 2π√(LC)', 'T = 2\\pi\\sqrt{LC}'],
  ['T = 2π/√(LC)', 'T = \\dfrac{2\\pi}{\\sqrt{LC}}'],
  ['T = √(L/C)', 'T = \\sqrt{\\dfrac{L}{C}}'],
  ['-1.6*10^(-19)', '-1.6 \\cdot 10^{-19}'],
  ['+1.6*10^(-19)', '+1.6 \\cdot 10^{-19}'],
  ['+3.2*10^(-19)', '+3.2 \\cdot 10^{-19}'],
  ['3*10^8', '3 \\cdot 10^8'],
  ['10^8', '10^8'],
  ['10*10^(-6)', '10 \\cdot 10^{-6}'],
  ['10^(-3)', '10^{-3}'],
  ['2*10^(-3)', '2 \\cdot 10^{-3}'],
  ['(1/2)^x < 1/8', '\\left(\\tfrac{1}{2}\\right)^x < \\tfrac{1}{8}'],
  ['(1/2)^3 = 1/8', '\\left(\\tfrac{1}{2}\\right)^3 = \\tfrac{1}{8}'],
  ['√(2x - 6)', '\\sqrt{2x - 6}'],
  ['√(3x + 1) = 4', '\\sqrt{3x + 1} = 4'],
  ['√(5²+12²)', '\\sqrt{5^2 + 12^2}'],
  ['√(6² + 8²)', '\\sqrt{6^2 + 8^2}'],
  ['√(3² + 4²)', '\\sqrt{3^2 + 4^2}'],
  ['√((4-1)² + (6-2)²)', '\\sqrt{(4-1)^2 + (6-2)^2}'],
  ['√(9 + 16)', '\\sqrt{9 + 16}'],
  ['√(18) + √(50) - √(32)', '\\sqrt{18} + \\sqrt{50} - \\sqrt{32}'],
  ['4√2', '4\\sqrt{2}'],
  ['3√2', '3\\sqrt{2}'],
  ['5√2', '5\\sqrt{2}'],
  ['2√2', '2\\sqrt{2}'],
  ['5√3', '5\\sqrt{3}'],
  ['4√3', '4\\sqrt{3}'],
  ['2√3', '2\\sqrt{3}'],
  ['√3/2', '\\dfrac{\\sqrt{3}}{2}'],
  ['√2/2', '\\dfrac{\\sqrt{2}}{2}'],
  ['√7', '\\sqrt{7}'],
  ['√3', '\\sqrt{3}'],
  ['7^2026', '7^{2026}'],
  ['(4/2 He)', '{}_{2}^{4}\\text{He}'],
  ['x ∈ {-2, 0, 2}', 'x \\in \\{-2, 0, 2\\}'],
  ['x ∈ [-5; 2]', 'x \\in [-5; 2]'],
  ['η = (T1 - T2)/T1', '\\eta = \\dfrac{T_1 - T_2}{T_1}'],
  ['E_k = mv²/2', 'E_k = \\dfrac{mv^2}{2}'],
  ['E_p = kx²/2', 'E_p = \\dfrac{kx^2}{2}'],
  ['ΔE_p = mgh', '\\Delta E_p = mgh'],
  ['F_A = ρgV', 'F_A = \\rho g V'],
  ['|ε| = |ΔΦ/Δt|', '|\\varepsilon| = \\left|\\dfrac{\\Delta\\Phi}{\\Delta t}\\right|'],
  ['P_5', 'P_5'],
  ['x0 = 2', 'x_0 = 2'],
  ['v0 = 20', 'v_0 = 20'],
  ['a1 = 4', 'a_1 = 4'],
  ['a10 = 4 + 9*3 = 31', 'a_{10} = 4 + 9\\cdot 3 = 31'],
  ['a10', 'a_{10}'],
  ['a3 = 10', 'a_3 = 10'],
  ['a7 = 22', 'a_7 = 22'],
  ['b1 = 2', 'b_1 = 2'],
  ['S4 = 2*(3^4 - 1)/(3 - 1) = 80', 'S_4 = \\dfrac{2(3^4 - 1)}{3 - 1} = 80'],
  ['x1 + x2 = 7', 'x_1 + x_2 = 7'],
  ['x1 = (5+7)/4 = 3', 'x_1 = \\dfrac{5+7}{4} = 3'],
  ['x2 = -0.5', 'x_2 = -0.5'],
  ['U2/U1 = N2/N1', '\\dfrac{U_2}{U_1} = \\dfrac{N_2}{N_1}'],
  ['q1*q2', 'q_1 q_2'],
  ['2^x = 16', '2^x = 16'],
  ['2^4 = 16', '2^4 = 16'],
  ['3^2 = 9', '3^2 = 9'],
  ['π/2', '\\dfrac{\\pi}{2}'],
  ['π/3', '\\dfrac{\\pi}{3}'],
  ['π/4', '\\dfrac{\\pi}{4}'],
  ['π/6', '\\dfrac{\\pi}{6}'],
  ['tg(π/4)', '\\operatorname{tg}\\!\\left(\\tfrac{\\pi}{4}\\right)'],
  ['tg(α)', '\\operatorname{tg}\\alpha'],
  ['ctg(α)', '\\operatorname{ctg}\\alpha'],
  ['tgα', '\\operatorname{tg}\\alpha'],
  ['tg²(α)', '\\operatorname{tg}^2\\alpha'],
  ['tg(30°)', '\\operatorname{tg} 30^\\circ'],
  ['tg(45°)', '\\operatorname{tg} 45^\\circ'],
  ['2sin(α)cos(α)', '2\\sin\\alpha\\cos\\alpha'],
  ['sin(2α)', '\\sin(2\\alpha)'],
  ['cos²(α) - sin²(α)', '\\cos^2\\alpha - \\sin^2\\alpha'],
  ['sin²(α) + cos²(α)', '\\sin^2\\alpha + \\cos^2\\alpha'],
  ['sin(2x)', '\\sin(2x)'],
  ['2cos(2x)', '2\\cos(2x)'],
  ['-2cos(2x)', '-2\\cos(2x)'],
  ['sin(150°)', '\\sin 150^\\circ'],
  ['cos(120°)', '\\cos 120^\\circ'],
  ['cos(15°)', '\\cos 15^\\circ'],
  ['sin(15°)', '\\sin 15^\\circ'],
  ['cos²(15°) - sin²(15°)', '\\cos^2 15^\\circ - \\sin^2 15^\\circ'],
  ['cos(30°)', '\\cos 30^\\circ'],
  ['sin(30°)', '\\sin 30^\\circ'],
  ['cos(60°)', '\\cos 60^\\circ'],
  ['sin(45°)', '\\sin 45^\\circ'],
  ['sin(4x)', '\\sin(4x)'],
  ['sin(x)', '\\sin x'],
  ['cos(x)', '\\cos x'],
  ['sin(90°)', '\\sin 90^\\circ'],
  ['arcsin(1/2) + arccos(1/2)', '\\arcsin\\!\\left(\\tfrac{1}{2}\\right) + \\arccos\\!\\left(\\tfrac{1}{2}\\right)'],
  ['cos(π)', '\\cos\\pi'],
  ['cos(180°)', '\\cos 180^\\circ'],
  ['ln(3x)', '\\ln(3x)'],
  ['πR²H', '\\pi R^2 H'],
  ['πR²', '\\pi R^2'],
  ['2πR', '2\\pi R'],
  ['4πR²', '4\\pi R^2'],
  ['96π', '96\\pi'],
  ['60π', '60\\pi'],
  ['48π', '48\\pi'],
  ['36π', '36\\pi'],
  ['288π', '288\\pi'],
  ['144π', '144\\pi'],
  ['100π', '100\\pi'],
  ['200π', '200\\pi'],
  ['50π', '50\\pi'],
  ['25π', '25\\pi'],
  ['84π', '84\\pi'],
  ['108π', '108\\pi'],
  ['72π', '72\\pi'],
  ['C(6, 2)', 'C_6^2'],
  ['A(4,3)', 'A_4^3'],
  ['D = ∞', 'D = \\infty'],
  ['ΣF = 0', '\\Sigma F = 0'],
  ['ΣM = 0', '\\Sigma M = 0'],
  ['ΔU = 0', '\\Delta U = 0'],
  ['Q = ΔU + A', 'Q = \\Delta U + A'],
  ['Q = cmΔt', 'Q = cm\\Delta t'],
  ['S = at²/2', 'S = \\dfrac{at^2}{2}'],
  ['H = v0² / (2g)', 'H = \\dfrac{v_0^2}{2g}'],
  ['W = LI²/2', 'W = \\dfrac{LI^2}{2}'],
  ['Q = I²Rt', 'Q = I^2 R t'],
  ['P = I²R', 'P = I^2 R'],
  ['I = ε / (R + r)', 'I = \\dfrac{\\varepsilon}{R + r}'],
  ['η = R / (R + r)', '\\eta = \\dfrac{R}{R + r}'],
  ['p = ρgh', 'p = \\rho g h'],
  ['p = ρgV', 'p = \\rho g V'],
  ['λ = v / ν', '\\lambda = \\dfrac{v}{\\nu}'],
  ['λ = c / ν', '\\lambda = \\dfrac{c}{\\nu}'],
  ['T = 1/ν', 'T = \\dfrac{1}{\\nu}'],
  ['E = hν²', 'E = h\\nu^2'],
  ['E = hν', 'E = h\\nu'],
  ['E = h/ν', 'E = \\dfrac{h}{\\nu}'],
  ['E = mc²', 'E = mc^2'],
  ['Q = λm', 'Q = \\lambda m'],
  ['a = v²/R', 'a = \\dfrac{v^2}{R}'],
  ['F = μN', 'F = \\mu N'],
  ['F = qvBsinα', 'F = qvB\\sin\\alpha'],
  ['F ~ 1/r²', 'F \\propto \\dfrac{1}{r^2}'],
  ['F = kx', 'F = kx'],
  ['x³ - 4x = 0', 'x^3 - 4x = 0'],
  ['x² - 7x + 12 = 0', 'x^2 - 7x + 12 = 0'],
  ['2x² - 5x - 3 = 0', '2x^2 - 5x - 3 = 0'],
  ['x² - 4x + 4 = 0', 'x^2 - 4x + 4 = 0'],
  ['x² + 4 = 0', 'x^2 + 4 = 0'],
  ['(x - 1)(x² - 9) = 0', '(x - 1)(x^2 - 9) = 0'],
  ['(x - 2)(x + 5) ≤ 0', '(x - 2)(x + 5) \\le 0'],
  ['3x³ - 4x + 5', '3x^3 - 4x + 5'],
  ['9x² - 4', '9x^2 - 4'],
  ['9x² + 5', '9x^2 + 5'],
  ['3x² - 4', '3x^2 - 4'],
  ['6x² - 4', '6x^2 - 4'],
  ['x² + 3x', 'x^2 + 3x'],
  ['x² - 6x + 11', 'x^2 - 6x + 11'],
  ['x² + 1 > 0', 'x^2 + 1 > 0'],
  ['x² ≥ 16', 'x^2 \\ge 16'],
  ['x² < 9', 'x^2 < 9'],
  ['x² ≥ 0', 'x^2 \\ge 0'],
  ['2^x < 0', '2^x < 0'],
  ['|2x - 4| = 6', '|2x - 4| = 6'],
  ['y = |x|', 'y = |x|'],
  ['y = x²', 'y = x^2'],
  ['y = x³', 'y = x^3'],
  ['y = 2x + 1', 'y = 2x + 1'],
  ['y = 3sin(x) + 4', 'y = 3\\sin x + 4'],
  ['y = sin(2x)', 'y = \\sin(2x)'],
  ['y = ln(3x)', 'y = \\ln(3x)'],
  ['f(x) = 4x³', 'f(x) = 4x^3'],
  ['f(x) = cos(x)', 'f(x) = \\cos x'],
  ['1/x', '\\dfrac{1}{x}'],
  ['3/x', '\\dfrac{3}{x}'],
  ['2x - 5 > 1', '2x - 5 > 1'],
  ['x ≥ 3', 'x \\ge 3'],
  ['x > 3', 'x > 3'],
  ['x ≤ 3', 'x \\le 3'],
  ['x ≥ -3', 'x \\ge -3'],
  ['x < 5', 'x < 5'],
  ['x ≤ 5', 'x \\le 5'],
  ['x > 5', 'x > 5'],
  ['x ≠ 5', 'x \\ne 5'],
  ['x = 3', 'x = 3'],
  ['x = -3', 'x = -3'],
  ['x = 6', 'x = 6'],
  ['x = 2', 'x = 2'],
  ['6a² = 54', '6a^2 = 54'],
  ['S = 4πR²', 'S = 4\\pi R^2'],
  ['S = 6² = 36', 'S = 6^2 = 36'],
  ['S = 9² = 81', 'S = 9^2 = 81'],
  ['2a + b²', '2a + b^2'],
  ['1.1² = 1.21', '1.1^2 = 1.21'],
  ['pV = const', 'pV = \\text{const}'],
  ['V = const', 'V = \\text{const}'],
  ['p = const', 'p = \\text{const}'],
  ['T = const', 'T = \\text{const}'],
  ['V=const', 'V = \\text{const}'],
  ['p=const', 'p = \\text{const}'],
  ['d = a√3', 'd = a\\sqrt{3}'],
  ['cosγ', '\\cos\\gamma'],
  ['f(-x) = f(x)', 'f(-x) = f(x)'],
  ['f(-x) = -f(x)', 'f(-x) = -f(x)'],
];

/** Sort longest patterns first so compound expressions win over sub-expressions */
const SORTED_OVERRIDES = [...EXACT_OVERRIDES].sort(
  (a, b) => b[0].length - a[0].length
);

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMBINED_REGEX = new RegExp(
  SORTED_OVERRIDES.map(([raw]) => escapeRegex(raw)).join('|'),
  'g'
);

const OVERRIDE_MAP = new Map<string, string>(EXACT_OVERRIDES);

function isBoundaryOk(text: string, start: number, end: number): boolean {
  const prev = start > 0 ? text[start - 1] : '';
  const next = end < text.length ? text[end] : '';
  // Avoid matching short identifiers inside words (Latin or Cyrillic)
  const wordChar = /[A-Za-zА-Яа-яЁё0-9]/;
  const matched = text.slice(start, end);
  if (/^[A-Za-z]/.test(matched) && wordChar.test(prev)) return false;
  if (/[A-Za-z]$/.test(matched) && wordChar.test(next)) return false;
  return true;
}

/**
 * Splits a string into plain Russian text segments and KaTeX LaTeX segments.
 * Only applies math formatting for technical subjects (`mathematics`, `physics`, `math_literacy`)
 * so History and Reading Literacy prose stay 100% untouched.
 */
export function parseMathSegments(
  input: string,
  enableMath = true
): MathSegment[] {
  if (!enableMath || !input) {
    return [{ type: 'text', value: input }];
  }

  const segments: MathSegment[] = [];
  let cursor = 0;

  COMBINED_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = COMBINED_REGEX.exec(input)) !== null) {
    const raw = match[0];
    const start = match.index;
    const end = start + raw.length;

    if (!isBoundaryOk(input, start, end)) {
      continue;
    }

    if (start > cursor) {
      segments.push({ type: 'text', value: input.slice(cursor, start) });
    }

    const mapped = OVERRIDE_MAP.get(raw);
    if (mapped) {
      segments.push({ type: 'math', value: mapped });
    } else {
      let tex = raw;
      for (const [re, rep] of UNICODE_TO_TEX) {
        tex = tex.replace(re, rep);
      }
      segments.push({ type: 'math', value: tex });
    }

    cursor = end;
  }

  if (cursor < input.length) {
    segments.push({ type: 'text', value: input.slice(cursor) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: input }];
}
