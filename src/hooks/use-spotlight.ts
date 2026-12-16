import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDailySpotlight } from "@/lib/mentor.functions";

export function useDailySpotlight() {
  const fetchDaily = useServerFn(getDailySpotlight);
  return useQuery({
    queryKey: ["spotlight", "daily", new Date().toISOString().slice(0, 10)],
    queryFn: () => fetchDaily(),
    staleTime: Infinity,
    retry: false,
  });
}
