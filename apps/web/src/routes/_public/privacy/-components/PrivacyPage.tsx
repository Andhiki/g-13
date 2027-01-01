import type { ReactNode } from "react";
import { RiExternalLinkLine } from "@remixicon/react";
import { useLocale } from "@/useLocale";
import { LinkButton } from "@/ui/link-button";
import { Typography } from "@/ui/typography";
import { PublicSplitPage } from "../../-PublicFrame";
import {
  cookieEntries,
  GITHUB_ISSUES_URL,
  localStorageEntries,
  PRIVACY_EFFECTIVE_DATE_KEY,
  PRIVACY_VERSION,
  privacySections,
  retentionEntries,
  SECURITY_ADVISORIES_URL,
  SECURITY_POLICY_URL,
  serviceDisclosures,
  sessionStorageEntries,
} from "../-shared/content";

function ExternalLink({
  href,
  label,
  newTabLabel,
}: {
  href: string;
  label: string;
  newTabLabel: string;
}) {
  return (
    <LinkButton.Root
      asChild
      variant="primary"
      underline
      className="inline h-auto whitespace-normal"
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        {label}
        <RiExternalLinkLine
          aria-hidden="true"
          className="ml-0.5 inline size-3.5 align-text-bottom"
        />
        <span className="sr-only"> {newTabLabel}</span>
      </a>
    </LinkButton.Root>
  );
}

function PrivacySection({
  id,
  headingId,
  title,
  children,
}: {
  id: string;
  headingId: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex scroll-mt-28 flex-col gap-4 border-t border-stroke-soft-200 pt-8"
    >
      <Typography as="h2" id={headingId} variant="subtitle1" color="strong" className="m-0">
        {title}
      </Typography>
      {children}
    </section>
  );
}

function DisclosureCard({ children }: { children: ReactNode }) {
  return (
    <dl className="m-0 divide-y divide-stroke-soft-200 rounded-10 border border-stroke-soft-200">
      {children}
    </dl>
  );
}

function StorageList({
  title,
  entries,
  lifetimeLabel,
}: {
  title: string;
  entries: readonly { key: string; purpose: string; lifetime: string }[];
  lifetimeLabel: string;
}) {
  return (
    <div className="flex flex-col gap-3 pt-2">
      <Typography as="h3" variant="subtitle2" color="strong" className="m-0">
        {title}
      </Typography>
      <DisclosureCard>
        {entries.map((entry) => (
          <div key={entry.key} className="flex flex-col gap-1.5 p-4 sm:p-5">
            <dt className="min-w-0">
              <Typography as="span" variant="code" color="strong" className="break-all">
                {entry.key}
              </Typography>
            </dt>
            <dd className="m-0 flex flex-col gap-1.5">
              <Typography as="p" variant="paragraph" color="muted" className="m-0">
                {entry.purpose}
              </Typography>
              <Typography as="p" variant="caption" color="muted" className="m-0">
                {lifetimeLabel}: {entry.lifetime}
              </Typography>
            </dd>
          </div>
        ))}
      </DisclosureCard>
    </div>
  );
}

function ServicesSection() {
  const { text } = useLocale("privacy");
  const newTabLabel = text("(opens in a new tab)");
  return (
    <PrivacySection
      id="services"
      headingId="privacy-services-heading"
      title={text("Services and data processed")}
    >
      <Typography as="p" variant="paragraph" color="muted" className="m-0">
        {text(
          "Only the services below receive data during normal operation or when you take a specific action such as submitting a review or signing in to the moderation dashboard.",
        )}
      </Typography>
      <DisclosureCard>
        {serviceDisclosures.map((service) => (
          <div key={service.name} className="flex flex-col gap-1.5 p-4 sm:p-5">
            <Typography as="dt" variant="subtitle2" color="strong">
              {text(service.name)}
            </Typography>
            <Typography as="dd" variant="paragraph" color="muted" className="m-0">
              {text(service.description)}
              {"link" in service && service.link ? (
                <>
                  {" "}
                  <ExternalLink
                    href={service.link.href}
                    label={text(service.link.label)}
                    newTabLabel={newTabLabel}
                  />
                  .
                </>
              ) : null}
            </Typography>
          </div>
        ))}
      </DisclosureCard>
    </PrivacySection>
  );
}

