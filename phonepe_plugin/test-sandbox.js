// Test with PhonePe Sandbox URL
import axios from 'axios';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

const MERCHANT_ID = 'M23WUH4ZXBF4L_2511191815';
const SALT_KEY = 'da3b3c0f-0fa1-4a97-ade3-142df21d149d';
const SALT_INDEX = '1';
const BASE_URL = 'https://api-preprod.phonepe.com/apis/pgsandbox'; // Sandbox URL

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

console.log('Testing with Sandbox URL...');
console.log('Merchant ID:', MERCHANT_ID);
console.log('Base URL:', BASE_URL);

const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
const endpoint = '/pg/v1/pay';
const stringToHash = base64Payload + endpoint + SALT_KEY;
const sha256Hash = crypto.createHash('sha256').update(stringToHash).digest('hex');
const checksum = `${sha256Hash}###${SALT_INDEX}`;

console.log('\nSending request to PhonePe Sandbox...');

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

  console.log('\n✅ SUCCESS!');
  console.log('Response:', JSON.stringify(response.data, null, 2));
  if (response.data.data?.instrumentResponse?.redirectInfo?.url) {
    console.log('\n🎉 Checkout URL:', response.data.data.instrumentResponse.redirectInfo.url);
  }
} catch (error) {
  console.log('\n❌ ERROR!');
  console.log('Status:', error.response?.status);
  console.log('Error:', JSON.stringify(error.response?.data, null, 2));
}
