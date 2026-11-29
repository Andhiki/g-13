import { UserId } from "@g13/domain/users";
import { expect, it } from "bun:test";
import { projectAdminIdentity } from "./identity";

const sessionUser = {
  id: UserId.make("user-1"),
  name: "Admin",
  email: "admin@example.test",
  role: "admin",
  image: "https://example.test/avatar.png",
  extraSecretField: "should-not-leak",
};

it("keeps only the public identity fields from the session user", () => {
  expect(projectAdminIdentity(sessionUser)).toEqual({
    id: UserId.make("user-1"),
    name: "Admin",
    email: "admin@example.test",
    role: "admin",
    image: "https://example.test/avatar.png",
  });
});
