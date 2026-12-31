// Shared samples keep their English URL. An explicit choice takes priority.
(() => {
  const url = new URL(location.href);
  const preference = url.searchParams.get('lang') || navigator.language;
  if (!/^fr(?:-|$)/i.test(preference)) return;
  if (!/^\/work\/(?:bec-bain|heron-song|sunnow|lantern-quay|elevation|a-ton-tour|et-derriere|ligne-d-or)\/(?:index\.html)?$/.test(url.pathname)) return;
  url.pathname = url.pathname.replace(/(?:index\.html)?$/, 'fr/');
  url.searchParams.delete('lang');
  location.replace(url.href);
})();
