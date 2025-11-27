import express from 'express';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import phonePeRoutes from './routes/phonepe.routes.js';

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(pinoHttp({ logger }));

// Serve static test UI
app.use(express.static('public'));

// API Routes
app.use('/api/phonepe', phonePeRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'phonepe-payment-plugin' });
});

// Debug endpoint (remove in production)
app.get('/debug/config', (req, res) => {
  res.json({
    merchantId: env.PHONEPE_MERCHANT_ID,
    saltKeyLength: env.PHONEPE_SALT_KEY.length,
    saltIndex: env.PHONEPE_SALT_INDEX,
    baseUrl: env.PHONEPE_BASE_URL,
    mode: env.PHONEPE_MODE,
    callbackUrl: env.BACKEND_CALLBACK_URL,
    redirectUrl: env.FRONTEND_REDIRECT_URL,
  });
});

// Start server
const PORT = parseInt(env.PORT);
app.listen(PORT, () => {
  logger.info(`🚀 PhonePe Payment Plugin running on port ${PORT}`);
  logger.info(`📱 Test UI: http://localhost:${PORT}`);
  logger.info(`🔧 Mode: ${env.PHONEPE_MODE}`);
});
