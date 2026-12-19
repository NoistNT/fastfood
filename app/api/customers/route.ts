import { apiSuccess } from '@/lib/api-response';
import { authorizeMutation, parseJsonRequest, routeError } from '@/lib/api-route';
import { createCustomer, DuplicateCustomerPhoneError } from '@/modules/customers/customers';
import { duplicateCustomerError, newCustomerSchema } from '@/modules/customers/validation';

/**
 * POST /api/customers — adds a customer contact to the directory. A phone
 * number that already belongs to a live customer is rejected with that
 * customer attached so the UI can offer to open/edit it (never merged silently).
 * ADMIN only.
 */
export async function POST(request: Request) {
  try {
    const auth = await authorizeMutation(request, { role: 'admin' });
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonRequest(request, newCustomerSchema);
    if (!parsed.ok) return parsed.response;
    const customer = await createCustomer(parsed.data);

    return apiSuccess({ customer }, { status: 201 });
  } catch (error) {
    return routeError(error, {
      scope: 'customers',
      logMessage: 'Customer creation failed',
      fallbackMessage: 'Failed to create customer',
      map: (err) =>
        err instanceof DuplicateCustomerPhoneError ? duplicateCustomerError(err.existing) : null,
    });
  }
}
