import { z } from 'zod';

export const PaymentRequestSchema = z.object({
  amount: z.number().int().positive().default(100),
  merchantTransactionId: z.string().optional(),
});

export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;

export interface PhonePePaymentPayload {
  merchantId: string;
  merchantTransactionId: string;
  merchantUserId: string;
  amount: number;
  redirectUrl: string;
  redirectMode: string;
  callbackUrl: string;
  mobileNumber?: string;
  paymentInstrument: {
    type: string;
  };
}

export interface PhonePePaymentResponse {
  success: boolean;
  code: string;
  message: string;
  data: {
    merchantId: string;
    merchantTransactionId: string;
    instrumentResponse: {
      type: string;
      redirectInfo: {
        url: string;
        method: string;
      };
    };
  };
}

export interface PhonePeStatusResponse {
  success: boolean;
  code: string;
  message: string;
  data: {
    merchantId: string;
    merchantTransactionId: string;
    transactionId: string;
    amount: number;
    state: 'COMPLETED' | 'FAILED' | 'PENDING';
    responseCode: string;
    paymentInstrument?: {
      type: string;
    };
  };
}

export interface PaymentStatus {
  success: boolean;
  status: 'SUCCESS' | 'FAILURE' | 'PENDING';
  transactionId: string;
  amount: number;
  message?: string;
}
