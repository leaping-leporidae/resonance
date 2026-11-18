import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

export async function POST(request: Request) {
  let payload: { query?: unknown; age?: unknown };
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const query = typeof payload.query === "string" ? payload.query.trim() : "";
  if (!query) return Response.json({ error: "A search description is required." }, { status: 400 });
  if (payload.age !== undefined && (typeof payload.age !== "number" || !Number.isInteger(payload.age) || payload.age < 0 || payload.age > 18)) {
    return Response.json({ error: "Age must be a whole number from 0 through 18." }, { status: 400 });
  }

  try {
    const result = await runRecommendationWorkflow({ query, age: payload.age as number | undefined });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to prepare recommendations.";
    const status = message.includes("OPENAI_API_KEY") || message.includes("LLM_MODE") ? 503 : 500;
    return Response.json({ error: message }, { status });
  }
}
