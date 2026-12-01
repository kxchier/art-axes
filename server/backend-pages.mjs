// The backend host serves Community APIs only; all page visits belong on GitHub.
export function redirectBackendPage(request) {
  const url=new URL(request.url);
  if(url.pathname==='/api/publications'||url.pathname.startsWith('/api/publications/'))return null;
  const target=new URL('https://kxchier.github.io/art-axes/');
  target.search=url.search;
  return Response.redirect(target.href,302);
}
