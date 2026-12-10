export type LinkedDocumentType = 'ORDER' | 'QUOTE' | 'INVOICE';

export interface LinkedDocument {
  id: string;
  number: string;
  type: LinkedDocumentType;
  status: string;
  statusLabel: string;
  total: number;
  lineCount: number;
  createdAt: string;
  issueDate?: string;
  dueDate?: string;
}
