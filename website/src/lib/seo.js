// SEO for the public site (single-page app): keeps <title>, description, canonical URL, Open Graph /
// Twitter tags and robots in step with the current page, and publishes the business as schema.org JSON-LD.
export const SITE_URL = 'https://sharmila-cotton-west.pages.dev';
export const DEFAULT_DESC = 'Cotton mattresses, cushions, foam mattresses, pillows and cotton from Himatnagar, Gujarat. See our products and get in touch.';

function meta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}
function link(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) { el = document.createElement('link'); el.rel = rel; document.head.appendChild(el); }
  el.href = href;
}

/** Apply page metadata. `path` is the route ("/products"); `noindex` for 404 and the staff panel. */
export function applySeo({ title, description = DEFAULT_DESC, path = '/', noindex = false, locale = 'en_IN' }) {
  document.title = title;
  const url = SITE_URL + (path === '/' ? '/' : path.replace(/\/+$/, ''));
  meta('name', 'description', description);
  meta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
  link('canonical', url);
  meta('property', 'og:title', title);
  meta('property', 'og:description', description);
  meta('property', 'og:url', url);
  meta('property', 'og:locale', locale);
  meta('name', 'twitter:title', title);
  meta('name', 'twitter:description', description);
}

/** schema.org LocalBusiness built from the live site settings (phone/address come from Settings, not the code). */
export function applyBusinessJsonLd(site) {
  const data = {
    '@context': 'https://schema.org',
    '@type': ['LocalBusiness', 'Store'],
    '@id': SITE_URL + '/#business',
    name: site.name,
    alternateName: site.nameGu || undefined,
    description: DEFAULT_DESC,
    url: SITE_URL + '/',
    image: SITE_URL + '/og-image.jpg',
    logo: SITE_URL + '/icon-512.png',
    telephone: site.tel ? site.tel.replace(/^tel:/, '') : undefined,
    email: site.email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: (site.address || '').split(/\n|,\s*Himatnagar/i)[0].trim() || undefined,
      addressLocality: 'Himatnagar',
      addressRegion: 'Gujarat',
      postalCode: '383001',
      addressCountry: 'IN',
    },
    areaServed: ['Himatnagar', 'Sabarkantha', 'Gujarat'],
    hasMap: site.mapsUrl || undefined,
    sameAs: site.whatsapp ? [site.whatsapp] : undefined,
    knowsAbout: ['Cotton mattresses', 'Cushions', 'Foam mattresses', 'Pillows', 'Cotton'],
  };
  let el = document.getElementById('ld-business');
  if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld-business'; document.head.appendChild(el); }
  el.textContent = JSON.stringify(data);
}
