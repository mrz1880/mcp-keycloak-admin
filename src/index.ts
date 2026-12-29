import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { loadConfig } from "./config/config.js";
import { insecureTransportWarning } from "./config/insecure-transport.js";
import { createServer } from "./server.js";

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const warning = insecureTransportWarning(config.baseUrl);
  if (warning !== null) {
    // stderr: stdout carries the MCP protocol.
    console.error(warning);
  }
  const server = createServer(config);
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
