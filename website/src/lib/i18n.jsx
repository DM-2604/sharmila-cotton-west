// English / Gujarati for the public website. The visitor's choice is remembered in this browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORE = 'scw-lang';

const T = {
  // header / nav / footer
  home: ['Home', 'હોમ'], products: ['Products', 'ઉત્પાદનો'], gallery: ['Gallery', 'ગેલેરી'], memories: ['Memories', 'યાદો'],
  about: ['About', 'અમારા વિશે'], contact: ['Contact', 'સંપર્ક'], more: ['More', 'વધુ'], enquire: ['Enquire', 'પૂછપરછ'],
  menu: ['Menu', 'મેનુ'], language: ['Language', 'ભાષા'], skip: ['Skip to content', 'મુખ્ય સામગ્રી પર જાઓ'],
  place: ['Himatnagar · Gujarat', 'હિંમતનગર · ગુજરાત'],
  explore: ['Explore', 'જુઓ'], aboutUs: ['About us', 'અમારા વિશે'], getInTouch: ['Get in touch', 'સંપર્કમાં રહો'],
  callX: ['Call: {phone}', 'ફોન: {phone}'], whatsapp: ['WhatsApp', 'વૉટ્સઍપ'], openMaps: ['Open in Google Maps', 'Google Maps માં ખોલો'],
  sendAnEnquiry: ['Send an enquiry', 'પૂછપરછ મોકલો'], rights: ['© {y} {name}. All rights reserved.', '© {y} {name}. સર્વાધિકાર સુરક્ષિત.'],
  login: ['Login', 'લૉગિન'],
  defaultAddress: ['GIDC, Motipura, Himatnagar, Gujarat 383001', 'જી.આઈ.ડી.સી., મોતીપુરા, હિંમતનગર, ગુજરાત 383001'],
  tagline: ['Pure Cotton · Honest Trade', 'શુદ્ધ કપાસ · પ્રામાણિક વેપાર'],

  // home
  heroEyebrow: ['Cotton · Himatnagar, Gujarat', 'કપાસ · હિંમતનગર, ગુજરાત'],
  heroLead: ['A cotton business at GIDC, Motipura, Himatnagar. Explore our products, see our work and get in touch with our team.',
    'જી.આઈ.ડી.સી., મોતીપુરા, હિંમતનગર ખાતે કપાસનો વ્યવસાય. અમારા ઉત્પાદનો જુઓ, અમારું કામ જુઓ અને અમારી ટીમનો સંપર્ક કરો.'],
  viewProducts: ['View Products', 'ઉત્પાદનો જુઓ'], contactUs: ['Contact Us', 'સંપર્ક કરો'], scrollCue: ['Scroll to content', 'નીચે જુઓ'],
  whyEyebrow: ['Why work with us', 'અમારી સાથે કેમ કામ કરવું'],
  whyTitle: ['Straightforward cotton trade, from Gujarat', 'ગુજરાતથી સીધો અને સરળ કપાસનો વેપાર'],
  whySub: ['We keep things simple: good communication, proper paperwork and dependable dispatch.',
    'અમે બધું સરળ રાખીએ છીએ: સારો સંવાદ, યોગ્ય કાગળો અને ભરોસાપાત્ર ડિસ્પેચ.'],
  why1t: ['Cotton is our focus', 'કપાસ અમારું મુખ્ય કામ'],
  why1: ['Cotton is our core business, and our team works with it every day.', 'કપાસ અમારો મુખ્ય વ્યવસાય છે, અને અમારી ટીમ દરરોજ તેની સાથે કામ કરે છે.'],
  why2t: ['Clear, documented trade', 'સ્પષ્ટ અને દસ્તાવેજી વેપાર'],
  why2: ['Proper bills, e-way bills and transparent weights and rates on every dispatch.', 'દરેક ડિસ્પેચ પર યોગ્ય બિલ, ઈ-વે બિલ અને સ્પષ્ટ વજન તથા ભાવ.'],
  why3t: ['Based in Himatnagar', 'હિંમતનગરમાં સ્થિત'],
  why3: ['Operating from GIDC, Motipura, Himatnagar in North Gujarat, with dispatch by road.', 'ઉત્તર ગુજરાતના હિંમતનગરની મોતીપુરા જી.આઈ.ડી.સી.થી કાર્યરત, રોડ માર્ગે ડિસ્પેચ.'],
  why4t: ['Direct communication', 'સીધો સંપર્ક'],
  why4: ['Talk to us directly about products, quantities and delivery. Website enquiries reach our team directly.',
    'ઉત્પાદનો, જથ્થો અને ડિલિવરી વિશે અમારી સાથે સીધી વાત કરો. વેબસાઇટ પરની પૂછપરછ સીધી અમારી ટીમ સુધી પહોંચે છે.'],
  statNatural: ['100% Natural', '100% કુદરતી'], statYears: ['Years of experience', 'વર્ષોનો અનુભવ'], statOrigin: ['Origin', 'ઉત્પત્તિ'],
  originsEyebrow: ['Pure from the field', 'ખેતરમાંથી સીધું'],
  originsTitle: ['Cotton from the heart of Gujarat', 'ગુજરાતના હૃદયમાંથી કપાસ'],
  originsText: ['Sharmila Cotton West sources cotton from the fields of North Gujarat, delivering mattresses, cushions and cotton products built for comfort and durability. Every product carries the warmth of a craft rooted in generations of cotton tradition.',
    'શર્મિલા કોટન વેસ્ટ ઉત્તર ગુજરાતના ખેતરોમાંથી કપાસ મેળવે છે, આરામ અને ટકાઉપણા માટે બનેલા ગાદલા, ઓશીકા અને કપાસ ઉત્પાદનો ઉપલબ્ધ કરાવે છે.'],
  ourProducts: ['Our products', 'અમારા ઉત્પાદનો'], highlights: ['Product highlights', 'મુખ્ય ઉત્પાદનો'], allProducts: ['All products', 'બધા ઉત્પાદનો'],
  productsSub: ['Browse our range. Contact us for current availability, rates and quantities.', 'અમારી શ્રેણી જુઓ. હાલની ઉપલબ્ધતા, ભાવ અને જથ્થા માટે અમારો સંપર્ક કરો.'],
  catalogueSoon: ['Product catalogue coming soon', 'ઉત્પાદન સૂચિ ટૂંક સમયમાં'],
  catalogueSoonText: ['Our product list is being prepared. Please contact us for current availability.', 'અમારી ઉત્પાદન સૂચિ તૈયાર થઈ રહી છે. હાલની ઉપલબ્ધતા માટે કૃપા કરી અમારો સંપર્ક કરો.'],
  journey: ['Moments from our journey', 'અમારી સફરની પળો'],
  journeyText: ['Photos from our premises, our people and the events along the way.', 'અમારા પરિસર, અમારા લોકો અને સફર દરમિયાનના પ્રસંગોની તસવીરો.'],
  seeMemories: ['See memories', 'યાદો જુઓ'], memoryPhoto: ['Memory photo', 'યાદગાર તસવીર'],
  talkTitle: ['Looking for cotton? Let’s talk.', 'કપાસ જોઈએ છે? ચાલો વાત કરીએ.'],
  talkCall: ['Send us an enquiry or call us directly — we will get back to you.', 'અમને પૂછપરછ મોકલો અથવા સીધો ફોન કરો — અમે તમારો સંપર્ક કરીશું.'],
  talkNoCall: ['Send us an enquiry — we will get back to you.', 'અમને પૂછપરછ મોકલો — અમે તમારો સંપર્ક કરીશું.'],
  sendEnquiry: ['Send enquiry', 'પૂછપરછ મોકલો'],

  // products
  catalogue: ['Catalogue', 'સૂચિ'],
  all: ['All', 'બધા'], searchProducts: ['Search products', 'ઉત્પાદનો શોધો'], filterCat: ['Filter by category', 'શ્રેણી મુજબ જુઓ'],
  productsError: ['Could not load products. Please try again later.', 'ઉત્પાદનો લોડ થઈ શક્યા નહીં. કૃપા કરી થોડી વાર પછી પ્રયાસ કરો.'],
  productsSoon: ['Products coming soon', 'ઉત્પાદનો ટૂંક સમયમાં'], askProducts: ['Ask about products', 'ઉત્પાદનો વિશે પૂછો'],
  productsSoonText: ['Our catalogue is being prepared. Please contact us for what is currently available.', 'અમારી સૂચિ તૈયાર થઈ રહી છે. હાલમાં શું ઉપલબ્ધ છે તે જાણવા અમારો સંપર્ક કરો.'],
  noMatch: ['No matching products', 'કોઈ મેળ ખાતું ઉત્પાદન નથી'], noMatchText: ['Try a different search or category.', 'બીજો શબ્દ અથવા શ્રેણી અજમાવો.'],
  soldIn: ['Sold in {unit}', 'વેચાણ એકમ: {unit}'], loading: ['Loading', 'લોડ થઈ રહ્યું છે'],

  // gallery / memories
  productGallery: ['Product gallery', 'ઉત્પાદન ગેલેરી'], gallerySub: ['A closer look at our products.', 'અમારા ઉત્પાદનો પર નજીકથી નજર.'],
  photosSoon: ['Photos coming soon', 'તસવીરો ટૂંક સમયમાં'],
  photosSoonText: ['Product photos will appear here once they are added.', 'ઉત્પાદનોની તસવીરો ઉમેરાયા પછી અહીં દેખાશે.'],
  view: ['View {x}', '{x} જુઓ'], photo: ['photo', 'તસવીર'], productPhoto: ['Product photo', 'ઉત્પાદનની તસવીર'],
  momentsTitle: ['Moments & memories', 'પળો અને યાદો'],
  memoriesSub: ['Our people, our premises and the occasions we celebrate together.', 'અમારા લોકો, અમારું પરિસર અને સાથે ઉજવેલા પ્રસંગો.'],
  memoriesSoon: ['Memories coming soon', 'યાદો ટૂંક સમયમાં'],
  memoriesSoonText: ['Photos from our journey will be shared here.', 'અમારી સફરની તસવીરો અહીં શેર કરવામાં આવશે.'],
  nPhotos: ['{n} photos', '{n} તસવીરો'], onePhoto: ['1 photo', '1 તસવીર'], moments: ['Moments', 'પળો'],

  // about
  aboutTitle: ['About {name}', '{name} વિશે'], aboutSub: ['A cotton business based in Himatnagar, Gujarat.', 'હિંમતનગર, ગુજરાત સ્થિત કપાસનો વ્યવસાય.'],
  whoWeAre: ['Who we are', 'અમે કોણ છીએ'], rooted: ['Rooted in Gujarat’s cotton belt', 'ગુજરાતના કપાસ પટ્ટામાં મૂળ ધરાવતો વ્યવસાય'],
  aboutPh: ['[About text – to be provided by {name}]', '[અમારા વિશે લખાણ – {name} દ્વારા આપવામાં આવશે]'],
  operates: ['{name} operates from {address}. For product details, quantities or dispatch, please get in touch.',
    '{name} {address} થી કાર્યરત છે. ઉત્પાદનની વિગતો, જથ્થો અથવા ડિસ્પેચ માટે કૃપા કરી સંપર્ક કરો.'],
  atGlance: ['At a glance', 'એક નજરે'], keyDetails: ['Key details', 'મુખ્ય વિગતો'],
  keyDetailsSub: ['Basic business information. More about our story and experience will be added here.', 'મૂળભૂત વ્યવસાય માહિતી. અમારી વાર્તા અને અનુભવ વિશે વધુ માહિતી અહીં ઉમેરાશે.'],
  location: ['Location', 'સ્થળ'], business: ['Business', 'વ્યવસાય'], cotton: ['Cotton', 'કપાસ'],

  // contact
  contactTitle: ['Get in touch', 'અમારો સંપર્ક કરો'],
  contactSub: ['Questions about products, quantities or dispatch? Send us a message.', 'ઉત્પાદનો, જથ્થો કે ડિસ્પેચ વિશે પ્રશ્નો છે? અમને સંદેશ મોકલો.'],
  address: ['Address', 'સરનામું'], phone: ['Phone', 'ફોન'], email: ['Email', 'ઈમેલ'], chatWa: ['Chat on WhatsApp', 'વૉટ્સઍપ પર વાત કરો'],
  callNow: ['Call now', 'હમણાં ફોન કરો'],
  replyNote: ['We will reply by phone or email. Fields marked * are required.', 'અમે ફોન અથવા ઈમેલથી જવાબ આપીશું. * વાળી વિગતો ફરજિયાત છે.'],
  thanks: ['Thank you!', 'આભાર!'], sent: ['Your enquiry has been sent. We will be in touch soon.', 'તમારી પૂછપરછ મોકલાઈ ગઈ છે. અમે ટૂંક સમયમાં સંપર્ક કરીશું.'],
  sendAnother: ['Send another', 'બીજી મોકલો'], yourName: ['Your name *', 'તમારું નામ *'], message: ['Message *', 'સંદેશ *'],
  msgPh: ['Which product, approximate quantity, delivery location…', 'કયું ઉત્પાદન, અંદાજિત જથ્થો, ડિલિવરીનું સ્થળ…'],
  phoneOrEmail: ['Please give a phone number or an email.', 'કૃપા કરી ફોન નંબર અથવા ઈમેલ આપો.'],
  sending: ['Sending…', 'મોકલી રહ્યા છીએ…'],
  errName: ['Please enter your name.', 'કૃપા કરી તમારું નામ લખો.'],
  errContact: ['Please give a phone number or an email so we can reply.', 'જવાબ આપી શકીએ તે માટે કૃપા કરી ફોન નંબર અથવા ઈમેલ આપો.'],
  errMsg: ['Please write a short message.', 'કૃપા કરી ટૂંકો સંદેશ લખો.'],

  // not found
  notFound: ['Page not found', 'પાનું મળ્યું નથી'], notFoundTitle: ['We couldn’t find that page', 'અમને તે પાનું મળ્યું નથી'],
  notFoundText: ['The link may be old or mistyped.', 'લિંક જૂની અથવા ખોટી લખાયેલી હોઈ શકે.'], goHome: ['Go to home page', 'હોમ પેજ પર જાઓ'],
};

