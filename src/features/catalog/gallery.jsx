import { useState } from 'react';
import { ProductImage } from './product-image';

export function Gallery({ images, title }) {
  const [index, setIndex] = useState(0);

  return (
    <div>
      <ProductImage
        src={images[index]}
        alt={images.length > 1 ? `${title}, photo ${index + 1} of ${images.length}` : title}
        fetchPriority="high"
        className="rounded-2xl"
      />
      {images.length > 1 && (
        <ul aria-label="Photos" className="mt-3 grid grid-cols-6 gap-2 sm:gap-3">
          {images.map((image, position) => (
            <li key={position}>
              <button
                type="button"
                aria-label={`Show photo ${position + 1}`}
                aria-pressed={position === index}
                onClick={() => setIndex(position)}
                className="block w-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/60 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-background"
              >
                <ProductImage src={image} alt="" className="rounded-lg" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
