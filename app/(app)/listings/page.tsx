import { MyListings } from "@/components/MyListings";

type Props = { searchParams: Promise<{ new?: string }> };

export default async function ListingsPage({ searchParams }: Props) {
  const { new: startNew } = await searchParams;
  return <MyListings startOpen={startNew !== undefined} />;
}
