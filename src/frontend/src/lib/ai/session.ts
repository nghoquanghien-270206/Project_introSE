import { getApiSessionGeneration } from "@/lib/apiClient";
import type { AssistantContext, AssistantHandoff, AssistantTutorCard } from "@/lib/ai/types";

export interface ChatTranscriptMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  tutors?: AssistantTutorCard[];
  unfilteredNote?: string | null;
  handoff?: AssistantHandoff;
}

export interface AssistantSessionSnapshot {
  ownerId: string;
  sessionGeneration: number;
  messages: ChatTranscriptMessage[];
  context: AssistantContext;
  areaAmbiguous: boolean;
  statusError: string | null;
  lastFailedText: string | null;
}

let assistantSession: AssistantSessionSnapshot | null = null;

export function readAssistantSession(ownerId: string): AssistantSessionSnapshot | null {
  if (!assistantSession) return null;
  if (
    assistantSession.ownerId !== ownerId ||
    assistantSession.sessionGeneration !== getApiSessionGeneration()
  ) {
    return null;
  }
  return assistantSession;
}

export function writeAssistantSession(
  snapshot: Omit<AssistantSessionSnapshot, "sessionGeneration"> & { sessionGeneration?: number },
): void {
  assistantSession = {
    ...snapshot,
    sessionGeneration: snapshot.sessionGeneration ?? getApiSessionGeneration(),
  };
}

export function clearAssistantSession(): void {
  assistantSession = null;
}

export const resetAssistantSessionForTests = clearAssistantSession;
