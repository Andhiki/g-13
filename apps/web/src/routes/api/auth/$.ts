import { createFileRoute } from "@tanstack/react-router";
import { requestAuth, requestAuthConfig } from "@/server/auth/service";
import { finalizeAuthResponse, prepareAuthRequest } from "@/server/auth/request";
import { recordIncidentError } from "@/server/incidents/capture";

async function handleAuthRequest(request: Request) {
  try {
    const config = requestAuthConfig();
    const prepared = prepareAuthRequest(request, config.BETTER_AUTH_ALLOWED_HOSTS);
    const response = await requestAuth().handler(prepared.request);
    return finalizeAuthResponse(request, response, prepared.origin);
  } catch (error) {
    // Better Auth's rate limiter runs before its error hook, so its failures are thrown.
    recordIncidentError(error);
    throw error;
  }
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handleAuthRequest(request),
      POST: ({ request }) => handleAuthRequest(request),
    },
  },
});
