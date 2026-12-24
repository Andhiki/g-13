import { expect } from "e2e";
import { randomUUID } from "node:crypto";
import { fillReview, profile } from "../fixtures/review-form.ts";
import { exhaustReviewLimit, fixture } from "../fixtures/database.ts";
import { test } from "../fixtures/local-test.ts";
import { notFound } from "../routes.ts";
import { localOrigin } from "../local-worker.ts";

function expectRetryAfter(response: { status: number; headers: Readonly<Record<string, string>> }) {
  expect(response.status).toBe(429);
  expect(response.headers["retry-after"]).toMatch(/^\d+$/);
  expect(Number(response.headers["retry-after"])).toBeLessThanOrEqual(3600);
}

const profileCount = (count: number) => new RegExp(`\\b${count} (ulasan|reviews?)\\b`, "i");

test("Find a lecturer by course and filter and sort the published reviews", async ({
  app,
  screen,
}) => {
  await app.open("/lecturers");
  const search = screen.getByLabel(/cari dosen atau mata kuliah|search lecturers or courses/i);
  await search.fill("Unknown Lecturer E2E");
  await expect(screen.getByText(/tidak ada dosen atau|no lecturers or/i)).toBeVisible();
  await search.fill(fixture.course);
  await screen
    .getByRole("link", { name: new RegExp(fixture.lecturer) })
    .first()
    .click();
  await expect(screen.getByRole("heading", { name: fixture.lecturer })).toBeVisible();
  await expect(screen.getByText(profileCount(2)).first()).toBeVisible();
  await expect(screen.getByRole("img", { name: /3\.0\/5/ })).toBeVisible();
  await expect(screen.getByText("Hidden fixture review")).toBeHidden();
  const filter = screen.getByRole("combobox", { name: /filter mata kuliah|course filter/i });
  await filter.click();
  await screen.getByRole("option", { name: new RegExp(fixture.course) }).click();
  await expect(screen.getByText(fixture.review)).toBeVisible();
  await expect(screen.getByText(fixture.otherReview)).toBeHidden();
  await filter.click();
  await screen.getByRole("option", { name: /semua mata kuliah|all courses/i }).click();
  await expect(screen.getByText(fixture.otherReview)).toBeVisible();
  await screen.getByRole("combobox", { name: /urutan ulasan|review order/i }).click();
  await screen.getByRole("option", { name: /terlama|oldest first/i }).click();
  await expect(screen.getByRole("article").first()).toContainText(fixture.review);
});

test("Back to lecturers preserves the previous lecturer sort query param", async ({
  app,
  browser,
  screen,
}) => {
  await app.open("/lecturers?sort=rating");
  await screen
    .getByRole("link", { name: new RegExp(fixture.lecturer) })
    .first()
    .click();
  await expect(screen.getByRole("heading", { name: fixture.lecturer })).toBeVisible();
  await screen.getByRole("link", { name: /kembali ke daftar dosen|back to lecturers/i }).click();
  await expect.poll(async () => new URL(await browser.url()).search).toBe("?sort=rating");
});

test("Empty and unknown lecturer profiles show their distinct recovery screens", async ({
  app,
  screen,
  browser,
}) => {
  await app.open(`/lecturers/${fixture.emptyLecturerId}`);
  await expect(screen.getByRole("heading", { name: "Empty Lecturer Fixture" })).toBeVisible();
  await expect(screen.getByText(/belum ada ulasan|no reviews yet/i).first()).toBeVisible();
  await app.open("/lecturers/e2e-does-not-exist");
  await expect(screen.getByRole("heading", { name: notFound })).toBeVisible();
  await screen.getByRole("link", { name: /^(kembali|back)$/i }).click();
  await expect.poll(async () => new URL(await browser.url()).origin).toBe(app.baseUrl);
});

test("A lecturer page introduces the lecturer before scripts run and leaves reviews to the browser", async ({
  app,
  screen,
}) => {
  const load = async (path: string) => {
    const response = await fetch(new URL(path, app.baseUrl), {
      headers: { "accept-language": "en" },
    });
    return { response, html: await response.text() };
  };
  const { response, html } = await load(profile);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(html).toContain(`<title>${fixture.lecturer} · Lecturers &amp; Reviews · `);
  expect(html).toMatch(
    new RegExp(`<meta property="og:title" content="${fixture.lecturer} · [^"]+"`),
  );
  expect(html).toMatch(
    new RegExp(`<meta name="description" content="[^"]*with ${fixture.lecturer} at `),
  );
  expect(html).toMatch(new RegExp(`<h1[^>]*>${fixture.lecturer}</h1>`));
  expect(html).toContain(fixture.course);
  // Neither published nor hidden reviews, nor who wrote them, reach crawlers and link previews.
  for (const text of [
    fixture.review,
    fixture.otherReview,
    "Hidden fixture review",
    "Seed Author",
    "Another Author",
    "Hidden Author",
  ]) {
    expect(html).not.toContain(text);
  }

  const missing = await load("/lecturers/e2e-does-not-exist");
  expect(missing.response.status).toBe(404);
  expect(missing.html).not.toContain('rel="canonical"');

  await app.open(profile);
  await expect(screen.getByRole("article")).toHaveCount(2);
  await expect(screen.getByText(fixture.review)).toBeVisible();
});

