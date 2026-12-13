import { File, Paths } from 'expo-file-system';
import { origin } from './api';
import type { Session } from './model';
export const avatarFile = (s: Session) =>
  new File(Paths.document, 'avatar-' + origin.replace(/\W/g, '_') + '-' + s.scope + '.jpg');
export function clearAvatar(s: Session) {
  const f = avatarFile(s);
  if (f.exists) f.delete();
}
