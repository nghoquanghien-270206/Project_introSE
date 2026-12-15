export function isAbortError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === "AbortError") {
    return true;
  }
  if (typeof err === "object" && err !== null && "name" in err) {
    return (err as { name?: unknown }).name === "AbortError";
  }
  return false;
}

export interface LatestRequestController {
  begin: () => { requestId: number; signal: AbortSignal };
  isCurrent: (requestId: number) => boolean;
  abort: () => void;
}

export function createLatestRequestController(): LatestRequestController {
  let currentId = 0;
  let activeController: AbortController | null = null;

  return {
    begin() {
      activeController?.abort();
      currentId += 1;
      activeController = new AbortController();
      return { requestId: currentId, signal: activeController.signal };
    },
    isCurrent(requestId: number) {
      return requestId === currentId && !(activeController?.signal.aborted ?? false);
    },
    abort() {
      currentId += 1;
      activeController?.abort();
      activeController = null;
    },
  };
}
