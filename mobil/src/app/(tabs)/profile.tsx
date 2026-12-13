import { Profile } from '../../account';
import { useNav } from '../../navigation';

export default function ProfileRoute() {
  const nav = useNav();
  return <Profile nav={nav} />;
}
