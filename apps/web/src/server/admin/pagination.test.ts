import { expect, test } from "bun:test";
import { ADMIN_PAGE_SIZE, getNextAdminPageOffset, getPreviousAdminPageOffset } from "./pagination";

test("admin pagination moves one page at a time and stops at the first", () => {
  expect(getPreviousAdminPageOffset(0)).toBe(0);
  expect(getPreviousAdminPageOffset(ADMIN_PAGE_SIZE)).toBe(0);
  expect(getNextAdminPageOffset(0)).toBe(ADMIN_PAGE_SIZE);
});
