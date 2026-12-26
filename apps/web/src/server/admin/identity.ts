import type { UserId } from "@g13/domain/users";

export type AdminSessionUser = {
  id: UserId;
  name: string;
  email: string;
  role?: string | null;
  image?: string | null;
};

/** Projects the authenticated session user onto the shape returned by dashboard loaders. */
export function projectAdminIdentity(user: AdminSessionUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image,
  };
}
