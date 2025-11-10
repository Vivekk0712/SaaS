import {
  SESClient,
  SendBulkTemplatedEmailCommand,
  SendBulkTemplatedEmailRequest,
  SendEmailCommand,
  SendEmailRequest
} from "@aws-sdk/client-ses";

import type { AppConfig } from "../config/index.js";
import type { RenderedMessage, Recipient } from "../domain/types.js";

export class SesWrapper {
  private readonly client: SESClient;
  private readonly fromEmail: string;
  private readonly replyToEmail?: string;
  private readonly configurationSet?: string;
  private readonly sourceArn?: string;

  constructor(config: AppConfig) {
    this.client = new SESClient({
      region: config.ses.region,
      credentials:
        config.ses.accessKeyId && config.ses.secretAccessKey
          ? {
              accessKeyId: config.ses.accessKeyId,
              secretAccessKey: config.ses.secretAccessKey
            }
          : undefined
    });
    this.fromEmail = config.ses.fromEmail;
    this.replyToEmail = config.ses.replyToEmail;
    this.configurationSet = config.ses.configurationSet;
    this.sourceArn = config.ses.sourceArn;
  }

  async sendTransactional(
    message: RenderedMessage,
    recipients: Recipient[]
  ): Promise<string[]> {
    const toAddresses = recipients.map((recipient) => recipient.email);

    const request: SendEmailRequest = {
      Source: this.fromEmail,
      Destination: { ToAddresses: toAddresses },
      ReplyToAddresses: this.replyToEmail ? [this.replyToEmail] : undefined,
      Message: {
        Subject: { Charset: "UTF-8", Data: message.subject },
        Body: {
          Html: message.htmlBody
            ? { Charset: "UTF-8", Data: message.htmlBody }
            : undefined,
          Text: message.textBody
            ? { Charset: "UTF-8", Data: message.textBody }
            : undefined
        }
      },
      ConfigurationSetName: this.configurationSet
    };

    const response = await this.client.send(new SendEmailCommand(request));
    return response.MessageId ? [response.MessageId] : [];
  }

  async sendBulkTemplated(
    templateName: string,
    defaultData: Record<string, unknown>,
    destinations: SendBulkTemplatedEmailRequest["Destinations"],
    configurationSet?: string
  ): Promise<string[]> {
    const command = new SendBulkTemplatedEmailCommand({
      Source: this.fromEmail,
      SourceArn: this.sourceArn,
      Template: templateName,
      DefaultTemplateData: JSON.stringify(defaultData),
      Destinations: destinations,
      ConfigurationSetName: configurationSet ?? this.configurationSet,
      ReplyToAddresses: this.replyToEmail ? [this.replyToEmail] : undefined
    });

    const response = await this.client.send(command);
    return response.Status?.map((status) => status.MessageId ?? "") ?? [];
  }
}
