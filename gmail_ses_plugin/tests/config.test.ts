import { describe, expect, it } from "vitest";

import { loadConfig } from "../src/config/index.js";

describe("loadConfig", () => {
  it("throws when mandatory queue url is missing", () => {
    const previousQueueUrl = process.env.SES_SEND_QUEUE_URL;
    const previousQueueMode = process.env.QUEUE_MODE;
    delete process.env.SES_SEND_QUEUE_URL;
    process.env.QUEUE_MODE = "sqs";

    try {
      expect(() => loadConfig()).toThrowError();
    } finally {
      if (previousQueueUrl !== undefined) {
        process.env.SES_SEND_QUEUE_URL = previousQueueUrl;
      } else {
        delete process.env.SES_SEND_QUEUE_URL;
      }

      if (previousQueueMode !== undefined) {
        process.env.QUEUE_MODE = previousQueueMode;
      } else {
        delete process.env.QUEUE_MODE;
      }
    }
  });
});
