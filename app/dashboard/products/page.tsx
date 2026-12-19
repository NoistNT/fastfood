import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';
import { listIngredientOptions, listProducts } from '@/modules/products/catalog';

export default async function ProductsPage() {
  const [products, ingredients] = await Promise.all([listProducts(), listIngredientOptions()]);

  return (
    <ProductsDashboard
      initialProducts={products}
      ingredients={ingredients}
    />
  );
}
