import type { RecipientRecord } from "../domain/types.js";

export interface ConsentStore {
  loadRecipient(tenantId: string, email: string): Promise<RecipientRecord | null>;
  markBounce(tenantId: string, email: string, timestamp: Date): Promise<void>;
  markComplaint(tenantId: string, email: string, timestamp: Date): Promise<void>;
}

export class InMemoryConsentStore implements ConsentStore {
  private readonly records = new Map<string, RecipientRecord>();

  async loadRecipient(tenantId: string, email: string): Promise<RecipientRecord | null> {
    return this.records.get(this.getKey(tenantId, email)) ?? null;
  }

  async markBounce(tenantId: string, email: string, timestamp: Date): Promise<void> {
    const existing = await this.loadOrCreate(tenantId, email);
    existing.lastBouncedAt = timestamp.toISOString();
    existing.disabled = true;
    this.records.set(this.getKey(tenantId, email), existing);
  }

  async markComplaint(tenantId: string, email: string, timestamp: Date): Promise<void> {
    const existing = await this.loadOrCreate(tenantId, email);
    existing.lastComplaintAt = timestamp.toISOString();
    existing.disabled = true;
    this.records.set(this.getKey(tenantId, email), existing);
  }

  async upsert(record: RecipientRecord): Promise<void> {
    this.records.set(this.getKey(record.tenantId, record.email), record);
  }

  private getKey(tenantId: string, email: string) {
    return `${tenantId}:${email}`.toLowerCase();
  }

  private async loadOrCreate(tenantId: string, email: string): Promise<RecipientRecord> {
    return (
      (await this.loadRecipient(tenantId, email)) ?? {
        email,
        tenantId,
        consent: true,
        lastBouncedAt: null,
        lastComplaintAt: null,
        disabled: false
      }
    );
  }
}
