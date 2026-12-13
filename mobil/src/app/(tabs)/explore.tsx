import { Explore } from '../../catalog';
import { useNav } from '../../navigation';

export default function ExploreRoute() {
  const nav = useNav();
  return <Explore nav={nav} />;
}