test("The tab title follows from the directory to a lecturer", async ({ app, browser, screen }) => {
  const title = () => browser.evaluate(() => document.title);
  await app.open("/lecturers");
  await expect.poll(title).toMatch(/^(dosen & ulasan|lecturers & reviews) · /i);
  // Exact, because the directory also lists "Empty Lecturer Fixture".
  await screen.getByRole("link", { name: fixture.lecturer, exact: true }).click();
  await expect(screen.getByText(fixture.review)).toBeVisible();
  await expect.poll(title).toMatch(new RegExp(`^${fixture.lecturer} · `));
});

for (const author of [undefined, "E2E Reviewer"]) {
  test(`Publish ${author ? "a named" : "an anonymous"} review and update the summary`, async ({
    app,
    browser,
    screen,
  }) => {
    const body = `This e2e review explains helpful examples ${randomUUID()}.`;
    await (await fillReview({ app, browser, screen }, body, { author })).click();
    const review = screen.getByRole("article").filter({ hasText: body });
    await expect(review).toBeVisible();
    await expect(review.getByText(author ?? /anonim|anonymous/i)).toBeVisible();
    await expect(screen.getByText(profileCount(3)).first()).toBeVisible();
    await expect(screen.getByRole("img", { name: /3\.7\/5/ })).toBeVisible();
  });
}

for (const failure of [
  {
    name: "verification rejected",
    rejected: true,
    text: /verifikasi keamanan gagal|security verification failed/i,
  },
  {
    name: "submission limit reached",
    rejected: false,
    text: /batas pengiriman tercapai|submission limit reached/i,
  },
  {
    name: "named review without a name",
    rejected: false,
    author: "",
    text: /isi nama tampilan|enter a display name/i,
  },
]) {
  test(`Review submission recovery: ${failure.name}`, async ({ app, browser, screen }) => {
    if (failure.name === "submission limit reached") {
      await app.open(profile);
      await expect
        .poll(() =>
          browser.evaluate(() => Boolean(localStorage.getItem("lecturer-review-browser-id"))),
        )
        .toBe(true);
      const browserId = await browser.evaluate(
        () => localStorage.getItem("lecturer-review-browser-id") ?? "",
      );
      await exhaustReviewLimit(localOrigin(app.baseUrl), "submission", browserId);
    }
    const body = `This disposable review should never appear ${randomUUID()}.`;
    const submit = await fillReview({ app, browser, screen }, body, failure);
    const limitReached = failure.name === "submission limit reached";
    if (limitReached) {
      await browser.evaluate(() => {
        const now = Date.now.bind(Date);
        Date.now = () => now() + 3 * 3_600_000;
        return null;
      });
    }
    const response = limitReached ? browser.waitForResponse("**/_serverFn/**") : undefined;
    const before = Date.now();
    await submit.click();
    const message = screen.getByRole("dialog").getByText(failure.text);
    if (response) {
      expectRetryAfter(await response);
      const resetTimes = await browser.evaluate(
        (timestamps) =>
          timestamps.map((timestamp) => {
            const reset = new Date((Math.floor(timestamp / 3_600_000) + 1) * 3_600_000);
            return `${String(reset.getHours()).padStart(2, "0")}:${String(reset.getMinutes()).padStart(2, "0")}`;
          }),
        [before, Date.now()],
      );
      await expect(message).toHaveText(new RegExp(resetTimes.join("|")));
    }
    await expect(message).toBeVisible();
    await expect(screen.getByRole("article").filter({ hasText: body })).toBeHidden();
  });
}

test("Required review fields show validation and receive focus", async ({ app, screen }) => {
  await app.open(profile);
  await screen
    .getByRole("button", { name: /^(tulis ulasan|write a review)$/i })
    .first()
    .click();
  const dialog = screen.getByRole("dialog");
  await dialog.getByRole("button", { name: /kirim ulasan|submit review/i }).click();
  await expect(dialog.getByRole("combobox", { name: /^(mata kuliah|course)$/i })).toBeFocused();
  await expect(
    dialog.getByRole("combobox", { name: /^(semester|periode|term)$/i }),
  ).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByLabel(/pengalamanmu|pengalaman anda|your experience/i)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(
    dialog.getByText(/pilih nilai dari 1 hingga 5|choose a rating from 1 to 5/i),
  ).toHaveCount(3);
});

