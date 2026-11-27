import Image from "next/image";
import { getAvatarUrl } from "../lib/images";

type AvatarProps = {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
};

/** Consistent user avatar with an initials fallback. */
export function Avatar({ name, src, size = 40, className = "" }: AvatarProps) {
  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden rounded-full border border-border bg-surface-strong ${className}`}
      style={{ width: size, height: size }}
    >
      <Image
        src={src || getAvatarUrl(name)}
        alt={name}
        fill
        sizes={`${size}px`}
        unoptimized
        className="object-cover"
      />
    </span>
  );
}
