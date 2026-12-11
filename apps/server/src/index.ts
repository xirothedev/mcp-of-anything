import { createMcpHandler } from 'agents/mcp/server';
import { createMcpServer } from './mcp';

export default createMcpHandler(() => createMcpServer(), { route: '/mcp' });
