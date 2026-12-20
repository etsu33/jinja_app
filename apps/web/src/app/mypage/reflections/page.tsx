// apps/web/src/app/mypage/reflections/page.tsx
import ReflectionListView from "@/components/views/ReflectionListView";
import { getReflectionsServer, type ShrineReflectionPage } from "@/lib/api/reflections.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function ReflectionListPage({ searchParams }: Props) {
  const { page: rawPage } = await searchParams;
  const page = typeof rawPage === "string" && /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : 1;

  let result: ShrineReflectionPage = { items: [], hasNext: false };
  let fetchFailed = false;

  try {
    result = await getReflectionsServer(page);
  } catch {
    fetchFailed = true;
  }

  return (
    <ReflectionListView reflections={result.items} page={page} hasNext={result.hasNext} fetchFailed={fetchFailed} />
  );
}
