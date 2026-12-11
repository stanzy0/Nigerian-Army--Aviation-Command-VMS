export function shouldRedirectToLoginAfterLogout(pathname: string): boolean {
  return pathname !== '/' && pathname !== '/login'
}
