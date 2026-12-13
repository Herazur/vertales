import { Notifications } from '../account';
import { useNav } from '../navigation';

export default function NotificationsRoute() {
  const nav = useNav();
  return <Notifications nav={nav} />;
}
