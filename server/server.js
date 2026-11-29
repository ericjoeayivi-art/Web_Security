import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import { requireSupabaseServerConfig } from './config/supabase.js';

const app = express();
const port = Number(process.env.PORT || 5000);

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'same-site' }
}));
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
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

try {
  requireSupabaseServerConfig();
} catch (error) {
  console.warn(`Startup warning: ${error.message}`);
}

app.listen(port, () => {
  console.log(`Secure management API listening on port ${port}`);
});

export default app;