function HashingSection() {
  const { text } = useLocale("privacy");
  return (
    <PrivacySection
      id="reviews-hashing"
      headingId="privacy-hashing-heading"
      title={text("Rate-limit hashing vs. review likes")}
    >
      <Typography as="p" variant="paragraph" color="muted" className="m-0">
        {text(
          "Review abuse limits and review likes use separate identifiers stored in separate ways:",
        )}
      </Typography>
      <DisclosureCard>
        <div className="flex flex-col gap-1.5 p-4 sm:p-5">
          <Typography as="dt" variant="subtitle2" color="strong">
            {text("Rate-limit HMAC hashing and IPv6 /64 grouping")}
          </Typography>
          <Typography as="dd" variant="paragraph" color="muted" className="m-0">
            {text(
              "Review submissions are capped at 3 per browser and 20 per IP per UTC hour (3 per IP if browser storage is unavailable). Review likes are capped at 60 per browser and 300 per IP per UTC hour (60 per IP fallback). Auth endpoints allow 100 requests per minute (10 per minute for OAuth sign-in start). Before writing to review_submission_limits or auth_rate_limits, identities are HMAC-SHA256 hashed with a server secret. IPv6 addresses are normalized and grouped by their /64 prefix so rotating privacy addresses share a quota, and IPv4-mapped IPv6 addresses share the IPv4 bucket. Raw IP addresses are never stored in review records.",
            )}
          </Typography>
        </div>
        <div className="flex flex-col gap-1.5 p-4 sm:p-5">
          <Typography as="dt" variant="subtitle2" color="strong">
            {text("Anonymous browser ID for review likes (review_likes.browser_id)")}
          </Typography>
          <Typography as="dd" variant="paragraph" color="muted" className="m-0">
            {text(
              "When you like a review, the random UUID from lecturer-review-browser-id is stored as-is in review_likes.browser_id alongside the review ID and timestamp so your browser can display and toggle its own likes after a reload. This UUID is generated locally in your browser and is not linked to any account, display name, email address, or IP address.",
            )}
          </Typography>
        </div>
      </DisclosureCard>
    </PrivacySection>
  );
}

function StorageSection() {
  const { text } = useLocale("privacy");
  const lifetimeLabel = text("Lifetime");
  return (
    <PrivacySection
      id="storage"
      headingId="privacy-storage-heading"
      title={text("Cookies and browser storage")}
    >
      <Typography as="p" variant="paragraph" color="muted" className="m-0">
        {text(
          "The list below lists every cookie, localStorage key, and sessionStorage key set by this app. Application code does not use IndexedDB.",
        )}
      </Typography>
      <StorageList
        title={text("Cookies")}
        lifetimeLabel={lifetimeLabel}
        entries={cookieEntries.map((entry) => ({
          key: entry.key,
          purpose: text(entry.purpose),
          lifetime: text(entry.lifetime),
        }))}
      />
      <StorageList
        title={text("Browser localStorage")}
        lifetimeLabel={lifetimeLabel}
        entries={localStorageEntries.map((entry) => ({
          key: entry.key,
          purpose: text(entry.purpose),
          lifetime: text(entry.lifetime),
        }))}
      />
      <StorageList
        title={text("Browser sessionStorage")}
        lifetimeLabel={lifetimeLabel}
        entries={sessionStorageEntries.map((entry) => ({
          key: entry.key,
          purpose: text(entry.purpose),
          lifetime: text(entry.lifetime),
        }))}
      />
    </PrivacySection>
  );
}

function RetentionSection() {
  const { text } = useLocale("privacy");
  return (
    <PrivacySection
      id="retention"
      headingId="privacy-retention-heading"
      title={text("Retention and deletion")}
    >
      <DisclosureCard>
        {retentionEntries.map((entry) => (
          <div key={entry.item} className="flex flex-col gap-1.5 p-4 sm:p-5">
            <Typography as="dt" variant="subtitle2" color="strong">
              {text(entry.item)}
            </Typography>
            <Typography as="dd" variant="paragraph" color="muted" className="m-0">
              {text(entry.rule)}
            </Typography>
          </div>
        ))}
      </DisclosureCard>
    </PrivacySection>
  );
}

