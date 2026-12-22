export const WAREHOUSE_SUCCESS_MESSAGES = {
  registerEntry: 'Cargos de inventario registrados exitosamente',
  registerExit: 'Descargos de inventario registrados exitosamente',
  registerAdjustment: 'Ajuste de stock registrado exitosamente',
  registerTransfer: 'Traslado de inventario registrado exitosamente',
  delete: 'Almacén eliminado exitosamente',
  toggleStatus: (active: boolean) => `Almacén ${active ? 'activado' : 'desactivado'} exitosamente`,
} as const;
