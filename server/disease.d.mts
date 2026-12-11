import type { IncomingMessage, ServerResponse } from "node:http";

export function diseaseMiddleware(req: IncomingMessage, res: ServerResponse, next: () => void): void;
