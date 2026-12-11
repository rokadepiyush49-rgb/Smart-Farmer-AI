import type { IncomingMessage, ServerResponse } from "node:http";

export function assistantMiddleware(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
): void;
