export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'mcp-of-anything-server' });
    }
    return new Response('mcp-of-anything server', { status: 200 });
  },
};
