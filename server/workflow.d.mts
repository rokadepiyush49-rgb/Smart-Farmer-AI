import type { IncomingMessage, ServerResponse } from 'node:http';
export function workflowMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void>;
