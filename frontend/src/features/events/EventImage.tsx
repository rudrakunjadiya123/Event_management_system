import { useState, type ImgHTMLAttributes } from 'react';
import type { Event } from '../../types/domain';
import { eventPhoto } from './photos';

type EventImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'onError'> & {
  event: Pick<Event, 'category' | 'imageUrl'>;
};

export function EventImage({ event, alt = '', width = 760, height = 380, ...props }: EventImageProps) {
  const [failedUpload, setFailedUpload] = useState<string | null>(null);
  const fallback = eventPhoto(event.category);
  const upload = event.imageUrl !== failedUpload ? event.imageUrl : null;

  return (
    <img {...props} width={width} height={height} alt={alt} src={upload || fallback}
      onError={upload ? () => setFailedUpload(upload) : undefined} />
  );
}
