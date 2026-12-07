import { useCallback, useRef, useState } from "react";

export type ForegroundOperation =
  | "translation"
  | "focused-context"
  | "next-batch"
  | "create-cards";

type OperationLease = {
  id: string;
  operation: ForegroundOperation;
};

export function useForegroundOperationLock() {
  const activeLease = useRef<OperationLease | null>(null);
  const [activeOperation, setActiveOperation] =
    useState<ForegroundOperation | null>(null);

  const begin = useCallback((operation: ForegroundOperation): string | null => {
    if (activeLease.current) {
      return null;
    }

    const id = crypto.randomUUID();
    activeLease.current = { id, operation };
    setActiveOperation(operation);
    return id;
  }, []);

  const finish = useCallback((leaseId: string) => {
    if (activeLease.current?.id !== leaseId) {
      return;
    }

    activeLease.current = null;
    setActiveOperation(null);
  }, []);

  const reset = useCallback(() => {
    activeLease.current = null;
    setActiveOperation(null);
  }, []);

  return {
    activeOperation,
    begin,
    finish,
    reset,
  };
}

export type ForegroundOperationLock = ReturnType<
  typeof useForegroundOperationLock
>;
