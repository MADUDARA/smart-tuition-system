/**
 * Sri Lankan A/L Hybrid Trainable MCQ AI Service (Sinhala & English)
 *
 * Tier 1 (Optional Multimodal AI): Gemini Vision API when GEMINI_API_KEY is configured in .env
 * Tier 2 (Built-in Local Trainable AI): Works 100% offline immediately using:
 *   - Bilingual Sinhala (Unicode NFC) + English PDF/OCR MCQ parser (supports 5-option A/L format (1)-(5), (A)-(E), (අ)-(ඉ))
 *   - Flexible Sri Lankan A/L Answer Scheme / Marking Scheme parser
 *   - Trainable Multinomial Naive Bayes Unit/Topic Classifier trained on A/L syllabus priors +
 *     verified Teacher's Admin corrections stored in `mcq_ai_training_samples`
 */

const fs = require('fs').promises;
const path = require('path');
const { execFile } = require('child_process');
const pdfParse = require('pdf-parse');
const Tesseract = require('tesseract.js');
const axios = require('axios');

const UPLOADS_ROOT = path.join(__dirname, '../../uploads');
const BACKEND_ROOT = path.join(__dirname, '../..');
const VISUAL_SEGMENTER_SCRIPT = path.join(__dirname, 'pdfMcqVisualSegmenter.py');
const OPTION_CROPPER_SCRIPT = path.join(__dirname, 'cropOptionCards.py');
const DIAGRAM_BOX_CROPPER_SCRIPT = path.join(__dirname, 'cropDiagramBoxes.py');
const PDF_CHUNK_SCRIPT = path.join(__dirname, 'splitPdfChunks.py');
const CLEAN_PAGE_RENDER_SCRIPT = path.join(__dirname, 'renderCleanPdfPages.py');
const VECTORIZE_DIAGRAM_SCRIPT = path.join(__dirname, 'vectorizeExamDiagram.py');

const VISION_MODEL_CANDIDATES = [
    'gemini-3-flash-preview',
    'gemini-3.5-flash',
    'gemini-3.6-flash',
    'gemini-3.7-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite-preview',
    'gemini-3.1-flash-lite'
];

const LATEX_CONTROL_COLLISION_RE =
    /(?<!\\)\\(text(?:rm|bf|it|tt|sf|sc)?|tfrac|times|theta|tan|tanh|tau|to|triangle[a-zA-Z]*|tilde|top|tiny|textstyle|therefore|thickapprox|thicksim|twoheadrightarrow|frac|forall|flat|frown|fbox|footnotesize|beta|bar|binom|boldsymbol|begin|bullet|bot|boxed|big[lr]?|bigg[lr]?|bm|bf|bmod|bigcirc|blacktriangle|because|between|right[a-zA-Z]*|rho|rm|ref|rangle|rceil|rfloor|rbrace|rbrack|rvert|neq|ne|nu|nabla|not|neg|ni|notin|nless|ngtr|nleq|ngeq|nrightarrow|nleftarrow|nleftrightarrow|nparallel|nmid|nsim|ncong)(?![a-zA-Z])/g;

const repairParsedLatexStrings = (value) => {
    if (typeof value === 'string') {
        return value
            .replace(
                /\t(ext(?:rm|bf|it|tt|sf|sc)?|frac|imes|heta|au|an|anh|o|riangle[a-zA-Z]*|ilde|op|iny|extstyle|herefore|hickapprox|hicksim|woheadrightarrow)(?![a-zA-Z])/g,
                '\\t$1'
            )
            .replace(/\f(rac|orall|lat|rown|box|ootnotesize)(?![a-zA-Z])/g, '\\f$1')
            .replace(
                /\x08(eta|ar|inom|oldsymbol|egin|ullet|ot|oxed|ig[lr]?|igg[lr]?|m|f|mod|igcirc|lacktriangle|ecause|etween)(?![a-zA-Z])/g,
                '\\b$1'
            )
            .replace(
                /\r(ight[a-zA-Z]*|ho|m|ef|angle|ceil|floor|brace|brack|vert|Vert)(?![a-zA-Z])/g,
                '\\r$1'
            );
    }
    if (Array.isArray(value)) {
        return value.map(repairParsedLatexStrings);
    }
    if (value && typeof value === 'object') {
        const next = {};
        for (const [k, v] of Object.entries(value)) {
            next[k] = repairParsedLatexStrings(v);
        }
        return next;
    }
    return value;
};

// Robust JSON parser for Vision responses containing LaTeX backslashes (\frac, \sqrt, \pi, \theta, \text)
// or stray unescaped control characters inside strings.
const safeParseLatexJson = (rawText) => {
    const clean = String(rawText || '')
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    // Extract outermost {...} object if extra prose surrounds it
    const firstBrace = clean.indexOf('{');
    const lastBrace = clean.lastIndexOf('}');
    const candidate = firstBrace >= 0 && lastBrace > firstBrace ? clean.slice(firstBrace, lastBrace + 1) : clean;

    // Pre-escape single-backslash LaTeX commands (\text, \times, \frac, \theta, \beta, \rightarrow, etc.)
    // BEFORE JSON.parse so \t / \f / \b / \r / \n are never silently swallowed as control characters!
    const latexProtected = candidate.replace(LATEX_CONTROL_COLLISION_RE, '\\\\$1');

    try {
        return repairParsedLatexStrings(JSON.parse(latexProtected));
    } catch {
        // Fix remaining single-escaped LaTeX commands like \sqrt, \pi, \lambda, \varepsilon, \alpha, \cos, \sin, \circ, \Omega, \mu, \Delta
        let repaired = latexProtected.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
        repaired = repaired.replace(/[\u0000-\u0019]/g, (ch) => {
            if (ch === '\n' || ch === '\r' || ch === '\t') return ch;
            return '';
        });
        try {
            return repairParsedLatexStrings(JSON.parse(repaired));
        } catch {
            const deepRepaired = candidate
                .replace(/\\(frac|text(?:rm|bf|it)?|times|theta|tan|tau|beta|bar|cdot|cos|sin|sqrt|pi|lambda|varepsilon|epsilon|alpha|gamma|omega|Omega|mu|Delta|pm|le|ge|ne|neq|infty|circ|mathrm|vec|phi|rho|sigma|eta|approx|propto|rightarrow|leftarrow)/g, '\\\\$1')
                .replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
            return repairParsedLatexStrings(JSON.parse(deepRepaired));
        }
    }
};

// Built-in Sri Lankan A/L syllabus priors (Sinhala + English) so the local AI works immediately
const AL_SYLLABUS_PRIORS = [
    // Mathematics / Combined Maths
    { subject: 'Mathematics', unit: 'Calculus (කලනය)', text: 'derivative integral differentiation integration limit dx dy maximum minimum gradient curve tangent normal කලනය අවකලනය අනුකලනය සීමාව අනුක්‍රමණය ස්පර්ශකය අභිලම්බය උපරිම අවම' },
    { subject: 'Mathematics', unit: 'Algebra (වීජ ගණිතය)', text: 'quadratic polynomial roots matrix determinant matrices series progression binomial logarithm indices inequality වීජ ගණිතය වර්ගජ බහුපද මූල න්‍යාස නිශ්චායක ශ්‍රේණි ද්විපද ලඝුගණක අසමානතා' },
    { subject: 'Mathematics', unit: 'Trigonometry (ත්‍රිකෝණමිතිය)', text: 'sin cos tan sec cosec cot radian triangle identity sine cosine angle ත්‍රිකෝණමිතිය කෝණය ත්‍රිකෝණ රේඩියන් සර්වසාම්‍ය' },
    { subject: 'Mathematics', unit: 'Coordinate Geometry (ඛණ්ඩාංක ජ්‍යාමිතිය)', text: 'straight line circle parabola ellipse hyperbola locus coordinates distance midpoint ඛණ්ඩාංක ජ්‍යාමිතිය සරල රේඛාව වෘත්තය පරාවලය ඉලිප්සය පථය' },
    { subject: 'Mathematics', unit: 'Mechanics & Vectors (යාන්ත්‍ර විද්‍යාව හා දෛශික)', text: 'vector velocity acceleration displacement projectile friction equilibrium tension pulley particle force momentum දෛශික ප්‍රවේගය ත්වරණය විස්ථාපනය ප්‍රක්ෂිප්තය ඝර්ෂණය සමතුලිතතාව ආතතිය බලය' },
    { subject: 'Mathematics', unit: 'Probability & Statistics (සම්භාවිතාව හා සංඛ්‍යානය)', text: 'probability permutation combination variance standard deviation mean median mode distribution සම්භාවිතාව සංයෝජන සංඛ්‍යානය මධ්‍යන්‍යය මධ්‍යස්ථය විචලතාව සම්මත අපගමනය' },

    // Physics
    { subject: 'Physics', unit: 'Measurement (මිනුම්)', text: 'vernier caliper micrometer screw gauge dimensions si unit error percentage uncertainty spherometer මිනුම් වර්නියර් කැලිපරය මයික්‍රොමීටර් ඉස්කුරුප්පු ආමානය මාන ඒකක දෝෂය' },
    { subject: 'Physics', unit: 'Mechanics (යාන්ත්‍ර විද්‍යාව)', text: 'newton law force momentum impulse work energy power torque angular circular motion gravitation fluid bernoulli යාන්ත්‍ර විද්‍යාව නිව්ටන් බලය ගම්‍යතාව කාර්යය ශක්තිය ක්ෂමතාව ව්‍යාවර්තය ගුරුත්වාකර්ෂණය තරල' },
    { subject: 'Physics', unit: 'Oscillations & Waves (දෝලන හා තරංග)', text: 'simple harmonic wave frequency wavelength doppler refraction lens mirror prism diffraction interference sound optics දෝලන තරංග සංඛ්‍යාතය තරංග ආයාමය ඩොප්ලර් වර්තනය කාච දර්පණ ප්‍රිස්මය විවර්තනය ධ්වනි' },
    { subject: 'Physics', unit: 'Thermal Physics (තාප භෞතික විද්‍යාව)', text: 'temperature heat specific capacity latent expansion ideal gas boyle charles thermodynamics conduction radiation තාපය උෂ්ණත්වය විශිෂ්ට තාප ධාරිතාව ගුප්ත තාපය ප්‍රසාරණය පරිපූර්ණ වායු තාපගති විද්‍යාව' },
    { subject: 'Physics', unit: 'Electricity & Magnetism (විද්‍යුතය හා චුම්බකත්වය)', text: 'electric field coulomb potential capacitor current resistance ohm kirchhoff potentiometer magnetic flux faraday induction විද්‍යුත් ක්ෂේත්‍රය විභවය ධාරිත්‍රකය ධාරාව ප්‍රතිරෝධය ඕම් කර්චොෆ් චුම්බක ස්‍රාවය ප්‍රේරණය' },
    { subject: 'Physics', unit: 'Electronics (ඉලෙක්ට්‍රොනික විද්‍යාව)', text: 'semiconductor diode rectifier transistor amplifier op-amp logic gate nand nor xor flip flop ඉලෙක්ට්‍රොනික අර්ධ සන්නායක දියෝඩය ට්‍රාන්සිස්ටරය වර්ධකය තර්ක ද්වාර' },
    { subject: 'Physics', unit: 'Matter & Radiation (පදාර්ථය හා විකිරණ)', text: 'photoelectric photon de broglie xray radioactivity half life alpha beta gamma nuclear fission fusion පදාර්ථය විකිරණ ප්‍රකාශ විද්‍යුත් ආචරණය ෆෝටෝන විකිරණශීලී අර්ධ ආයු කාලය න්‍යෂ්ටික' },

    // Chemistry
    { subject: 'Chemistry', unit: 'Atomic Structure & Bonding (පරමාණුක ව්‍යුහය හා බන්ධන)', text: 'atom orbital quantum electron configuration ionization electronegativity ionic covalent hydrogen bond vsepr hybridization පරමාණුක ව්‍යුහය කාක්ෂික ඉලෙක්ට්‍රෝන අයනීකරණ රසායනික බන්ධන සහසංයුජ මුහුම්කරණය' },
    { subject: 'Chemistry', unit: 'Energetics & Kinetics (ශක්ති විද්‍යාව හා චාලක විද්‍යාව)', text: 'enthalpy hess entropy gibbs exothermic endothermic rate order activation energy catalyst ශක්ති විද්‍යාව එන්තැල්පිය හෙස් එන්ට්‍රොපිය තාපදායක තාප අවශෝෂක චාලක ප්‍රතික්‍රියා සීඝ්‍රතාව උත්ප්‍රේරක' },
    { subject: 'Chemistry', unit: 'Equilibrium & Electrochemistry (සමතුලිතතාව හා විද්‍යුත් රසායනය)', text: 'equilibrium kc kp ph buffer acid base titration solubility ksp galvanic cell electrode nernst electrolysis සමතුලිතතාව අම්ල භෂ්ම අනුමාපනය ද්‍රාව්‍යතා ගුණිතය විද්‍යුත් විච්ඡේදනය කෝෂය' },
    { subject: 'Chemistry', unit: 'Organic Chemistry (කාබනික රසායනය)', text: 'alkane alkene alkyne benzene alcohol phenol aldehyde ketone carboxylic ester amine polymer isomer iupac කාබනික ඇල්කේන ඇල්කීන බෙන්සීන් ඇල්කොහොල් ඇල්ඩිහයිඩ කීටෝන කාබොක්සිලික් සමාවයවික' },
    { subject: 'Chemistry', unit: 'Inorganic Chemistry (අකාබනික රසායනය)', text: 's block p block d block transition metal alkali halogen nitrogen sulphur ammonia sulphuric acid ostwald haber අකාබනික සංක්‍රාන්ති ලෝහ ක්ෂාර හැලජන නයිට්‍රජන් සල්ෆර් ඇමෝනියා' },

    // Biology
    { subject: 'Biology', unit: 'Cell Biology (සෛල ජීව විද්‍යාව)', text: 'cell organelle mitochondria chloroplast nucleus ribosome mitosis meiosis enzyme carbohydrate lipid protein සෛල ජීව විද්‍යාව මයිටොකොන්ඩ්‍රියා හරිතලව න්‍යෂ්ටිය අනූනන ඌනන එන්සයිම ප්‍රෝටීන' },
    { subject: 'Biology', unit: 'Genetics & Molecular Biology (ප්‍රවේණිය)', text: 'dna rna replication transcription translation gene allele mendel mutation chromosome recombinant pcr ප්‍රවේණිය ජාන වර්ණදේහ විකෘති මෙන්ඩල් ප්‍රතිසංයෝජිත' },
    { subject: 'Biology', unit: 'Physiology (කායික විද්‍යාව)', text: 'photosynthesis respiration transpiration xylem phloem heart circulation kidney nephron neuron synapse hormone immunity ප්‍රභාසංශ්ලේෂණය ශ්වසනය උත්ස්වේදනය රුධිර සංසරණය වෘක්කාණුව ස්නායු හෝමෝන ප්‍රතිශක්තිය' },
    { subject: 'Biology', unit: 'Ecology & Diversity (පරිසර විද්‍යාව)', text: 'ecosystem food chain trophic biodiversity taxonomy bacteria fungi plantae animalia conservation පරිසර විද්‍යාව පරිසර පද්ධති ආහාර දාම ජෛව විවිධත්වය වර්ගීකරණය' },

    // ICT
    { subject: 'ICT', unit: 'Number Systems & Logic (සංඛ්‍යා පද්ධති හා තර්ක ද්වාර)', text: 'binary octal hexadecimal two complement boolean k-map karnaugh logic gate and or not nand nor xor ද්විමය ෂඩ්දශමය බූලීය තර්ක ද්වාර' },
    { subject: 'ICT', unit: 'Networking & Internet (පරිගණක ජාල)', text: 'ip address subnet mask tcp udp http dns osi model router switch topology mac protocol පරිගණක ජාල රවුටරය ප්‍රොටෝකෝල' },
    { subject: 'ICT', unit: 'Database & Programming (දත්ත සමුදාය හා ක්‍රමලේඛනය)', text: 'sql select primary key foreign key normalization er diagram python list loop function recursion html css php දත්ත සමුදාය ප්‍රාථමික යතුර ක්‍රමලේඛනය ඇල්ගොරිතම' },

    // Commerce / Economics / Accounting
    { subject: 'Economics', unit: 'Micro & Macroeconomics (ආර්ථික විද්‍යාව)', text: 'demand supply elasticity opportunity cost gdp inflation unemployment fiscal monetary central bank tariff ඉල්ලුම සැපයුම නම්‍යතාව ආවස්ථික පිරිවැය උද්ධමනය මූල්‍ය ප්‍රතිපත්ති' },
    { subject: 'Accounting', unit: 'Financial Accounting (ගිණුම්කරණය)', text: 'balance sheet income statement trial balance ledger debit credit depreciation partnership company ratio ශේෂ පත්‍රය ආදායම් ප්‍රකාශනය ශේෂ පිරික්සුම ලෙජරය ක්ෂය වීම හවුල් ව්‍යාපාර' },
];

