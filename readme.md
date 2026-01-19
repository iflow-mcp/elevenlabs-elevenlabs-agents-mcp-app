# ElevenLabs Agent Creator MCP

Create and manage ElevenLabs Agents directly from Claude Desktop.

## Setup

1. Open the Claude Desktop app
2. Go to **Settings → Developer → Local MCP Servers**
3. Add the following to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "ElevenLabs Agent Creator": {
      "command": "npx",
      "args": [
        "tsx",
        "your/path/to/cloned/repo",
        "--stdio"
      ],
      "env": {
        "ELEVENLABS_API_KEY": "your-api-key"
      }
    }
  }
}
```

4. Replace `your/path/to/cloned/repo` with the actual path to this repository
5. Replace `your-api-key` with your [ElevenLabs API key](https://elevenlabs.io/app/settings/api-keys)

<details>
  <summary>Asking claude for help creating an agent</summary>
  
  <img width="1628" height="1762" alt="CleanShot 2026-01-19 at 18 44 25@2x" src="https://github.com/user-attachments/assets/c1c2b007-9e68-42f0-8c6d-9a9bb08f71da" />

</details>
<details>
  <summary>Agent Created</summary>
  
  <img width="1750" height="1594" alt="CleanShot 2026-01-19 at 18 43 43@2x" src="https://github.com/user-attachments/assets/479d9d31-a323-4b16-9866-5edd0dd05d75" />
</details>
