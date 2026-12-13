import { LibraryScreen } from '../../catalog';
import { useNav } from '../../navigation';

export default function LibraryScreenRoute() {
  const nav = useNav();
  return <LibraryScreen nav={nav} />;
}
