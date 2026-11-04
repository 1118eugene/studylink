import app from './server.js';
import { healthcheck } from './lib/db.js';

let databaseReady;

function sendUnavailable(res, message) {
  res.statusCode = 503;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ message }));
}

function restoreApiPath(req) {
  const requestUrl = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`);
  const pathValues = requestUrl.searchParams.getAll('__api_path');
  if (pathValues.length === 0) return;

  const apiPath = pathValues[pathValues.length - 1].replace(/^\/+|\/+$/g, '');
  const pathSegments = apiPath ? apiPath.split('/') : [];
  if (pathSegments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw new Error('Invalid API path rewrite.');
  }

  requestUrl.searchParams.delete('__api_path');
  const query = requestUrl.searchParams.toString();
  req.url = `${apiPath ? `/api/${apiPath}` : '/api'}${query ? `?${query}` : ''}`;
}

export default async function handler(req, res) {
  try {
    restoreApiPath(req);
  } catch (error) {
    console.error('Invalid API path rewrite:', error);
    return res.status(400).json({ message: 'Invalid API request path.' });
  }

  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
    console.error('DATABASE_URL and AUTH_SECRET must be configured for the API deployment.');
    return sendUnavailable(res, 'The API is not configured.');
  }

  if (!databaseReady) {
    databaseReady = healthcheck().catch((error) => {
      databaseReady = undefined;
      throw error;
    });
  }

  try {
    await databaseReady;
    return app(req, res);
  } catch (error) {
    console.error('API database health check failed:', error);
    return sendUnavailable(res, 'The API database is unavailable.');
  }
}
