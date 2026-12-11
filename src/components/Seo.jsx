import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { SEO } from '../lib/content';
import { MAIN_URL, ORGANIZER_SITE, ORGANIZER_URL } from '../lib/organizerSite';
import { SITE_COVER_URL } from '../lib/categories';

// Pages on organizer.zaniheza.com get their own address in link previews and search
const SITE = ORGANIZER_SITE ? ORGANIZER_URL : MAIN_URL;
// The site's own share image is its main cover (the hero image).
const DEFAULT_IMAGE = SITE_COVER_URL;

export default function Seo({ title, description, image, noindex = false, jsonLd }) {
  const { pathname } = useLocation();
  const fullTitle = title ? `${title} | ZaNiheza` : SEO.title;
  const desc = description || SEO.description;
  // og:image needs a full URL: a relative path is resolved against the main site.
  const img = image ? (image.startsWith('/') ? `${MAIN_URL}${image}` : image) : DEFAULT_IMAGE;
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={`${SITE}${pathname}`} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={`${SITE}${pathname}`} />
      <meta property="og:image" content={img} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={img} />
      {noindex && <meta name="robots" content="noindex" />}
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
}
