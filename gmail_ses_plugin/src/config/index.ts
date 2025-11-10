import { config as loadEnv } from "dotenv";
import { z } from "zod";

const queueSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("sqs"),
    sendQueueUrl: z.string().min(1, "SES_SEND_QUEUE_URL is required"),
    retryQueueUrl: z.string().optional(),
    deadLetterQueueUrl: z.string().optional(),
    visibilityTimeout: z.coerce
      .number()
      .min(5)
      .max(600)
      .default(30),
    maxNumberOfMessages: z.coerce
      .number()
      .min(1)
      .max(10)
      .default(10),
    waitTimeSeconds: z.coerce
      .number()
      .min(0)
      .max(20)
      .default(10)
  }),
  z.object({
    mode: z.literal("inline")
  })
]);

const sesSchema = z.object({
  region: z.string().default("us-east-1"),
  accessKeyId: z.string().optional(),
  secretAccessKey: z.string().optional(),
  configurationSet: z.string().optional(),
  sourceArn: z.string().optional(),
  fromEmail: z
    .string()
    .email("SES_FROM_EMAIL must be a valid email address")
    .default("no-reply@example.com"),
  replyToEmail: z.string().email().optional()
});

const storageSchema = z.object({
  databaseUrl: z.string().optional(),
  templateBucket: z.string().optional()
});

const appSchema = z.object({
  environment: z
    .enum(["development", "staging", "production", "test"])
    .default("development"),
  metricsEnabled: z
    .string()
    .optional()
    .transform((value) => (value ? !["false", "0", "no"].includes(value.toLowerCase()) : true)),
  metricsNamespace: z.string().default("school-erp-email"),
  queue: queueSchema,
  ses: sesSchema,
  storage: storageSchema
});

export type AppConfig = z.infer<typeof appSchema>;

export const loadConfig = (): AppConfig => {
  loadEnv();

  const queueMode =
    process.env.QUEUE_MODE && process.env.QUEUE_MODE.toLowerCase() === "inline"
      ? "inline"
      : "sqs";

  const queueConfig =
    queueMode === "sqs"
      ? {
          mode: "sqs" as const,
          sendQueueUrl: process.env.SES_SEND_QUEUE_URL,
          retryQueueUrl: process.env.SES_RETRY_QUEUE_URL,
          deadLetterQueueUrl: process.env.SES_DLQ_URL,
          visibilityTimeout: process.env.SES_QUEUE_VISIBILITY_TIMEOUT,
          maxNumberOfMessages: process.env.SES_QUEUE_BATCH_SIZE,
          waitTimeSeconds: process.env.SES_QUEUE_WAIT_TIME
        }
      : {
          mode: "inline" as const
        };

  const config = appSchema.parse({
    environment: process.env.APP_ENV,
    metricsEnabled: process.env.ENABLE_EMAIL_METRICS,
    metricsNamespace: process.env.EMAIL_METRICS_NAMESPACE,
    queue: queueConfig,
    ses: {
      region: process.env.SES_REGION,
      accessKeyId: process.env.SES_ACCESS_KEY_ID,
      secretAccessKey: process.env.SES_SECRET_ACCESS_KEY,
      configurationSet: process.env.SES_CONFIGURATION_SET,
      sourceArn: process.env.SES_SOURCE_ARN,
      fromEmail: process.env.SES_FROM_EMAIL,
      replyToEmail: process.env.SES_REPLY_TO_EMAIL
    },
    storage: {
      databaseUrl: process.env.PLUGIN_DATABASE_URL,
      templateBucket: process.env.SES_TEMPLATE_BUCKET
    }
  });

  return config;
};
