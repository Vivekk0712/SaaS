// Test with standard UAT URL (without /hermes)
import axios from 'axios';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

const MERCHANT_ID = 'M23WUH4ZXBF4L_2511191815';
const SALT_KEY = 'da3b3c0f-0fa1-4a97-ade3-142df21d149d';
const SALT_INDEX = '1';
const BASE_URL = 'https://api-preprod.phonepe.com/apis/pg-sandbox'; // Try without hermes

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

console.log('Testing different URL patterns...\n');

const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64');
const endpoint = '/pg/v1/pay';
const stringToHash = base64Payload + endpoint + SALT_KEY;
const sha256Hash = crypto.createHash('sha256').update(stringToHash).digest('hex');
const checksum = `${sha256Hash}###${SALT_INDEX}`;

const urlsToTry = [
  'https://api-preprod.phonepe.com/apis/pg-sandbox',
  'https://api-preprod.phonepe.com/apis/hermes',
  'https://mercury-uat.phonepe.com/v3',
  'https://api.phonepe.com/apis/hermes',
];

for (const baseUrl of urlsToTry) {
  console.log(`\nTrying: ${baseUrl}${endpoint}`);
  try {
    const response = await axios.post(
      `${baseUrl}${endpoint}`,
      { request: base64Payload },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-VERIFY': checksum,
        },
        timeout: 5000,
      }
    );

    console.log('✅ SUCCESS with this URL!');
    console.log('Response:', JSON.stringify(response.data, null, 2));
    break;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      console.log('❌ Timeout');
    } else if (error.response) {
      console.log(`❌ Error ${error.response.status}: ${JSON.stringify(error.response.data)}`);
    } else {
      console.log(`❌ ${error.message}`);
    }
  }
}
