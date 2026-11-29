import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { Effect } from "effect";
import { runHandler } from "../runtime";
import { requestAuth } from "./service";

/** The signed-in user, or null for a visitor. */
export const loadAdminIdentity = createServerFn({ method: "GET" }).handler(() =>
  runHandler(
    Effect.promise(() =>
      requestAuth().api.getSession({
        headers: getRequestHeaders(),
        query: { disableCookieCache: true },
      }),
    ).pipe(
      Effect.map((session) =>
        session ? { id: session.user.id, name: session.user.name, role: session.user.role } : null,
      ),
    ),
  ),
);
