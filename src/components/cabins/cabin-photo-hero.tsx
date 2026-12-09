import { selectCabinHeroPhoto, type CabinPhoto } from '@/lib/cabin-photos';
import styles from '@/app/meraviglia/cabins/10062/cabin.module.css';

export function CabinPhotoHero({ photos, ship, cabin }: { photos: readonly CabinPhoto[]; ship: string; cabin: string }) {
  const photo = selectCabinHeroPhoto(photos, ship, cabin);
  if (!photo) return null;
  return <figure className={styles.photoHero}>
    {/* Moderated media URL; native img supports the future storage provider without changing Next config. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={photo.src} alt={photo.alt} width={1200} height={675} loading="eager" />
    <figcaption>{photo.caption} <span>Photo: {photo.credit}</span></figcaption>
  </figure>;
}
