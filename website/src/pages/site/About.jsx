import { Link } from 'react-router-dom';
import Reveal from '../../components/Reveal.jsx';
import Icon from '../../components/Icon.jsx';
import CottonMark from '../../components/CottonMark.jsx';
import { useSite } from '../../components/SiteContext.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';

export default function About() {
  const { name, about, address, site } = useSite();
  useTitle('About', `About ${name}, a cotton business at GIDC, Motipura, Himatnagar, Gujarat.`);
  return (
    <>
      <PageHero eyebrow="About us" title={`About ${name}`}>A cotton business based in Himatnagar, Gujarat.</PageHero>
      <section className="section">
        <div className="wrap split">
          <Reveal>
            <span className="eyebrow">Who we are</span>
            <h2 style={{ fontSize: 'clamp(1.8rem,3.2vw,2.5rem)' }}>Rooted in Gujarat’s cotton belt</h2>
            {about
              ? about.split(/\n{2,}/).map((para, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{para}</p>)
              : <p className="ph">[About text – to be provided by {name}]</p>}
            <p>{name} operates from {address}. For product details, quantities or dispatch, please get in touch.</p>
            <Link to="/contact" className="btn btn-primary">Contact us <Icon name="arrow" size={18} /></Link>
          </Reveal>
          <Reveal delay={120}>
            <div className="about-art"><CottonMark size={260} /></div>
          </Reveal>
        </div>
      </section>
      <section className="section section-linen">
        <div className="wrap split">
          <Reveal className="section-head" style={{ marginBottom: 0 }}>
            <span className="eyebrow">At a glance</span>
            <h2>Key details</h2>
            <p>Basic business information. More about our story and experience will be added here.</p>
          </Reveal>
          <Reveal className="facts" delay={100}>
            <div><Icon name="pin" /><span><b>Location</b>{address}</span></div>
            <div><Icon name="leaf" /><span><b>Business</b>Cotton</span></div>
            {site.gstin && <div><Icon name="bill" /><span><b>GSTIN</b>{site.gstin}</span></div>}
          </Reveal>
        </div>
      </section>
    </>
  );
}
