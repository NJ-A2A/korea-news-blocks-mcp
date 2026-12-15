#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './mcp.mjs';
import { createService } from './catalog.mjs';
import { load } from './data.mjs';

serveStdio(() => createServer(createService(load)));
