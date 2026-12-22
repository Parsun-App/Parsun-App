export const WAREHOUSE_ERROR_MESSAGES = {
  loadWarehouse: 'Error al cargar el almacén.',
  loadStock: 'Error al cargar el stock del almacén.',
  loadMovements: 'Error al cargar los movimientos del almacén.',
  registerEntry: 'Error al registrar el cargo de inventario.',
  registerExit: 'Error al registrar el descargo de inventario.',
  registerAdjustment: 'Error al registrar el ajuste de stock.',
  registerTransfer: 'Error al registrar el traslado de inventario.',
  toggleStatus: 'Error al cambiar el estado del almacén.',
  delete: 'Error al eliminar el almacén.',
  deleteNotAllowed: 'No se puede eliminar este almacén.',
} as const;