test("A missing star rating receives focus", async ({ app, browser, screen }) => {
  const submit = await fillReview({ app, browser, screen }, "", { rated: false });
  await submit.click();
  await expect(
    screen.getByRole("radio", { name: /(?:kejelasan|clarity).*1 (?:dari|of) 5/i }),
  ).toBeFocused();
});

test("A security check that needs a click can be reached and completed", async ({
  app,
  browser,
  screen,
}) => {
  const body = `This review passes an interactive check ${randomUUID()}.`;
  const submit = await fillReview({ app, browser, screen }, body, { interactive: true });
  await submit.click();
  await expect(
    screen.getByRole("group", { name: /^(verifikasi keamanan|security check)$/i }),
  ).toBeFocused();
  await browser.keyboard.press("Tab");
  const verify = screen.getByRole("button", { name: "E2E verify" });
  await expect(verify).toBeFocused();
  await browser.keyboard.press("Enter");
  await expect(screen.getByRole("article").filter({ hasText: body })).toBeVisible();
});

const like = /^(sukai ulasan|like review)$/i;
const unlike = /^(batalkan suka ulasan|unlike review)$/i;

test("Like, reload, and unlike a published review", async ({ app, browser, screen }) => {
  await app.open(profile);
  const review = screen.getByRole("article").filter({ hasText: fixture.review });
  await expect(screen.getByText("Hidden fixture review")).toBeHidden();
  const likeButton = review.getByRole("button", { name: like });
  await expect(likeButton).toBeEnabled();
  await expect(likeButton).toHaveText("0");
  const likeResponse = browser.waitForResponse("**/_serverFn/**");
  await likeButton.click();
  const unlikeButton = review.getByRole("button", { name: unlike });
  await expect(unlikeButton).toHaveText("1");
  await expect(unlikeButton).toBeEnabled();
  // Wait for the write to settle; reloading during the optimistic update loses it.
  await likeResponse;
  await browser.reload();
  await expect(review.getByRole("button", { name: unlike })).toHaveText("1");
  await review.getByRole("button", { name: unlike }).click();
  await expect(review.getByRole("button", { name: like })).toHaveText("0");
});

test("Liking multiple reviews updates optimistically without disabling other reviews", async ({
  app,
  browser,
  screen,
}) => {
  await app.open(profile);
  const firstReview = screen.getByRole("article").filter({ hasText: fixture.review });
  const secondReview = screen.getByRole("article").filter({ hasText: fixture.otherReview });
  const firstLike = firstReview.getByRole("button", { name: like });
  const secondLike = secondReview.getByRole("button", { name: like });
  await expect(firstLike).toBeEnabled();
  await expect(secondLike).toBeEnabled();

  let releaseFirst!: () => void;
  const firstHeld = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  let requestCount = 0;
  let resolveFirstDone!: () => void;
  let resolveSecondDone!: () => void;
  const firstDone = new Promise<void>((resolve) => {
    resolveFirstDone = resolve;
  });
  const secondDone = new Promise<void>((resolve) => {
    resolveSecondDone = resolve;
  });

  await browser.route("**/_serverFn/**", async (route) => {
    requestCount += 1;
    if (requestCount === 1) {
      await firstHeld;
      await route.continue();
      resolveFirstDone();
      return;
    }
    await route.continue();
    if (requestCount === 2) resolveSecondDone();
  });

  await firstLike.click();
  await expect(firstReview.getByRole("button", { name: unlike })).toHaveText("1");
  // The other review stays enabled and can be liked while the first request is still in flight.
  await expect(secondLike).toBeEnabled();

  const secondResponse = browser.waitForResponse("**/_serverFn/**");
  await secondLike.click();
  await expect(secondReview.getByRole("button", { name: unlike })).toHaveText("1");
  await secondResponse;
  await secondDone;

  // Release the first like request and wait for its response before reloading.
  const firstResponse = browser.waitForResponse("**/_serverFn/**");
  releaseFirst();
  await firstDone;
  await firstResponse;
  await browser.unroute("**/_serverFn/**");

  await browser.reload();
  await expect(firstReview.getByRole("button", { name: unlike })).toHaveText("1");
  await expect(secondReview.getByRole("button", { name: unlike })).toHaveText("1");
});

test("A rate-limited like rolls back the count and pressed state", async ({
  app,
  browser,
  screen,
}) => {
  await exhaustReviewLimit(localOrigin(app.baseUrl), "like");
  await app.open(profile);
  const review = screen.getByRole("article").filter({ hasText: fixture.review });
  const likeButton = review.getByRole("button", { name: like });
  await expect(likeButton).toBeEnabled();
  const response = browser.waitForResponse("**/_serverFn/**");
  await likeButton.click();
  expectRetryAfter(await response);
  await expect(
    screen.getByText(
      /like limit reached\. resets at \d{2}:\d{2}|batas suka tercapai\. diatur ulang pukul \d{2}:\d{2}/i,
    ),
  ).toBeVisible();
  await expect(review.getByRole("button", { name: like })).toHaveText("0");
});
