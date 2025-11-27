// Test with official PhonePe UAT credentials
import axios from 'axios';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

// Official PhonePe UAT test credentials
const MERCHANT_ID = 'PGTESTPAYUAT';
const SALT_KEY = '099eb0cd-02cf-4e2a-8aca-3e6c6aff0399';
const SALT_INDEX = '1';
const BASE_URL = 'https://api-preprod.phonepe.com/apis/hermes';

const transactionId = `TXN_${uuidv4()}`;

const payload = {
  merchantId: MERCHANT_ID,
  merchantTransactionId: transactionId,
  merchantUserId: `USER_${uuidv4()}`,
  amount: 100,
  redirectUrl: 'http://localhost:5000',
  redirectMode: 'REDIRECT',
  callbackUrl: 'http://localhost:5000/api/phonepe/callback',
  paymentInstrument: {
    type: 'PAY_PAGE',
  },
};

console.log('Testing with official UAT credentials...');
console.log('Merchant ID:', MERCHANT_ID);

const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
const endpoint = '/pg/v1/pay';
const stringToHash = base64Payload + endpoint + SALT_KEY;
const sha256Hash = crypto.createHash('sha256').update(stringToHash).digest('hex');
const checksum = `${sha256Hash}###${SALT_INDEX}`;

console.log('\nSending request to PhonePe...');

try {
  const response = await axios.post(
    `${BASE_URL}${endpoint}`,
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

  console.log('\n✅ SUCCESS! Official UAT credentials work!');
  console.log('Checkout URL:', response.data.data.instrumentResponse.redirectInfo.url);
} catch (error) {
  console.log('\n❌ ERROR with UAT credentials too!');
  console.log('Status:', error.response?.status);
  console.log('Error:', JSON.stringify(error.response?.data, null, 2));
}
