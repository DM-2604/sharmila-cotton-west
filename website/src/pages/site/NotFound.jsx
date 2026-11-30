import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { useLang } from '../../lib/i18n.jsx';
export default function NotFound() {
  const { t } = useLang();
  useTitle(t('notFound'));
  return (<><PageHero title={t('notFound')} art="leaves" /><section className="section"><div className="wrap">
    <EmptyState title={t('notFoundTitle')} action={<Link className="btn btn-primary" to="/">{t('goHome')}</Link>}>{t('notFoundText')}</EmptyState>
  </div></section></>);
}
