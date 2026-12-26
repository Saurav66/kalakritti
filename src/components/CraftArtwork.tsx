import { Image as ImageIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isValidImageSrc } from '../lib/media';

interface CraftArtworkProps {
  artKey?: string;
  imageUrl?: string;
  customDataUrl?: string;
  alt: string;
  className?: string;
  compact?: boolean;
  placeholderLabel?: string;
}

export function CraftArtwork({
  imageUrl,
  customDataUrl,
  alt,
  className = '',
  compact = false,
  placeholderLabel,
}: CraftArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const preferredSrc =
    customDataUrl && isValidImageSrc(customDataUrl)
      ? customDataUrl
      : imageUrl && isValidImageSrc(imageUrl)
        ? imageUrl
        : undefined;

  useEffect(() => {
    setImgFailed(false);
  }, [preferredSrc]);

  if (preferredSrc && !imgFailed) {
    return (
      <img
        src={preferredSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative graph-paper w-full h-full flex flex-col items-center justify-center gap-2 text-clay select-none px-4 text-center overflow-hidden ${className}`}
      role="img"
      aria-label={`${alt} — photo pending`}
    >
      {!compact ? (
        <>
          <span aria-hidden="true" className="absolute top-3 left-3 w-3 h-3 border-t-2 border-l-2 border-[#50B3FF]/60 rounded-tl-sm" />
          <span aria-hidden="true" className="absolute top-3 right-3 w-3 h-3 border-t-2 border-r-2 border-[#50B3FF]/60 rounded-tr-sm" />
          <span aria-hidden="true" className="absolute bottom-3 left-3 w-3 h-3 border-b-2 border-l-2 border-[#F177A4]/70 rounded-bl-sm" />
          <span aria-hidden="true" className="absolute bottom-3 right-3 w-3 h-3 border-b-2 border-r-2 border-[#F177A4]/70 rounded-br-sm" />
        </>
      ) : null}

      <div className={compact ? 'p-1.5 rounded-full bg-card/80' : 'p-2.5 rounded-full bg-card/90 border border-[#50B3FF]/40'}>
        <ImageIcon className={compact ? 'w-3.5 h-3.5 text-sage' : 'w-5 h-5 text-sage'} />
      </div>
      {!compact ? (
        <span className="font-mono text-[11px] font-medium text-ink/70 bg-card/85 px-2.5 py-0.5 rounded-full leading-snug">
          {placeholderLabel || 'Photo coming soon'}
        </span>
      ) : null}
    </div>
  );
}
