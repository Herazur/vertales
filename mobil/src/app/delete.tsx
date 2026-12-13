import { DeleteAccount } from '../account';
import { useNav } from '../navigation';

export default function DeleteAccountRoute() {
  const nav = useNav();
  return <DeleteAccount nav={nav} />;
}
