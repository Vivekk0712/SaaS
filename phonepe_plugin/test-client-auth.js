import axios from "axios";
import { v4 as uuidv4 } from "uuid";

const CLIENT_ID = "M23WUH4ZXBF4L_2511191815";   // your test mode Client ID
const CLIENT_SECRET = "ZGEzYjNjMGYtMGZhMS00YTk3LWFkZTMtMTQyZGYyMWQxNDlk"; // your test mode Client Secret

const BASE_URL = "https://api-preprod.phonepe.com/apis/pg-sandbox";

async function createTestPaymentLink() {
    try {
        const linkId = `PL_${uuidv4()}`;

        const payload = {
            merchantId: CLIENT_ID,
            merchantTransactionId: linkId,
            amount: 10000,  // ₹100 test
            description: "Test Payment Link from Node.js",
            redirectUrl: "http://localhost:3000/success",
            callbackUrl: "http://localhost:3000/webhook",
            expiresIn: 3600
        };

        const response = await axios.post(
            `${BASE_URL}/v3/payment-links`,
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "X-CLIENT-ID": CLIENT_ID,
                    "X-CLIENT-SECRET": CLIENT_SECRET
                }
            }
        );

        console.log("\n✅ Payment Link Created Successfully");
        console.log(JSON.stringify(response.data, null, 2));

    } catch (err) {
        console.error("\n❌ Error Creating Payment Link");
        console.error(err.response?.data || err);
    }
}

createTestPaymentLink();