function ContactSection() {
  const { text } = useLocale("privacy");
  const newTabLabel = text("(opens in a new tab)");
  return (
    <PrivacySection
      id="contact"
      headingId="privacy-contact-heading"
      title={text("Contact and requests")}
    >
      <div className="flex flex-col gap-3">
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text(
            "There is no dedicated privacy email address yet. Please use the appropriate GitHub channel below:",
          )}
        </Typography>
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text(
            "Do not post personal data, tokens, or secrets in public issues or pull requests. For sensitive privacy or security reports, follow",
          )}{" "}
          <ExternalLink
            href={SECURITY_POLICY_URL}
            label={text("SECURITY.md")}
            newTabLabel={newTabLabel}
          />{" "}
          {text("or submit a private report via")}{" "}
          <ExternalLink
            href={SECURITY_ADVISORIES_URL}
            label={text("GitHub Security Advisories")}
            newTabLabel={newTabLabel}
          />
          .
        </Typography>
        <Typography as="p" variant="paragraph" color="muted" className="m-0">
          {text(
            "For general questions, corrections, or removal requests that do not include sensitive personal data, open an issue on",
          )}{" "}
          <ExternalLink
            href={GITHUB_ISSUES_URL}
            label={text("GitHub Issues")}
            newTabLabel={newTabLabel}
          />
          .
        </Typography>
      </div>
    </PrivacySection>
  );
}

export function PrivacyPage() {
  const { text } = useLocale("privacy");
  const effectiveLabel = text("Effective {{date}} · Version {{version}}", {
    date: text(PRIVACY_EFFECTIVE_DATE_KEY),
    version: PRIVACY_VERSION,
  });

  return (
    <PublicSplitPage
      title={text("Privacy Notice")}
      headerAction={
        <div className="mt-4 flex flex-col gap-6">
          <Typography as="p" variant="caption" color="muted" className="m-0">
            {effectiveLabel}
          </Typography>
          <div className="flex flex-col gap-3 border-t border-stroke-soft-200 pt-5">
            <Typography as="span" variant="labelSmall" color="muted">
              {text("On this page")}
            </Typography>
            <nav aria-label={text("On this page")} className="flex flex-col items-start gap-2.5">
              {privacySections.map((section) => (
                <LinkButton.Root
                  key={section.id}
                  asChild
                  variant="gray"
                  className="h-auto whitespace-normal py-0.5 text-left leading-snug"
                >
                  <a href={`#${section.id}`}>{text(section.title)}</a>
                </LinkButton.Root>
              ))}
            </nav>
          </div>
        </div>
      }
    >
      <article className="flex max-w-3xl flex-col gap-10">
        <Typography as="p" variant="paragraph" className="m-0">
          {text(
            "This site is an unofficial, student-maintained guide to UGM Computer Science. You can browse curricula, exam archives, learning resources, alumni, and lecturer reviews without an account, and we do not run ads or third-party advertising trackers.",
          )}
        </Typography>

        <PrivacySection id="overview" headingId="privacy-overview-heading" title={text("Overview")}>
          <div className="flex flex-col gap-3">
            <Typography as="p" variant="paragraph" color="muted" className="m-0">
              {text(
                "This notice explains what data is processed when you visit or submit content to Everything CS UGM, which external services receive data, what stays in your browser, how long records are kept, and how to reach the maintainers.",
              )}
            </Typography>
            <Typography as="p" variant="paragraph" color="muted" className="m-0">
              {text(
                "No advertising networks, cross-site tracking pixels, or user profiling are used.",
              )}
            </Typography>
          </div>
        </PrivacySection>

        <ServicesSection />
        <HashingSection />
        <StorageSection />
        <RetentionSection />
        <ContactSection />
      </article>
    </PublicSplitPage>
  );
}
