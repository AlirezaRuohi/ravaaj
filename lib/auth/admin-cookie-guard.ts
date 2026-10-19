export function deleteAdminCookieWhenWritable(
  store: { delete(name: string): unknown },
  name: string,
) {
  try {
    store.delete(name);
    return true;
  } catch (error) {
    if (error instanceof Error && /Cookies can only be modified in a Server Action or Route Handler/i.test(error.message)) {
      return false;
    }
    throw error;
  }
}
