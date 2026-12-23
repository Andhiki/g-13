import { useState } from "react";
import { useLocale } from "../useLocale";
import { Typography } from "./typography";

const messages = [
  "Let us cook…",
  "Collecting golden rings…",
  "Brewing coffee for the server…",
  "Untangling the universe…",
  "Giving the bits a pep talk…",
  "Calling a pixel meeting…",
  "Consulting the cat…",
  "Polishing the hamster wheel…",
  "Tracking down a runaway semicolon…",
  "Packing snacks for the adventure…",
  "Warming up the idea engine…",
  "Lining up the stars…",
];

export function Loading({ tone = "accent" }: { tone?: "accent" | "neutral" }) {
  const { text } = useLocale();
  const [message] = useState(() => messages[Math.floor(Math.random() * messages.length)]);

  return (
    <div
      role="status"
      className={`flex flex-1 flex-col items-center justify-center gap-4 text-center ${tone === "neutral" ? "text-text-sub-600" : "text-primary-base"}`}
    >
      <span
        aria-hidden="true"
        className="size-24 bg-current [mask:url('/theme/sonic-dancing.gif')_center/contain_no-repeat] motion-reduce:hidden"
      />
      <Typography
        variant="subtitle2"
        className="m-0 animate-pulse font-sans motion-reduce:animate-none"
      >
        {text(message)}
      </Typography>
    </div>
  );
}
