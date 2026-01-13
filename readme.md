To set up this mcp-app use the claude.ai desktop app and in developer extensions you will see a "Local MCP servers" option 

This will require you to add the following to your claude_desktop_config.json

{
  "mcpServers": {
    "ElevenLabs Agent Creator": {
      "command": "npx",
      "args": [
        "tsx",
        "/Users/angelogiacco/Documents/Code/elevenlabs-mcp-agent-creator/server.ts",
        "--stdio"
      ],
      "env": {
        "ELEVENLABS_API_KEY": "foo"
      }
    }
  }
}