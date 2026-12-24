/** 301s www.<domain>/<path>?<query> (http or https) to https://<domain>/<path>?<query>. */
export const canonicalUrl = (input) => {
  const url = new URL(input);
  url.protocol = 'https:';
  url.hostname = url.hostname.replace(/^www\./, '');
  url.port = '';
  return url.href;
};

export default {
  fetch: (request) => Response.redirect(canonicalUrl(request.url), 301),
};
