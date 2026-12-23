/** Normalises a site URL to an absolute http(s) URL with a trailing slash and no query/hash. */
export const normaliseSiteUrl = (input) => {
  const url = new URL(input);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`Site URL must use http or https: ${input}`);
  }
  url.search = '';
  url.hash = '';
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/`;
  return url.href;
};

const stripLeadingSlash = (path) => path.replace(/^\/+/, '');

/** Resolves a site-relative path (e.g. "gousto/") to an absolute URL under the site URL. */
export const absoluteUrl = (siteUrl, path = '') => new URL(stripLeadingSlash(path), siteUrl).href;

/** Resolves a site-relative path to a root-relative href that respects the deploy base path. */
export const sitePath = (basePath, path = '') => `${basePath}${stripLeadingSlash(path)}`;
