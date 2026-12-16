import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { refreshNews } from "@/lib/news.functions";

export interface NewsItem {
  id: string;
  source: string;
  source_type: string;
  region: string;
  kind: string;
  title: string;
  url: string;
  summary: string;
  published_at: string;
}

/** Reads the collected news and, once per visit, asks the server to check the sources if the last check is stale. */
export function useNews() {
  const refresh = useServerFn(refreshNews);
  const queryClient = useQueryClient();

  const check = useQuery({
    queryKey: ["news-refresh"],
    queryFn: () => refresh({ data: { force: false } }),
    staleTime: 30 * 60 * 1000,
    retry: false,
  });

  const news = useQuery({
    queryKey: ["news"],
    queryFn: async (): Promise<NewsItem[]> => {
      const { data, error } = await supabase
        .from("news_items")
        .select("id, source, source_type, region, kind, title, url, summary, published_at")
        .order("published_at", { ascending: false })
        .order("id")
        .limit(400);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (check.data?.refreshed) void queryClient.invalidateQueries({ queryKey: ["news"] });
  }, [check.data, queryClient]);

  const items = news.data ?? [];
  return {
    items,
    loading: news.isLoading || (items.length === 0 && check.isLoading),
    checking: check.isFetching,
    lastChecked: check.data?.lastChecked,
    failedSources: check.data?.failedSources ?? [],
    error: news.isError || (check.isError && items.length === 0),
  };
}
