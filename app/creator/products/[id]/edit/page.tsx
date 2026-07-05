import ProductEditPageClient from "./ProductEditPageClient";

type EditPageParams = { id?: string };
type EditPageProps = { params: EditPageParams | Promise<EditPageParams> };

export default async function EditProductPage({ params }: EditPageProps) {
  const resolvedParams = await params;
  return <ProductEditPageClient slug={String(resolvedParams?.id ?? "")} />;
}
