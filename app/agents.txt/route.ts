import { agentsTextResponse } from '@/src/config/agentsText';

// Plain-text profile for AI agents. Content lives in src/config/profile.ts.
export function GET(request: Request) {
  return agentsTextResponse(request);
}
