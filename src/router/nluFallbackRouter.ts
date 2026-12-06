// SPDX-License-Identifier: Apache-2.0
// Provider-neutral NLU/RAG fallback router (Dialogflow CX / Lex V2 / Local Edge fallback).

export type NluProvider = 'dialogflow-cx' | 'amazon-lex-v2' | 'local-offline-fallback';

export interface NluTurnRequest {
  readonly sessionId: string;
  readonly utterance: string;
  readonly locale: string;
}

export interface NluTurnResponse {
  readonly provider: NluProvider;
  readonly intent: string;
  readonly confidence: number;
  readonly replyText: string;
}

export type ProviderHandler = (req: NluTurnRequest) => Promise<NluTurnResponse>;

export async function routeWithFallback(
  req: NluTurnRequest,
  handlers: readonly { readonly name: NluProvider; readonly invoke: ProviderHandler }[],
  minConfidence = 0.65
): Promise<NluTurnResponse> {
  for (const handler of handlers) {
    try {
      const res = await handler.invoke(req);
      if (res.confidence >= minConfidence) {
        return res;
      }
    } catch {
      // Fail over cleanly to the next configured provider
    }
  }
  return {
    provider: 'local-offline-fallback',
    intent: 'fallback.escalate',
    confidence: 1.0,
    replyText: 'Primary NLU providers unavailable; routed to deterministic offline fallback.',
  };
}
