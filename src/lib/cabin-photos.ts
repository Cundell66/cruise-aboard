export type CabinPhoto = Readonly<{
  id: string;
  ship: string;
  cabin: string;
  kind: 'guest-photo' | 'admin-photo';
  scope: 'exact-cabin' | 'category' | 'sister-ship';
  status: 'approved' | 'pending' | 'rejected';
  permissionConfirmed: boolean;
  src: string;
  alt: string;
  caption: string;
  credit: string;
}>;

/** Only moderated, permissioned guest photographs of this exact cabin qualify. */
export function selectCabinHeroPhoto(photos: readonly CabinPhoto[], ship: string, cabin: string): CabinPhoto | undefined {
  return photos.find(photo => photo.kind === 'guest-photo' && photo.scope === 'exact-cabin' &&
    photo.ship === ship && photo.cabin === cabin && photo.status === 'approved' &&
    photo.permissionConfirmed === true && Boolean(photo.src.trim() && photo.alt.trim() && photo.caption.trim() && photo.credit.trim()));
}
