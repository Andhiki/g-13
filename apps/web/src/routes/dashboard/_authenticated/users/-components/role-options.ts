import { RiShieldStarLine, RiShieldCheckLine, RiShieldCrossLine } from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import type { AssignRoleInput } from "@/server/users/schemas";

export type AssignableRole = AssignRoleInput["role"];

export const roleOptions: {
  value: AssignableRole;
  label: string;
  description: string;
  Icon: RemixiconComponentType;
}[] = [
  {
    value: "admin",
    Icon: RiShieldStarLine,
    label: "Admin",
    description: "Full access, including announcements and user access.",
  },
  {
    value: "maintainer",
    Icon: RiShieldCheckLine,
    label: "Maintainer",
    description: "Moderate reviews and edit courses, curricula, lecturers, and learning resources.",
  },
  {
    value: "user",
    Icon: RiShieldCrossLine,
    label: "User",
    description: "No dashboard access.",
  },
];
