import { useLocalSearchParams, Redirect } from 'expo-router';
import { useNav } from '../navigation';
import { useReader } from '../store';
import { Reader } from '../Reader';

export default function ReaderPage() {
  const { s, b, at } = useLocalSearchParams<{ s: string; b: string; at?: string }>();
  const nav = useNav();
  const series = useReader().data.katalog.find((x) => x.id === Number(s));
  const chapter = series?.bolumler.find((x) => x.id === Number(b));
  return series && chapter?.izin.acik ? (
    <Reader
      key={chapter.id + ':' + at}
      s={series}
      b={chapter}
      at={at && Number.isFinite(+at) ? Math.min(1, Math.max(0, +at)) : undefined}
      nav={nav}
    />
  ) : (
    <Redirect href="/" />
  );
}
