import { Router } from "express";
import { z } from "zod";

import type { ConsentStore } from "../services/consentService.js";
import { logger } from "../utils/logger.js";

const snsEnvelopeSchema = z.object({
  Type: z.string(),
  MessageId: z.string(),
  TopicArn: z.string(),
  Subject: z.string().optional(),
  Timestamp: z.string(),
  SignatureVersion: z.string(),
  Signature: z.string(),
  SigningCertURL: z.string(),
  UnsubscribeURL: z.string(),
  Message: z.string()
});

const sesNotificationSchema = z.object({
  notificationType: z.union([z.literal("Bounce"), z.literal("Complaint"), z.literal("Delivery")]),
  mail: z.object({
    timestamp: z.string(),
    source: z.string(),
    destination: z.array(z.string()),
    messageId: z.string()
  }),
  bounce: z
    .object({
      bounceType: z.string(),
      bouncedRecipients: z.array(
        z.object({
          emailAddress: z.string(),
          diagnosticCode: z.string().optional()
        })
      )
    })
    .optional(),
  complaint: z
    .object({
      complainedRecipients: z.array(z.object({ emailAddress: z.string() })),
      complaintFeedbackType: z.string().optional()
    })
    .optional()
});

export const createSesWebhookRouter = (consentStore: ConsentStore): Router => {
  const router = Router();

  router.post("/sns", async (req, res) => {
    const envelopeResult = snsEnvelopeSchema.safeParse(req.body);
    if (!envelopeResult.success) {
      return res.status(400).json({ error: "Invalid SNS envelope" });
    }

    const payload = JSON.parse(envelopeResult.data.Message);
    const notificationResult = sesNotificationSchema.safeParse(payload);
    if (!notificationResult.success) {
      return res.status(400).json({ error: "Invalid SES notification" });
    }

    const notification = notificationResult.data;

    if (notification.notificationType === "Bounce" && notification.bounce) {
      const timestamp = new Date(notification.mail.timestamp);
      await Promise.all(
        notification.bounce.bouncedRecipients.map((recipient) =>
          consentStore.markBounce("unknown", recipient.emailAddress, timestamp)
        )
      );
      logger.warn({ notification }, "bounce notification processed");
    }

    if (notification.notificationType === "Complaint" && notification.complaint) {
      const timestamp = new Date(notification.mail.timestamp);
      await Promise.all(
        notification.complaint.complainedRecipients.map((recipient) =>
          consentStore.markComplaint("unknown", recipient.emailAddress, timestamp)
        )
      );
      logger.warn({ notification }, "complaint notification processed");
    }

    return res.status(200).json({ status: "ok" });
  });

  return router;
};

