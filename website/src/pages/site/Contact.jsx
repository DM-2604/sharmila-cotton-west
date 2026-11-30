import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Reveal from '../../components/Reveal.jsx';
import { useSite } from '../../components/SiteContext.jsx';
import { api } from '../../lib/api.js';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function Contact() {
  const { name, address, phone, tel, whatsapp, email, mapsUrl } = useSite();
  useTitle('Contact', `Contact ${name} – GIDC, Motipura, Himatnagar, Gujarat 383001.`);
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '' });
  const [st, setSt] = useState({ busy: false, ok: false, err: '' });
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return setSt({ err: 'Please enter your name.' });
    if (!f.phone.trim() && !f.email.trim()) return setSt({ err: 'Please give a phone number or an email so we can reply.' });
    if (!f.message.trim()) return setSt({ err: 'Please write a short message.' });
    setSt({ busy: true });
    try {
      await api('/api/public/inquiry', { method: 'POST', body: f, auth: false });
      setSt({ ok: true }); setF({ name: '', phone: '', email: '', message: '' });
    } catch (err) { setSt({ err: err.message }); }
  }

  return (
    <>
      <PageHero eyebrow="Contact" title="Get in touch">Questions about products, quantities or dispatch? Send us a message.</PageHero>
      <section className="section">
        <div className="wrap contact-grid">
          <Reveal className="contact-card">
            <h2>{name}</h2>
            <div className="contact-line"><span className="ic"><Icon name="pin" /></span><div><small>Address</small>{address}
              {mapsUrl && <div style={{ marginTop: 6 }}><a href={mapsUrl} target="_blank" rel="noopener noreferrer">Open in Google Maps <Icon name="external" size={14} /></a></div>}</div></div>
            {phone && <div className="contact-line"><span className="ic"><Icon name="phone" /></span><div><small>Phone</small><a href={tel}>{phone}</a></div></div>}
            {whatsapp && <div className="contact-line"><span className="ic"><Icon name="chat" /></span><div><small>WhatsApp</small><a href={whatsapp} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></div></div>}
            {email && <div className="contact-line"><span className="ic"><Icon name="mail" /></span><div><small>Email</small><a href={`mailto:${email}`}>{email}</a></div></div>}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18, position: 'relative', zIndex: 1 }}>
              {tel && <a href={tel} className="btn btn-gold"><Icon name="phone" size={18} /> Call now</a>}
              {whatsapp && <a href={whatsapp} className="btn btn-light" target="_blank" rel="noopener noreferrer"><Icon name="chat" size={18} /> WhatsApp</a>}
            </div>
          </Reveal>
          <Reveal className="form-card" delay={100}>
            <h2 style={{ fontSize: '1.6rem' }}>Send an enquiry</h2>
            <p className="muted">We will reply by phone or email. Fields marked * are required.</p>
            {st.ok ? (
              <div className="alert alert-ok" role="status"><b>Thank you!</b> Your enquiry has been sent. We will be in touch soon.
                <div style={{ marginTop: 10 }}><button className="btn btn-ghost btn-sm" onClick={() => setSt({})}>Send another</button></div></div>
            ) : (
              <form className="form-grid" onSubmit={submit} noValidate>
                <label className="field full"><span>Your name *</span><input value={f.name} onChange={set('name')} autoComplete="name" maxLength={120} required /></label>
                <label className="field"><span>Phone</span><input type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={20} inputMode="tel" /></label>
                <label className="field"><span>Email</span><input type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} /></label>
                <label className="field full"><span>Message *</span><textarea value={f.message} onChange={set('message')} rows={5} maxLength={2000} placeholder="Which product, approximate quantity, delivery location…" /></label>
                <div className="full" style={{ fontSize: '.85rem' }} ><span className="muted">Please give a phone number or an email.</span></div>
                {st.err && <div className="alert alert-error full" role="alert">{st.err}</div>}
                <div className="full"><button className="btn btn-primary" disabled={st.busy}>{st.busy ? 'Sending…' : 'Send enquiry'}</button></div>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}
