import { format, formatDistanceToNowStrict, isToday, isYesterday } from "date-fns";

export function timeAgo(iso: string): string {
  return `${formatDistanceToNowStrict(new Date(iso))} ago`;
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEEE d MMMM");
}

export function shortDate(iso: string): string {
  return format(new Date(iso), "d MMM yyyy");
}
