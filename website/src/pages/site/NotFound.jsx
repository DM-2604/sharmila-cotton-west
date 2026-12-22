import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
import { useLang } from '../../lib/i18n.jsx';

export default function NotFound() {
  const { t } = useLang();
  useTitle(t('notFound'), undefined, { noindex: true });
  return (
    <>
      <PageHero eyebrow="404" title={t('notFound')} sub={t('notFoundText')} scene="page-404" />
      <section className="pg-section">
        <div className="wrap">
          <EmptyState art="page-404" title={t('notFoundTitle')} action={<Link className="btn btn-primary" to="/">{t('goHome')}</Link>}>
            {t('notFoundText')}
          </EmptyState>
        </div>
      </section>
    </>
  );
}
