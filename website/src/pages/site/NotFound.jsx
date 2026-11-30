import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import { PageHero, useTitle } from './SiteLayout.jsx';
export default function NotFound() {
  useTitle('Page not found');
  return (<><PageHero title="Page not found" /><section className="section"><div className="wrap">
    <EmptyState title="We couldn’t find that page" action={<Link className="btn btn-primary" to="/">Go to home page</Link>}>The link may be old or mistyped.</EmptyState>
  </div></section></>);
}
