import { ProductsDashboard } from '@/modules/dashboard/components/products-dashboard';
import { listIngredients } from '@/modules/products/ingredients';
import { listProducts } from '@/modules/products/catalog';
import { hasAdminRole } from '@/lib/auth/roles';
import { getSession } from '@/lib/auth/session';

export default async function ProductsPage() {
  const [products, ingredients, session] = await Promise.all([
    listProducts(),
    listIngredients(),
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
