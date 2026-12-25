import { cn } from 'cn';
import { ShirtIcon } from 'lucide-react';
import { useState } from 'react';

// Image links are typed by staff and point to other sites, so any of them can
// be missing or broken. The square keeps its place either way.
export function ProductImage({ src, alt, className, ...props }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const isBroken = !src || failedSrc === src;

  return (
    <div
      className={cn('grid aspect-square place-items-center overflow-hidden bg-shelf', className)}
    >
      {isBroken ? (
        <ShirtIcon
          className="size-1/4 max-w-16 text-primary/30"
          strokeWidth={1.25}
          role={alt ? 'img' : undefined}
          aria-hidden={alt ? undefined : 'true'}
          aria-label={alt ? `${alt} (no photo)` : undefined}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          className="size-full object-cover"
          onError={() => setFailedSrc(src)}
          {...props}
        />
      )}
    </div>
  );
}
