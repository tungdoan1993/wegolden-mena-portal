/**
 * Asset passthrough for the Workers preview.
 * html_handling is "none", so a directory index is not served at the folder URL.
 * This rewrites only the unlisted event page. GitHub Pages serves that index
 * itself; production does not run this worker.
 */

export function eventRequest(pathname) {
  const bare = pathname.match(/^\/(en|ar|fa)\/ib-weekly-cash-event(\/terms)?$/);
  if (bare) return { redirect: `${pathname}/` };
  const dir = pathname.match(/^\/(en|ar|fa)\/ib-weekly-cash-event(\/terms)?\/$/);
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
