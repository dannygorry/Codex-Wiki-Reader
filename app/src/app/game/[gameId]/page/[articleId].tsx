import { useLocalSearchParams } from 'expo-router';
import { ArticleView } from '../../../../components/ArticleView';
import { LoadingView, MessageView } from '../../../../components/StateView';
import { useGame } from '../../../../data/BundleProvider';
import { getArticle } from '../../../../data/repo';
import { useQuery } from '../../../../data/useQuery';
import { decodeId } from '../../../../navigation';

/** A wiki page that articles link to but that is not an item, e.g. a resource or a stat. */
export default function PageScreen() {
  const params = useLocalSearchParams<{ gameId: string; articleId: string }>();
  const { gameId } = params;
  const articleId = decodeId(params.articleId);
  const loaded = useGame(gameId);
  const data = useQuery(loaded ? `page:${gameId}:${articleId}` : null, () =>
    getArticle(loaded!.db, articleId),
  );

  if (!loaded || data.status === 'loading') return <LoadingView />;
  if (data.status === 'error')
    return <MessageView title="Couldn't open this page" detail={data.error.message} />;
  if (!data.data) return <MessageView title="Page not found" />;

  return <ArticleView game={loaded.game} db={loaded.db} article={data.data} />;
}
