#!/usr/bin/env node
/**
 * Base server setup for all dokoro MCP servers
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ToolDefinition, registerTools } from '../tools/registry.js';
import { withToolTracking } from '../utils/tool-tracker.js';
import { DOKORO_PATH, isStoreInitialized } from '../shared/dokoro-utils.js';
import path from 'node:path';
import { getSqliteDb } from '../db/index.js';
import { CompactionService } from '../services/compaction-service.js';

export interface ServerConfig {
  name: string;
  version: string;
  description: string;
}

export function createDokoroServer(config: ServerConfig): McpServer {
  const server = new McpServer({
    name: config.name,
    version: config.version,
    description: config.description
  }, {
    capabilities: {
      tools: {}
    }
  });
  return server;
}

/** Tools that must work before a store exists: creating it, and checking the server. */
export const UNGUARDED_TOOLS: ReadonlySet<string> = new Set(['dokoro_init', 'test_connection']);

/**
 * Wrap a tool so a project that never ran dokoro_init stays untouched.
 * Checked on every call, because a store can be initialized mid-session.
 * Uninitialized: guarded tools are refused; unguarded tools run their raw
 * handler, NOT `tracked` — tracking opens the db, which lazily creates the store.
 */
export function guardUninitialized(
  tool: ToolDefinition,
  tracked: ToolDefinition['handler'],
  isInitialized: () => Promise<boolean> = isStoreInitialized,
): ToolDefinition['handler'] {
  return async (...args) => {
    if (await isInitialized()) return tracked(...args);
    if (UNGUARDED_TOOLS.has(tool.name)) return tool.handler(...args);
    return {
      isError: true,
      content: [{
        type: 'text',
        text: 'Dokoro is not initialized in this project. Run the dokoro_init tool (in Claude Code: /dokoro:init) to create the store, then retry.',
      }],
    };
  };
}

export async function startServer(server: McpServer, tools: ToolDefinition[], config: ServerConfig) {
  // Register all tools with tracking
  const trackedTools = tools.map(tool => ({
    ...tool,
    handler: guardUninitialized(tool, withToolTracking(tool.name, tool.handler))
  }));
  
  registerTools(server, trackedTools);
  
  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
  
  // Check if dokoro is initialized
  const dokoroExists = await isStoreInitialized();
  
  if (!dokoroExists) {
    console.error('⚠️  Dokoro not initialized in this project!');
    console.error('   Run "dokoro_init" to create dokoro structure.');
    console.error('   Current path:', DOKORO_PATH);
  } else {
    // Crash recovery: re-compact any sessions left mid-compaction at last exit.
    try {
      const projectPath = path.dirname(DOKORO_PATH);
      const sqlite = getSqliteDb({ projectPath, dokoroFolder: path.basename(DOKORO_PATH) });
      const recovered = await new CompactionService(sqlite).recoverAll();
      if (recovered.length) {
        console.error(`   Recovered ${recovered.length} pending compaction(s).`);
      }
    } catch (e) {
      console.error('   Compaction recovery skipped:', (e as Error).message);
    }
    console.error(`✅ ${config.name} v${config.version} running...`);
    console.error('   Dokoro path:', DOKORO_PATH);
  }
}