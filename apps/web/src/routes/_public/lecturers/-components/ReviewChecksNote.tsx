import { Link } from "@tanstack/react-router";
import { LinkButton } from "@/ui/link-button";
import { Typography } from "@/ui/typography";
import { useLocale } from "@/useLocale";

/** Leaving the lecturer page discards the review draft, so the notice opens in its own tab. */
export function ReviewChecksNote() {
  const { text } = useLocale("lecturers");
  return (
    <Typography as="p" variant="caption" color="muted" className="mb-3 mt-0">
      {text(
        "Submissions are checked automatically with Cloudflare Turnstile, OpenAI, and Groq. See our",
      )}{" "}
      <LinkButton.Root
        asChild
        variant="gray"
        size="small"
        underline
        className="inline h-auto whitespace-normal"
      >
        <Link to="/privacy" target="_blank" rel="noopener noreferrer">
          {text("Privacy Notice")}
          <span className="sr-only"> {text("(opens in a new tab)")}</span>
        </Link>
      </LinkButton.Root>
      .
    </Typography>
  );
}
