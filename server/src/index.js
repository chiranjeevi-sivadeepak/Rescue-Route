import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { ZodError } from 'zod';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';

import stateRouter from './routes/state.js';
import requestsRouter from './routes/requests.js';
import sosRouter from './routes/sos.js';
import roadsRouter from './routes/roads.js';
import broadcastRouter from './routes/broadcast.js';
import floodRouter from './routes/flood.js';
import weatherRouter from './routes/weather.js';
import tickRouter, { advanceDeliveriesTick } from './routes/tick.js';
import deliveriesRouter from './routes/deliveries.js';
import { runWeatherAgent } from './agents/weatherAgent.js';
import { auth } from './lib/auth.js';

const app = express();
const PORT = Number(process.env.PORT) || 4001;
const PRODUCTION_CLIENT_URL = 'https://rescue-route-beta.vercel.app';
const CLIENT_URL = process.env.CLIENT_URL || PRODUCTION_CLIENT_URL;

app.use(helmet());
app.use(
  cors({
    origin: [CLIENT_URL, PRODUCTION_CLIENT_URL, 'http://localhost:3002', 'http://127.0.0.1:3002'],
    credentials: true,
  })
);
app.use(morgan('dev'));
app.all('/api/auth/*', toNodeHandler(auth));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'reliefswarm-server', timestamp: new Date().toISOString() });
});

app.use('/api', async (req, res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    req.authSession = session;
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/state', stateRouter);
app.use('/api/requests', requestsRouter);
app.use('/api/sos', sosRouter);
app.use('/api/roads', roadsRouter);
app.use('/api/broadcast', broadcastRouter);
app.use('/api/flood', floodRouter);
app.use('/api/weather', weatherRouter);
app.use('/api/tick', tickRouter);
app.use('/api/deliveries', deliveriesRouter);

// Centralized Express error-handling middleware (including Zod validation errors)
app.use((err, req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  console.error('[Server Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal Server Error',
  });
});

app.listen(PORT, () => {
  console.log(`ReliefSwarm Express API listening on http://localhost:${PORT}`);

  const syncWeather = async () => {
    try {
      await runWeatherAgent();
    } catch (err) {
      console.error('[Weather Monitor]', err.message);
    }
  };

  syncWeather();
  setInterval(syncWeather, 5 * 60 * 1000);

  // Lightweight background ticker loop advancing IN_TRANSIT deliveries every 3 seconds
  setInterval(async () => {
    try {
      await advanceDeliveriesTick();
    } catch (err) {
      // Avoid crashing background loop if DB is temporarily unavailable
      if (process.env.NODE_ENV === 'development') {
        console.warn('[Tick Loop]', err.message);
      }
    }
  }, 3000);
});
