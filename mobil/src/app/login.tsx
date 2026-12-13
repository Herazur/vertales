import { Login } from '../account';
import { useNav } from '../navigation';

export default function LoginRoute() {
  const nav = useNav();
  return <Login nav={nav} />;
}
