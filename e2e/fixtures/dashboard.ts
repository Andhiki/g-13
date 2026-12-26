import type { TestFixtures } from "e2e";

type Screen = TestFixtures["screen"];

export const courseFilter = /filter code or course name/i;
export const lecturerFilter = /filter lecturer name or slug/i;

export async function holdToConfirm(
  screen: Screen,
  dialog: string | RegExp,
  button: string | RegExp,
) {
  const modal = screen.getByRole("dialog", { name: dialog });
  await modal.getByRole("button", { name: button }).longPress({ duration: 1000 });
  return modal;
}
