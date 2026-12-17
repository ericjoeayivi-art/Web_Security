import './config/env.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import operationsRouter from './routes/operations.js';
import dashboardRouter from './routes/dashboard.js';
import hostelRouter from './routes/hostel.js';

const app = express();
const port = Number(process.env.PORT || 5000);

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-site' }
}));
const configuredClientOrigin = process.env.CLIENT_ORIGIN
  || (process.env.NODE_ENV !== 'production' ? 'http://localhost:5173' : null);
const deploymentClientOrigin = process.env.NODE_ENV === 'production'
  && /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(configuredClientOrigin || '')
  ? null
  : configuredClientOrigin;
const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL
].filter(Boolean).map((host) => `https://${host}`);
const allowedClientOrigins = new Set([
  deploymentClientOrigin,
  ...vercelOrigins
].filter(Boolean));
app.use(cors({
  origin(origin, callback) {
    const localAlias = process.env.NODE_ENV !== 'production'
      && configuredClientOrigin === 'http://localhost:5173'
      && origin === 'http://127.0.0.1:5173';
    if (!origin || allowedClientOrigins.has(origin) || localAlias) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
}));
app.use(compression());
app.use(express.json({ limit: '100kb' }));
app.use(pinoHttp({
  redact: ['req.headers.authorization', 'req.body.password']
}));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/operations', operationsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/hostel', hostelRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((error, req, res, next) => {
  req.log?.error({ err: error }, 'Unhandled application error');
  res.status(error.status || 500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : error.message
  });
});

app.listen(port, () => {
  console.log(`Secure management API listening on port ${port}`);
});

export default app;
