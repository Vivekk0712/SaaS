🪜 Steps to Get Each Value (for Testing Phase)
Step 1: Create AWS Account

Go to https://aws.amazon.com

Sign up or log in.

Choose the Free Tier if new.

You’ll need to verify your phone number and credit/debit card (₹2 temporary charge).

Step 2: Open Amazon SES Console

Go to the SES Console:
👉 https://console.aws.amazon.com/ses/

Make sure you select the region ap-south-1 (Mumbai) from the top-right corner.

Step 3: Verify an Email Identity

In testing, you can start by verifying just one email address.

In the SES Console, go to Verified Identities → Create Identity.

Choose Email address.

Enter your testing email (e.g., no-reply@schoolerp.in or yourname@gmail.com).

Click Create identity.

You’ll receive a verification email → click the verification link.

Once verified, SES will mark it as “Verified ✅”.

⚠️ SES is initially in Sandbox Mode, which allows sending only to verified addresses.
That’s okay for testing — you can later request production access.

Step 4: Create IAM User and Get Keys

You’ll now create credentials (SES_ACCESS_KEY_ID and SES_SECRET_ACCESS_KEY).

Go to the IAM Console → https://console.aws.amazon.com/iam

Choose Users → Create user.

Name it something like ses-tester.

Under Permissions, click Attach policies directly.

Search and select:
✅ AmazonSESFullAccess

Click Create user.

Go inside the new user → Security credentials → Create access key.

Choose Application running outside AWS, then Next.

Copy:

Access key ID → SES_ACCESS_KEY_ID

Secret access key → SES_SECRET_ACCESS_KEY

💡 Save these in .env immediately. You won’t be able to view the secret again later.

Step 5: Add Region and From Email

In your .env file:

SES_REGION=ap-south-1
SES_FROM_EMAIL=no-reply@schoolerp.in


If you verified a Gmail for testing, you can set:

SES_FROM_EMAIL=yourname@gmail.com

Step 6: Create Template Directory

In your project root:

mkdir -p templates/email_templates


Add a test file:

templates/email_templates/test_email.txt


with sample content like:

Hello {{name}},
Your attendance has been marked successfully.
- School ERP

Step 7: Test Email Sending

Use the AWS SDK (Node.js example):

import AWS from "aws-sdk";
AWS.config.update({ region: process.env.SES_REGION });

const ses = new AWS.SES({
  accessKeyId: process.env.SES_ACCESS_KEY_ID,
  secretAccessKey: process.env.SES_SECRET_ACCESS_KEY,
});

const params = {
  Source: process.env.SES_FROM_EMAIL,
  Destination: { ToAddresses: ["your_verified_email@example.com"] },
  Message: {
    Subject: { Data: "Test Email from School ERP" },
    Body: { Text: { Data: "This is a test email sent via Amazon SES." } },
  },
};

ses.sendEmail(params).promise()
  .then(() => console.log("✅ Test email sent successfully!"))
  .catch(err => console.error("❌ Error sending email:", err));


Run it and check your inbox 🎉.

Step 8: (Optional) Request Production Access

When testing is successful and you want to send emails to unverified users:

In SES Console → Account dashboard → Edit your account details.

Click Request production access.

Fill the short form describing your ERP use case.

AWS reviews and approves it (usually within 24 hours).