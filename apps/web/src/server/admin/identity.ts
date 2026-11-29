export type AdminSessionUser = {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  image?: string | null;
};

export type AdminIdentity = {
  id: string;
  name: string;
  email: string;
  role: string | null | undefined;
  image: string | null | undefined;
};

/** Projects the authenticated session user onto the shape returned by dashboard loaders. */
export function projectAdminIdentity(user: AdminSessionUser): AdminIdentity {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image,
  };
}
