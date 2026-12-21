#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './mcp.mjs';
import { publicClient } from './data.mjs';

serveStdio(() => createServer(publicClient()));
