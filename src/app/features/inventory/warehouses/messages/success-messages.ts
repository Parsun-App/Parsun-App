export const WAREHOUSE_SUCCESS_MESSAGES = {
  registerEntry: 'Cargos de inventario registrados exitosamente',
  registerExit: 'Descargos de inventario registrados exitosamente',
  registerAdjustment: 'Ajuste de stock registrado exitosamente',
  registerTransfer: 'Traslado de inventario registrado exitosamente',
  delete: 'Depósito eliminado exitosamente',
  toggleStatus: (active: boolean) => `Depósito ${active ? 'activado' : 'desactivado'} exitosamente`,
} as const;
