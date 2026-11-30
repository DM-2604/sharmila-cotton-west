import { Link } from 'react-router-dom';
import { SceneArt } from './CottonMark.jsx';
import { useLang } from '../lib/i18n.jsx';

// Pick a placeholder illustration that matches the product when there is no photo
function artFor(p) {
  const s = `${p.name} ${p.name_gu || ''} ${p.category || ''}`.toLowerCase();
  if (/foam|ફોમ/.test(s)) return 'foam';
  if (/mattress|gadla|gadda|ગાદ/.test(s)) return 'hero';
  if (/cushion|pillow|કુશન|ઓશી/.test(s)) return 'memories';
  return 'cotton';
}

export default function ProductCard({ p }) {
  const { t, lang } = useLang();
  // Selected language first, the other one underneath
  const main = lang === 'gu' && p.name_gu ? p.name_gu : p.name;
  const sub = lang === 'gu' ? p.name : p.name_gu;
  return (
    <article className="pc lift">
      <div className={`pc__img ${p.image_url ? '' : 'pc__img--empty'}`}>
        {p.image_url
          ? <img src={p.image_url} alt={main} loading="lazy" />
          : <><SceneArt kind={artFor(p)} /><span className="pc__soon">{t('noImage')}</span></>}
        {p.category && <span className="pc__cat">{p.category}</span>}
      </div>
      <div className="pc__body">
        <h3 lang={lang === 'gu' && p.name_gu ? 'gu' : 'en'}>{main}</h3>
        {sub && sub !== main && <p className="pc__alt" lang={lang === 'gu' ? 'en' : 'gu'}>{sub}</p>}
        {p.description && <p className="pc__desc">{p.description}</p>}
        <div className="pc__meta">
          {p.unit ? <span>{t('soldIn', { unit: p.unit })}</span> : <span />}
          <Link to="/contact" className="pc__ask">{t('enquire')}</Link>
        </div>
      </div>
    </article>
  );
}
