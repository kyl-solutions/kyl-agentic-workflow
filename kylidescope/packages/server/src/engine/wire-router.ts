import { registry } from '../providers/registry';
import type { ChatMessage, ChatOptions } from '../providers/types';

export interface WireDefinition {
  id: string;
  fromPortId: string;
  toPortId: string;
  signalType: string;
}

/**
 * Given a set of wires and a source machine ID, resolve which model
 * the machine is wired to and route inference through it.
 *
 * Port ID format: "{ownerId}:{direction}:{label}"
 * e.g. "my-mac:output:PROMPT" → "claude-opus:input:PROMPT"
 */
export function resolveModelForMachine(
  machineId: string,
  wires: WireDefinition[]
): string | null {
  // Find data wire from this machine to a model's PROMPT input
  const wire = wires.find(w =>
    w.fromPortId.startsWith(machineId + ':') &&
    w.signalType === 'data' &&
    w.fromPortId.includes(':PROMPT')
  );

  if (!wire) {
    // Fallback: any data wire from this machine
    const anyDataWire = wires.find(w =>
      w.fromPortId.startsWith(machineId + ':') &&
      w.signalType === 'data'
    );
    if (!anyDataWire) return null;
    return anyDataWire.toPortId.split(':')[0];
  }

  return wire.toPortId.split(':')[0];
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
