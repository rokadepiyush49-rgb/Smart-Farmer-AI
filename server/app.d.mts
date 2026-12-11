import type { IncomingMessage, ServerResponse } from 'node:http';
export function apiMiddleware(req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void): void;
