import { agentsTextResponse } from '@/src/config/agentsText';

// Same content as /agents.txt, at the llms.txt path many AI tools look for.
export function GET(request: Request) {
  return agentsTextResponse(request);
}