const OPTION_CHAR_TO_NUM = {
    '1': '1', '2': '2', '3': '3', '4': '4', '5': '5',
    '01': '1', '02': '2', '03': '3', '04': '4', '05': '5',
    'a': '1', 'b': '2', 'c': '3', 'd': '4', 'e': '5',
    'A': '1', 'B': '2', 'C': '3', 'D': '4', 'E': '5',
    'අ': '1', 'ආ': '2', 'ඇ': '3', 'ඈ': '4', 'ඉ': '5',
    'i': '1', 'ii': '2', 'iii': '3', 'iv': '4', 'v': '5',
};

const normalizeOptionNumber = (raw) => {
    const cleaned = String(raw || '').trim().replace(/^0+([1-5])$/, '$1');
    return OPTION_CHAR_TO_NUM[cleaned] || OPTION_CHAR_TO_NUM[cleaned.toLowerCase()] || cleaned;
};

// Normalize Sri Lankan A/L official answer key values:
// Supports "1".."5", zero-padded "01".."05", "ALL" (any option gets mark), and multi-answers like "1/3" or "2,4"
const normalizeAnswerKeyValue = (raw) => {
    const cleaned = String(raw || '')
        .normalize('NFC')
        .trim()
        .replace(/[()[\].]/g, '')
        .trim();
    if (!cleaned) return '';

    const upper = cleaned.toUpperCase();
    if (
        upper === 'ALL' ||
        upper === 'ANY' ||
        upper === 'FREE' ||
        upper === 'ALL ANSWERS' ||
        upper === 'ALL OPTIONS' ||
        upper === '1,2,3,4,5' ||
        upper === '1/2/3/4/5' ||
        cleaned.includes('සියල්ල') ||
        cleaned.includes('அனைத்தும்')
    ) {
        return 'ALL';
    }

    // Multiple accepted answers (e.g., "1/3", "02 / 04", "1, 4", "2 or 5")
    if (/[\/,&+]|\bor\b/i.test(cleaned)) {
        const parts = cleaned
            .split(/[\/,&+]|\bor\b/i)
            .map((p) => normalizeOptionNumber(p))
            .filter((p) => ['1', '2', '3', '4', '5'].includes(p));
        const unique = Array.from(new Set(parts)).sort();
        if (unique.length === 5) return 'ALL';
        if (unique.length >= 2) return unique.join('/');
        if (unique.length === 1) return unique[0];
    }

    const single = normalizeOptionNumber(cleaned);
    return ['1', '2', '3', '4', '5'].includes(single) ? single : '';
};

const isStudentAnswerCorrect = (studentRaw, correctRaw) => {
    const correctKey = normalizeAnswerKeyValue(correctRaw);
    if (!correctKey) return false;
    const studentAns = normalizeOptionNumber(studentRaw);
    if (correctKey === 'ALL') {
        // Official Sri Lankan A/L "ALL" marking scheme rule: full credit awarded
        return true;
    }
    if (!studentAns) return false;
    const accepted = correctKey.split('/');
    return accepted.includes(studentAns);
};

const formatAnswerKeyMap = (keyMap = {}) => {
    const nums = Object.keys(keyMap)
        .map((k) => parseInt(k, 10))
        .filter((n) => Number.isFinite(n) && n >= 1)
        .sort((a, b) => a - b);
    return nums
        .map((n) => {
            const val = normalizeAnswerKeyValue(keyMap[n]);
            return val ? `${n}-${val}` : null;
        })
        .filter(Boolean)
        .join(', ');
};

// Unicode Sinhala + English tokenizer (words + bigrams for better A/L subject recognition)
const tokenizeBilingual = (text) => {
    const normalized = String(text || '')
        .normalize('NFC')
        .toLowerCase()
        .replace(/[\u200B-\u200D\uFEFF]/g, '');

    const rawTokens = normalized.match(/[\u0D80-\u0DFF]+|[a-z0-9]+/g) || [];
    const filtered = rawTokens.filter((tok) => tok.length >= 2);

    const tokens = [...filtered];
    for (let i = 0; i < filtered.length - 1 && i < 60; i += 1) {
        tokens.push(`${filtered[i]}_${filtered[i + 1]}`);
    }
    return tokens;
};

// Parse an answer key pasted by Teacher's Admin or found at the end of an MCQ PDF
// Supports: "1-3, 2-5, 31-ALL, 14-1/3", "01. 01\n02. 02\n31. ALL", "1: B, 2: D", or sequential "3, 5, 1, ALL, 4"
const parseAnswerKey = (rawKey) => {
    const map = {};
    if (!rawKey || !String(rawKey).trim()) return map;

    const text = String(rawKey).normalize('NFC').trim();

    // 1. Explicit numbered pairs: "01. 01", "1-3", "1. (3)", "31. ALL", "14: 1/3", "Q1: 4", "01 - 02"
    const pairRegex = /(?:^|[\s,;|])(?:q\s*)?0?(\d{1,3})\s*(?:[-:=.)\]\s]+)\s*\(?(ALL|ANY|FREE|සියල්ල|0?[1-5](?:\s*\/\s*0?[1-5])+|0?[1-5]|[A-Ea-eඅආඇඈඉ])\)?(?=$|[\s,;|])/gi;
    let match;
    let explicitCount = 0;
    while ((match = pairRegex.exec(text)) !== null) {
        const qNum = parseInt(match[1], 10);
        const ans = normalizeAnswerKeyValue(match[2]);
        if (qNum >= 1 && qNum <= 200 && ans) {
            map[qNum] = ans;
            explicitCount += 1;
        }
    }
    if (explicitCount > 0) return map;

    // 2. Sequential list: "3, 5, 1, ALL, 4" or "01 02 04 03"
    const seqTokens = text
        .split(/[\s,;|]+/)
        .map((t) => t.replace(/[().]/g, '').trim())
        .filter(Boolean);
    if (seqTokens.length > 0 && seqTokens.every((t) => Boolean(normalizeAnswerKeyValue(t)))) {
        seqTokens.forEach((tok, idx) => {
            map[idx + 1] = normalizeAnswerKeyValue(tok);
        });
    }
    return map;
};

// Sanitize inline SVG diagrams (strips scripts, event handlers, foreignObject & external URLs)
const sanitizeSvg = (rawSvg) => {
    if (!rawSvg || typeof rawSvg !== 'string') return null;
    const trimmed = rawSvg.trim();
    if (!trimmed.toLowerCase().includes('<svg')) return null;
    const match = trimmed.match(/<svg[\s\S]*?<\/svg>/i);
    if (!match) return null;
    return match[0]
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
        .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
        .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
        .replace(/javascript\s*:/gi, '');
};

// Strips duplicated trailing (1)-(5) option lists and empty "(a)/(b)/(c)/(d)" visual-stub lines from question_text
const stripDuplicateOptionsFromStem = (stemText, options = [], hasDiagramVisual = false) => {
    let raw = String(stemText || '').trim();
    if (!raw) return raw;

    if (hasDiagramVisual) {
        const lines = raw.split(/\r?\n/);
        const emptyMarkerLines = lines.filter((l) => /^\s*\([a-eA-E]\)\s*$/.test(l)).length;
        if (emptyMarkerLines >= 2) {
            const filtered = lines.filter((l) => !/^\s*\([a-eA-E]\)\s*$/.test(l)).join('\n').trim();
            if (filtered.length >= 8) raw = filtered;
        }
    }

    if (!Array.isArray(options) || options.length < 3) return raw;
    const hasRealOptions = options.some((o) => {
        const t = String(o?.optionText || o?.text || '').trim();
        return Boolean(o?.option_svg) || (t && !/^Option\s*\(\d\)$/i.test(t));
    });
    if (!hasRealOptions) return raw;

    const multiLineMatch = raw.match(/(?:\r?\n)\s*\(1\)\s+[\s\S]*$/);
    if (multiLineMatch && /\(2\)\s+/.test(multiLineMatch[0]) && /\(3\)\s+/.test(multiLineMatch[0])) {
        const cleaned = raw.slice(0, multiLineMatch.index).trim();
        if (cleaned.length >= 8) return cleaned;
    }

    const inlineMatch = raw.match(/\s*\(1\)\s+[^\n]*\(2\)\s+[^\n]*\(3\)\s+[\s\S]*$/);
    if (inlineMatch && inlineMatch.index > 8) {
        const cleaned = raw.slice(0, inlineMatch.index).trim();
        if (cleaned.length >= 8) return cleaned;
    }
    return raw;
};

