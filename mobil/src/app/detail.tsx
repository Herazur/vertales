import { useLocalSearchParams, Redirect } from 'expo-router';
import { useNav } from '../navigation';
import { useReader } from '../store';
import { Detail } from '../catalog';

export default function SeriesPage() {
  const { s, slug, no } = useLocalSearchParams<{ s: string; slug: string; no?: string }>();
  const nav = useNav();
  const { data, network } = useReader();
  const series = data.katalog.find((x) => (slug ? x.slug === slug : x.id === Number(s)));
  const chapter = series?.bolumler.find((x) => x.no === Number(no));
  if ((!series || (no && !chapter)) && network === 'loading') return null;
  if (series && chapter?.izin.acik)
    return <Redirect href={{ pathname: '/reader', params: { s: series.id, b: chapter.id } }} />;
  return series ? <Detail s={series} nav={nav} /> : <Redirect href="/" />;
}
