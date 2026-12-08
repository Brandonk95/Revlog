import { useEffect, useState } from 'react';
import { fileUrl } from '../lib/files.js';
import Icon, { kindIcon } from './Icon.jsx';

/**
 * URL for a machine photo. `photo` is either a saved photo ({ name, rec }),
 * which gets a token-signed URL (photos are private), or a picked File,
 * which gets an object URL for the preview.
 */
export function usePhotoUrl(photo, thumb) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!photo) return setUrl(null);
    if (photo instanceof Blob) {
      const u = URL.createObjectURL(photo);
      setUrl(u);
      return () => URL.revokeObjectURL(u);
    }
    let alive = true;
    fileUrl(photo.rec, photo.name, { thumb })
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setUrl(null));
    return () => {
      alive = false;
    };
  }, [photo, thumb]);
  return url;
}

/**
 * A machine's photo, or its kind icon when there's no photo (or it can't be shown).
 * thumb: '600x400' for banners, '160x160' for small squares.
 */
export default function MachinePhoto({ machine, photo = machine?.photo, thumb = '160x160', className = '', iconSize = 20 }) {
  const url = usePhotoUrl(photo, thumb);
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);

  if (url && !broken) {
    return <img className={`machine-photo ${className}`} src={url} alt="" onError={() => setBroken(true)} />;
  }
  return (
    <span className={`machine-photo placeholder ${className}`} aria-hidden="true">
      <Icon name={kindIcon(machine?.kind)} size={iconSize} stroke="var(--accent)" />
    </span>
  );
}
