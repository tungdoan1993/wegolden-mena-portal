/**
 * Asset passthrough for the Workers preview.
 * html_handling is "none", so a directory index is not served at the folder URL.
 * This rewrites only the unlisted event page. GitHub Pages serves that index
 * itself; production does not run this worker.
 */

const EVENT_SLUG = 'partner-league|ib-weekly-cash-event';

export function eventRequest(pathname) {
  const bare = pathname.match(new RegExp(`^/(en|ar|fa)/(?:${EVENT_SLUG})(?:/terms)?$`));
  if (bare) return { redirect: `${pathname}/` };
  const dir = pathname.match(new RegExp(`^/(en|ar|fa)/(?:${EVENT_SLUG})(?:/terms)?/$`));
  if (dir) return { pathname: `${pathname}index.html` };
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const event = eventRequest(url.pathname);
    if (event?.redirect) return Response.redirect(new URL(event.redirect, url), 308);
    if (event?.pathname) {
      url.pathname = event.pathname;
      return env.ASSETS.fetch(new Request(url, request));
    }
    return env.ASSETS.fetch(request);
  },
};
