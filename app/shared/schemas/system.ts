import { z } from "zod";

function runtimeTextSchema(maxLength: number): z.ZodType<string> {
  return z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !/[\0\r\n]/.test(value), {
      message: "Command values must not contain null bytes or line breaks."
    });
}

function runtimeCommandSchema(maxLength: number): z.ZodType<string> {
  return runtimeTextSchema(maxLength).refine((value) => !/[\s;&|`$<>]/u.test(value), {
    message: "Command values must be a single executable path without shell syntax or inline arguments."
  });
}

export const ServiceHealthSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(["ready", "missing", "degraded"]),
  detail: z.string().optional()
});

export const AppInfoSchema = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  platform: z.string().min(1),
  arch: z.string().min(1),
  electron: z.string().min(1),
  node: z.string().min(1),
  chrome: z.string().min(1)
});

export const HealthCheckSchema = z.object({
  checkedAt: z.string().datetime(),
  services: z.array(ServiceHealthSchema)
});

export const RuntimeSettingsSchema = z.object({
  latexmkCommand: runtimeCommandSchema(500),
  ollamaBaseUrl: z.string().trim().url().max(500),
  ollamaModel: runtimeTextSchema(120),
  agentBackend: z.enum(["native_ollama", "claude_code"]).default("native_ollama"),
  agentBridgeCommand: runtimeCommandSchema(500).default("ollama"),
  agentRunTimeoutMs: z.number().int().min(5_000).max(300_000).default(60_000)
});

export type ServiceHealth = z.infer<typeof ServiceHealthSchema>;
export type AppInfo = z.infer<typeof AppInfoSchema>;
export type HealthCheck = z.infer<typeof HealthCheckSchema>;
export type RuntimeSettings = z.infer<typeof RuntimeSettingsSchema>;
