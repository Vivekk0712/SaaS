import crypto from 'crypto';
import { env } from '../config/env.js';

/**
 * Generate SHA256 checksum for PhonePe API requests
 * Format: sha256(base64_payload + endpoint + saltKey) + ### + saltIndex
 */
export function generateChecksum(base64Payload: string, endpoint: string): string {
  const stringToHash = base64Payload + endpoint + env.PHONEPE_SALT_KEY;
  const sha256Hash = crypto.createHash('sha256').update(stringToHash).digest('hex');
  return `${sha256Hash}###${env.PHONEPE_SALT_INDEX}`;
}

/**
 * Verify callback signature from PhonePe
 * Format: sha256(base64_response + saltKey) + ### + saltIndex
 */
export function verifyChecksum(base64Response: string, receivedChecksum: string): boolean {
  const stringToHash = base64Response + env.PHONEPE_SALT_KEY;
  const sha256Hash = crypto.createHash('sha256').update(stringToHash).digest('hex');
  const expectedChecksum = `${sha256Hash}###${env.PHONEPE_SALT_INDEX}`;
  return expectedChecksum === receivedChecksum;
}
