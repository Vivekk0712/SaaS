import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { generateChecksum, verifyChecksum } from '../utils/checksum.js';
import type {
  PaymentRequest,
  PhonePePaymentPayload,
  PhonePePaymentResponse,
  PhonePeStatusResponse,
  PaymentStatus,
} from '../domain/payment.types.js';

export class PhonePeService {
  private readonly baseUrl: string;
  private readonly merchantId: string;

  constructor() {
    this.baseUrl = env.PHONEPE_BASE_URL;
    this.merchantId = env.PHONEPE_MERCHANT_ID;
  }

  /**
   * Initiate a payment request
   */
  async initiatePayment(request: PaymentRequest): Promise<{ checkoutUrl: string; transactionId: string }> {
    const transactionId = request.merchantTransactionId || `TXN_${uuidv4()}`;
    
    const payload: PhonePePaymentPayload = {
      merchantId: this.merchantId,
      merchantTransactionId: transactionId,
      merchantUserId: `USER_${uuidv4()}`,
      amount: request.amount,
      redirectUrl: env.FRONTEND_REDIRECT_URL,
      redirectMode: 'REDIRECT',
      callbackUrl: env.BACKEND_CALLBACK_URL,
      paymentInstrument: {
        type: 'PAY_PAGE',
      },
    };

    const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
    const endpoint = '/pg/v1/pay';
    const checksum = generateChecksum(base64Payload, endpoint);

    logger.info({ transactionId, amount: request.amount }, 'Initiating payment');

    try {
      logger.debug({ 
        url: `${this.baseUrl}${endpoint}`,
        payload: payload,
        checksum: checksum 
      }, 'Sending payment request to PhonePe');

      const response = await axios.post<PhonePePaymentResponse>(
        `${this.baseUrl}${endpoint}`,
        {
          request: base64Payload,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'X-VERIFY': checksum,
          },
        }
      );

      logger.debug({ response: response.data }, 'PhonePe API response');

      if (response.data.success) {
        const checkoutUrl = response.data.data.instrumentResponse.redirectInfo.url;
        logger.info({ transactionId, checkoutUrl }, 'Payment initiated successfully');
        return { checkoutUrl, transactionId };
      } else {
        throw new Error(`Payment initiation failed: ${response.data.message}`);
      }
    } catch (error: any) {
      logger.error({ 
        error: error.message,
        response: error.response?.data,
        status: error.response?.status,
        transactionId 
      }, 'Payment initiation failed');
      throw error;
    }
  }

  /**
   * Verify callback from PhonePe
   */
  verifyCallback(base64Response: string, receivedChecksum: string): boolean {
    return verifyChecksum(base64Response, receivedChecksum);
  }

  /**
   * Check payment status
   */
  async checkPaymentStatus(transactionId: string): Promise<PaymentStatus> {
    const endpoint = `/pg/v1/status/${this.merchantId}/${transactionId}`;
    const checksum = generateChecksum('', endpoint);

    logger.info({ transactionId }, 'Checking payment status');

    try {
      const response = await axios.get<PhonePeStatusResponse>(
        `${this.baseUrl}${endpoint}`,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-VERIFY': checksum,
            'X-MERCHANT-ID': this.merchantId,
          },
        }
      );

      const { data } = response.data;
      const status: PaymentStatus = {
        success: data.state === 'COMPLETED',
        status: data.state === 'COMPLETED' ? 'SUCCESS' : data.state === 'FAILED' ? 'FAILURE' : 'PENDING',
        transactionId: data.merchantTransactionId,
        amount: data.amount,
        message: response.data.message,
      };

      logger.info({ transactionId, status: status.status }, 'Payment status retrieved');
      return status;
    } catch (error) {
      logger.error({ error, transactionId }, 'Failed to check payment status');
      throw error;
    }
  }
}
