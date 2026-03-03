import { registry } from '../providers/registry';
import type { ChatMessage, ChatOptions } from '../providers/types';

export interface WireDefinition {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: string;
}

/**
 * Given a set of wires and a source machine ID, walk the wire chain
 * to find the terminal model. Handles processor chains:
 *   Machine → Processor → ... → Model
 *
 * Port ID format: "{ownerId}:{direction}:{label}"
 * e.g. "my-mac:output:PROMPT" → "guard-safety:input:PROMPT" → ... → "claude-opus:input:PROMPT"
 */
export function resolveModelForMachine(
  machineId: string,
  wires: WireDefinition[]
): string | null {
  let currentId = machineId;
  const visited = new Set<string>();

  // Walk up to 20 hops (processors in the chain) to find the terminal model
  for (let i = 0; i < 20; i++) {
    if (visited.has(currentId)) break;
    visited.add(currentId);

    // Find data wire from current node's output
    const wire = wires.find(w =>
      w.fromPortId.startsWith(currentId + ':') &&
      w.signalType === 'data' &&
      (w.fromPortId.includes(':output:') || w.fromPortId.includes(':PROMPT'))
    );
    if (!wire) break;

    const nextId = wire.toPortId.split(':')[0];

    // Check if the next node has outgoing data wires — if not, it's the terminal (model)
    const hasOutgoing = wires.some(w =>
      w.fromPortId.startsWith(nextId + ':') &&
      w.signalType === 'data'
    );

    if (!hasOutgoing) return nextId; // Terminal node = model

    // Has outgoing wires → it's a processor, keep walking
    currentId = nextId;
  }

  return null;
}

export async function* routeChat(
  machineId: string,
  wires: WireDefinition[],
  messages: ChatMessage[],
  options?: ChatOptions
): AsyncGenerator<string, void, unknown> {
  const modelId = resolveModelForMachine(machineId, wires);
  if (!modelId) {
    throw new Error(`No model wired to machine "${machineId}". Flip to back view and connect a wire.`);
  }

  const mapping = registry.getMapping(modelId);
  if (!mapping) {
    throw new Error(`Model "${modelId}" is registered but has no inference provider configured. Check Settings.`);
  }

  yield* registry.chat(modelId, messages, options);
}
