import type { CSSProperties } from "react";

const starPx = { xs: 12, sm: 14, md: 16 } as const;
const gapPx = 2;

// Remix Icon's star-fill, scaled like every Remix icon path in the app (see the root `<html>`).
const star = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path transform="translate(12 12) scale(0.8996) translate(-12 -12)" d="M12.0006 18.26L4.94715 22.2082L6.52248 14.2799L0.587891 8.7918L8.61493 7.84006L12.0006 0.5L15.3862 7.84006L23.4132 8.7918L17.4787 14.2799L19.054 22.2082L12.0006 18.26Z"/></svg>',
)}")`;

/**
 * Five stars filled up to `value`, drawn as one element: the star is a repeated mask and
 * the fill is a gradient stop. Lists show dozens of these, and the previous version's
 * 30 elements per rating made up most of the lecturer directory's DOM.
 */
export function RatingStars({
  value,
  label,
  size = "md",
}: {
  value: number | null;
  label: string;
  size?: keyof typeof starPx;
}) {
  const px = starPx[size];
  const rating = Math.max(0, Math.min(5, value ?? 0));
  const whole = Math.floor(rating);
  const fill = whole * (px + gapPx) + (rating - whole) * px;
  const mask = { image: star, size: `${px}px ${px}px`, repeat: "space no-repeat" };
  const style: CSSProperties = {
    width: 5 * px + 4 * gapPx,
    height: px,
    backgroundImage: `linear-gradient(to right, var(--color-primary-base) ${fill}px, var(--color-text-disabled-300) ${fill}px)`,
    maskImage: mask.image,
    maskSize: mask.size,
    maskRepeat: mask.repeat,
    WebkitMaskImage: mask.image,
    WebkitMaskSize: mask.size,
    WebkitMaskRepeat: mask.repeat,
  };
  return (
    <span
      role="img"
      aria-label={label}
      className="inline-block shrink-0 align-middle"
      style={style}
    />
  );
}
