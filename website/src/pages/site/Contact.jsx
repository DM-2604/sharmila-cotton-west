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
  useTitle(t('contact'), `Contact ${name} – GIDC, Motipura, Himatnagar, Gujarat 383001.`);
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
      setSt({ ok: true }); setF({ name: '', phone: '', email: '', message: '' });
    } catch (err) { setSt({ err: err.message }); }
  }

  return (
    <>
      <PageHero eyebrow={t('contact')} title={t('contactTitle')} art="yarn">{t('contactSub')}</PageHero>
      <section className="section">
        <div className="wrap contact-grid">
          <Reveal className="contact-card">
            <h2>{pick(name, nameGu)}</h2>
            <div className="contact-line"><span className="ic"><Icon name="pin" /></span><div><small>{t('address')}</small>{address}
              {mapsUrl && <div style={{ marginTop: 6 }}><a href={mapsUrl} target="_blank" rel="noopener noreferrer">{t('openMaps')} <Icon name="external" size={14} /></a></div>}</div></div>
            {phone && <div className="contact-line"><span className="ic"><Icon name="phone" /></span><div><small>{t('phone')}</small><a href={tel}>{phone}</a></div></div>}
            {whatsapp && <div className="contact-line"><span className="ic"><Icon name="chat" /></span><div><small>{t('whatsapp')}</small><a href={whatsapp} target="_blank" rel="noopener noreferrer">{t('chatWa')}</a></div></div>}
            {email && <div className="contact-line"><span className="ic"><Icon name="mail" /></span><div><small>{t('email')}</small><a href={`mailto:${email}`}>{email}</a></div></div>}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18, position: 'relative', zIndex: 1 }}>
              {tel && <a href={tel} className="btn btn-gold"><Icon name="phone" size={18} /> {t('callNow')}</a>}
              {whatsapp && <a href={whatsapp} className="btn btn-light" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={18} /> {t('whatsapp')}</a>}
            </div>
          </Reveal>
          <Reveal className="form-card" delay={100}>
            <h2 style={{ fontSize: '1.6rem' }}>{t('sendAnEnquiry')}</h2>
            <p className="muted">{t('replyNote')}</p>
            {st.ok ? (
              <div className="alert alert-ok" role="status"><b>{t('thanks')}</b> {t('sent')}
                <div style={{ marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => setSt({})}>{t('sendAnother')}</button></div></div>
            ) : (
              <form className="form-grid" onSubmit={submit} noValidate>
                <label className="field full"><span>{t('yourName')}</span><input value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} required /></label>
                <label className="field"><span>{t('phone')}</span><input type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={20} inputMode="tel" /></label>
                <label className="field"><span>{t('email')}</span><input type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} /></label>
                <label className="field full"><span>{t('message')}</span><textarea value={f.message} onChange={set('message')} rows={5} maxLength={2000} placeholder={t('msgPh')} /></label>
                <div className="full" style={{ fontSize: '.85rem' }} ><span className="muted">{t('phoneOrEmail')}</span></div>
                {st.err && <div className="alert alert-error full" role="alert">{st.err}</div>}
                <div className="full"><button className="btn btn-primary" disabled={st.busy}>{st.busy ? t('sending') : t('sendEnquiry')}</button></div>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
