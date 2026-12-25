import { requireOptionalNativeModule } from 'expo';

const recents = requireOptionalNativeModule<{ setHidden(hidden: boolean): void }>('Recents');

/** Keeps the notes out of Android's recent apps view. iPhones need no asking: the cover is drawn in time. */
export function hideFromRecents(hidden: boolean): void {
  recents?.setHidden(hidden);
}
