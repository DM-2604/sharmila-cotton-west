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
  heroPlace: ['Himatnagar, Gujarat', 'હિંમતનગર, ગુજરાત'],
  heroL1: ['Sleep on', 'શુદ્ધ કપાસની'], heroL2: ['pure cotton.', 'નિરાંતની ઊંઘ.'],
  heroLead: ['Cotton mattresses, cushions, foam mattresses, pillows and cotton from Himatnagar, Gujarat.',
    'હિંમતનગર, ગુજરાતથી કોટન ગાદલા, કુશન, ફોમ ગાદલા, ઓશીકા અને કપાસ.'],
  productsEyebrow: ['What we offer', 'અમારી પાસે શું છે'], productsTitle: ['Cotton products for the home', 'ઘર માટે કપાસના ઉત્પાદનો'],
  p1Name: ['Cotton mattress (gadla)', 'કોટન ગાદલું'],
  p1Desc: ['A tufted gadla in a printed cotton cover with piped edges. Ask us for sizes, fabrics and current rates.',
    'છાપેલા કોટન કવર અને પાઇપિંગવાળું ટફ્ટેડ ગાદલું. માપ, કાપડ અને હાલના ભાવ માટે અમને પૂછો.'],
  p2Name: ['Foam mattress', 'ફોમ ગાદલું'],
  p2Desc: ['Layered foam mattresses. Ask us for sizes, thickness and current rates.', 'સ્તરવાળા ફોમ ગાદલા. માપ, જાડાઈ અને હાલના ભાવ માટે અમને પૂછો.'],
  p3Name: ['Cushions & pillows', 'કુશન અને ઓશીકા'],
  p3Desc: ['Cushions and pillows in printed covers. Ask us for sizes, fabrics and current rates.', 'છાપેલા કવરમાં કુશન અને ઓશીકા. માપ, કાપડ અને હાલના ભાવ માટે અમને પૂછો.'],
  askPrice: ['Ask for price', 'ભાવ પૂછો'],
  storyEyebrow: ['Raw cotton', 'કાચો કપાસ'], storyTitle: ['Cotton at the heart of it', 'દરેક ઉત્પાદનના કેન્દ્રમાં કપાસ'],
  storyText: ['Cotton is our core business. Along with mattresses, cushions and pillows, we also supply cotton.',
    'કપાસ અમારો મુખ્ય વ્યવસાય છે. ગાદલા, કુશન અને ઓશીકા સાથે અમે કપાસ પણ પૂરો પાડીએ છીએ.'],
  storyText2: ['Based at GIDC, Motipura, Himatnagar in North Gujarat.', 'ઉત્તર ગુજરાતમાં જી.આઈ.ડી.સી., મોતીપુરા, હિંમતનગર ખાતે.'],
  ctaTitle: ['Looking for mattresses or cotton? Let’s talk.', 'ગાદલા કે કપાસ જોઈએ છે? ચાલો વાત કરીએ.'],
  enquiryForm: ['Enquiry form', 'પૂછપરછ ફોર્મ'], noImage: ['Photo coming soon', 'ફોટો ટૂંક સમયમાં'],
  openMenu: ['Open menu', 'મેનુ ખોલો'], closeMenu: ['Close menu', 'મેનુ બંધ કરો'],
  viewProducts: ['View Products', 'ઉત્પાદનો જુઓ'], contactUs: ['Contact Us', 'સંપર્ક કરો'], scrollCue: ['Scroll to content', 'નીચે જુઓ'],
  whyEyebrow: ['Why work with us', 'અમારી સાથે કેમ કામ કરવું'],
  whyTitle: ['Straightforward cotton trade, from Gujarat', 'ગુજરાતથી સીધો અને સરળ કપાસનો વેપાર'],
  whySub: ['We keep things simple: good communication, proper paperwork and dependable dispatch.',
    'અમે બધું સરળ રાખીએ છીએ: સારો સંવાદ, યોગ્ય કાગળો અને ભરોસાપાત્ર ડિસ્પેચ.'],
  why1t: ['Cotton is our focus', 'કપાસ અમારું મુખ્ય કામ'],
  whyMore: ['Products, quantities and rates on request.', 'ઉત્પાદનો, જથ્થો અને ભાવ વિનંતી પર.'],
  why1: ['Cotton is our core business, and our team works with it every day.', 'કપાસ અમારો મુખ્ય વ્યવસાય છે, અને અમારી ટીમ દરરોજ તેની સાથે કામ કરે છે.'],
  why2t: ['Clear, documented trade', 'સ્પષ્ટ અને દસ્તાવેજી વેપાર'],
  why2: ['Proper bills, e-way bills and transparent weights and rates on every dispatch.', 'દરેક ડિસ્પેચ પર યોગ્ય બિલ, ઈ-વે બિલ અને સ્પષ્ટ વજન તથા ભાવ.'],
  why3t: ['Based in Himatnagar', 'હિંમતનગરમાં સ્થિત'],
  why3: ['Operating from GIDC, Motipura, Himatnagar in North Gujarat, with dispatch by road.', 'ઉત્તર ગુજરાતના હિંમતનગરની મોતીપુરા જી.આઈ.ડી.સી.થી કાર્યરત, રોડ માર્ગે ડિસ્પેચ.'],
  why4t: ['Direct communication', 'સીધો સંપર્ક'],
  why4: ['Talk to us directly about products, quantities and delivery. Website enquiries reach our team directly.',
    'ઉત્પાદનો, જથ્થો અને ડિલિવરી વિશે અમારી સાથે સીધી વાત કરો. વેબસાઇટ પરની પૂછપરછ સીધી અમારી ટીમ સુધી પહોંચે છે.'],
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
  whoWeAre: ['Who we are', 'અમે કોણ છીએ'], rooted: ['Cotton products from North Gujarat', 'ઉત્તર ગુજરાતથી કપાસના ઉત્પાદનો'],
  aboutFallback: ['{name} deals in cotton mattresses, cushions, foam mattresses, pillows and cotton.',
    '{name} કોટન ગાદલા, કુશન, ફોમ ગાદલા, ઓશીકા અને કપાસનો વ્યવસાય કરે છે.'],
  operates: ['{name} operates from {address}. For product details, quantities or dispatch, please get in touch.',
    '{name} {address} થી કાર્યરત છે. ઉત્પાદનની વિગતો, જથ્થો અથવા ડિસ્પેચ માટે કૃપા કરી સંપર્ક કરો.'],
  atGlance: ['At a glance', 'એક નજરે'], keyDetails: ['Key details', 'મુખ્ય વિગતો'],
  keyDetailsSub: ['Basic business information.', 'મૂળભૂત વ્યવસાય માહિતી.'],
  location: ['Location', 'સ્થળ'], business: ['Business', 'વ્યવસાય'], cotton: ['Cotton', 'કપાસ'],
  businessValue: ['Cotton mattresses, cushions, foam mattresses, pillows and cotton', 'કોટન ગાદલા, કુશન, ફોમ ગાદલા, ઓશીકા અને કપાસ'],

  // contact
  contactTitle: ['Get in touch', 'અમારો સંપર્ક કરો'],
  contactSub: ['Questions about products, quantities or dispatch? Send us a message.', 'ઉત્પાદનો, જથ્થો કે ડિસ્પેચ વિશે પ્રશ્નો છે? અમને સંદેશ મોકલો.'],
  address: ['Address', 'સરનામું'], phone: ['Phone', 'ફોન'], email: ['Email', 'ઈમેલ'], chatWa: ['Chat on WhatsApp', 'વૉટ્સઍપ પર વાત કરો'],
  callNow: ['Call now', 'હમણાં ફોન કરો'],
  replyNote: ['We will reply by phone or email. Fields marked * are required.', 'અમે ફોન અથવા ઈમેલથી જવાબ આપીશું. * વાળી વિગતો ફરજિયાત છે.'],
  thanks: ['Thank you!', 'આભાર!'], sent: ['Your enquiry has been sent. We will be in touch soon.', 'તમારી પૂછપરછ મોકલાઈ ગઈ છે. અમે ટૂંક સમયમાં સંપર્ક કરીશું.'],
  sendAnother: ['Send another', 'બીજી મોકલો'], yourName: ['Your name', 'તમારું નામ'], message: ['Message', 'સંદેશ'],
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
