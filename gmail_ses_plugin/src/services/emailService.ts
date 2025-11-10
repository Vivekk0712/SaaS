import { chunk } from "../utils/chunk.js";
import { logger } from "../utils/logger.js";
import type { SesWrapper } from "../clients/sesClient.js";
import type { MessageJob, SendResult } from "../domain/types.js";
import type { ConsentStore } from "./consentService.js";
import type { TemplateRenderer } from "./templateRenderer.js";

export interface EmailServiceDependencies {
  sesWrapper: SesWrapper;
  renderer: TemplateRenderer;
  consentStore: ConsentStore;
}

export class EmailService {
  private readonly sesWrapper: SesWrapper;
  private readonly renderer: TemplateRenderer;
  private readonly consentStore: ConsentStore;
  private readonly batchSize: number;

  constructor({ sesWrapper, renderer, consentStore }: EmailServiceDependencies) {
    this.sesWrapper = sesWrapper;
    this.renderer = renderer;
    this.consentStore = consentStore;
    this.batchSize = 50;
  }

  async process(job: MessageJob): Promise<SendResult[]> {
    logger.info({ jobId: job.id, tenantId: job.tenantId }, "processing message job");

    const allowedRecipients = [];
    const skippedRecipients: SendResult[] = [];

    for (const recipient of job.recipients) {
      const record = await this.consentStore.loadRecipient(job.tenantId, recipient.email);
      const hasOptedOut = record ? (!record.consent || record.disabled) : false;

      if (hasOptedOut) {
        skippedRecipients.push({
          recipient: recipient.email,
          status: "skipped",
          error: "ConsentMissingOrDisabled"
        });
        continue;
      }

      allowedRecipients.push(recipient);
    }

    if (allowedRecipients.length === 0) {
      logger.warn({ jobId: job.id }, "no recipients allowed to receive email");
      return skippedRecipients;
    }

    if (job.type === "bulk") {
      return [
        ...skippedRecipients,
        ...(await this.sendBulk(job, allowedRecipients))
      ];
    }

    return [
      ...skippedRecipients,
      ...(await this.sendTransactional(job, allowedRecipients))
    ];
  }

  private async sendTransactional(
    job: MessageJob,
    recipients: MessageJob["recipients"]
  ): Promise<SendResult[]> {
    const rendered = await this.renderer.render(job.templateName, job.payload, job.language);
    try {
      const messageIds = await this.sesWrapper.sendTransactional(rendered, recipients);
      if (messageIds.length === 0) {
        return recipients.map((recipient) => ({
          recipient: recipient.email,
          status: "sent"
        }));
      }

      return recipients.map((recipient, index) => ({
        recipient: recipient.email,
        status: "sent",
        messageId: messageIds[index]
      }));
    } catch (error) {
      logger.error(
        { err: error as Error, jobId: job.id },
        "transactional send failed; rethrowing to trigger retry"
      );
      throw error;
    }
  }

  private async sendBulk(
    job: MessageJob,
    recipients: MessageJob["recipients"]
  ): Promise<SendResult[]> {
    const batches = chunk(recipients, this.batchSize);
    const aggregated: SendResult[] = [];

    for (const batch of batches) {
      const destinations = batch.map((recipient) => ({
        Destination: {
          ToAddresses: [recipient.email]
        },
        ReplacementTemplateData: JSON.stringify({
          ...job.payload,
          ...(recipient.substitutions ?? {})
        })
      }));

      try {
        const messageIds = await this.sesWrapper.sendBulkTemplated(
          job.templateName,
          job.payload,
          destinations
        );

        aggregated.push(
          ...batch.map((recipient, index) => ({
            recipient: recipient.email,
            status: "sent",
            messageId: messageIds[index]
          }))
        );
      } catch (error) {
        logger.error(
          { err: error as Error, jobId: job.id },
          "bulk send failed; will bubble up"
        );
        throw error;
      }
    }

    return aggregated;
  }
}
