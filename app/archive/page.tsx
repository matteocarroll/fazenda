import VirtualStore from "@/components/VirtualStore"
import { getShopifyProducts } from "@/lib/shopify"
import { toProducts } from "@/lib/virtualstore"
import type { Metadata } from "next"

export const revalidate = 60

export const metadata: Metadata = {
  title: "Archive",
  description: "Archived brands — Kuro and Altea at Fazenda.",
}

export default async function Page() {
  const products = toProducts(await getShopifyProducts())
  return <VirtualStore products={products} initialCategory="Archive" />
}
