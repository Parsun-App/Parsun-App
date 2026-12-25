export const WAREHOUSE_ERROR_MESSAGES = {
  loadWarehouse: 'Error al cargar el depósito.',
  loadStock: 'Error al cargar el stock del depósito.',
  loadMovements: 'Error al cargar los movimientos del depósito.',
  registerEntry: 'Error al registrar el cargo de inventario.',
  registerExit: 'Error al registrar el descargo de inventario.',
  registerAdjustment: 'Error al registrar el ajuste de stock.',
  registerTransfer: 'Error al registrar el traslado de inventario.',
  toggleStatus: 'Error al cambiar el estado del depósito.',
  delete: 'Error al eliminar el depósito.',
  deleteNotAllowed: 'No se puede eliminar este depósito.',
} as const;
