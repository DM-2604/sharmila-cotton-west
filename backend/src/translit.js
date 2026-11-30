// English <-> Gujarati for customer and product names.
// 1) A dictionary of common trade/name words (exact, reviewed spellings)
// 2) Rule-based phonetic transliteration for everything else (names are transliterated, not translated)
// Results are suggestions; staff can correct them before saving.

// English word -> Gujarati. Extend this list as the business uses new words.
export const DICT = {
  patel: 'પટેલ', shah: 'શાહ', bhai: 'ભાઈ', ben: 'બેન', bhen: 'બેન', kumar: 'કુમાર', desai: 'દેસાઈ', mehta: 'મહેતા',
  thakor: 'ઠાકોર', chaudhary: 'ચૌધરી', chaudhari: 'ચૌધરી', parmar: 'પરમાર', solanki: 'સોલંકી', rathod: 'રાઠોડ', joshi: 'જોશી',
  sharmila: 'શર્મિલા', cotton: 'કોટન', west: 'વેસ્ટ', waste: 'વેસ્ટ', kapas: 'કપાસ', kapasiya: 'કપાસિયા', rui: 'રૂ',
  seed: 'સીડ', seeds: 'સીડ્સ', yarn: 'યાર્ન', noil: 'નોઈલ', comber: 'કોમ્બર', flat: 'ફ્લેટ', strips: 'સ્ટ્રીપ્સ', lint: 'લિન્ટ',
  linters: 'લિન્ટર્સ', bales: 'ગાંસડી', bale: 'ગાંસડી', gadla: 'ગાદલા', gadi: 'ગાદી', razai: 'રજાઈ', fabric: 'ફેબ્રિક',
  traders: 'ટ્રેડર્સ', trader: 'ટ્રેડર', trading: 'ટ્રેડિંગ', industries: 'ઇન્ડસ્ટ્રીઝ', industry: 'ઇન્ડસ્ટ્રી', enterprise: 'એન્ટરપ્રાઇઝ',
  enterprises: 'એન્ટરપ્રાઇઝ', company: 'કંપની', co: 'કં.', pvt: 'પ્રા.', ltd: 'લિ.', mills: 'મિલ્સ', mill: 'મિલ', spinning: 'સ્પિનિંગ',
  spinners: 'સ્પિનર્સ', textile: 'ટેક્સટાઇલ', textiles: 'ટેક્સટાઇલ્સ', ginning: 'જીનીંગ', pressing: 'પ્રેસિંગ', agro: 'એગ્રો',
  corporation: 'કોર્પોરેશન', and: 'એન્ડ', sons: 'સન્સ', brothers: 'બ્રધર્સ', bros: 'બ્રધર્સ', store: 'સ્ટોર', stores: 'સ્ટોર્સ',
  transport: 'ટ્રાન્સપોર્ટ', roadlines: 'રોડલાઇન્સ', gidc: 'જી.આઈ.ડી.સી.', himatnagar: 'હિંમતનગર', himmatnagar: 'હિંમતનગર',
  ahmedabad: 'અમદાવાદ', gujarat: 'ગુજરાત', rajkot: 'રાજકોટ', surat: 'સુરત', vadodara: 'વડોદરા', mehsana: 'મહેસાણા',
  motipura: 'મોતીપુરા', thakkar: 'ઠક્કર', modi: 'મોદી', vyas: 'વ્યાસ', pandya: 'પંડ્યા', trivedi: 'ત્રિવેદી', bhatt: 'ભટ્ટ',
  prajapati: 'પ્રજાપતિ', rabari: 'રબારી', vaghela: 'વાઘેલા', chauhan: 'ચૌહાણ', jadeja: 'જાડેજા', zala: 'ઝાલા', gohil: 'ગોહિલ',
  makwana: 'મકવાણા', darji: 'દરજી', suthar: 'સુથાર', panchal: 'પંચાલ', soni: 'સોની', mistry: 'મિસ્ત્રી', raval: 'રાવલ',
  barot: 'બારોટ', dave: 'દવે', upadhyay: 'ઉપાધ્યાય', amin: 'અમીન', nayak: 'નાયક', dabhi: 'ડાભી', parikh: 'પરીખ', gandhi: 'ગાંધી',
  bharati: 'ભારતી', kiran: 'કિરણ', ganesh: 'ગણેશ', krishna: 'કૃષ્ણ', shree: 'શ્રી', shri: 'શ્રી', sri: 'શ્રી', jay: 'જય',
  ambe: 'અંબે', umiya: 'ઉમિયા', khodiyar: 'ખોડિયાર', momai: 'મોમાઈ', bhagwati: 'ભગવતી', laxmi: 'લક્ષ્મી', lakshmi: 'લક્ષ્મી',
  shiv: 'શિવ', shakti: 'શક્તિ', om: 'ઓમ', sai: 'સાઈ', ram: 'રામ', radhe: 'રાધે', mahadev: 'મહાદેવ', balaji: 'બાલાજી',
  vijapur: 'વિજાપુર', idar: 'ઈડર', modasa: 'મોડાસા', prantij: 'પ્રાંતિજ', talod: 'તલોદ', khedbrahma: 'ખેડબ્રહ્મા', gandhinagar: 'ગાંધીનગર',
  kadi: 'કડી', kalol: 'કલોલ', palanpur: 'પાલનપુર', deesa: 'ડીસા', bhavnagar: 'ભાવનગર', morbi: 'મોરબી', jamnagar: 'જામનગર',
  maharashtra: 'મહારાષ્ટ્ર', rajasthan: 'રાજસ્થાન', bhiwandi: 'ભિવંડી', road: 'રોડ', nagar: 'નગર', estate: 'એસ્ટેટ', plot: 'પ્લોટ',
  shop: 'દુકાન', no: 'નં.', main: 'મેઈન', market: 'માર્કેટ', yard: 'યાર્ડ', godown: 'ગોડાઉન', near: 'પાસે',
  lal: 'લાલ', kant: 'કાંત', chand: 'ચંદ', das: 'દાસ', nath: 'નાથ', prasad: 'પ્રસાદ', sinh: 'સિંહ', singh: 'સિંહ',
  parekh: 'પારેખ', hira: 'હીરા', kanti: 'કાંતિ', shanti: 'શાંતિ', cover: 'કવર', kavar: 'કવર', bhagat: 'ભગત',
  quilt: 'રજાઈ', mattress: 'ગાદલું', pillow: 'ઓશીકું', cloth: 'કાપડ', thread: 'દોરો', raw: 'રો', mixed: 'મિક્સ', loose: 'છૂટક', grade: 'ગ્રેડ', mix: 'મિક્સ', white: 'વ્હાઇટ', hard: 'હાર્ડ', soft: 'સોફ્ટ', bag: 'બેગ', bags: 'બેગ',
};
// Gujarati -> English: the first English spelling listed wins (shree over sri, himatnagar over himmatnagar)
const REV = {};
for (const [en, gu] of Object.entries(DICT)) if (!(gu in REV)) REV[gu] = en;