const Ctx = createContext(null);

function initial() {
  try { const v = localStorage.getItem(STORE); if (v === 'gu' || v === 'en') return v; } catch { /* storage blocked */ }
  return 'en';
}

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(initial);
  const setLang = useCallback(l => { setLangState(l); try { localStorage.setItem(STORE, l); } catch { /* ignore */ } }, []);
  useEffect(() => { document.documentElement.lang = lang === 'gu' ? 'gu' : 'en-GB'; }, [lang]);
  const value = useMemo(() => {
    const i = lang === 'gu' ? 1 : 0;
    const t = (key, vars) => {
      const e = T[key]; let s = e ? e[i] : key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(v);
      return s;
    };
    // Choose the Gujarati value when Gujarati is selected and it exists
    const pick = (en, gu) => (lang === 'gu' && gu ? gu : en);
    return { lang, setLang, t, pick };
  }, [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx) || { lang: 'en', setLang: () => {}, t: k => (T[k] ? T[k][0] : k), pick: en => en };
}

export function LangSwitch({ className = '' }) {
  const { lang, setLang, t } = useLang();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('language')}>
      <button type="button" className={`lang-btn${lang === 'en' ? ' active' : ''}`} aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">EN</button>
      <button type="button" className={`lang-btn${lang === 'gu' ? ' active' : ''}`} aria-pressed={lang === 'gu'} onClick={() => setLang('gu')} lang="gu">ગુજ</button>
    </div>
  );
}
