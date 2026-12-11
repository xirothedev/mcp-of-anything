export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => '&#' + char.charCodeAt(0) + ';');
}

export function page(title: string, body: string): string {
  const safeTitle = escapeHtml(title);
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' +
    safeTitle +
    '</title>' +
    '<style>body{font-family:ui-sans-serif,system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem;line-height:1.5}' +
    'button{font:inherit;padding:.4rem .9rem;margin-right:.5rem}label{display:block;margin:.3rem 0}</style>' +
    '</head><body>' +
    body +
    '</body></html>'
  );
}

export function htmlResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}
