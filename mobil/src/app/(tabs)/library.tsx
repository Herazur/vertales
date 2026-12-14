import { LibraryScreen } from '../../LibraryScreen';
import { useNav } from '../../navigation';

export default function LibraryScreenRoute() {
  const nav = useNav();
  return <LibraryScreen nav={nav} />;
}
