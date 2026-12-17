import type { AbsoluteToPath, RegisteredRouter } from "@tanstack/react-router";
import {
  RiBookOpenLine,
  RiChatCheckLine,
  RiGroupLine,
  RiHome5Line,
  RiLinksLine,
  RiMegaphoneLine,
  RiNodeTree,
  RiUserVoiceLine,
} from "@remixicon/react";
import type { RemixiconComponentType } from "@remixicon/react";
import { hasPermission } from "@g13/auth";
import type { Permission } from "@g13/auth";
import type { UserRole } from "@g13/domain/users";

export type ModerationSection = {
  to: AbsoluteToPath<RegisteredRouter, string>;
  label: string;
  Icon: RemixiconComponentType;
  permission: Permission;
};

export type ModerationSectionGroup = {
  heading?: string;
  items: ModerationSection[];
};

const sectionGroups = [
  {
    items: [{ to: "/dashboard", label: "Home", Icon: RiHome5Line, permission: "moderate" }],
  },
  {
    heading: "Moderation",
    items: [
      {
        to: "/dashboard/lecturer-reviews",
        label: "Lecturer reviews",
        Icon: RiChatCheckLine,
        permission: "moderate",
      },
      {
        to: "/dashboard/users",
        label: "User access",
        Icon: RiGroupLine,
        permission: "manage-users",
      },
      {
        to: "/dashboard/announcements",
        label: "Announcements",
        Icon: RiMegaphoneLine,
        permission: "manage-users",
      },
    ],
  },
  {
    heading: "Catalog",
    items: [
      {
        to: "/dashboard/courses",
        label: "Courses",
        Icon: RiBookOpenLine,
        permission: "moderate",
      },
      {
        to: "/dashboard/curriculum",
        label: "Curriculum",
        Icon: RiNodeTree,
        permission: "moderate",
      },
      {
        to: "/dashboard/lecturers",
        label: "Lecturers",
        Icon: RiUserVoiceLine,
        permission: "moderate",
      },
      {
        to: "/dashboard/resources",
        label: "Learning resources",
        Icon: RiLinksLine,
        permission: "moderate",
      },
    ],
  },
] satisfies ModerationSectionGroup[];

export function getVisibleSectionGroups(
  role: UserRole | null | undefined,
): ModerationSectionGroup[] {
  return sectionGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((section) => hasPermission(role, section.permission)),
    }))
    .filter((group) => group.items.length > 0);
}
