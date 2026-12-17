import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';
import { getIngredientOptions, getProducts } from '@/modules/products/queries';

export default async function ProductsPage() {
  const [products, ingredients] = await Promise.all([getProducts(), getIngredientOptions()]);

  return (
    <ProductsDashboard
      initialProducts={products}
      ingredients={ingredients}
    />
  );
}
