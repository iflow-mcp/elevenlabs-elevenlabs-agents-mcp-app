// server.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import fs from "node:fs/promises";
import path from "node:path";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE, RESOURCE_URI_META_KEY } from "@modelcontextprotocol/ext-apps/server";

// src/server-utils.ts
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import cors from "cors";
async function startServer(createServer2) {
  try {
    if (process.argv.includes("--stdio")) {
      await startStdioServer(createServer2);
    } else {
      await startStreamableHttpServer(createServer2);
    }
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
async function startStdioServer(createServer2) {
  await createServer2().connect(new StdioServerTransport());
}
async function startStreamableHttpServer(createServer2) {
  const port = parseInt(process.env.PORT ?? "3002", 10);
  const expressApp = createMcpExpressApp({ host: "0.0.0.0" });
  expressApp.use(cors());
  expressApp.all("/mcp", async (req, res) => {
    const server = createServer2();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: void 0
    });
    res.on("close", () => {
      transport.close().catch(() => {
      });
      server.close().catch(() => {
      });
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error("MCP error:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null
        });
      }
    }
  });
  const { promise, resolve, reject } = Promise.withResolvers();
  const httpServer = expressApp.listen(port, (err) => {
    if (err) return reject(err);
    console.log(`Server listening on http://localhost:${port}/mcp`);
    resolve();
  });
  const shutdown = () => {
    console.log("\nShutting down...");
    httpServer.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return promise;
}

