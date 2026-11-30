import { createContext, useContext, useEffect, useState } from 'react';
import { getSite } from '../lib/api.js';
import { isReal, prettyPhone } from '../lib/format.js';
import { useLang } from '../lib/i18n.jsx';

const Ctx = createContext({ site: {}, loaded: false });

// Indian mobile/landline digits -> E.164-ish "91XXXXXXXXXX"
export function intlDigits(v) {
  if (!isReal(v)) return '';
  let d = String(v).replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 ? d : '';
}

export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: {}, loaded: false });
  useEffect(() => {
    getSite().then(s => setState({ site: s || {}, loaded: true })).catch(() => setState({ site: {}, loaded: true, error: true }));
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

/** Site profile plus derived contact links. Placeholder values ("[ ... ]") are treated as missing. */
export function useSite() {
  const { site, loaded, error } = useContext(Ctx);
  const name = isReal(site.company_name) ? site.company_name : 'Sharmila Cotton West';
  const phoneDigits = intlDigits(site.phone);
  const waDigits = intlDigits(site.whatsapp) || phoneDigits; // WhatsApp falls back to the phone number
  return {
    site, loaded, error, name,
    nameGu: isReal(site.company_name_gu) ? site.company_name_gu : '',
    tagline: isReal(site.tagline) ? site.tagline : '',
    phone: phoneDigits ? prettyPhone(site.phone) : '',
    tel: phoneDigits ? `tel:+${phoneDigits}` : '',
    whatsapp: waDigits ? `https://wa.me/${waDigits}` : '',
    email: isReal(site.email) ? site.email : '',
    address: isReal(site.address) ? site.address : 'GIDC, Motipura, Himatnagar, Gujarat 383001',
    mapsUrl: isReal(site.maps_url) ? site.maps_url : '',
    about: isReal(site.about) ? site.about : '',
  };
}

/** Address in the selected language (the standard company address has a Gujarati version). */
export function useAddress() {
  const { address } = useSite();
  const { lang, t } = useLang();
  const isDefault = /^GIDC,\s*Motipura/i.test(address || '');
  return lang === 'gu' && isDefault ? t('defaultAddress') : address;
}
