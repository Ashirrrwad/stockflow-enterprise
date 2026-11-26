import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface ProductThumbProps {
  src?: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ProductThumb: React.FC<ProductThumbProps> = ({ src, alt, size = 'sm' }) => {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'lg' ? 'w-20 h-16' : size === 'md' ? 'w-12 h-10' : 'w-10 h-8';

  if (!src || failed) {
    return (
      <div
        className={`${dims} rounded border border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 shrink-0`}
        aria-label={alt}
      >
        <Package className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} rounded border border-slate-200 object-cover bg-slate-50 shrink-0`}
    />
  );
};
