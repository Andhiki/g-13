import { useState } from "react";

export function AccountAvatar({ name, image }: { name: string; image: string | null }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  return (
    <div
      aria-hidden="true"
      className="relative flex size-8 shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-bg-soft-200 text-center text-label-xs uppercase text-text-strong-950"
    >
      {image && image !== failedImage ? (
        <img
          src={image}
          alt=""
          className="size-full object-cover"
          onError={() => setFailedImage(image)}
        />
      ) : (
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")
      )}
    </div>
  );
}
