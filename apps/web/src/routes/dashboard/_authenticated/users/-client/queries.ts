import { ADMIN_PAGE_SIZE } from "@/server/admin/pagination";
import type { UserStatus } from "@/server/users/schemas";
import { loadAdminUsers } from "@/server/users/handler";
import {
  adminQueryOptions,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminUsersQuery = (offset = 0, status: UserStatus = "all") =>
  adminQueryOptions(
    ["admin", "users", offset, status] as const,
    async () => {
      const data = await loadAdminUsers({ data: { offset, status } });
      return {
        ...data,
        // The server returns one row past the page, which is what proves a next page.
        rows: data.rows.slice(0, ADMIN_PAGE_SIZE),
        hasNext: data.rows.length > ADMIN_PAGE_SIZE,
      };
    },
    { refetchOnWindowFocus: adminRefetchOnFocus },
  );