// Reject lazy placeholder SVGs (e.g. just <rect/><text>අනුමාපන වක්‍රය</text> with 0 lines/paths)
// or SVGs containing raw unrendered LaTeX ($\text{...}$) inside <text> elements!
const isDetailedValidSvg = (rawSvg) => {
    const clean = sanitizeSvg(rawSvg);
    if (!clean) return false;
    const primitives = clean.match(/<(?:path|line|polyline|polygon|circle|ellipse)\b/gi) || [];
    if (primitives.length < 3) return false;
    if (/\\text\s*\{|\\equiv|\\frac|\\rightarrow/.test(clean)) return false;
    return true;
};

// Built-in Sri Lankan A/L Physics/Maths/Chemistry OCR & Sinhala scientific syntax priors (expanded dynamically by teacher edits!)
const DEFAULT_SYNTAX_PRIORS = [
    ['kgm?s?', '$\\text{kg m}^2\\text{ s}^{-2}$'],
    ['Vy!', '$\\text{C V s}^{-1}$'],
    ['kgm2s-2', '$\\text{kg m}^2\\text{ s}^{-2}$'],
    ['kg m2 s-2', '$\\text{kg m}^2\\text{ s}^{-2}$'],
    ['CVs-1', '$\\text{C V s}^{-1}$'],
    ['C V s-1', '$\\text{C V s}^{-1}$'],
    ['ms-1', '$\\text{m s}^{-1}$'],
    ['ms-2', '$\\text{m s}^{-2}$'],
    ['m s-1', '$\\text{m s}^{-1}$'],
    ['m s-2', '$\\text{m s}^{-2}$'],
    ['Nm-2', '$\\text{N m}^{-2}$'],
    ['N m-2', '$\\text{N m}^{-2}$'],
    ['kg m-3', '$\\text{kg m}^{-3}$'],
    ['kgm-3', '$\\text{kg m}^{-3}$'],
    ['J kg-1', '$\\text{J kg}^{-1}$'],
    ['cm2', '$\\text{cm}^2$'],
    ['m2', '$\\text{m}^2$'],
    // Verified Sri Lankan A/L Sinhala Chemistry/Physics scientific terminology priors
    ['අඩුමබඩු මූලද්‍රව්‍ය', 'අවුෆ්බාවු මූලධර්මය'],
    ['අඩුමබඩු මූලධර්මය', 'අවුෆ්බාවු මූලධර්මය'],
    ['අවුෆ්බාවු මූලද්‍රව්‍ය', 'අවුෆ්බාවු මූලධර්මය'],
    ['මූලද්‍රව්‍ය සහ හුන්ඩ් ගේ නීතිය', 'මූලධර්මය සහ හුන්ඩ් ගේ නීතිය'],
    ['දාඪ-සංවෘත', 'දෘඪ-සංවෘත'],
    ['ඕනෙ-නයිට්‍රොමීතේන්', 'ඕතෝ-නයිට්‍රොෆීනෝල්'],
];

// Built-in Sri Lankan G.C.E. A/L structural archetype gold examples injected into our model's few-shot prompt
const BUILTIN_AL_ARCHETYPE_EXAMPLES = [
    {
        archetype: 'atomic_orbital_diagram_options',
        question_text: 'අවුෆ්බාවු මූලධර්මය සහ හුන්ඩ් ගේ නීතිය යන දෙකම උල්ලංඝනය වන කාක්ෂික සටහන වනුයේ,',
        diagram_box: null,
        options_strip_box: null,
        option_headers: ['$2s$', '$2p$'],
        options: [
            { option_number: '1', text: '[[ORBITAL:ud]] | [[ORBITAL:ud]][[ORBITAL:u]][[ORBITAL:e]]', option_box: null },
            { option_number: '2', text: '[[ORBITAL:u]] | [[ORBITAL:ud]][[ORBITAL:u]][[ORBITAL:e]]', option_box: null },
            { option_number: '3', text: '[[ORBITAL:ud]] | [[ORBITAL:u]][[ORBITAL:u]][[ORBITAL:u]]', option_box: null },
            { option_number: '4', text: '[[ORBITAL:ud]] | [[ORBITAL:ud]][[ORBITAL:u]][[ORBITAL:u]]', option_box: null },
            { option_number: '5', text: '[[ORBITAL:u]] | [[ORBITAL:ud]][[ORBITAL:u]][[ORBITAL:u]]', option_box: null }
        ],
        unit: 'Atomic Structure (පරමාණුක ව්‍යුහය)'
    },
    {
        archetype: 'acyclic_branched_organic_katex',
        question_text: 'පහත දී ඇති ව්‍යූහ යුගලවලින් $\\text{X}$ හා $\\text{Y}$ පිළිවෙළින් විය හැක්කේ කුමක් ද?',
        diagram_box: null,
        options_strip_box: null,
        option_headers: null,
        options: [
            { option_number: '1', text: '$\\text{CH}_3\\overset{\\textstyle\\text{COOH}}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_3$ සහ $\\text{CH}_3\\overset{\\textstyle\\text{OH}}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_2\\text{CHO}$', option_box: null }
        ],
        unit: 'Organic Chemistry (කාබනික රසායනය)'
    },
    {
        archetype: 'compound_table_with_five_horizontal_graphs',
        question_text: 'පහත දැක්වෙන A, B, C, D, E සහ F සංයෝග සලකන්න.\n| | A | B | C |\n|---|---|---|---|\n| ව්‍යුහය | $\\text{CH}_3\\text{CH}_2\\text{CH}_2\\text{CH}_2\\text{CH}_3$ | $\\text{CH}_3\\overset{\\textstyle\\text{CH}_3}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_2\\text{CH}_3$ | $\\text{CH}_3\\overset{\\textstyle\\text{CH}_3}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CHO}$ |\n| සාපේක්ෂ අණුක ස්කන්ධය | $72$ | $72$ | $72$ |\n\n| | D | E | F |\n|---|---|---|---|\n| ව්‍යුහය | $\\text{CH}_3\\text{CH}_2\\text{CH}_2\\text{CH}_2\\text{OH}$ | $\\text{CH}_3\\overset{\\textstyle\\text{CH}_3}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_2\\text{OH}$ | $\\text{CH}_3\\text{CH}_2\\text{CH}_2\\text{CH}_2\\text{CH}_2\\text{OH}$ |\n| සාපේක්ෂ අණුක ස්කන්ධය | $74$ | $74$ | $88$ |\nමෙම සංයෝගයන්හි තාපාංකවල (B.P.) විචලනය දළ වශයෙන් වඩාත් හොඳින් පෙන්වනු ලබන්නේ,',
        diagram_box: null,
        options_strip_box: [700, 75, 920, 925],
        option_headers: null,
        options: [
            { option_number: '1', text: '', option_box: null },
            { option_number: '2', text: '', option_box: null },
            { option_number: '3', text: '', option_box: null },
            { option_number: '4', text: '', option_box: null },
            { option_number: '5', text: '', option_box: null }
        ],
        unit: 'Structure and Bonding (ව්‍යුහය සහ බන්ධන)'
    }
];

// Extract learned syntax correction pairs whenever a teacher edits OCR output into verified Sinhala/LaTeX
const extractSyntaxCorrectionPairs = (prevQuestion, nextQuestion) => {
    const pairs = [];
    if (!prevQuestion || !nextQuestion) return pairs;
    const prevOpts = Array.isArray(prevQuestion.options) ? prevQuestion.options : [];
    const nextOpts = Array.isArray(nextQuestion.options) ? nextQuestion.options : [];

    nextOpts.forEach((opt, idx) => {
        const before = String(prevOpts[idx]?.text || prevOpts[idx]?.optionText || '').trim();
        const after = String(opt?.text || opt?.optionText || '').trim();
        if (
            before &&
            after &&
            before !== after &&
            before.length >= 2 &&
            before.length <= 80 &&
            !/^Option\s*\(\d\)$/i.test(before) &&
            !/^Option\s*\(\d\)$/i.test(after)
        ) {
            pairs.push({ from: before, to: after });
        }
    });
    return pairs;
};

class McqAiModelService {
    constructor() {
        this.unitDocCounts = new Map(); // unit -> count
        this.unitTokenCounts = new Map(); // unit -> Map<token, count>
        this.unitTotalTokens = new Map(); // unit -> total token count
        this.vocabulary = new Set();
        this.unitSubjects = new Map(); // unit -> subject
        this.syntaxCorrections = new Map(); // raw OCR token/phrase -> verified LaTeX/Sinhala replacement
        this.recentVerifiedSamples = []; // few-shot teacher-verified samples for Multimodal Vision prompting
        this.totalDocs = 0;
        this.dbSamplesCount = 0;
        this.sinhalaSamples = 0;
        this.englishSamples = 0;
        this.diagramSamplesCount = 0;
        this.lastTrainedAt = null;
        this.isTrained = false;
        this.trainFromSamples([]);
    }

    // Train the local Multinomial Naive Bayes classifier + Syntax Correction Memory + Few-Shot Buffer
    trainFromSamples(dbSamples = []) {
        this.unitDocCounts = new Map();
        this.unitTokenCounts = new Map();
        this.unitTotalTokens = new Map();
        this.vocabulary = new Set();
        this.unitSubjects = new Map();
        this.syntaxCorrections = new Map(DEFAULT_SYNTAX_PRIORS);
        this.recentVerifiedSamples = [];
        this.totalDocs = 0;
        this.dbSamplesCount = 0;
        this.sinhalaSamples = 0;
        this.englishSamples = 0;
        this.diagramSamplesCount = 0;

        const ingest = (unit, subject, text, weight = 1) => {
            if (!unit || !text) return;
            const cleanUnit = String(unit).trim();
            const tokens = tokenizeBilingual(text);
            if (tokens.length === 0) return;

            this.unitDocCounts.set(cleanUnit, (this.unitDocCounts.get(cleanUnit) || 0) + weight);
            this.totalDocs += weight;
            if (subject) this.unitSubjects.set(cleanUnit, String(subject).trim());

            let tokenMap = this.unitTokenCounts.get(cleanUnit);
            if (!tokenMap) {
                tokenMap = new Map();
                this.unitTokenCounts.set(cleanUnit, tokenMap);
            }

            let added = 0;
            tokens.forEach((tok) => {
                this.vocabulary.add(tok);
                tokenMap.set(tok, (tokenMap.get(tok) || 0) + weight);
                added += weight;
            });
            this.unitTotalTokens.set(cleanUnit, (this.unitTotalTokens.get(cleanUnit) || 0) + added);
        };

        // 1. Seed with built-in Sri Lankan A/L Sinhala + English syllabus priors
        AL_SYLLABUS_PRIORS.forEach((prior) => {
            ingest(prior.unit, prior.subject, prior.text, 1);
        });

        // 2. Train on verified Teacher's Admin samples (3x weight so teacher corrections steer predictions)
        (dbSamples || []).forEach((sample) => {
            const optionText = Array.isArray(sample.options)
                ? sample.options.map((o) => o?.text || o?.optionText || '').join(' ')
                : '';
            const combined = `${sample.question_text || ''} ${optionText}`.trim();
            if (!combined || !sample.unit) return;
            ingest(sample.unit, sample.subject, combined, 3);
            this.dbSamplesCount += 1;
            const lang = String(sample.language || '').toLowerCase();
            if (lang.includes('sin')) this.sinhalaSamples += 1;
            else this.englishSamples += 1;

            if (sample.diagram_svg) {
                this.diagramSamplesCount += 1;
            }

            // Learn teacher syntax/formula corrections (raw OCR -> verified LaTeX/Sinhala)
            if (Array.isArray(sample.syntax_corrections)) {
                sample.syntax_corrections.forEach((rule) => {
                    if (rule?.from && rule?.to) {
                        this.syntaxCorrections.set(String(rule.from).trim(), String(rule.to).trim());
                    }
                });
            }

            // Keep richest recent teacher-verified samples for few-shot Vision prompting
            if (this.recentVerifiedSamples.length < 12 && sample.question_text && sample.question_text.length >= 15) {
                this.recentVerifiedSamples.push({
                    subject: sample.subject || 'General',
                    language: sample.language || 'sinhala',
                    question_text: sample.question_text,
                    options: Array.isArray(sample.options) ? sample.options.slice(0, 5) : [],
                    unit: sample.unit,
                    has_svg: Boolean(sample.diagram_svg)
                });
            }
        });

        this.lastTrainedAt = new Date().toISOString();
        this.isTrained = true;
        return this.getModelMetrics();
    }

    // Apply learned teacher syntax/math & Sinhala scientific term corrections (safe for already-wrapped LaTeX)
    applyLearnedSyntaxCorrections(text) {
        if (!text || typeof text !== 'string') return text;
        let out = text.trim();
        if (this.syntaxCorrections.has(out)) {
            return this.syntaxCorrections.get(out);
        }
        this.syntaxCorrections.forEach((replacement, pattern) => {
            if (!pattern || pattern.length < 3 || out.includes(replacement)) return;
            // Skip short ASCII unit patterns if the string already contains LaTeX $...$ math
            if (replacement.includes('$') && out.includes('$')) return;
            if (out.includes(pattern)) {
                out = out.split(pattern).join(replacement);
            }
        });
        return out;
    }

    // Load all training samples from PostgreSQL and retrain
    async reloadAndTrainFromDb() {
        try {
            const { McqAiTrainingSample } = require('../models');
            if (!McqAiTrainingSample) return this.getModelMetrics();
            const samples = await McqAiTrainingSample.findAll({
                order: [['created_at', 'DESC']],
                limit: 5000,
                raw: true
            });
            return this.trainFromSamples(samples);
        } catch (err) {
            console.warn('Could not reload MCQ AI training samples from DB (using built-in priors):', err.message);
            return this.getModelMetrics();
        }
    }

    // Predict the Sri Lankan A/L Unit/Topic + confidence score for a question
    predictUnit(questionText, options = [], subjectHint = '') {
        const optionStr = Array.isArray(options)
            ? options.map((o) => o?.text || o?.optionText || '').join(' ')
            : '';
        const tokens = tokenizeBilingual(`${questionText || ''} ${optionStr}`);
        if (tokens.length === 0 || this.totalDocs === 0) {
            return { unit: subjectHint || 'General', confidence: 0.4 };
        }

        const vocabSize = Math.max(1, this.vocabulary.size);
        const subjLower = String(subjectHint || '').toLowerCase();

        const scores = [];
        this.unitDocCounts.forEach((docCount, unit) => {
            const tokenMap = this.unitTokenCounts.get(unit);
            const totalToks = this.unitTotalTokens.get(unit) || 0;
            let logProb = Math.log((docCount + 0.5) / (this.totalDocs + this.unitDocCounts.size * 0.5));

            // Gentle subject-affinity boost when class subject matches unit subject
            const unitSubj = String(this.unitSubjects.get(unit) || '').toLowerCase();
            if (subjLower && unitSubj && (subjLower.includes(unitSubj) || unitSubj.includes(subjLower))) {
                logProb += 1.2;
            }

            let matchHits = 0;
            tokens.forEach((tok) => {
                const count = tokenMap?.get(tok) || 0;
                if (count > 0) matchHits += 1;
                logProb += Math.log((count + 1) / (totalToks + vocabSize));
            });

            scores.push({ unit, logProb, matchHits });
        });

        scores.sort((a, b) => b.logProb - a.logProb);
        const best = scores[0];
        if (!best || best.matchHits === 0) {
            return { unit: subjectHint ? `${subjectHint} — General` : 'General', confidence: 0.45 };
        }

        // Convert top-2 log-prob margin into a calibrated 0.55 - 0.98 confidence score
        const second = scores[1];
        const margin = second ? Math.max(0, best.logProb - second.logProb) : 2.5;
        const confidence = Math.min(0.98, Math.max(0.55, Number((0.55 + (1 - Math.exp(-margin / 3)) * 0.43).toFixed(2))));

        return { unit: best.unit, confidence };
    }

    getModelMetrics() {
        const subjectsSet = new Set();
        this.unitSubjects.forEach((s) => {
            if (s) subjectsSet.add(s);
        });
        const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
        return {
            engine: geminiConfigured ? 'High-Accuracy Vision + LaTeX/SVG Engine' : 'Built-in Sri Lankan A/L Extractor',
            geminiEnabled: geminiConfigured,
            isTrained: this.isTrained,
            priorUnitsCount: AL_SYLLABUS_PRIORS.length,
            teacherTrainingSamples: this.dbSamplesCount,
            sinhalaSamples: this.sinhalaSamples,
            englishSamples: this.englishSamples,
            diagramSamplesCount: this.diagramSamplesCount,
            learnedSyntaxRules: this.syntaxCorrections.size,
            totalUnitsLearned: this.unitDocCounts.size,
            subjectsCovered: Array.from(subjectsSet),
            vocabularySize: this.vocabulary.size,
            lastTrainedAt: this.lastTrainedAt
        };
    }

    // Save & live-verify Vision API key into backend/.env for 99% typed LaTeX + SVG reconstruction
    async configureVisionApiKey(apiKey) {
        const cleanKey = String(apiKey || '').trim();
        if (!cleanKey) {
            throw new Error('API key cannot be empty');
        }

        // Verify key works against Gemini models list endpoint (model-version independent!)
        const checkUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`;
        try {
            await axios.get(checkUrl, { timeout: 15000 });
        } catch (err) {
            const msg = err.response?.data?.error?.message || err.message || 'Invalid API key';
            throw new Error(`Key verification failed: ${msg}`);
        }

        // Persist into backend/.env cleanly
        const envPath = path.join(BACKEND_ROOT, '.env');
        let envContent = '';
        try {
            envContent = await fs.readFile(envPath, 'utf8');
        } catch {
            envContent = '';
        }

        if (/^\s*GEMINI_API_KEY\s*=.*$/m.test(envContent)) {
            envContent = envContent.replace(/^\s*GEMINI_API_KEY\s*=.*$/m, `GEMINI_API_KEY=${cleanKey}`);
        } else {
            envContent = `${envContent.replace(/\s*$/, '')}\nGEMINI_API_KEY=${cleanKey}\n`;
        }
        await fs.writeFile(envPath, envContent, 'utf8');
        process.env.GEMINI_API_KEY = cleanKey;

        return this.getModelMetrics();
    }

    // Export all Teacher-Verified Sri Lankan A/L samples as a Multimodal LoRA Fine-Tuning JSONL dataset
    async exportFineTuningDataset() {
        const { McqAiTrainingSample } = require('../models');
        const rows = McqAiTrainingSample
            ? await McqAiTrainingSample.findAll({ order: [['created_at', 'DESC']], raw: true })
            : [];

        const jsonlLines = rows.map((row) =>
            JSON.stringify({
                id: row.id,
                subject: row.subject,
                language: row.language,
                image: row.question_image_path || null,
                raw_ocr_input: row.raw_ocr_text || null,
                syntax_corrections: row.syntax_corrections || [],
                messages: [
                    {
                        role: 'system',
                        content:
                            'You are a Sri Lankan G.C.E. A/L examination digitization model. Output exact Sinhala/English Unicode text, LaTeX math wrapped in $...$, clean SVG vector diagrams, 5 options, syllabus unit, and answer key.'
                    },
                    {
                        role: 'user',
                        content: `Digitize this ${row.language} ${row.subject} A/L MCQ question accurately.`
                    },
                    {
                        role: 'assistant',
                        content: JSON.stringify({
                            question_text: row.question_text,
                            options: row.options || [],
                            diagram_svg: row.diagram_svg || null,
                            unit: row.unit,
                            correct_answer: row.correct_answer || ''
                        })
                    }
                ]
            })
        );

        return {
            count: jsonlLines.length,
            jsonl: jsonlLines.join('\n')
        };
    }

    // Tier 1: High-Accuracy Multimodal Vision + Few-Shot Teacher Training Digitization
    // Outputs 100% TYPED Sinhala/English Unicode + LaTeX ($...$) math + Reconstructed Inline SVG Diagrams & Truth Tables!
    async extractWithGeminiVision(filePath, { language = 'sinhala', subject = '', answerKeyMap = {}, visualResult = null } = {}) {
        const apiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim();
        if (!apiKey) return null;

        const ext = path.extname(filePath).toLowerCase();
        const mimeType =
            ext === '.pdf'
                ? 'application/pdf'
                : ext === '.png'
                    ? 'image/png'
                    : ext === '.jpg' || ext === '.jpeg'
                        ? 'image/jpeg'
                        : 'application/pdf';

        const fileBuffer = await fs.readFile(filePath);
        if (fileBuffer.length > 18 * 1024 * 1024) {
            console.warn('File exceeds 18MB inline limit for Vision engine; falling back to local extractor');
            return null;
        }

        // Inject built-in Sri Lankan A/L structural archetype gold examples + teacher-verified PostgreSQL samples
        const fewShotExamples = [
            ...BUILTIN_AL_ARCHETYPE_EXAMPLES,
            ...this.recentVerifiedSamples
                .filter((s) => !subject || String(s.subject).toLowerCase().includes(String(subject).toLowerCase()) || s.subject === 'General')
                .slice(0, 4)
        ];

        const fewShotBlock = fewShotExamples.length > 0
            ? `\nVerified Sri Lankan A/L reference training examples (follow these exact patterns for orbital diagrams, tabular options, Sinhala scientific terms, and KaTeX formulas):\n${JSON.stringify(fewShotExamples, null, 2)}\n`
            : '';

        const base64Data = fileBuffer.toString('base64');
        const prompt = `You are a precision Sri Lankan G.C.E. Advanced Level (A/L) competitive examination digitizer fluent in BOTH Sinhala (Unicode NFC) and English, plus Physics, Combined Mathematics, Chemistry, Biology, and ICT notation.

Digitize EVERY Multiple Choice Question (MCQ) from this ${language} ${subject || 'A/L'} examination paper into clean, 100% typed digital content. Skip promotional/cover/ad pages (e.g. AlevelApi QR pages) and page headers/footers.

CRITICAL ACCURACY RULES FOR COMPETITIVE A/L EXAMS (ZERO TOLERANCE FOR FORMULA OR SINHALA ERRORS):
1. EXACT SINHALA & ENGLISH SPELLING (LETTER-BY-LETTER FIDELITY — NEVER DROP QUESTION SENTENCES BELOW A DIAGRAM):
   - Read every Sinhala consonant and vowel sign (කොම්බුව, ඇලපිල්ල, ඉස්පිල්ල, පාපිල්ල, ගැටපිල්ල 'ෘ', රකාරාංශය, යංශය) strictly as printed.
   - CRITICAL: If a question has an intro line ABOVE a diagram/reaction AND a follow-up question sentence BELOW the diagram (e.g. "පහත දැක්වෙන ප්‍රතික්‍රියාව සලකන්න." above the reaction arrow, and "මෙම ප්‍රතික්‍රියාවේ ප්‍රධාන ඵලය වනුයේ කුමක් ද?" below it), you MUST include BOTH sentences in "question_text" with "[[DIAGRAM]]" placed on its own line between them (e.g. "පහත දැක්වෙන ප්‍රතික්‍රියාව සලකන්න.\\n[[DIAGRAM]]\\nමෙම ප්‍රතික්‍රියාවේ ප්‍රධාන ඵලය වනුයේ කුමක් ද?") so the diagram displays in its exact printed position! NEVER omit the sentence below the diagram or let it bleed into option_box!
   - NEVER substitute a different word or chemical name (e.g. read "ඕතෝ-නයිට්‍රොෆීනෝල්" accurately, NOT "ඕනෙ-නයිට්‍රොමීතේන්"; read "දෘඪ-සංවෘත", NOT "දාඪ-සංවෘත"; read "හි", NOT "සහ"; read "කරන ලදි", NOT "කර ලදි").
   - Preserve statement lists like (A), (B), (C) and standalone equations on separate lines using "\\n".
2. EXACT MATH, FRACTIONS, EXPONENTS, SUBSCRIPTS & CHEMICAL EQUATIONS IN LATEX:
   - Wrap EVERY mathematical formula, chemical equation/formula, unit with exponents, fraction, root, or Greek symbol in inline LaTeX "$...$" so KaTeX renders it identically to the exam paper.
   - STACKED FRACTIONS: ALWAYS write stacked fractions using "\\frac{numerator}{denominator}" (e.g. "$\\frac{3^{3/2} K_P^{1/2} P_T^2}{4}$"). NEVER flatten stacked fractions into inline "/" slashes and NEVER omit a denominator!
   - VERIFY EVERY SUPERSCRIPT & SUBSCRIPT ON ALL 5 OPTIONS: A/L MCQ options frequently differ by only ONE exponent (e.g. "$3^{3/2}$" vs "$3^3$" vs "$1$", or "$P_T^2$" having BOTH subscript $T$ and superscript $2$) or ONE denominator ("4" vs "16"). Double-check EVERY base, superscript, subscript, and denominator of options (1), (2), (3), (4), and (5) against the image before emitting JSON!
   - CHEMICAL EQUATIONS & STATES: Use "\\rightleftharpoons" for reversible equilibrium arrows (⇌), "\\rightarrow" for reaction arrows (→), and "\\text{...}" for chemical species/states (e.g. "$\\text{A}_2(\\text{g}) + 3\\text{B}_2(\\text{g}) \\rightleftharpoons 2\\text{AB}_3(\\text{g})$", "$\\text{KI(aq)}$", "$\\text{I}_2$", "$\\text{HCl/Ar}$", "$\\text{ClF}$").
   - UNITS & PHYSICS EXAMPLES: "$\\text{kg m}^2\\text{ s}^{-2}$", "$\\text{C V s}^{-1}$", "$\\frac{T}{\\sqrt{2}}$", "$\\frac{q}{4\\pi k \\varepsilon_0 r^2}$", "$1.0 \\times 10^{11}\\text{ N m}^{-2}$", "$I = \\frac{1}{2}MR^2$".
   - Always double-escape ALL LaTeX backslashes inside JSON strings (e.g. "$\\\\frac{3^{3/2} K_P^{1/2} P_T^2}{4}$", "$\\\\rightleftharpoons$", "$\\\\text{A}_2(\\\\text{g})$").
3. FIVE OPTIONS (NO DUPLICATION + TABULAR COLUMN HEADERS):
   - Sri Lankan A/L MCQs have 5 options numbered "1", "2", "3", "4", "5".
   - Put the 5 options ONLY in the "options" array — NEVER repeat "(1) ... (2) ... (3) ... (4) ... (5) ..." inside "question_text"! (Keep "(a)-(d)" / "(A)-(D)" statement lists in "question_text", NOT "(1)-(5)" answer choices.)
   - TABULAR OPTION COLUMNS (CRITICAL — NEVER DROP ANSWER COLUMN HEADERS!):
     If options (1)-(5) are printed in aligned columns under column titles/topics (e.g., Q25: ["සම්පූර්ණ කෝෂ ප්‍රතික්‍රියාව", "$E^\\circ/\\text{V}$", "සම්පූර්ණ ප්‍රතික්‍රියාවේදී මාරුවන ඉලෙක්ට්‍රෝන සංඛ්‍යාව"] or Q14: ["අනුමාපනය", "අන්ත ලක්ෂ්‍යයේදී අනුමාපකයේ පරිමාව ($\\text{cm}^3$)", "අන්ත ලක්ෂ්‍යයේදී pH", "සුදුසු දර්ශකය"]):
     * Return those exact column titles in "option_headers": ["Header 1", "Header 2", ...] (in exact left-to-right order).
     * Separate each option's columns using " | " in option "text" (e.g., "$3\\text{Br}_2(\\text{l}) + 3\\text{H}_2\\text{O}(\\text{l}) \\rightleftharpoons 5\\text{Br}^-(\\text{aq}) + \\text{BrO}_3^-(\\text{aq}) + 6\\text{H}^+(\\text{aq})$ | $-0.460$ | $5$") matching the exact column count of "option_headers"!
     * Do NOT duplicate the 5 options table inside "question_text" when you put them in "option_headers" + "options".
     * For normal non-tabular options, set "option_headers": null.
4. EXACT 100% FAITHFUL VECTORIZED DIAGRAMS, GRAPHS, CIRCUITS & CHEMICAL STRUCTURES (CRITICAL FOR COMPETITIVE A/L EXAMS):
   - NEVER guess or approximate curve coordinates by hand! Return tight normalized bounding boxes (integers 0..1000 relative to the attached page image) so our precision 300-DPI geometric vectorizer converts the EXACT printed figure into pure digital vector SVG with 0.1mm accuracy!
   - STEM DIAGRAMS ("diagram_box"):
     If a question has a diagram, graph, titration curve (include its curve + axes + tick numbers + axis titles; legend may stay in text or inside the box), phase diagram, circuit, pulley, lens, or 2D branched/ring organic structure (e.g. IUPAC naming structure):
     set "has_diagram": true AND return "diagram_box": [ymin, xmin, ymax, xmax] tightly framing ONLY the drawn figure + its axis labels (EXCLUDE surrounding Sinhala/English question sentences and option tables!).
   - ATOMIC ORBITAL DIAGRAMS (1s, 2s, 2p, 3s, 3p, 3d CIRCLES OR BOXES WITH ↑ / ↓ / ↑↓ ARROWS — NEVER USE diagram_box OR options_strip_box!):
     If options (1)-(5) show atomic orbital circles or square boxes under subshell column headers like "2s" and "2p" (e.g., Aufbau principle / Hund's rule / Pauli exclusion questions):
     * Set "has_diagram": false, "diagram_box": null, "options_strip_box": null, and every option's "option_box": null!
     * Put the subshell labels in "option_headers" (e.g., ["$2s$", "$2p$"] or ["$1s$", "$2s$", "$2p$"]).
     * Encode EVERY orbital circle using exact inline tokens: [[ORBITAL:ud]] (↑↓), [[ORBITAL:u]] (↑), [[ORBITAL:d]] (↓), [[ORBITAL:uu]] (↑↑), [[ORBITAL:dd]] (↓↓), [[ORBITAL:e]] (empty circle) — or [[OBOX:ud]] / [[OBOX:u]] / [[OBOX:d]] / [[OBOX:uu]] / [[OBOX:e]] for square boxes!
     * Separate subshell columns with " | " matching "option_headers" (e.g., "[[ORBITAL:ud]] | [[ORBITAL:ud]][[ORBITAL:u]][[ORBITAL:e]]").
     * Double-check EVERY single arrow (↑ vs ↑↓ vs empty) in EVERY circle of ALL 5 options!
   - 5-IN-A-ROW HORIZONTAL GRAPH OPTIONS ("options_strip_box"):
     ONLY when the 5 options (1)-(5) are 5 graphs/curves/field-diagrams arranged SIDE-BY-SIDE IN ONE HORIZONTAL ROW left-to-right (e.g. 5 concentration-time graphs across the page):
     return ONE tight bounding box "options_strip_box": [ymin, xmin, ymax, xmax] covering ALL 5 graphs across that horizontal row, and set each option's "text": "" and "option_box": null.
     CRITICAL: NEVER set "options_strip_box" when options (1)-(5) are stacked VERTICALLY top-to-bottom! For vertically stacked visual options, use 5 separate "option_box" values (or "option_headers" + orbital tokens for orbital diagrams)!
   - ACYCLIC / VERTICALLY-BRANCHED CHEMICAL FORMULAS (NO RINGS -> PURE KATEX, NOT option_box!):
     If the 5 options are linear or vertically-branched organic formulas WITHOUT benzene/cyclic rings (e.g. CH3-CH(COOH)-CH3, CH3-CO-CH(OH)-CH3, HOCH2-C(CH2OH)=CH2):
     set "options_strip_box": null AND "option_box": null, and type each option cleanly as crisp KaTeX LaTeX using \\overset{\\textstyle\\text{...}}{\\overset{\\textstyle\\vert}{\\text{...}}} (single upward bond), \\overset{\\textstyle\\text{O}}{\\overset{\\textstyle\\Vert}{\\text{C}}} (double =O bond), and \\underset{\\textstyle\\text{...}}{\\underset{\\textstyle\\vert}{\\text{...}}} (downward bond), placing Sinhala words like "සහ" outside $...$ (e.g. "$\\text{CH}_3\\overset{\\textstyle\\text{COOH}}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_3$ සහ $\\text{CH}_3\\overset{\\textstyle\\text{OH}}{\\overset{\\textstyle\\vert}{\\text{CH}}}\\text{CH}_2\\text{CHO}$"). This guarantees razor-sharp digital subscripts (₂, ₃)!
   - INDIVIDUAL CYCLIC-RING / DIAGRAM / REACTION-SCHEME OPTIONS ("option_box"):
     ONLY when the 5 options (1)-(5) contain true 2D cyclic rings (benzene/cyclohexane/heterocycles), skeletal/wedge-dash 3D structures, circuits, or multi-step reaction arrows with reagents above/below arrows:
     set "options_strip_box": null, and for EACH option 1..5 set "text": "" and return its tight "option_box": [ymin, xmin, ymax, xmax] starting STRICTLY BELOW any Sinhala/English question sentence and framing ONLY that option's chemical structure/diagram (do NOT include the question sentence above or the printed "(1)".."(5)" label on the left!).
   - TABLES (Truth Tables, Data Tables, Statement I / Statement II Tables):
     For logic gate truth tables, data tables (protons/neutrons/electrons), or Sri Lankan A/L Statement I / Statement II 2-column questions (Q41–Q50), put a clean Markdown pipe table directly inside "question_text" or option "text" with the separator ALWAYS on its own newline (e.g., "| පළමු ප්‍රකාශය | දෙවන ප්‍රකාශය |\\n|---|---|\\n| ... | ... |" — NEVER put |---|---| on the same line as the header!) and set "diagram_box": null, "options_strip_box": null, "option_box": null.
   - For normal text/formula/fraction options, set "option_box": null.
5. SYLLABUS UNIT: Predict the official Sri Lankan A/L syllabus unit name in "${language === 'sinhala' ? 'English (සිංහල)' : 'English'}" format.
6. ANSWER KEY: If an answer key appears in the PDF, set "correct_answer" to "1".."5"; otherwise "".
${fewShotBlock}
Return ONLY valid JSON matching this exact schema:
{
  "questions": [
    {
      "question_number": 1,
      "page_in_chunk": 1,
      "question_text": "...",
      "diagram_box": null,
      "options_strip_box": null,
      "options": [
        {"option_number": "1", "text": "...", "option_box": null},
        {"option_number": "2", "text": "...", "option_box": null},
        {"option_number": "3", "text": "...", "option_box": null},
        {"option_number": "4", "text": "...", "option_box": null},
        {"option_number": "5", "text": "...", "option_box": null}
      ],
      "unit": "...",
      "correct_answer": "",
      "has_diagram": false
    }
  ]
}`;

        // Structured output schema guarantees 100% valid JSON grammar (typed text + LaTeX + exact diagram boxes for 300-DPI vectorization)
        const mcqResponseSchema = {
            type: 'OBJECT',
            properties: {
                questions: {
                    type: 'ARRAY',
                    items: {
                        type: 'OBJECT',
                        properties: {
                            question_number: { type: 'INTEGER' },
                            page_in_chunk: { type: 'INTEGER' },
                            question_text: { type: 'STRING' },
                            option_headers: {
                                type: 'ARRAY',
                                nullable: true,
                                items: { type: 'STRING' }
                            },
                            diagram_box: {
                                type: 'ARRAY',
                                nullable: true,
                                items: { type: 'INTEGER' }
                            },
                            options_strip_box: {
                                type: 'ARRAY',
                                nullable: true,
                                items: { type: 'INTEGER' }
                            },
                            options: {
                                type: 'ARRAY',
                                items: {
                                    type: 'OBJECT',
                                    properties: {
                                        option_number: { type: 'STRING' },
                                        text: { type: 'STRING' },
                                        option_box: {
                                            type: 'ARRAY',
                                            nullable: true,
                                            items: { type: 'INTEGER' }
                                        }
                                    },
                                    required: ['option_number', 'text']
                                }
                            },
                            unit: { type: 'STRING' },
                            correct_answer: { type: 'STRING' },
                            has_diagram: { type: 'BOOLEAN' }
                        },
                        required: ['question_number', 'question_text', 'options']
                    }
                }
            },
            required: ['questions']
        };

        // Helper: call Vision API with structured JSON schema + resilient model fallback + rate-limit-aware backoff
        const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
        const exhaustedModels = new Set();
        const callVisionModel = async (mediaParts, chunkPrompt) => {
            const partsPayload = Array.isArray(mediaParts)
                ? [{ text: chunkPrompt }, ...mediaParts]
                : [{ text: chunkPrompt }, mediaParts];

            let lastErr = null;
            for (const modelName of VISION_MODEL_CANDIDATES) {
                if (exhaustedModels.has(modelName)) continue;
                const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
                for (let attempt = 0; attempt < 3; attempt += 1) {
                    try {
                        const genConfig = {
                            temperature: 0,
                            maxOutputTokens: 32768,
                            responseMimeType: 'application/json',
                            responseSchema: mcqResponseSchema
                        };
                        if (attempt === 0) {
                            genConfig.mediaResolution = 'MEDIA_RESOLUTION_HIGH';
                        }
                        const response = await axios.post(
                            endpoint,
                            {
                                contents: [{ parts: partsPayload }],
                                generationConfig: genConfig
                            },
                            { timeout: 110000 }
                        );
                        const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (!rawText) break;
                        const parsed = safeParseLatexJson(rawText);
                        if (Array.isArray(parsed?.questions)) {
                            return { modelName, questions: parsed.questions };
                        }
                        break;
                    } catch (err) {
                        const status = err.response?.status;
                        lastErr = err;
                        if (status === 401 || status === 403) {
                            throw err; // Invalid key — stop immediately
                        }
                        if (status === 400 && attempt === 0) {
                            // Retry same model without mediaResolution if model rejects that field
                            continue;
                        }
                        if ((status === 503 || status === 429) && attempt < 2) {
                            const errMsg = String(err.response?.data?.error?.message || '');
                            // If daily quota or limit: 0 is exhausted for this model, remember & skip immediately
                            if (status === 429 && /per\s*day|daily|limit:\s*0/i.test(errMsg)) {
                                exhaustedModels.add(modelName);
                                console.warn(`Vision model ${modelName} daily quota exhausted, trying next...`);
                                break;
                            }
                            const waitMs = status === 429 ? (attempt === 0 ? 8000 : 16000) : 2500;
                            await sleepMs(waitMs);
                            continue;
                        }
                        console.warn(`Vision model ${modelName} attempt failed (${status || err.message}), trying next...`);
                        break;
                    }
                }
            }
            if (lastErr) throw lastErr;
            return null;
        };

        // Keep rendered clean 250-DPI page buffers in memory briefly so Pass 2 can trace any missing/stub diagram SVG!
        let combinedRawQuestions = [];
        const cleanPageBuffers = new Map(); // pageNum (1-based) -> { base64, mimeType }
        if (ext === '.pdf') {
            const tmpChunkDir = path.join(UPLOADS_ROOT, 'mcq-crops', `_pages_${Date.now()}`);
            let renderedPages = null;
            try {
                const renderOut = await new Promise((resolve, reject) => {
                    execFile('python', [CLEAN_PAGE_RENDER_SCRIPT, filePath, tmpChunkDir, '250'], { timeout: 45000 }, (err, out, stderr) => {
                        if (err) reject(new Error(stderr || err.message));
                        else resolve(out);
                    });
                });
                const jsonLine = String(renderOut || '').trim().split(/\r?\n/).reverse().find((l) => l.trim().startsWith('{'));
                renderedPages = jsonLine ? JSON.parse(jsonLine) : null;
            } catch (renderErr) {
                console.warn('High-DPI watermark-cleaned page rendering skipped, falling back to PDF chunks:', renderErr.message);
            }

            if (renderedPages?.success && Array.isArray(renderedPages.pages) && renderedPages.pages.length > 0) {
                try {
                    const pages = renderedPages.pages;
                    for (const pg of pages) {
                        const pgBuf = await fs.readFile(pg.path);
                        cleanPageBuffers.set(pg.page, { base64: pgBuf.toString('base64'), mimeType: 'image/png' });
                    }
                    const pagesPerCall = pages.length <= 6 ? 2 : 3;
                    const pageGroups = [];
                    for (let i = 0; i < pages.length; i += pagesPerCall) {
                        pageGroups.push(pages.slice(i, i + pagesPerCall));
                    }

                    const concurrency = 2;
                    for (let i = 0; i < pageGroups.length; i += concurrency) {
                        const batch = pageGroups.slice(i, i + concurrency);
                        const batchResults = await Promise.all(
                            batch.map(async (group) => {
                                try {
                                    const groupMediaParts = [];
                                    for (let gi = 0; gi < group.length; gi += 1) {
                                        const pg = group[gi];
                                        const cached = cleanPageBuffers.get(pg.page);
                                        groupMediaParts.push({
                                            text: `--- PAGE ${pg.page} of ${renderedPages.total_pages} (set "page_in_chunk": ${gi + 1} for all questions on this image) ---`
                                        });
                                        groupMediaParts.push({
                                            inline_data: {
                                                mime_type: cached.mimeType,
                                                data: cached.base64
                                            }
                                        });
                                    }
                                    const pageNumsList = group.map((g) => g.page).join(', ');
                                    const pageNote = `\nNote: Attached are ${group.length} watermark-cleaned ${renderedPages.dpi}-DPI exam page image(s): Page(s) ${pageNumsList} of ${renderedPages.total_pages}. Set "page_in_chunk" to 1..${group.length} matching the image where each question appears, and preserve each question's EXACT printed question_number (e.g. 1..50). Digitize EVERY numbered question across ALL ${group.length} attached page image(s) without skipping any!\n`;
                                    const res = await callVisionModel(groupMediaParts, prompt + pageNote);
                                    console.log(`Vision extracted Pages [${pageNumsList}]/${renderedPages.total_pages}: ${(res?.questions || []).length} Qs via ${res?.modelName || 'vision'}`);
                                    return (res?.questions || []).map((q) => {
                                        const picIdx = Math.min(group.length - 1, Math.max(0, (Number(q.page_in_chunk) || 1) - 1));
                                        return {
                                            ...q,
                                            _pageHint: group[picIdx]?.page || group[0].page
                                        };
                                    });
                                } catch (groupErr) {
                                    console.warn(`Vision clean pages [${group.map((g) => g.page).join(',')}] failed:`, groupErr.message);
                                    return [];
                                }
                            })
                        );
                        batchResults.forEach((arr) => combinedRawQuestions.push(...arr));
                        // Brief polite pause between batches to avoid Free Tier RPM spikes
                        if (i + concurrency < pageGroups.length) {
                            await sleepMs(1500);
                        }
                    }
                } finally {
                    await fs.rm(tmpChunkDir, { recursive: true, force: true }).catch(() => {});
                }
            } else {
                // Fallback: 2-page raw PDF chunking
                let chunkInfo = null;
                try {
                    const splitOut = await new Promise((resolve, reject) => {
                        execFile('python', [PDF_CHUNK_SCRIPT, filePath, tmpChunkDir, '2'], { timeout: 20000 }, (err, out, stderr) => {
                            if (err) reject(new Error(stderr || err.message));
                            else resolve(out);
                        });
                    });
                    const jsonLine = String(splitOut || '').trim().split(/\r?\n/).reverse().find((l) => l.trim().startsWith('{'));
                    chunkInfo = jsonLine ? JSON.parse(jsonLine) : null;
                } catch (splitErr) {
                    console.warn('PDF chunking skipped, sending full PDF:', splitErr.message);
                }

                if (chunkInfo?.success && Array.isArray(chunkInfo.chunks) && chunkInfo.chunks.length > 1) {
                    try {
                        const chunks = chunkInfo.chunks;
                        const concurrency = 2;
                        for (let i = 0; i < chunks.length; i += concurrency) {
                            const batch = chunks.slice(i, i + concurrency);
                            const batchResults = await Promise.all(
                                batch.map(async (ch) => {
                                    try {
                                        const buf = await fs.readFile(ch.path);
                                        const chunkNote = `\nNote: These are pages ${ch.from_page} to ${ch.to_page} of the paper (page_in_chunk 1 = page ${ch.from_page}, page_in_chunk 2 = page ${ch.to_page}). Keep each question's EXACT printed question_number (e.g. 1..50). If a page is only an advertisement/QR promo page with no numbered MCQs, return {"questions": []}.\n`;
                                        const res = await callVisionModel({ inline_data: { mime_type: 'application/pdf', data: buf.toString('base64') } }, prompt + chunkNote);
                                        return (res?.questions || []).map((q) => {
                                            const offset = Number(q.page_in_chunk) === 2 && ch.to_page > ch.from_page ? 1 : 0;
                                            return { ...q, _pageHint: ch.from_page + offset };
                                        });
                                    } catch (chunkErr) {
                                        console.warn(`Vision chunk pages ${ch.from_page}-${ch.to_page} failed:`, chunkErr.message);
                                        return [];
                                    }
                                })
                            );
                            batchResults.forEach((arr) => combinedRawQuestions.push(...arr));
                        }
                    } finally {
                        await fs.rm(tmpChunkDir, { recursive: true, force: true }).catch(() => {});
                    }
                } else {
                    await fs.rm(tmpChunkDir, { recursive: true, force: true }).catch(() => {});
                    const res = await callVisionModel({ inline_data: { mime_type: mimeType, data: base64Data } }, prompt);
                    combinedRawQuestions = res?.questions || [];
                }
            }
        } else {
            const res = await callVisionModel({ inline_data: { mime_type: mimeType, data: base64Data } }, prompt);
            combinedRawQuestions = res?.questions || [];
        }

        if (combinedRawQuestions.length === 0) return null;

        // Deduplicate by question_number & sort ascending
        const seenNums = new Set();
        const deduped = [];
        combinedRawQuestions
            .sort((a, b) => (Number(a.question_number) || 0) - (Number(b.question_number) || 0))
            .forEach((q, idx) => {
                const qNum = Number(q.question_number) || idx + 1;
                if (seenNums.has(qNum)) return;
                seenNums.add(qNum);
                deduped.push({ ...q, question_number: qNum });
            });

        // PASS 2: Precision 300-DPI Geometric Vectorization -> 100.0% Exact Pure Digital Vector <svg>!
        // Converts every detected diagram, titration curve, phase diagram, organic structure, and 5-graph row
        // directly from watermark-cleaned 300-DPI PDF geometry into razor-sharp pure vector <svg> paths
        // (100% exact starting points, inflection points, dashed lines, ticks, and zero off-by-one graph shifts!).
        const vectorizedByQ = new Map();
        if (ext === '.pdf') {
            const vecItems = [];
            deduped.forEach((q) => {
                const qNum = Number(q.question_number);
                const pageNum = Number(q._pageHint) || Number(q.page_in_chunk) || 1;
                const dBox = Array.isArray(q.diagram_box) && q.diagram_box.length === 4 ? q.diagram_box : null;
                const stripBox = Array.isArray(q.options_strip_box) && q.options_strip_box.length === 4 ? q.options_strip_box : null;
                const optBoxes = {};
                if (Array.isArray(q.options)) {
                    q.options.forEach((opt, oi) => {
                        const optNum = normalizeOptionNumber(opt.option_number || oi + 1);
                        if (Array.isArray(opt.option_box) && opt.option_box.length === 4) {
                            optBoxes[optNum] = opt.option_box;
                        }
                    });
                }
                if (dBox || stripBox || Object.keys(optBoxes).length > 0) {
                    vecItems.push({
                        question_number: qNum,
                        page: pageNum,
                        diagram_box: dBox,
                        options_strip_box: stripBox,
                        option_boxes: optBoxes
                    });
                }
            });

            if (vecItems.length > 0) {
                const vecDir = path.join(UPLOADS_ROOT, 'mcq-crops');
                await fs.mkdir(vecDir, { recursive: true });
                const manifestPath = path.join(vecDir, `_vec_manifest_${Date.now()}.json`);
                try {
                    await fs.writeFile(manifestPath, JSON.stringify({ items: vecItems }), 'utf8');
                    const vecOut = await new Promise((resolve, reject) => {
                        execFile(
                            'python',
                            [VECTORIZE_DIAGRAM_SCRIPT, path.resolve(filePath), manifestPath],
                            { timeout: 60000, maxBuffer: 50 * 1024 * 1024 },
                            (err, out, stderr) => {
                                if (err) reject(new Error(stderr || err.message));
                                else resolve(out);
                            }
                        );
                    });
                    const jsonLine = String(vecOut || '').trim().split(/\r?\n/).reverse().find((l) => l.trim().startsWith('{'));
                    const parsedVec = jsonLine ? JSON.parse(jsonLine) : null;
                    if (parsedVec?.success && Array.isArray(parsedVec.results)) {
                        parsedVec.results.forEach((r) => vectorizedByQ.set(Number(r.question_number), r));
                        console.log(`300-DPI Geometric Vectorizer traced ${parsedVec.results.length} diagram question(s) into exact vector SVGs`);
                    }
                } catch (vecErr) {
                    console.warn('300-DPI geometric SVG vectorization warning:', vecErr.message);
                } finally {
                    await fs.unlink(manifestPath).catch(() => {});
                }
            }
        }

        // Pure 100% Digital Output: Typed Sinhala/English + LaTeX + Exact 300-DPI Vectorized <svg> Diagrams & Graphs!
        return deduped.map((q, idx) => {
            const qNum = Number(q.question_number) || idx + 1;
            const vec = vectorizedByQ.get(qNum);
            const options = Array.isArray(q.options)
                ? q.options.map((opt, oi) => {
                      const optNum = normalizeOptionNumber(opt.option_number || oi + 1);
                      const cleanOptSvg = sanitizeSvg(vec?.option_svgs?.[optNum] || opt.option_svg || null);
                      return {
                          option_number: optNum,
                          text: cleanOptSvg ? '' : this.applyLearnedSyntaxCorrections(String(opt.text || opt.optionText || '').normalize('NFC').trim()),
                          option_svg: cleanOptSvg,
                          option_image: null
                      };
                  })
                : [];
            const predicted = this.predictUnit(q.question_text, options, subject);
            const fromKey = answerKeyMap[qNum] || normalizeAnswerKeyValue(q.correct_answer || '');
            const cleanDiagramSvg = sanitizeSvg(vec?.diagram_svg || q.diagram_svg || null);
            const hasGraphOptions = options.some((o) => Boolean(o.option_svg));
            const cleanStemText = this.applyLearnedSyntaxCorrections(
                stripDuplicateOptionsFromStem(
                    String(q.question_text || '').normalize('NFC').trim(),
                    options,
                    Boolean(cleanDiagramSvg)
                )
            );
            const cleanOptionHeaders = Array.isArray(q.option_headers) && q.option_headers.length >= 2
                ? q.option_headers.map((h) => String(h || '').normalize('NFC').trim()).filter(Boolean)
                : null;
            return {
                question_number: qNum,
                question_text: cleanStemText,
                option_headers: cleanOptionHeaders && cleanOptionHeaders.length >= 2 ? cleanOptionHeaders : null,
                diagram_image: null,
                diagram_svg: cleanDiagramSvg,
                stem_image: null,
                page: q._pageHint || null,
                options: options.length >= 2 ? options : this.buildDefaultOptions(5),
                options_in_diagram: false,
                has_graph_options: hasGraphOptions,
                digitized_mode: 'typed_latex_svg',
                unit: (q.unit && String(q.unit).trim()) || predicted.unit,
                correct_answer: ['1', '2', '3', '4', '5'].includes(fromKey) ? fromKey : '',
                ai_confidence: 0.98,
                has_diagram: Boolean(q.has_diagram || cleanDiagramSvg || hasGraphOptions),
                language,
                question_type: 'MCQ',
                source: 'vision_typed_latex_svg'
            };
        });
    }

    // Dedicated single-figure Image-to-SVG Vector Tracer from an in-memory base64 page/figure image
    async redrawDiagramFromBuffer(base64Data, mimeType = 'image/png', { questionNumber = null, questionText = '', subject = 'Science', exhaustedModels = new Set() } = {}) {
        const apiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim();
        if (!apiKey) {
            throw new Error('Vision API key is required for automatic vector redraw.');
        }

        const qFocus = questionNumber
            ? `Locate ONLY Question ${questionNumber}'s scientific diagram, graph, titration curve, phase diagram, circuit, or 2D chemical molecular structure in the attached exam page image and trace it faithfully into a crisp, complete publication-grade vector SVG.`
            : `Look carefully at the attached exam diagram image and trace ONLY the scientific diagram faithfully into a crisp, complete publication-grade vector SVG.`;

        const prompt = `You are a precision scientific technical illustrator for Sri Lankan G.C.E. A/L ${subject} examination papers.
${qFocus}

Context question (for verifying labels only — DO NOT draw the Sinhala question paragraph or option table inside the SVG):
"${String(questionText || '').slice(0, 450)}"

STRICT PUBLICATION-GRADE VECTOR SVG RULES:
1. Draw EVERY SINGLE VISUAL DETAIL accurately using real SVG primitives (<line>, <path>, <polyline>, <polygon>, <circle>, <text>):
   - For graphs/titration curves/phase diagrams: draw crisp X and Y axes with arrowheads, EVERY tick mark and numeric label (e.g. 0, 2, 4, 6, 8, 10, 12 on pH axis; 5, 10, 15, 20, 25, 30, 35, 40 on volume axis), axis titles (e.g. "pH", "අනුමාපකයේ පරිමාව / cm³"), EVERY dashed reference line (stroke-dasharray="5,4"), AND the exact curve shape with accurate inflection/drop coordinates!
   - For 2D chemical molecular/organic structures: draw explicit SVG bond <line> segments (single, double = two parallel lines, triple = three parallel lines, vertical substituent bonds) with crisp atom labels ("CH₃", "C", "H", "Cl", "CHO", "OH") positioned cleanly at bond endpoints!
   - For physics circuits/pulleys/shells: draw exact shaded regions (fill="#d1d5db"), dashed orbits (stroke-dasharray="5,4"), arrowheads, resistors/capacitors/lenses, and labels.
2. NEVER output a placeholder box with just a label! NEVER use LaTeX syntax ("$...$", "\\text{...}", "\\equiv") inside SVG <text> — use Unicode subscripts/superscripts ("CH₃", "cm³", "H₂O", "≡") or <tspan>.
3. Use a clean white background <rect width="100%" height="100%" fill="#ffffff"/> and generous proportional viewBox (e.g. viewBox="0 0 460 280") with font-family="Noto Sans Sinhala, Arial, sans-serif" so zero labels clip or overlap.
4. Output ONLY raw <svg xmlns="http://www.w3.org/2000/svg" ...>...</svg> markup (no markdown fences, no explanation).`;

        let lastErr = null;
        for (const modelName of VISION_MODEL_CANDIDATES) {
            if (exhaustedModels.has(modelName)) continue;
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
            try {
                const response = await axios.post(
                    endpoint,
                    {
                        contents: [
                            {
                                parts: [
                                    { text: prompt },
                                    { inline_data: { mime_type: mimeType, data: base64Data } }
                                ]
                            }
                        ],
                        generationConfig: {
                            temperature: 0,
                            maxOutputTokens: 8192,
                            mediaResolution: 'MEDIA_RESOLUTION_HIGH'
                        }
                    },
                    { timeout: 65000 }
                );
                const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const cleanSvg = sanitizeSvg(rawText);
                if (isDetailedValidSvg(cleanSvg)) return cleanSvg;
            } catch (err) {
                lastErr = err;
                const status = err.response?.status;
                if (status === 401 || status === 403) throw err;
                const errMsg = String(err.response?.data?.error?.message || '');
                if (status === 429 && /per\s*day|daily|limit:\s*0/i.test(errMsg)) {
                    exhaustedModels.add(modelName);
                }
                console.warn(`Vector redraw model ${modelName} failed (${status || err.message}), trying next...`);
            }
        }
        throw new Error(lastErr?.message || 'Could not redraw vector diagram right now. Please try again.');
    }

    // Dedicated single-figure Image-to-SVG Vector Tracer from a disk file path
    async redrawDiagramAsSvg(imageDiskPath, { questionNumber = null, questionText = '', subject = 'Physics' } = {}) {
        const buf = await fs.readFile(imageDiskPath);
        const ext = path.extname(imageDiskPath).toLowerCase();
        const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
        return this.redrawDiagramFromBuffer(buf.toString('base64'), mimeType, { questionNumber, questionText, subject });
    }

    buildDefaultOptions(count = 5) {
        return Array.from({ length: count }, (_, i) => ({
            option_number: String(i + 1),
            text: `Option (${i + 1})`
        }));
    }

    // Clean Sinhala + English PDF/OCR text
    normalizePaperText(rawText) {
        return String(rawText || '')
            .normalize('NFC')
            .replace(/\r\n/g, '\n')
            .replace(/\r/g, '\n')
            .replace(/[\u200B-\u200D\uFEFF]/g, '')
            .replace(/[‘’]/g, "'")
            .replace(/[“”]/g, '"');
    }

    // Parse Sri Lankan A/L Sinhala & English MCQs from extracted text (supports 4 & 5 options, inline & multi-line)
    parseMcqTextLocal(rawText, { language = 'sinhala', subject = '', answerKeyMap = {} } = {}) {
        const text = this.normalizePaperText(rawText);
        if (!text.trim()) return [];

        // Detect an embedded Answer Key section at the bottom of the paper if present
        const embeddedKeyMatch = text.match(/(?:answer\s*key|marking\s*scheme|පිළිතුරු|නිවැරදි\s*පිළිතුරු)[\s:]*([\s\S]{5,})$/i);
        const embeddedKeyMap = embeddedKeyMatch ? parseAnswerKey(embeddedKeyMatch[1]) : {};
        const mergedKeyMap = { ...embeddedKeyMap, ...answerKeyMap };

        const bodyText = embeddedKeyMatch ? text.slice(0, embeddedKeyMatch.index) : text;
        const lines = bodyText
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);

        const questions = [];
        let current = null;
        let currentMeta = { unit: '', answer: '' };

        const flushCurrent = () => {
            if (!current) return;
            const qNum = current.question_number;
            const predicted = this.predictUnit(current.question_text, current.options, subject);
            const resolvedAns = mergedKeyMap[qNum] || normalizeOptionNumber(current.correct_answer || '');
            const resolvedUnit = current.unit || predicted.unit;

            questions.push({
                question_number: qNum,
                question_text: current.question_text.trim(),
                options: current.options.length >= 2 ? current.options : this.buildDefaultOptions(5),
                unit: resolvedUnit,
                correct_answer: ['1', '2', '3', '4', '5'].includes(resolvedAns) ? resolvedAns : '',
                ai_confidence: current.unit ? 0.95 : predicted.confidence,
                has_diagram: /රූපය|ප්‍රස්තාරය|figure|diagram|graph|circuit|shown\s+below|පහත\s+දැක්වෙන/i.test(current.question_text),
                language,
                question_type: 'MCQ',
                source: 'local_ai'
            });
        };

        // Helper to split inline options on a single line: e.g. "(1) 2m   (2) 4m   (3) 6m   (4) 8m   (5) 10m"
        const extractInlineOptions = (line) => {
            const regex = /(?:^|\s)\(([1-5A-Ea-eඅආඇඈඉ])\)\s*([^\n]+?)(?=(?:\s+\([1-5A-Ea-eඅආඇඈඉ]\)\s)|$)/g;
            const found = [];
            let m;
            while ((m = regex.exec(line)) !== null) {
                found.push({
                    option_number: normalizeOptionNumber(m[1]),
                    text: m[2].trim()
                });
            }
            return found;
        };

        for (let i = 0; i < lines.length; i += 1) {
            const line = lines[i];

            // Legacy bracket metadata support: [UnitName, Answer, Points] or [UnitName, Answer]
            const bracketMeta = line.match(/^\[\s*([^,\]]+)\s*,\s*([1-5A-Ea-e])(?:\s*,\s*(\d+))?\s*\]$/);
            if (bracketMeta) {
                currentMeta = {
                    unit: bracketMeta[1].trim(),
                    answer: normalizeOptionNumber(bracketMeta[2])
                };
                continue;
            }

            // Inline answer tag like "Answer: (3)" or "පිළිතුර: 3"
            const inlineAns = line.match(/^(?:ans(?:wer)?|correct\s*answer|පිළිතුර)\s*[:=-]\s*\(?([1-5A-Ea-eඅආඇඈඉ])\)?/i);
            if (inlineAns && current) {
                current.correct_answer = normalizeOptionNumber(inlineAns[1]);
                continue;
            }

            // Check if line contains multiple inline options like "(1) ... (2) ... (3) ..."
            const inlineOpts = extractInlineOptions(line);
            if (current && inlineOpts.length >= 2) {
                inlineOpts.forEach((opt) => {
                    if (!current.options.some((existing) => existing.option_number === opt.option_number)) {
                        current.options.push(opt);
                    }
                });
                continue;
            }

            // Single option line: "(1) text", "(A) text", "(අ) text", "1) text" (only inside an active question!)
            const singleOpt =
                line.match(/^\(([1-5A-Ea-eඅආඇඈඉ])\)\s*(.+)$/) ||
                (current && line.match(/^([A-Ea-eඅආඇඈඉ])[.)]\s*(.+)$/)) ||
                (current && current.options.length > 0 && line.match(/^([1-5])\)\s*(.+)$/));

            if (singleOpt && current) {
                const optNum = normalizeOptionNumber(singleOpt[1]);
                if (['1', '2', '3', '4', '5'].includes(optNum)) {
                    const existingIdx = current.options.findIndex((o) => o.option_number === optNum);
                    if (existingIdx === -1) {
                        current.options.push({ option_number: optNum, text: singleOpt[2].trim() });
                    } else {
                        current.options[existingIdx].text += ` ${singleOpt[2].trim()}`;
                    }
                    continue;
                }
            }

            // Question start: "1. Question...", "01. Question...", "Q1. Question...", "ප්‍රශ්නය 1: ..."
            const qStart =
                line.match(/^(?:Q|q|ප්‍රශ්නය)?\s*0?(\d{1,3})\s*[.)\-:]\s+(.+)$/) ||
                line.match(/^0?(\d{1,3})\.\s*(.+)$/);

            if (qStart) {
                const parsedNum = parseInt(qStart[1], 10);
                // Guard against option lines like "1) ..." being mistaken for a new question when sequential
                const expectedNext = questions.length + (current ? 2 : 1);
                const looksLikeQuestion =
                    parsedNum >= 1 &&
                    parsedNum <= 100 &&
                    (!current || current.options.length >= 2 || parsedNum === expectedNext || parsedNum > current.question_number);

                if (looksLikeQuestion) {
                    flushCurrent();
                    // Check if the question line itself also contains inline "(1) ..." options
                    const stemText = qStart[2].trim();
                    const firstOptIdx = stemText.search(/\s\([1Aඅ]\)\s/);
                    let cleanStem = stemText;
                    let starterOptions = [];
                    if (firstOptIdx > 8) {
                        cleanStem = stemText.slice(0, firstOptIdx).trim();
                        starterOptions = extractInlineOptions(stemText.slice(firstOptIdx).trim());
                    }

                    current = {
                        question_number: parsedNum,
                        question_text: cleanStem,
                        options: starterOptions,
                        unit: currentMeta.unit,
                        correct_answer: currentMeta.answer
                    };
                    currentMeta = { unit: '', answer: '' };
                    continue;
                }
            }

            // Continuation line: append to last option or question stem
            if (current) {
                if (current.options.length > 0) {
                    current.options[current.options.length - 1].text += ` ${line}`;
                } else {
                    current.question_text += ` ${line}`;
                }
            }
        }

        flushCurrent();
        return questions;
    }

    // Build a PDF-backed interactive answer sheet when a scanned Sri Lankan A/L PDF has no text layer
    buildPdfAnswerSheetFallback(count = 50, { language = 'sinhala', subject = '', answerKeyMap = {} } = {}) {
        const safeCount = Math.min(100, Math.max(5, Number(count) || 50));
        return Array.from({ length: safeCount }, (_, i) => {
            const qNum = i + 1;
            return {
                question_number: qNum,
                question_text:
                    language === 'sinhala'
                        ? `ප්‍රශ්නය ${qNum} — PDF ප්‍රශ්න පත්‍රය බලා නිවැරදි පිළිතුර තෝරන්න`
                        : `Question ${qNum} — Refer to the attached MCQ PDF and select the correct option`,
                options: this.buildDefaultOptions(5),
                unit: subject ? `${subject} — General` : 'General',
                correct_answer: answerKeyMap[qNum] || '',
                ai_confidence: 0.5,
                has_diagram: false,
                language,
                question_type: 'MCQ',
                source: 'pdf_answer_sheet'
            };
        });
    }

    // Run Python PyMuPDF + OpenCV visual segmenter to crop every numbered A/L MCQ (1..50)
    // with crisp Sinhala/English text, math fractions, circuits & graph options (watermark-free).
    async segmentPdfVisually(filePath, expectedCount = 50) {
        const ext = path.extname(filePath).toLowerCase();
        if (ext !== '.pdf') return null;

        const baseSlug = path
            .basename(filePath, ext)
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 80);
        const cropsDir = path.join(UPLOADS_ROOT, 'mcq-crops', baseSlug);

        try {
            await fs.mkdir(cropsDir, { recursive: true });
            const stdout = await new Promise((resolve, reject) => {
                execFile(
                    'python',
                    [VISUAL_SEGMENTER_SCRIPT, filePath, cropsDir, String(expectedCount || 50)],
                    { timeout: 60000, maxBuffer: 10 * 1024 * 1024 },
                    (err, out, stderr) => {
                        if (err) {
                            reject(new Error(stderr || err.message));
                            return;
                        }
                        resolve(out);
                    }
                );
            });

            // Parse the last JSON line from stdout (safely ignores any Python warnings)
            const lines = String(stdout || '').trim().split(/\r?\n/).filter(Boolean);
            const jsonLine = [...lines].reverse().find((l) => l.trim().startsWith('{'));
            if (!jsonLine) return null;
            const parsed = JSON.parse(jsonLine);
            if (!parsed?.success || !Array.isArray(parsed.crops) || parsed.crops.length === 0) {
                return null;
            }

            const crops = parsed.crops.map((c) => ({
                ...c,
                diskPath: path.join(cropsDir, c.filename),
                question_image: `/uploads/mcq-crops/${baseSlug}/${c.filename}`
            }));

            return {
                ...parsed,
                slug: baseSlug,
                crops
            };
        } catch (err) {
            console.warn('Visual PDF question segmentation skipped:', err.message);
            return null;
        }
    }

    // Parse a single cropped question's OCR text into crisp digital question stem + 5 digital options
    parseSingleQuestionOcr(rawText, qNum, { hasDiagram = false, language = 'sinhala' } = {}) {
        const cleaned = String(rawText || '')
            .normalize('NFC')
            .replace(/\u200c/g, '') // Strip ZWNJ but PRESERVE \u200d (ZWJ) required for Sinhala rakaransaya/yansaya!
            .replace(/\r/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

        if (!cleaned) {
            return {
                question_text: language === 'sinhala' ? `ප්‍රශ්නය ${qNum}` : `Question ${qNum}`,
                options: this.buildDefaultOptions(5),
                options_in_diagram: Boolean(hasDiagram),
                ocr_digitized: false
            };
        }

        // Remove leading question number e.g. "1. ", "15. "
        let body = cleaned.replace(/^\s*\d{1,3}\s*[.)\-:]\s*/, '').trim();

        // Clean common OCR artifacts in Sri Lankan A/L physics/maths numbers (e.g. 0:05% -> 0.05%, 0-1% -> 0.1%)
        const fixOptionText = (txt) =>
            String(txt || '')
                .replace(/(\d)[:\-](\d+\s*%)/g, '$1.$2')
                .replace(/(\d):(\d)/g, '$1.$2')
                .replace(/^\s*[.,;:]\s*/, '')
                .replace(/\s+/g, ' ')
                .trim();

        // Find all occurrences of "(1)".."(5)" option markers in the cropped text
        const markerRegex = /\(([1-5])\)[.,]?/g;
        const markers = [];
        let m;
        while ((m = markerRegex.exec(body)) !== null) {
            markers.push({
                num: m[1],
                index: m.index,
                end: m.index + m[0].length
            });
        }

        // Pick the best monotonic sequence starting with (1) (preferring the last (1) that is followed by (2))
        let bestSeq = [];
        for (let i = markers.length - 1; i >= 0; i -= 1) {
            if (markers[i].num !== '1') continue;
            const seq = [markers[i]];
            let expected = 2;
            for (let j = i + 1; j < markers.length && expected <= 5; j += 1) {
                if (markers[j].num === String(expected)) {
                    seq.push(markers[j]);
                    expected += 1;
                }
            }
            if (seq.length >= 3 && seq.length > bestSeq.length) {
                bestSeq = seq;
                if (seq.length === 5) break;
            }
        }

        let stem = body;
        let extractedOptions = [];

        if (bestSeq.length >= 3) {
            stem = body.slice(0, bestSeq[0].index).trim();
            for (let k = 0; k < bestSeq.length; k += 1) {
                const startPos = bestSeq[k].end;
                const endPos = k + 1 < bestSeq.length ? bestSeq[k + 1].index : body.length;
                const rawOpt = body.slice(startPos, endPos).replace(/\n+/g, ' ').trim();
                extractedOptions.push({
                    option_number: bestSeq[k].num,
                    text: fixOptionText(rawOpt)
                });
            }
        }

        // Clean stray graph-axis noise lines at the end of a diagram question's stem
        if (hasDiagram && stem) {
            const stemLines = stem.split('\n').map((l) => l.trim()).filter(Boolean);
            const meaningfulLines = stemLines.filter((line) => {
                // Keep any line containing Sinhala letters or >= 4 alphabetic characters
                if (/[\u0D80-\u0DFF]/.test(line)) return true;
                if (/[A-Za-z]{4,}/.test(line)) return true;
                if (/\([A-C]\)/.test(line)) return true;
                return false;
            });
            if (meaningfulLines.length > 0) {
                stem = meaningfulLines.join('\n').trim();
            }
        }

        // Check whether the 5 options actually have readable digital text or are visual diagrams/graphs
        const meaningfulOptCount = extractedOptions.filter((o) => {
            const t = o.text || '';
            if (t.length < 1) return false;
            if (/^[\s0-9xyAλ.,|/\-]+$/.test(t) && t.length <= 4 && hasDiagram) return false;
            return true;
        }).length;

        const optionsInDiagram = Boolean(hasDiagram && meaningfulOptCount < 3);

        // Build final 5 options (1..5), applying any teacher-learned OCR -> LaTeX syntax rules!
        const finalOptions = [];
        for (let n = 1; n <= 5; n += 1) {
            const numStr = String(n);
            const found = extractedOptions.find((o) => o.option_number === numStr);
            if (!optionsInDiagram && found && found.text) {
                finalOptions.push({ option_number: numStr, text: this.applyLearnedSyntaxCorrections(found.text) });
            } else {
                finalOptions.push({
                    option_number: numStr,
                    text: optionsInDiagram
                        ? (language === 'sinhala' ? `රූපසටහන / ප්‍රස්තාරය (${numStr})` : `Diagram / Graph (${numStr})`)
                        : `Option (${numStr})`
                });
            }
        }

        const cleanStem = stem && stem.length >= 6
            ? this.applyLearnedSyntaxCorrections(stem)
            : (language === 'sinhala' ? `ප්‍රශ්නය ${qNum}` : `Question ${qNum}`);

        return {
            question_text: cleanStem,
            options: finalOptions,
            options_in_diagram: optionsInDiagram,
            ocr_digitized: cleanStem.length >= 10
        };
    }

    // Run parallel Sinhala + English Tesseract OCR on every cropped visual question card
    // using local backend/sin.traineddata + backend/eng.traineddata (zero network calls!)
    async digitizeVisualCardQuestions(visualResult, { language = 'sinhala', subject = '', answerKeyMap = {} } = {}) {
        const crops = visualResult?.crops || [];
        if (crops.length === 0) return [];

        const tessLang = language === 'english' ? 'eng' : 'sin+eng';
        const workerCount = Math.min(4, Math.max(1, crops.length));
        const scheduler = Tesseract.createScheduler();
        const workers = [];

        try {
            for (let i = 0; i < workerCount; i += 1) {
                const w = await Tesseract.createWorker(tessLang, 1, {
                    langPath: BACKEND_ROOT,
                    cachePath: BACKEND_ROOT,
                    gzip: false
                });
                scheduler.addWorker(w);
                workers.push(w);
            }

            const results = await Promise.all(
                crops.map(async (crop, idx) => {
                    const qNum = Number(crop.question_number) || idx + 1;
                    let ocrText = '';
                    let ocrConf = 0;
                    const markers = [];

                    try {
                        if (crop.diskPath) {
                            const { data } = await scheduler.addJob('recognize', crop.diskPath, {}, { blocks: true });
                            ocrText = data?.text || '';
                            ocrConf = Number(data?.confidence) || 0;
                            (data?.blocks || []).forEach((b) =>
                                (b.paragraphs || []).forEach((pr) =>
                                    (pr.lines || []).forEach((l) =>
                                        (l.words || []).forEach((wd) => {
                                            const m = String(wd.text || '').trim().match(/^\(([1-5])\)[.,]?$/);
                                            if (m && wd.bbox) {
                                                markers.push({ num: Number(m[1]), bb: wd.bbox });
                                            }
                                        })
                                    )
                                )
                            );
                        }
                    } catch (ocrErr) {
                        console.warn(`OCR warning on Q${qNum}:`, ocrErr.message);
                    }

                    const parsed = this.parseSingleQuestionOcr(ocrText, qNum, {
                        hasDiagram: Boolean(crop.has_diagram),
                        language
                    });

                    const combinedForClassifier = `${parsed.question_text} ${parsed.options.map((o) => o.text).join(' ')}`;
                    const prediction = this.predictUnit(combinedForClassifier, subject);

                    return {
                        question_number: qNum,
                        question_text: parsed.question_text,
                        question_image: crop.question_image,
                        stem_image: null,
                        page: crop.page || null,
                        image_width: crop.width || null,
                        image_height: crop.height || null,
                        options: parsed.options,
                        options_in_diagram: Boolean(parsed.options_in_diagram),
                        unit: prediction.unit || subject || 'General',
                        correct_answer: answerKeyMap[qNum] || '',
                        ai_confidence: ocrConf > 0 ? Number(Math.min(0.99, ocrConf / 100).toFixed(2)) : prediction.confidence,
                        has_diagram: Boolean(crop.has_diagram),
                        language,
                        question_type: 'MCQ',
                        source: parsed.ocr_digitized ? 'cv_ocr_digitized' : 'cv_visual_card',
                        _diskPath: crop.diskPath || null,
                        _markers: markers
                    };
                })
            );

            // Slice exact per-option & stem PNG cards in one fast OpenCV pass so formulas/superscripts
            // (e.g. kg m² s⁻², C V s⁻¹, T/√2, fractions) are 100% exact inside clickable buttons!
            const manifestItems = results
                .filter((r) => r._diskPath && r._markers.length >= 3)
                .map((r) => ({
                    question_number: r.question_number,
                    diskPath: r._diskPath,
                    urlPrefix: path.posix.dirname(r.question_image || '/uploads/mcq-crops'),
                    markers: r._markers
                }));

            if (manifestItems.length > 0) {
                const manifestPath = path.join(path.dirname(manifestItems[0].diskPath), '_option_manifest.json');
                try {
                    await fs.writeFile(manifestPath, JSON.stringify(manifestItems), 'utf8');
                    const cropOut = await new Promise((resolve, reject) => {
                        execFile(
                            'python',
                            [OPTION_CROPPER_SCRIPT, manifestPath],
                            { timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
                            (err, out, stderr) => {
                                if (err) reject(new Error(stderr || err.message));
                                else resolve(out);
                            }
                        );
                    });
                    const lines = String(cropOut || '').trim().split(/\r?\n/).filter(Boolean);
                    const jsonLine = [...lines].reverse().find((l) => l.trim().startsWith('{'));
                    const parsedCrop = jsonLine ? JSON.parse(jsonLine) : null;
                    if (parsedCrop?.success && Array.isArray(parsedCrop.results)) {
                        const byNum = new Map();
                        parsedCrop.results.forEach((cr) => byNum.set(Number(cr.question_number), cr));
                        results.forEach((r) => {
                            const cr = byNum.get(r.question_number);
                            if (!cr) return;
                            if (cr.success && cr.option_images) {
                                r.stem_image = cr.stem_image || null;
                                r.options_in_diagram = false;
                                r.options = r.options.map((opt) => ({
                                    ...opt,
                                    option_image: cr.option_images[String(opt.option_number)] || null
                                }));
                            } else if (cr.options_in_diagram) {
                                r.options_in_diagram = true;
                            }
                        });
                    }
                } catch (optCropErr) {
                    console.warn('Per-option visual cropping warning:', optCropErr.message);
                } finally {
                    await fs.unlink(manifestPath).catch(() => {});
                }
            }

            // Strip internal temp fields before returning
            results.forEach((r) => {
                delete r._diskPath;
                delete r._markers;
            });

            return results.sort((a, b) => a.question_number - b.question_number);
        } catch (err) {
            console.warn('Parallel Sinhala/English OCR failed, falling back to visual cards:', err.message);
            return this.buildVisualCardQuestions(visualResult, { language, subject, answerKeyMap });
        } finally {
            try {
                await scheduler.terminate();
            } catch {
                await Promise.allSettled(workers.map((w) => w.terminate()));
            }
        }
    }

    // Build visual question cards directly from PyMuPDF+OpenCV cropped regions
    buildVisualCardQuestions(visualResult, { language = 'sinhala', subject = '', answerKeyMap = {} } = {}) {
        return (visualResult?.crops || []).map((crop, idx) => {
            const qNum = Number(crop.question_number) || idx + 1;
            const defaultLabel =
                language === 'sinhala'
                    ? `ප්‍රශ්නය ${qNum}${crop.page ? ` (පිටුව ${crop.page})` : ''}${crop.has_diagram ? ' • රූපසටහන/ප්‍රස්තාරය සහිතයි' : ''}`
                    : `Question ${qNum}${crop.page ? ` (Page ${crop.page})` : ''}${crop.has_diagram ? ' • Includes Diagram/Graph' : ''}`;

            return {
                question_number: qNum,
                question_text: defaultLabel,
                question_image: crop.question_image,
                page: crop.page || null,
                image_width: crop.width || null,
                image_height: crop.height || null,
                options: this.buildDefaultOptions(5),
                unit: subject ? `${subject}` : 'General',
                correct_answer: answerKeyMap[qNum] || '',
                ai_confidence: 0.92,
                has_diagram: Boolean(crop.has_diagram),
                language,
                question_type: 'MCQ',
                source: 'cv_visual_card'
            };
        });
    }

    // Attach cropped question_image & page metadata onto text-extracted questions by question_number
    mergeVisualCrops(questions, visualResult) {
        if (!visualResult || !Array.isArray(visualResult.crops) || visualResult.crops.length === 0) {
            return questions;
        }
        const byNum = new Map();
        visualResult.crops.forEach((c) => byNum.set(Number(c.question_number), c));

        return questions.map((q, idx) => {
            const qNum = Number(q.question_number) || idx + 1;
            const crop = byNum.get(qNum);
            if (!crop) return q;
            return {
                ...q,
                question_image: crop.question_image,
                page: crop.page || q.page || null,
                image_width: crop.width || null,
                image_height: crop.height || null,
                has_diagram: Boolean(q.has_diagram || crop.has_diagram)
            };
        });
    }

    // Dedicated fast AI Answer Sheet Extractor for Sri Lankan G.C.E. A/L Marking Schemes (PDF or Image)
    // Reads multi-column tables (e.g., Q01-10 | Q11-20 | Q21-30 | Q31-40 | Q41-50), Sinhala/Tamil/English headers,
    // zero-padded answers (01..05), "ALL" free-mark entries, and multi-answer entries (e.g., 1/3 or 2,4).
    async extractAnswerKeyFromFile(filePath, { expectedCount = 50 } = {}) {
        const apiKey = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim();
        const ext = path.extname(filePath).toLowerCase();
        const mimeType =
            ext === '.pdf'
                ? 'application/pdf'
                : ext === '.png'
                    ? 'image/png'
                    : ext === '.webp'
                        ? 'image/webp'
                        : ext === '.jpg' || ext === '.jpeg'
                            ? 'image/jpeg'
                            : 'application/pdf';

        // Tier 1: Gemini Vision with strict structured JSON schema
        if (apiKey) {
            try {
                const fileBuffer = await fs.readFile(filePath);
                if (fileBuffer.length <= 18 * 1024 * 1024) {
                    const base64Data = fileBuffer.toString('base64');
                    const answerSheetSchema = {
                        type: 'OBJECT',
                        properties: {
                            answers: {
                                type: 'ARRAY',
                                items: {
                                    type: 'OBJECT',
                                    properties: {
                                        question_number: { type: 'INTEGER' },
                                        answer: { type: 'STRING' }
                                    },
                                    required: ['question_number', 'answer']
                                }
                            }
                        },
                        required: ['answers']
                    };

                    const prompt = `You are reading an official Sri Lankan G.C.E. Advanced Level (A/L) MCQ Answer Sheet / Marking Scheme (in Sinhala, Tamil, or English).
The answer sheet often arranges questions in multiple side-by-side column pairs (for example: 01.-10., 11.-20., 21.-30., 31.-40., 41.-50.) under column headers such as "ප්‍රශ්න අංකය / පිළිතුරු අංකය", "வினா இல. / விடை இல.", or "Question No / Answer No".

TASK:
Extract EVERY question number and its exact corresponding answer from the attached answer sheet image or PDF.

CRITICAL ACCURACY RULES:
1. Read EVERY column pair carefully from top to bottom — NEVER shift rows or mix adjacent columns!
2. Normalize single numeric answers like "01", "02", "03", "04", "05" to "1", "2", "3", "4", "5".
3. If an entry says "ALL", "ANY", "FREE", or Sinhala "සියල්ල", output exactly "ALL".
4. If an entry lists multiple valid answers (e.g., "1 or 3", "2,4", "01/04"), output them separated by "/" (e.g., "1/3", "2/4", "1/4").
5. Double-check every single row from 1 up to ${expectedCount || 50} (or however many questions appear in the table) before returning JSON.
Return ONLY valid JSON matching the schema.`;

                    const answerModels = Array.from(
                        new Set([
                            ...VISION_MODEL_CANDIDATES,
                            'gemini-2.5-flash',
                            'gemini-2.0-flash',
                        ])
                    );

                    for (const modelName of answerModels) {
                        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
                        try {
                            const resp = await axios.post(
                                endpoint,
                                {
                                    contents: [
                                        {
                                            parts: [
                                                { text: prompt },
                                                { inlineData: { mimeType, data: base64Data } }
                                            ]
                                        }
                                    ],
                                    generationConfig: {
                                        temperature: 0,
                                        maxOutputTokens: 8192,
                                        responseMimeType: 'application/json',
                                        responseSchema: answerSheetSchema
                                    }
                                },
                                { timeout: 25000 }
                            );

                            const rawText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                            if (!rawText) continue;

                            const parsed = JSON.parse(rawText);
                            const answerMap = {};
                            for (const item of parsed?.answers || []) {
                                const qNum = parseInt(item.question_number, 10);
                                const norm = normalizeAnswerKeyValue(item.answer);
                                if (qNum >= 1 && qNum <= 200 && norm) {
                                    answerMap[qNum] = norm;
                                }
                            }

                            if (Object.keys(answerMap).length > 0) {
                                return {
                                    answerMap,
                                    answerKeyString: formatAnswerKeyMap(answerMap),
                                    count: Object.keys(answerMap).length,
                                    engineUsed: `Gemini Vision (${modelName})`,
                                };
                            }
                        } catch (modelErr) {
                            const status = modelErr.response?.status;
                            console.warn(`Answer sheet Vision fallback (${modelName}):`, status || modelErr.message);
                            if (status === 401 || status === 403) break;
                        }
                    }
                }
            } catch (visionErr) {
                console.warn('Answer sheet Vision extraction failed, trying local parser:', visionErr.message);
            }
        }

        // Tier 2: Local PDF text extraction fallback
        if (ext === '.pdf') {
            try {
                const rawText = await this.extractPdfText(filePath);
                const answerMap = parseAnswerKey(rawText);
                if (Object.keys(answerMap).length > 0) {
                    return {
                        answerMap,
                        answerKeyString: formatAnswerKeyMap(answerMap),
                        count: Object.keys(answerMap).length,
                        engineUsed: 'Local PDF Text Parser',
                    };
                }
            } catch (pdfErr) {
                console.warn('Local PDF answer sheet parse failed:', pdfErr.message);
            }
        } else {
            // Tier 3: Local OCR fallback for image answer sheets if Vision API is unavailable
            try {
                const ocrRes = await Tesseract.recognize(filePath, 'eng');
                const ocrText = ocrRes?.data?.text || '';
                const answerMap = parseAnswerKey(ocrText);
                if (Object.keys(answerMap).length > 0) {
                    return {
                        answerMap,
                        answerKeyString: formatAnswerKeyMap(answerMap),
                        count: Object.keys(answerMap).length,
                        engineUsed: 'Local OCR Fallback',
                    };
                }
            } catch (ocrErr) {
                console.warn('Local OCR answer sheet parse failed:', ocrErr.message);
            }
        }

        return {
            answerMap: {},
            answerKeyString: '',
            count: 0,
            engineUsed: 'none',
        };
    }

    // Main hybrid extraction entrypoint
    async extractPaper(filePath, { language = 'sinhala', subject = '', answerKey = '', fallbackQuestionCount = 50 } = {}) {
        await this.reloadAndTrainFromDb();
        const answerKeyMap = parseAnswerKey(answerKey);
        const ext = path.extname(filePath).toLowerCase();

        // Always run fast PyMuPDF + OpenCV visual question segmentation on PDFs so
        // Sinhala typography, math equations, circuits & graph options are captured cleanly.
        const visualResult = ext === '.pdf'
            ? await this.segmentPdfVisually(filePath, fallbackQuestionCount)
            : null;

        // 1) Standardized Single Method: Digital Typing (Typed Sinhala/English + LaTeX + Exact Isolated PDF Diagrams)
        // Never silently downgrade to raw full-question screenshots or garbled offline OCR when Vision key is configured!
        if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
            const geminiQuestions = await this.extractWithGeminiVision(filePath, {
                language,
                subject,
                answerKeyMap,
                visualResult
            });
            if (geminiQuestions && geminiQuestions.length > 0) {
                return {
                    questions: this.mergeVisualCrops(geminiQuestions, visualResult),
                    engineUsed: 'gemini_vision',
                    detectedTextLength: geminiQuestions.reduce((acc, q) => acc + q.question_text.length, 0),
                    isScannedFallback: false,
                    visualCropsCount: visualResult?.crops?.length || 0
                };
            }
            throw new Error(
                'Digital extraction could not complete right now (Recognition Engine returned no questions or daily API quota was reached). Please verify your Recognition Model key or retry shortly.'
            );
        }

        // 2) Tier 2: Local Trainable Sri Lankan A/L AI (PDF text or Sinhala+English Tesseract OCR)
        let extractedText = '';
        if (['.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.webp'].includes(ext)) {
            try {
                const tessLang = language === 'english' ? 'eng' : 'sin+eng';
                const worker = await Tesseract.createWorker(tessLang);
                try {
                    const { data: { text } } = await worker.recognize(filePath);
                    extractedText = text || '';
                } finally {
                    await worker.terminate();
                }
            } catch (ocrErr) {
                console.warn('Image OCR failed:', ocrErr.message);
            }
        } else if (ext === '.pdf') {
            try {
                const buffer = await fs.readFile(filePath);
                const pdfData = await pdfParse(buffer);
                extractedText = pdfData?.text || '';
            } catch (pdfErr) {
                console.warn('PDF text parse warning:', pdfErr.message);
            }
        }

        const localQuestions = this.parseMcqTextLocal(extractedText, { language, subject, answerKeyMap });
        if (localQuestions.length >= 3) {
            return {
                questions: this.mergeVisualCrops(localQuestions, visualResult),
                engineUsed: 'local_trainable_ai',
                detectedTextLength: extractedText.length,
                isScannedFallback: false,
                visualCropsCount: visualResult?.crops?.length || 0
            };
        }

        // 3) Tier 3: Computer Vision Per-Question Segmentation + Parallel Sinhala/English Digital OCR
        // Produces BOTH digitized Sinhala/English question & option text AND cropped diagram/question cards!
        if (visualResult && visualResult.crops && visualResult.crops.length > 0) {
            const digitizedQuestions = await this.digitizeVisualCardQuestions(visualResult, {
                language,
                subject,
                answerKeyMap
            });
            return {
                questions: digitizedQuestions,
                engineUsed: 'cv_ocr_hybrid_ai',
                detectedTextLength: digitizedQuestions.reduce((acc, q) => acc + (q.question_text?.length || 0), 0),
                isScannedFallback: false,
                visualCropsCount: digitizedQuestions.length,
                skippedPages: visualResult.skipped_pages || []
            };
        }

        // 4) Final Fallback: PDF + Digital Answer Sheet
        const keyCount = Object.keys(answerKeyMap).length;
        const sheetCount = keyCount > 0 ? Math.max(keyCount, Math.min(50, Number(fallbackQuestionCount) || keyCount)) : Number(fallbackQuestionCount) || 50;
        const sheetQuestions = this.buildPdfAnswerSheetFallback(sheetCount, { language, subject, answerKeyMap });

        return {
            questions: sheetQuestions,
            engineUsed: 'pdf_answer_sheet',
            detectedTextLength: extractedText.length,
            isScannedFallback: true,
            visualCropsCount: 0
        };
    }
}

const mcqAiModelService = new McqAiModelService();

module.exports = {
    mcqAiModelService,
    parseAnswerKey,
    normalizeOptionNumber,
    normalizeAnswerKeyValue,
    isStudentAnswerCorrect,
    formatAnswerKeyMap,
    tokenizeBilingual,
    sanitizeSvg,
    extractSyntaxCorrectionPairs
};
