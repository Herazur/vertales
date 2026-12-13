import { Home } from '../../catalog';
import { useNav } from '../../navigation';

export default function HomeRoute() {
  const nav = useNav();
  return <Home nav={nav} />;
}
