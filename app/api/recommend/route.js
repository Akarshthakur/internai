import { rateLimited, tooManyRequests } from "../../../lib/rateLimit.js";
import { resolveRecommendations, ServiceError } from "../../../lib/analysis.js";

export async function POST(request) {
  if (rateLimited(request)) return tooManyRequests();
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send the reviewed skills to continue." }, { status: 400 });
  }

  try {
    const recommendations = await resolveRecommendations(body?.skills);
    return Response.json({ recommendations });
  } catch (error) {
    const status = error instanceof ServiceError ? error.status : 502;
    const message = error instanceof ServiceError ? error.message : "Role matching is unavailable.";
    if (status >= 500) console.error("Role matching failed:", status);
    return Response.json({ error: message }, { status });
  }
}
