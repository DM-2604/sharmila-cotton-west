import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useSite, useAddress } from '../../components/SiteContext.jsx';
import { useLang } from '../../lib/i18n.jsx';
import { api } from '../../lib/api.js';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Contact() {
  const { name, nameGu, phone, tel, whatsapp, email, mapsUrl } = useSite();
  const address = useAddress();
  const { t, pick } = useLang();
  useTitle(t('contact'), `Contact ${name}, Motipura, Himatnagar, Gujarat 383001: call, WhatsApp or send an enquiry for cotton mattresses, cushions, pillows and cotton.`);

  const [f, setF] = useState({ name: '', phone: '', email: '', message: '' });
  const [st, setSt] = useState({ busy: false, ok: false, err: '' });
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return setSt({ err: t('errName') });
    if (!f.phone.trim() && !f.email.trim()) return setSt({ err: t('errContact') });
    if (!f.message.trim()) return setSt({ err: t('errMsg') });
    setSt({ busy: true });
    try {
      await api('/api/public/inquiry', { method: 'POST', body: f, auth: false });
      setSt({ ok: true });
      setF({ name: '', phone: '', email: '', message: '' });
    } catch (err) { setSt({ err: err.message }); }
  }

  const rows = [
    { icon: 'pin', label: t('address'), val: address },
    phone && { icon: 'phone', label: t('phone'), val: phone, href: tel },
    whatsapp && { icon: 'chat', label: t('whatsapp'), val: t('chatWa'), href: whatsapp, blank: true },
    email && { icon: 'mail', label: t('email'), val: email, href: `mailto:${email}` },
  ].filter(Boolean);

  return (
    <>
      <PageHero eyebrow={t('contact')} title={t('contactTitle')} sub={t('contactSub')} scene="page-contact" />

      <section className="pg-section">
        <div className="wrap pg-contact-grid">
          <Reveal className="pg-contact-info">
            <h2>{pick(name, nameGu)}</h2>
            {rows.map(({ icon, label, val, href, blank }) => (
              <div key={icon} className="pg-cinfo-row">
                <span className="pg-cinfo-ic"><Icon name={icon} size={18} /></span>
                <div>
                  <small>{label}</small>
                  {href
                    ? <a href={href} {...(blank ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{val}</a>
                    : <span>{val}</span>}
                  {icon === 'pin' && mapsUrl && (
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="pg-maps-link">
                      {t('openMaps')} <Icon name="external" size={13} />
                    </a>
                  )}
                </div>
              </div>
            ))}
            <div className="pg-cinfo-btns">
              {tel && <a href={tel} className="btn btn-primary magnetic"><Icon name="phone" size={16} /> {t('callNow')}</a>}
              {whatsapp && <a href={whatsapp} className="btn btn-gold magnetic" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={16} /> {t('whatsapp')}</a>}
            </div>
          </Reveal>

          <Reveal delay={80} className="pg-contact-form">
            <h2>{t('sendAnEnquiry')}</h2>
            <p className="muted">{t('replyNote')}</p>
            {st.ok ? (
              <div className="alert alert-ok" role="status">
                <b>{t('thanks')}</b> {t('sent')}
                <div style={{ marginTop: 12 }}><button type="button" className="btn btn-ghost btn-sm" onClick={() => setSt({})}>{t('sendAnother')}</button></div>
              </div>
            ) : (
              <form className="pg-form" onSubmit={submit} noValidate>
                <label className="field full"><span>{t('yourName')} <i className="req" aria-hidden="true">*</i></span>
                  <input value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} required />
                </label>
                <label className="field"><span>{t('phone')}</span>
                  <input type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={20} inputMode="tel" />
                </label>
                <label className="field"><span>{t('email')}</span>
                  <input type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} />
                </label>
                <label className="field full"><span>{t('message')} <i className="req" aria-hidden="true">*</i></span>
                  <textarea value={f.message} onChange={set('message')} rows={5} maxLength={2000} placeholder={t('msgPh')} required />
                </label>
                <p className="pg-form__hint full">{t('phoneOrEmail')}</p>
                {st.err && <div className="alert alert-error full" role="alert">{st.err}</div>}
                <div className="full">
                  <button type="submit" className="btn btn-primary btn-lg" disabled={st.busy}>
                    {st.busy ? t('sending') : t('sendEnquiry')} {!st.busy && <Icon name="arrow" size={16} />}
                  </button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
