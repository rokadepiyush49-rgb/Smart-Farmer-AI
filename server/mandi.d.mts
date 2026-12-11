import type { IncomingMessage, ServerResponse } from "node:http";

export function mandiMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void): void;
