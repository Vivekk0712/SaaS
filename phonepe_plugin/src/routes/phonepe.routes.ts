import { Router } from 'express';
import type { Request, Response } from 'express';
import { PhonePeService } from '../services/phonepe.service.js';
import { PaymentRequestSchema } from '../domain/payment.types.js';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

const router = Router();
const phonePeService = new PhonePeService();

/**
 * POST /api/phonepe/pay
 * Initiate a payment
 */
router.post('/pay', async (req: Request, res: Response) => {
  try {
    const validatedRequest = PaymentRequestSchema.parse(req.body);
    const result = await phonePeService.initiatePayment(validatedRequest);
    
    res.json({
      success: true,
      checkoutUrl: result.checkoutUrl,
      transactionId: result.transactionId,
    });
  } catch (error: any) {
    logger.error({ 
      error: error.message,
      stack: error.stack,
      response: error.response?.data,
      status: error.response?.status,
    }, 'Payment initiation failed');
    
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Payment initiation failed',
      details: error.response?.data || undefined,
    });
  }
});

/**
 * POST /api/phonepe/callback
 * Receive callback from PhonePe
 */
router.post('/callback', (req: Request, res: Response) => {
  try {
    const base64Response = req.body.response;
    const receivedChecksum = req.headers['x-verify'] as string;

    if (!phonePeService.verifyCallback(base64Response, receivedChecksum)) {
      logger.error('Invalid callback signature');
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }

    const decodedResponse = JSON.parse(Buffer.from(base64Response, 'base64').toString());
    const transactionId = decodedResponse.data.merchantTransactionId;

    logger.info({ transactionId, status: decodedResponse.data.state }, 'Payment callback received');

    // Redirect user to frontend status page
    res.redirect(`${env.FRONTEND_REDIRECT_URL}?transactionId=${transactionId}`);
  } catch (error) {
    logger.error({ error }, 'Callback processing failed');
    res.status(500).json({ success: false, message: 'Callback processing failed' });
  }
});

/**
 * GET /api/phonepe/status/:transactionId
 * Check payment status
 */
router.get('/status/:transactionId', async (req: Request, res: Response) => {
  try {
    const { transactionId } = req.params;
    const status = await phonePeService.checkPaymentStatus(transactionId);
    
    res.json(status);
  } catch (error) {
    logger.error({ error }, 'Status check failed');
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Status check failed',
    });
  }
});

export default router;
