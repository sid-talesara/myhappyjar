import { useRouter } from 'expo-router';
import { AddNoteModal } from '../src/features/add-note';

/** Presented as a transparent modal, so the jar stays visible behind the sheet. */
export default function AddNoteRoute() {
  const router = useRouter();
  return <AddNoteModal onDismiss={() => router.back()} />;
}
