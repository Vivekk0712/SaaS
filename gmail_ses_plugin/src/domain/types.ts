export type MessageType = "transactional" | "bulk" | "otp";
export type MessageStatus = "pending" | "sent" | "partial" | "failed";

export interface TemplatePayload {
  [key: string]: unknown;
}

export interface Recipient {
  email: string;
  name?: string;
  substitutions?: TemplatePayload;
}

export interface MessageJob {
  id: string;
  tenantId: string;
  type: MessageType;
  templateName: string;
  language: string;
  payload: TemplatePayload;
  recipients: Recipient[];
  priority: "high" | "normal" | "low";
  scheduledAt?: string;
  attempts: number;
  status: MessageStatus;
  idempotencyKey: string;
}

export interface RecipientRecord {
  email: string;
  tenantId: string;
  consent: boolean;
  lastBouncedAt?: string | null;
  lastComplaintAt?: string | null;
  disabled?: boolean;
}

export interface RenderedMessage {
  subject: string;
  htmlBody?: string;
  textBody?: string;
}

export interface SendResult {
  recipient: string;
  messageId?: string;
  status: "sent" | "skipped" | "failed";
  error?: string;
}

