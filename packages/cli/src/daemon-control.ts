import { Command, CommanderError } from "commander";

import { requestControl } from "./client/control.js";
import { clientMaxPayloadOption, getCommandConfig } from "./config-io.js";
import { type CliDependencies, write } from "./deps.js";
import { localSuccessEnvelope, toTransportErrorEnvelope } from "./envelopes.js";
import { exitCodeForErrorCode, renderProtocolError } from "./errors.js";
import type { CommandResponseEnvelope } from "./transport-util.js";

export type DaemonControlAction = () => Promise<{ result: unknown; human: string }>;

export function daemonControlOptions(command: Command, dependencies: CliDependencies) {
  const clientConfig = getCommandConfig(command, dependencies);
  const { timeoutMs } = command.optsWithGlobals() as { timeoutMs?: number };
  return {
    daemonUrl: clientConfig.daemonUrl,
    deviceCredential: clientConfig.deviceCredential,
    ...(typeof timeoutMs === "number" ? { timeoutMs } : {})
  };
}

export async function requestDaemonControl(
  dependencies: CliDependencies,
  command: Command,
  operation: string,
  params: Record<string, unknown> = {}
) {
  return await requestControl({
    ...daemonControlOptions(command, dependencies),
    operation,
    params,
    ...clientMaxPayloadOption(dependencies)
  });
}

async function runAction(action: DaemonControlAction) {
  try {
    const outcome = await action();
    return { response: localSuccessEnvelope(outcome.result), human: outcome.human };
  } catch (error) {
    return { response: toTransportErrorEnvelope(error), human: "" };
  }
}

export function createDaemonControlRunner(dependencies: CliDependencies) {
  async function runDaemonControl(
    command: Command,
    request: string | DaemonControlAction,
    params: Record<string, unknown> = {}
  ) {
    let response: CommandResponseEnvelope;
    let human: string;
    if (typeof request === "string") {
      response = await requestDaemonControl(dependencies, command, request, params);
      human = JSON.stringify(response.result, null, 2);
    } else {
      ({ response, human } = await runAction(request));
    }
    if (Boolean(command.optsWithGlobals().json))
      write(dependencies.stdout, `${JSON.stringify(response, null, 2)}\n`);
    else if (response.ok) write(dependencies.stdout, `${human}\n`);
    else write(dependencies.stderr, `${renderProtocolError(response.error)}\n`);
    if (!response.ok)
      throw new CommanderError(
        exitCodeForErrorCode(response.error?.code),
        "fvtt-world-cli.remoteError",
        response.error?.message ?? "Daemon control request failed"
      );
  }

  return runDaemonControl;
}
