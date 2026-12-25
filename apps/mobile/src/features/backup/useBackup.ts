import { useCallback, useRef, useState } from 'react';
import { BackupError } from '@myhappyjar/core';
import { notifyDataChanged } from '../../db/changes';
import { useDb } from '../../providers/DbProvider';
import { showSlip } from '../../components/Slip';
import { restoreFromFile, saveBackup } from '../../services/backup';

const count = (n: number) => `${n} ${n === 1 ? 'note' : 'notes'}`;

/** Saving and restoring a backup, with the messages that go with each outcome. */
export function useBackup() {
  const db = useDb();
  const [busy, setBusy] = useState<'saving' | 'restoring' | null>(null);
  const running = useRef(false);

  const save = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy('saving');
    try {
      if (await saveBackup(db)) {
        showSlip('Your backup is saved', 'Keep it somewhere other than this phone, in case the phone is lost.');
      }
    } catch (error) {
      console.warn('Saving a backup failed', error);
      showSlip('The backup was not saved', 'Your phone may be low on space. Your notes are unchanged.');
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, [db]);

  /** Resolves to true once a backup has been restored. */
  const restore = useCallback(async (): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy('restoring');
    try {
      const result = await restoreFromFile(db);
      if (!result) return false;
      notifyDataChanged();
      const { added, alreadyHere } = result;
      showSlip(
        added > 0 ? `${count(added)} back in the jar` : 'Nothing new to add',
        alreadyHere > 0
          ? `${count(alreadyHere)} skipped, because this phone already has one for those days.`
          : undefined,
      );
      return true;
    } catch (error) {
      if (error instanceof BackupError) {
        const newer = error.reason === 'newer-version';
        showSlip(
          newer ? 'This backup needs a newer app' : 'That isn’t a My Happy Jar backup',
          newer ? 'Update My Happy Jar, then try again.' : 'Look for a file named my-happy-jar, ending in .zip.',
        );
      } else {
        console.warn('Restoring a backup failed', error);
        showSlip(
          'The backup was not restored',
          'The file may be damaged, or your phone may be low on space. Nothing here was changed.',
        );
      }
      return false;
    } finally {
      running.current = false;
      setBusy(null);
    }
  }, [db]);

  return { busy, save, restore };
}
