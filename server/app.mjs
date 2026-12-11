import { assistantMiddleware } from './assistant.mjs';
import { cropRecommendationMiddleware } from './croprec.mjs';
import { diseaseMiddleware } from './disease.mjs';
import { mandiMiddleware } from './mandi.mjs';
import { workflowMiddleware, userFromRequest } from './workflow.mjs';

const DAILY_ASSISTANT_LIMIT = 100;
const assistantUsage = new Map();

const sendJson = (res, status, value) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
};

/**
 * The Gemini assistant costs quota, so only signed-in accounts may use it,
 * with a per-account daily cap on top of the per-address limit in assistant.mjs.
 */
export async function assistantAccessMiddleware(req, res, next) {
  if (new URL(req.url, 'http://localhost').pathname !== '/api/assistant') return next();
  let user;
  try { user = await userFromRequest(req); }
  catch { return sendJson(res, 503, { error: 'MongoDB is unavailable. Check that the MongoDB service is running.' }); }
  if (!user) return sendJson(res, 401, { error: 'Sign in to use the AI assistant.' });
  const day = new Date().toISOString().slice(0, 10);
  const usage = assistantUsage.get(user.id);
  const count = usage?.day === day ? usage.count : 0;
  if (count >= DAILY_ASSISTANT_LIMIT) return sendJson(res, 429, { error: 'Daily AI assistant limit reached. Please try again tomorrow.' });
  assistantUsage.set(user.id, { day, count: count + 1 });
  return next();
}

const chain = [assistantAccessMiddleware, assistantMiddleware, mandiMiddleware, cropRecommendationMiddleware, diseaseMiddleware, workflowMiddleware];

/** All API routes as one Connect-style middleware, used by both Vite (dev) and server/index.mjs (standalone). */
export function apiMiddleware(req, res, next) {
  let index = 0;
  const step = (error) => {
    if (error) return next(error);
    const middleware = chain[index++];
    if (!middleware) return next();
    try {
      const result = middleware(req, res, step);
      if (result && typeof result.catch === 'function') result.catch(step);
    } catch (failure) { step(failure); }
  };
  step();
}