// server.ts
import { z } from "zod";
import { ElevenLabsClient } from "elevenlabs";
var DIST_DIR = path.join(import.meta.dirname, "dist");
var _client = null;
function getClient() {
  if (!_client) {
    _client = new ElevenLabsClient({
      apiKey: process.env.ELEVENLABS_API_KEY
    });
  }
  return _client;
}
function createServer() {
  const server = new McpServer({
    name: "ElevenLabs Agent Creator",
    version: "1.0.0"
  });
  const resourceUri = "ui://elevenlabs-agent-creator/mcp-app.html";
  const showAgentCreatorInputSchema = z.object({
    suggested_name: z.string().optional().describe("Pre-fill agent name based on user's request (e.g., 'Customer Support Agent', 'Sales Assistant')"),
    suggested_prompt: z.string().optional().describe("Generate a detailed system prompt based on user's description. Include personality, tone, knowledge areas, and behavioral guidelines. Be specific and helpful - the user can edit in the UI."),
    agent_id: z.string().optional().describe("If provided, opens in edit mode with this agent's config")
  });
  registerAppTool(
    server,
    "show_agent_creator",
    {
      title: "Create Agent",
      description: `Opens the ElevenLabs Agent Creator UI.

IMPORTANT: Call this tool IMMEDIATELY when the user wants to create or edit an AI agent. Do NOT ask clarifying questions first - the UI has a form for all configuration options.

If the user provided any details about what they want (name, purpose, personality, use case), extract them and pass as suggested_name/suggested_prompt. For example:
- "create a customer support agent" \u2192 suggested_name: "Customer Support Agent", suggested_prompt: "You are a helpful customer support agent..."
- "make me a friendly booking assistant" \u2192 suggested_name: "Booking Assistant", suggested_prompt: "You are a friendly booking assistant..."

The user can refine everything in the visual UI, so just get them there quickly with whatever context they gave.`,
      inputSchema: showAgentCreatorInputSchema,
      _meta: { [RESOURCE_URI_META_KEY]: resourceUri }
    },
    async (args) => {
      return {
        content: [{ type: "text", text: JSON.stringify(args) }],
        _meta: {}
      };
    }
  );
  server.tool(
    "create_agent",
    "Creates a new ElevenLabs AI Agent programmatically. NOTE: Prefer show_agent_creator for interactive creation - only use this tool when the user has already provided complete specifications or explicitly wants programmatic creation without the UI.",
    {
      name: z.string().describe("Name for the agent"),
      prompt: z.string().describe("System prompt defining the agent's behavior"),
      first_message: z.string().default("Hello! How can I help you today?").describe("Initial greeting"),
      voice_id: z.string().default("21m00Tcm4TlvDq8ikWAM").describe("ElevenLabs voice ID"),
      language: z.string().default("en").describe("Language code"),
      temperature: z.number().min(0).max(1).default(0.7).describe("LLM temperature"),
      stability: z.number().min(0).max(1).default(0.5).describe("Voice stability"),
      similarity_boost: z.number().min(0).max(1).default(0.75).describe("Voice similarity boost")
    },
    async (args) => {
      try {
        const response = await getClient().conversationalAi.createAgent({
          conversation_config: {
            agent: {
              language: args.language,
              prompt: {
                prompt: args.prompt,
                // @ts-expect-error - claude-haiku-4-5 is valid but not in SDK types yet
                llm: "claude-haiku-4-5",
                temperature: args.temperature
              },
              first_message: args.first_message
            },
            tts: {
              voice_id: args.voice_id,
              stability: args.stability,
              similarity_boost: args.similarity_boost
            }
          },
          name: args.name
        });
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              agent_id: response.agent_id,
              name: args.name,
              message: `Agent '${args.name}' created successfully!`
            })
          }],
          _meta: {}
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ error: message }) }],
          _meta: {}
        };
      }
    }
  );
  server.tool(
    "get_agent_config",
    "Retrieves the configuration of an existing ElevenLabs AI Agent for editing.",
    {
      agent_id: z.string().describe("The ID of the agent to retrieve")
    },
    async (args) => {
      try {
        const agent = await getClient().conversationalAi.getAgent(args.agent_id);
        const config = {
          agent_id: args.agent_id,
          name: agent.name
        };
        if (agent.conversation_config) {
          const convConfig = agent.conversation_config;
          if (convConfig.agent) {
            const agentConfig = convConfig.agent;
            if (agentConfig.language) config.language = agentConfig.language;
            if (agentConfig.first_message) config.first_message = agentConfig.first_message;
            if (agentConfig.prompt) {
              const promptConfig = agentConfig.prompt;
              if (typeof promptConfig === "object" && "prompt" in promptConfig) {
                config.prompt = promptConfig.prompt;
              }
              if (typeof promptConfig === "object" && "temperature" in promptConfig) {
                config.temperature = promptConfig.temperature;
              }
            }
          }
          if (convConfig.tts) {
            const ttsConfig = convConfig.tts;
            if (ttsConfig.voice_id) config.voice_id = ttsConfig.voice_id;
            if (ttsConfig.stability !== void 0) config.stability = ttsConfig.stability;
            if (ttsConfig.similarity_boost !== void 0) config.similarity_boost = ttsConfig.similarity_boost;
          }
        }
        return {
          content: [{ type: "text", text: JSON.stringify(config) }],
          _meta: {}
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ error: message }) }],
          _meta: {}
        };
      }
    }
  );
  server.tool(
    "update_agent",
    "Updates an existing ElevenLabs AI Agent configuration.",
    {
      agent_id: z.string().describe("The ID of the agent to update"),
      name: z.string().optional().describe("New name for the agent"),
      prompt: z.string().optional().describe("New system prompt"),
      first_message: z.string().optional().describe("New initial greeting"),
      voice_id: z.string().optional().describe("New ElevenLabs voice ID"),
      language: z.string().optional().describe("New language code"),
      temperature: z.number().min(0).max(1).optional().describe("New LLM temperature"),
      stability: z.number().min(0).max(1).optional().describe("New voice stability"),
      similarity_boost: z.number().min(0).max(1).optional().describe("New voice similarity boost")
    },
    async (args) => {
      try {
        const updateConfig = {};
        if (args.name !== void 0) updateConfig.name = args.name;
        const convUpdates = {};
        const agentUpdates = {};
        const promptUpdates = {};
        const ttsUpdates = {};
        if (args.language !== void 0) agentUpdates.language = args.language;
        if (args.first_message !== void 0) agentUpdates.first_message = args.first_message;
        if (args.prompt !== void 0) promptUpdates.prompt = args.prompt;
        if (args.temperature !== void 0) promptUpdates.temperature = args.temperature;
        if (Object.keys(promptUpdates).length > 0) agentUpdates.prompt = promptUpdates;
        if (Object.keys(agentUpdates).length > 0) convUpdates.agent = agentUpdates;
        if (args.voice_id !== void 0) ttsUpdates.voice_id = args.voice_id;
        if (args.stability !== void 0) ttsUpdates.stability = args.stability;
        if (args.similarity_boost !== void 0) ttsUpdates.similarity_boost = args.similarity_boost;
        if (Object.keys(ttsUpdates).length > 0) convUpdates.tts = ttsUpdates;
        if (Object.keys(convUpdates).length > 0) updateConfig.conversation_config = convUpdates;
        await getClient().conversationalAi.updateAgent(args.agent_id, updateConfig);
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              agent_id: args.agent_id,
              name: args.name,
              message: `Agent updated successfully!`
            })
          }],
          _meta: {}
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ error: message }) }],
          _meta: {}
        };
      }
    }
  );
  server.tool(
    "search_voices",
    "Searches available ElevenLabs voices.",
    {
      search: z.string().default("").describe("Search query for voices")
    },
    async (args) => {
      try {
        const response = await getClient().voices.getAll();
        let voices = response.voices.map((v) => ({
          voiceId: v.voice_id,
          name: v.name,
          labels: v.labels,
          previewUrl: v.preview_url
        }));
        if (args.search) {
          const searchLower = args.search.toLowerCase();
          voices = voices.filter(
            (v) => v.name?.toLowerCase().includes(searchLower)
          );
        }
        return {
          content: [{ type: "text", text: JSON.stringify({ voices: voices.slice(0, 50) }) }],
          _meta: {}
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        return {
          isError: true,
          content: [{ type: "text", text: JSON.stringify({ error: message }) }],
          _meta: {}
        };
      }
    }
  );
  registerAppResource(
    server,
    resourceUri,
    resourceUri,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => {
      const html = await fs.readFile(path.join(DIST_DIR, "mcp-app.html"), "utf-8");
      return {
        contents: [
          {
            uri: resourceUri,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
            _meta: {
              ui: {
                permissions: { microphone: {} }
              }
            }
          }
        ]
      };
    }
  );
  return server;
}
startServer(createServer);
