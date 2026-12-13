import { Wallet } from '../account';
import { useNav } from '../navigation';

export default function WalletRoute() {
  const nav = useNav();
  return <Wallet nav={nav} />;
}
