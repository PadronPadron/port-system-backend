import { OperationStatus, ArrivalStatus, ReadinessStatus } from '@prisma/client';

type ResolveOperationStatusParams = {
  arrivalStatus: ArrivalStatus;
  cargoStatus: ReadinessStatus;
  documentsStatus: ReadinessStatus;
  hasAssignedBerthOrSlot?: boolean;
  currentStatus?: OperationStatus;
};

export function resolveOperationStatus(
  params: ResolveOperationStatusParams,
): OperationStatus {
  const {
    arrivalStatus,
    cargoStatus,
    documentsStatus,
    hasAssignedBerthOrSlot,
    currentStatus,
  } = params;

  if (
    currentStatus === 'IN_PROGRESS' ||
    currentStatus === 'COMPLETED' ||
    currentStatus === 'PAUSED' ||
    currentStatus === 'DEPARTED' ||
    currentStatus === 'CANCELLED'
  ) {
    return currentStatus;
  }

  if (arrivalStatus === 'NOT_ARRIVED') {
    return currentStatus === 'DRAFT' ? 'DRAFT' : 'WAITING_ARRIVAL';
  }

  const isReadyToStart =
    arrivalStatus === 'ARRIVED' &&
    cargoStatus === 'READY' &&
    documentsStatus === 'READY';

  if (isReadyToStart && hasAssignedBerthOrSlot) {
    return 'READY_TO_START';
  }

  if (isReadyToStart) {
    return 'READY_FOR_BERTH';
  }

  if (arrivalStatus === 'ARRIVED') {
    return 'ARRIVED_AT_ROADS';
  }

  return 'PLANNED';
}
