export default {
  async fetch(): Promise<Response> {
    return new Response('mcp-of-anything auth', { status: 200 });
  },
};
