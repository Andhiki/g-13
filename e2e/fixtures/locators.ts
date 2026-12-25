import { expect } from "e2e";
import type { TestFixtures } from "e2e";
import type { WebFixtures } from "@e2e-dev/web";

type Browser = WebFixtures["browser"];
type Locator = ReturnType<TestFixtures["screen"]["getByRole"]>;

export const backButton = /^(kembali|back)$/i;
export const closeCourseDetails = /tutup detail mata kuliah|close course details/i;
export const courseCombobox = /^(mata kuliah|course)$/i;
export const experienceLabel = /pengalamanmu|pengalaman anda|your experience/i;
export const lecturerSearchLabel = /cari dosen atau mata kuliah|search lecturers or courses/i;
export const likeReviewButton = /^(sukai ulasan|like review)$/i;
export const settingsButton = /^(pengaturan|settings)$/i;
export const submitReviewButton = /kirim ulasan|submit review/i;
export const termCombobox = /^(semester|periode|term)$/i;
export const writeReviewButton = /^(tulis ulasan|write a review)$/i;

export function focusedCourseButton(browser: Browser) {
  return browser.evaluate(() => {
    const button = document.activeElement;
    if (!button?.matches("[data-course-button]")) return null;
    const { left, top, right, bottom } = button.getBoundingClientRect();
    return {
      label: button.getAttribute("aria-label"),
      inside: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight,
    };
  });
}

export async function focusWithSlash(
  browser: Browser,
  target: Locator,
  ready: () => Promise<boolean> = () => target.isVisible(),
) {
  await expect
    .poll(async () => {
      if (await ready()) return true;
      await browser.keyboard.press("/");
      return ready();
    })
    .toBe(true);
  await expect(target).toBeFocused();
}
