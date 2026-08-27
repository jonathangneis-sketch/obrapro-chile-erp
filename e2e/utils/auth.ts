import { APIRequestContext } from '@playwright/test';

export async function loginAs(request: APIRequestContext, userId: string) {
  // Mocked login token generation for tests; in staging replace with real auth
  const token = `test-token-${userId}`;
  return token;
}
