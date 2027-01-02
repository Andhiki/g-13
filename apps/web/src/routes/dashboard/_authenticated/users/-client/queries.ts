import { queryOptions } from "@tanstack/react-query";
import { ADMIN_PAGE_SIZE } from "@/server/admin/pagination";
import type { UserStatus } from "@/server/users/schemas";
import { loadAdminUser, loadAdminUsers } from "@/server/users/handler";
import {
  adminQueryOptions,
  holdRowsWhilePaging,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminUsersQuery = (offset = 0, status: UserStatus = "all") =>
  queryOptions({
    ...adminQueryOptions(["admin", "users", offset, status] as const, async () => {
      const data = await loadAdminUsers({ data: { offset, status } });
      return {
        ...data,
        // The server returns one row past the page, which is what proves a next page.
        rows: data.rows.slice(0, ADMIN_PAGE_SIZE),
        hasNext: data.rows.length > ADMIN_PAGE_SIZE,
      };
    }),
    placeholderData: holdRowsWhilePaging(status),
  });

export const adminUserQuery = (userId: string) =>
  adminQueryOptions(["admin", "user", userId] as const, () => loadAdminUser({ data: { userId } }));
