import { DemoLlmService } from "@/lib/llm/demo";
import { createOpenAiLlmService } from "@/lib/llm/openai";
import type { LlmService } from "@/lib/llm/types";

export type LlmMode = "demo" | "live";

export function getLlmMode(value = process.env.LLM_MODE): LlmMode {
  if (!value || value === "demo") return "demo";
  if (value === "live") return "live";
  throw new Error("LLM_MODE must be either demo or live.");
}

export function createLlmService(environment: Record<string, string | undefined> = process.env): { mode: LlmMode; service: LlmService } {
  const mode = getLlmMode(environment.LLM_MODE);
  if (mode === "demo") return { mode, service: new DemoLlmService() };
  if (!environment.OPENAI_API_KEY) throw new Error("Live mode needs OPENAI_API_KEY. Add it to your server environment or switch LLM_MODE to demo.");
  return { mode, service: createOpenAiLlmService(environment.OPENAI_API_KEY, environment.OPENAI_MODEL || "gpt-4o-mini") };
}