const isGujarati = s => /[઀-૿]/.test(s);
const cap = w => w.charAt(0).toUpperCase() + w.slice(1);

// ---------------- Gujarati -> English ----------------
const G_VOW = { 'અ': 'a', 'આ': 'a', 'ઇ': 'i', 'ઈ': 'i', 'ઉ': 'u', 'ઊ': 'u', 'ઋ': 'ru', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au', 'ઍ': 'e', 'ઑ': 'o' };
const G_MAT = { 'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u', 'ૃ': 'ru', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au', 'ૅ': 'e', 'ૉ': 'o' };
const G_CON = { 'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'n', 'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'n',
  'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n', 'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n', 'પ': 'p', 'ફ': 'f',
  'બ': 'b', 'ભ': 'bh', 'મ': 'm', 'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v', 'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h' };
const VIRAMA = '્', ANUSVARA = 'ં', CHANDRA = 'ઁ', VISARGA = 'ઃ', NUKTA = '઼';

function guWordToEn(word, learned = {}) {
  if (learned[word]) return learned[word];
  if (REV[word]) return REV[word];
  // Build syllables: { c: consonant cluster, v: vowel, inherent: bool, tail: '' }
  const syl = [];
  let cur = null;
  for (const ch of word) {
    if (G_CON[ch]) {
      if (cur && cur.open) { cur.c += G_CON[ch]; cur.open = false; cur.v = 'a'; cur.inherent = true; cur.cluster = true; continue; } // after virama: cluster
      cur = { c: G_CON[ch], v: 'a', inherent: true, tail: '' }; syl.push(cur);
    } else if (ch === VIRAMA) { if (cur) { cur.v = ''; cur.inherent = false; cur.open = true; } }
    else if (G_MAT[ch]) { if (cur) { cur.v = G_MAT[ch]; cur.inherent = false; } }
    else if (G_VOW[ch]) { cur = { c: '', v: G_VOW[ch], inherent: false, tail: '' }; syl.push(cur); }
    else if (ch === ANUSVARA || ch === CHANDRA) { if (cur) cur.tail += 'n'; }
    else if (ch === VISARGA) { if (cur) cur.tail += 'h'; }
    else if (ch === NUKTA) { /* ignore */ }
    else if (/[૦-૯]/.test(ch)) { cur = { c: String(ch.charCodeAt(0) - 0x0AE6), v: '', inherent: false, tail: '' }; syl.push(cur); }
    else { cur = { c: ch, v: '', inherent: false, tail: '' }; syl.push(cur); }
  }
  for (const s of syl) if (s.open) { s.open = false; }
  // Schwa deletion: final inherent 'a' (multi-syllable words), and medial VC(a)CV
  const n = syl.length;
  if (n > 1 && syl[n - 1].inherent && !syl[n - 1].tail && !syl[n - 1].cluster) syl[n - 1].v = '';
  for (let i = 1; i < n - 1; i++) {
    const s = syl[i];
    if (s.inherent && !s.tail && !s.cluster && syl[i - 1].v && syl[i + 1].c && syl[i + 1].v) { s.v = ''; }
  }
  return syl.map(s => s.c + s.v + s.tail).join('');
}

export function guToEn(text, learned = {}) {
  return tidy(tidy(text).split(/(\s+|[,.\-/&()]+)/).map(tok =>
    isGujarati(tok) ? cap(guWordToEn(tok, learned)) : tok).join(''));
}

// ---------------- English -> Gujarati ----------------
const E_CON = [['ksh', 'ક્ષ'], ['chh', 'છ'], ['kh', 'ખ'], ['gh', 'ઘ'], ['ch', 'ચ'], ['jh', 'ઝ'], ['th', 'થ'], ['dh', 'ધ'],
  ['ph', 'ફ'], ['bh', 'ભ'], ['sh', 'શ'], ['k', 'ક'], ['g', 'ગ'], ['c', 'ક'], ['j', 'જ'], ['t', 'ત'], ['d', 'દ'], ['n', 'ન'],
  ['p', 'પ'], ['f', 'ફ'], ['b', 'બ'], ['m', 'મ'], ['y', 'ય'], ['r', 'ર'], ['l', 'લ'], ['v', 'વ'], ['w', 'વ'], ['s', 'સ'],
  ['h', 'હ'], ['z', 'ઝ'], ['x', 'ક્સ'], ['q', 'ક']];
// [latin, independent, matra]
const E_VOW = [['aa', 'આ', 'ા'], ['ai', 'ઐ', 'ૈ'], ['au', 'ઔ', 'ૌ'], ['ee', 'ઈ', 'ી'], ['ii', 'ઈ', 'ી'], ['oo', 'ઊ', 'ૂ'],
  ['a', 'અ', ''], ['i', 'ઇ', 'િ'], ['u', 'ઉ', 'ુ'], ['e', 'એ', 'ે'], ['o', 'ઓ', 'ો']];

function enWordToGu(word, learned = {}) {
  const w = word.toLowerCase();
  if (learned[w]) return learned[w];
  if (DICT[w]) return DICT[w];
  if (/^\d+$/.test(w)) return w;
  // compound like "rameshbhai" -> "ramesh" + "bhai"
  for (const suf of ['bhai', 'ben', 'bhen', 'kumar', 'lal', 'kant', 'chand', 'das', 'nath', 'prasad', 'sinh', 'singh']) {
    if (w.length > suf.length + 1 && w.endsWith(suf)) return enWordToGu(w.slice(0, -suf.length), learned) + DICT[suf];
  }
  let out = '', i = 0, prevCons = false;
  while (i < w.length) {
    const con = E_CON.find(([l]) => w.startsWith(l, i));
    if (con) {
      const nextIsCon = (() => { const j = i + con[0].length; return j < w.length && E_CON.some(([l]) => w.startsWith(l, j)) && !E_VOW.some(([l]) => w.startsWith(l, j)); })();
      // 'n' or 'm' before another consonant -> anusvara (હિંમત, ચંદ્ર)
      if (prevCons === false && (con[0] === 'n') && nextIsCon && out) { out += 'ં'; i += 1; continue; }
      if (prevCons) out += VIRAMA;
      out += con[1]; prevCons = true; i += con[0].length; continue;
    }
    const vow = E_VOW.find(([l]) => w.startsWith(l, i));
    if (vow) {
      const atEnd = i + vow[0].length >= w.length;
      let [, ind, mat] = vow;
      if (atEnd && vow[0] === 'i') { ind = 'ઈ'; mat = 'ી'; }            // final -i is long in Gujarati names
      out += prevCons ? mat : ind; prevCons = false; i += vow[0].length; continue;
    }
    out += w[i]; prevCons = false; i++;
  }
  return out;
}

export function enToGu(text, learned = {}) {
  return tidy(tidy(text).split(/(\s+|[,.\-/&()]+)/).map(tok =>
    /[a-zA-Z]/.test(tok) ? enWordToGu(tok, learned) : tok).join(''));
}

// ---------------- Spacing / punctuation clean-up (both scripts) ----------------
export function tidy(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/[\u200B\uFEFF]/g, '')          // zero-width space / BOM from some keyboards
    .replace(/\s+/g, ' ')                     // one space between words
    .replace(/\s+([,.;:)])/g, '$1')            // no space before punctuation
    .replace(/([(])\s+/g, '$1')
    .replace(/\.{2,}/g, '.')                    // "પ્રા.." -> "પ્રા."
    .replace(/,(?=\S)/g, ', ')                  // space after comma
    .replace(/\s*&\s*/g, ' & ')
    .trim();
}

// Learned dictionary: words staff have saved before take priority over rules.
async function learnedFor(env, text) {
  if (!env.DB) return {};
  const words = [...new Set(String(text).split(/[\s,.\-/&()]+/).filter(Boolean))].slice(0, 40);
  if (!words.length) return {};
  const lower = words.map(w => w.toLowerCase());
  try {
    const { results } = await env.DB.prepare(
      `SELECT en, gu FROM translit_words WHERE en IN (${lower.map(() => '?').join(',')}) OR gu IN (${words.map(() => '?').join(',')})`
    ).bind(...lower, ...words).all();
    const m = { en2gu: {}, gu2en: {} };
    for (const r of results) { m.en2gu[r.en] = r.gu; m.gu2en[r.gu] = r.en; }
    return m;
  } catch { return {}; }
}

// After a record is saved with both names, remember the word pairs (only when the word counts line up).
export async function learn(env, en, gu) {
  const ew = tidy(en).split(/[\s,]+/).filter(Boolean), gw = tidy(gu).split(/[\s,]+/).filter(Boolean);
  if (!ew.length || ew.length !== gw.length || !env.DB) return;
  const stmts = [];
  ew.forEach((e, i) => {
    const g = gw[i];
    if (/^[a-z]+$/i.test(e) && isGujarati(g) && !/[a-z]/i.test(g)) {
      stmts.push(env.DB.prepare(`INSERT INTO translit_words (en, gu) VALUES (?, ?)
        ON CONFLICT(en) DO UPDATE SET gu = excluded.gu, uses = uses + 1, updated_at = datetime('now')`).bind(e.toLowerCase(), g));
    }
  });
  if (stmts.length) { try { await env.DB.batch(stmts); } catch { /* learning is best-effort */ } }
}

// ---------------- Optional AI translation (Cloudflare Workers AI, free daily allowance) ----------------
async function aiTranslate(env, text, to) {
  if (!env.AI) return null;
  try {
    const r = await env.AI.run('@cf/meta/m2m100-1.2b', {
      text, source_lang: to === 'gu' ? 'english' : 'gujarati', target_lang: to === 'gu' ? 'gujarati' : 'english',
    });
    const t = (r?.translated_text || '').trim();
    return t && t.length < text.length * 4 + 20 ? t : null;
  } catch { return null; }
}

// kind: 'name' (people/firms → transliterate) | 'product' (also try AI translation)
export async function suggest(env, text, to, kind = 'name') {
  text = tidy(text);
  if (!text) return [];
  const m = await learnedFor(env, text);
  const rule = to === 'gu' ? enToGu(text, m.en2gu) : guToEn(text, m.gu2en);
  const out = [rule];
  if (kind === 'product') { const ai = await aiTranslate(env, text, to); if (ai) out.push(ai); }
  return [...new Set(out.filter(Boolean))];
}

// Make sure a record has both names. Fills the missing side; never overwrites what the user typed.
export async function ensureBilingual(env, row, enKey, guKey, kind) {
  const en = tidy(row[enKey]), gu = tidy(row[guKey]);
  if (enKey in row) row[enKey] = en || null;
  if (guKey in row) row[guKey] = gu || null;
  if (en && isGujarati(en) && !gu) { row[guKey] = en; row[enKey] = (await suggest(env, en, 'en', kind))[0]; return row; }
  if (en && !gu) row[guKey] = (await suggest(env, en, 'gu', kind))[0];
  if (gu && !en) row[enKey] = (await suggest(env, gu, 'en', kind))[0];
  return row;
}

export { isGujarati };
