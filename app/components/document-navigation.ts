type NavigationClick = {
  button: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  defaultPrevented?: boolean;
};

/** Reload public pages while retaining section links and normal browser shortcuts. */
export function documentNavigationUrl(href: string, currentHref: string, click: NavigationClick, target = "", download = false) {
  if (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return null;
  if (download || (target && target.toLowerCase() !== "_self")) return null;
  const current = new URL(currentHref);
  const next = new URL(href, current);
  if (next.origin !== current.origin || !["http:", "https:"].includes(next.protocol)) return null;
  if ([current.pathname, next.pathname].some(path => /^\/(admin|logo|api|_next)(\/|$)/.test(path))) return null;
  if (next.pathname === current.pathname && next.search === current.search) return null;
  return next.href;
}
