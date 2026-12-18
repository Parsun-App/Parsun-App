import { environment } from '@env/environment';

export function buildApiFileUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const baseUrl = environment.apiUrl.endsWith('/')
    ? environment.apiUrl.slice(0, -1)
    : environment.apiUrl;
  return `${baseUrl}/files/${path.replace(/^\/+/, '')}`;
}
