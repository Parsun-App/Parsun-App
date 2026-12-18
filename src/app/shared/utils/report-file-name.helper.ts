export function slugifyReportFileName(value: string): string {
  const normalized = value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (
    normalized
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report'
  );
}

export function localizedReportFileName(title: string, extension: string): string {
  return `${slugifyReportFileName(title)}.${extension}`;
}
