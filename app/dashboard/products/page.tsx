import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';
import { listIngredientOptions, listProducts } from '@/modules/products/catalog';
import { hasAdminRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';

export default async function ProductsPage() {
  const [products, ingredients, session] = await Promise.all([
    listProducts(),
    listIngredientOptions(),
    getSession(),
  ]);

  return (
    <ProductsDashboard
      initialProducts={products}
      ingredients={ingredients}
      canManage={hasAdminRole(session?.roles)}
    />
  );
}
