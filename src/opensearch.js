// The OpenSearch descriptor of translate.flisk.si: lets a browser (Dia, Chrome, Edge, Firefox) add the site as a
// search engine with one click. Served at /opensearch.xml and advertised by a <link rel="search"> tag on the pages.
// The template sends only q: the target language then comes from the browser's Accept-Language header.
export const OPENSEARCH_TYPE = 'application/opensearchdescription+xml';

export const openSearchXml = (origin) => {
  const base = String(origin).replace(/\/+$/, '');
  return `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/" xmlns:moz="http://www.mozilla.org/2006/browser/search/">
  <ShortName>flisk translate</ShortName>
  <Description>Translate text into your language from the address bar. Free, no sign-in, no tracking ads.</Description>
  <Tags>translate translation language flisk</Tags>
  <InputEncoding>UTF-8</InputEncoding>
  <Image width="16" height="16" type="image/png">${base}/icon-16.png</Image>
  <Url type="text/html" method="get" template="${base}/?q={searchTerms}"/>
  <moz:SearchForm>${base}/</moz:SearchForm>
</OpenSearchDescription>
`;
};

// Relative, so it works on whatever origin serves the page (translate.flisk.si, or a local dev server).
export const SEARCH_LINK = `<link rel="search" type="${OPENSEARCH_TYPE}" title="flisk translate" href="/opensearch.xml">`;
