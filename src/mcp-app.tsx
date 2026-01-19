/**
 * ElevenLabs Agent Creator - MCP App for creating and conversing with ElevenLabs AI Agents
 */
import type { App } from "@modelcontextprotocol/ext-apps";
import { useApp } from "@modelcontextprotocol/ext-apps/react";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { StrictMode, useState, useCallback, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { useConversation } from "@elevenlabs/react";
import { Orb } from "@/components/ui/orb";
import { VoicePicker } from "@/components/ui/voice-picker";
import type { ElevenLabs } from "@elevenlabs/elevenlabs-js";

const IMPLEMENTATION = { name: "ElevenLabs Agent Creator", version: "1.0.0" };

interface AgentConfig {
  name: string;
  prompt: string;
  first_message: string;
  voice_id: string;
  language: string;
  temperature: number;
  stability: number;
  similarity_boost: number;
}

interface ToolInput {
  suggested_name?: string;
  suggested_prompt?: string;
  agent_id?: string;
}

interface AgentConfigResponse {
  agent_id: string;
  name: string;
  prompt?: string;
  first_message?: string;
  voice_id?: string;
  language?: string;
  temperature?: number;
  stability?: number;
  similarity_boost?: number;
}

function parseToolResult<T>(result: CallToolResult): T | null {
  const textContent = result.content?.find((c) => c.type === "text");
  if (textContent && "text" in textContent) {
    try {
      return JSON.parse(textContent.text) as T;
    } catch {
      return null;
    }
  }
  return null;
}

const LANGUAGES = [
  { code: "ar", name: "Arabic" },
  { code: "bg", name: "Bulgarian" },
  { code: "zh", name: "Chinese" },
  { code: "hr", name: "Croatian" },
  { code: "cs", name: "Czech" },
  { code: "da", name: "Danish" },
  { code: "nl", name: "Dutch" },
  { code: "en", name: "English" },
  { code: "fil", name: "Filipino" },
  { code: "fi", name: "Finnish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "el", name: "Greek" },
  { code: "hi", name: "Hindi" },
  { code: "hu", name: "Hungarian" },
  { code: "id", name: "Indonesian" },
  { code: "it", name: "Italian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "ms", name: "Malay" },
  { code: "no", name: "Norwegian" },
  { code: "pl", name: "Polish" },
  { code: "pt-br", name: "Portuguese (Brazil)" },
  { code: "pt", name: "Portuguese" },
  { code: "ro", name: "Romanian" },
  { code: "ru", name: "Russian" },
  { code: "sk", name: "Slovak" },
  { code: "es", name: "Spanish" },
  { code: "sv", name: "Swedish" },
  { code: "ta", name: "Tamil" },
  { code: "tr", name: "Turkish" },
  { code: "uk", name: "Ukrainian" },
  { code: "vi", name: "Vietnamese" },
];

function ConversationView({
  agentId,
  agentName,
  onBack
}: {
  agentId: string;
  agentName: string;
  onBack: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const inputVolumeRef = useRef(0);
  const outputVolumeRef = useRef(0);

  const conversation = useConversation({
    onConnect: () => {
      console.log("Connected to agent");
      setError(null);
    },
    onDisconnect: () => {
      console.log("Disconnected from agent");
    },
    onError: (err: string) => {
      console.error("Conversation error:", err);
      setError(err || "Connection error");
    },
    onModeChange: (mode: { mode: string }) => {
      console.log("Mode changed:", mode);
    },
  });

  // Update volume refs for orb animation
  useEffect(() => {
    let animationId: number;
    const updateVolumes = () => {
      if (conversation.status === "connected") {
        inputVolumeRef.current = conversation.getInputVolume() || 0;
        outputVolumeRef.current = conversation.getOutputVolume() || 0;
      }
      animationId = requestAnimationFrame(updateVolumes);
    };

    if (conversation.status === "connected") {
      animationId = requestAnimationFrame(updateVolumes);
    }

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
    };
  }, [conversation.status]);

  const requestPermission = async () => {
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermissionGranted(true);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === "NotAllowedError") {
        setError("Microphone access is blocked. Claude Desktop does not currently support microphone access in MCP apps.");
      } else {
        setError("Microphone access is required for voice conversation");
      }
    }
  };

  const startConversation = async () => {
    if (!permissionGranted) {
      await requestPermission();
    }

    try {
      await conversation.startSession({ agentId, connectionType: "webrtc" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start conversation";
      setError(message);
    }
  };

  const endConversation = async () => {
    try {
      await conversation.endSession();
    } catch (err) {
      console.error("Error ending conversation:", err);
    }
  };

  const isConnected = conversation.status === "connected";
  const isSpeaking = conversation.isSpeaking;

  return (
    <div className="w-full max-w-md mx-auto p-4 flex flex-col items-center min-h-[500px]">
      <div className="w-full flex items-center justify-between mb-8">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <span>←</span>
          <span>Back</span>
        </button>
        <h2 className="text-lg font-semibold">{agentName}</h2>
        <div className="w-12" />
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        <div className="w-48 h-48 relative">
          <Orb
            agentState={isConnected ? (isSpeaking ? "talking" : "listening") : null}
            volumeMode="manual"
            getInputVolume={() => inputVolumeRef.current}
            getOutputVolume={() => outputVolumeRef.current}
            className="w-full h-full"
          />
        </div>

        <div className="text-center">
          {isConnected ? (
            <p className="text-sm text-muted-foreground">
              {isSpeaking ? "Agent is speaking..." : "Listening..."}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ready to start voice conversation
            </p>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive max-w-xs text-center">
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="w-full mt-8">
        {!isConnected ? (
          <button
            onClick={startConversation}
            className="w-full py-3 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
            Start Conversation
          </button>
        ) : (
          <button
            onClick={endConversation}
            className="w-full py-3 px-4 bg-destructive text-white rounded-lg text-sm font-medium hover:bg-destructive/90 transition-colors"
          >
            End Conversation
          </button>
        )}
      </div>

      <p className="text-xs text-muted-foreground mt-4 text-center">
        Agent ID: <code className="bg-secondary px-1 rounded">{agentId}</code>
      </p>
    </div>
  );
}

// Main App
function AgentCreatorApp() {
  const [toolInput, setToolInput] = useState<ToolInput | null>(null);
  const [config, setConfig] = useState<AgentConfig>({
    name: "",
    prompt: "You are a helpful AI assistant.",
    first_message: "Hello! How can I help you today?",
    voice_id: "",
    language: "en",
    temperature: 0.7,
    stability: 0.5,
    similarity_boost: 0.75,
  });
  const [voices, setVoices] = useState<ElevenLabs.Voice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingVoices, setIsLoadingVoices] = useState(true);
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdAgent, setCreatedAgent] = useState<{ agentId: string; name: string } | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editAgentId, setEditAgentId] = useState<string | null>(null);
  const [appInstance, setAppInstance] = useState<App | null>(null);
  const [showConversation, setShowConversation] = useState(false);

  const { app, error: appError } = useApp({
    appInfo: IMPLEMENTATION,
    capabilities: {},
    onAppCreated: (app: App) => {
      setAppInstance(app);

      app.ontoolresult = async (result: CallToolResult) => {
        const args = parseToolResult<ToolInput>(result);
        if (args) {
          setToolInput(args);
          if (args.agent_id) {
            setIsEditMode(true);
            setEditAgentId(args.agent_id);
          } else {
            setIsEditMode(false);
            setEditAgentId(null);
            if (args.suggested_name) {
              setConfig((prev) => ({ ...prev, name: args.suggested_name || prev.name }));
            }
            if (args.suggested_prompt) {
              setConfig((prev) => ({ ...prev, prompt: args.suggested_prompt || prev.prompt }));
            }
          }
        }
      };

      app.onerror = (err) => {
        if (err?.message?.includes("unknown message ID")) return;
        console.error("App error:", err);
      };
    },
  });

  // Fetch voices on mount
  useEffect(() => {
    async function fetchVoices() {
      if (!appInstance) return;

      try {
        setIsLoadingVoices(true);
        const result = await appInstance.callServerTool({ name: "search_voices", arguments: { search: "" } });
        const data = parseToolResult<{ voices: ElevenLabs.Voice[] }>(result);
        if (data?.voices && data.voices.length > 0) {
          setVoices(data.voices);
          setConfig((prev) => ({ ...prev, voice_id: data.voices[0].voiceId || "" }));
        }
      } catch (err) {
        console.error("Failed to fetch voices:", err);
      } finally {
        setIsLoadingVoices(false);
      }
    }
    fetchVoices();
  }, [appInstance]);

  // Fetch agent config when in edit mode
  useEffect(() => {
    async function fetchAgentConfig() {
      if (!appInstance || !editAgentId) return;

      try {
        setIsLoadingConfig(true);
        setError(null);
        const result = await appInstance.callServerTool({ name: "get_agent_config", arguments: { agent_id: editAgentId } });
        const data = parseToolResult<AgentConfigResponse>(result);

        if (data) {
          setConfig({
            name: data.name || "",
            prompt: data.prompt || "You are a helpful AI assistant.",
            first_message: data.first_message || "Hello! How can I help you today?",
            voice_id: data.voice_id || "",
            language: data.language || "en",
            temperature: data.temperature ?? 0.7,
            stability: data.stability ?? 0.5,
            similarity_boost: data.similarity_boost ?? 0.75,
          });
        }
      } catch (err) {
        console.error("Failed to fetch agent config:", err);
        setError("Failed to load agent configuration");
      } finally {
        setIsLoadingConfig(false);
      }
    }

    if (isEditMode && editAgentId) {
      fetchAgentConfig();
    }
  }, [appInstance, isEditMode, editAgentId]);

  // Apply tool input when received (create mode only)
  useEffect(() => {
    if (toolInput && !toolInput.agent_id) {
      if (toolInput.suggested_name) {
        setConfig((prev) => ({ ...prev, name: toolInput.suggested_name || prev.name }));
      }
      if (toolInput.suggested_prompt) {
        setConfig((prev) => ({ ...prev, prompt: toolInput.suggested_prompt || prev.prompt }));
      }
    }
  }, [toolInput]);

  const updateConfig = useCallback((field: keyof AgentConfig, value: string | number) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
    setError(null);
    setCreatedAgent(null);
  }, []);

  const handleSubmit = async () => {
    if (!appInstance) return;

    if (!config.name.trim()) {
      setError("Please enter an agent name");
      return;
    }
    if (!config.prompt.trim()) {
      setError("Please enter a system prompt");
      return;
    }
    if (!config.voice_id) {
      setError("Please select a voice");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      if (isEditMode && editAgentId) {
        const result = await appInstance.callServerTool({
          name: "update_agent",
          arguments: {
            agent_id: editAgentId,
            name: config.name,
            prompt: config.prompt,
            first_message: config.first_message,
            voice_id: config.voice_id,
            language: config.language,
            temperature: config.temperature,
            stability: config.stability,
            similarity_boost: config.similarity_boost,
          },
        });

        const data = parseToolResult<{ agent_id: string; error?: string }>(result);
        if (data?.error) {
          throw new Error(data.error);
        }
        if (data?.agent_id) {
          setCreatedAgent({ agentId: data.agent_id, name: config.name });
        } else {
          throw new Error("Failed to update agent");
        }
      } else {
        const result = await appInstance.callServerTool({
          name: "create_agent",
          arguments: {
            name: config.name,
            prompt: config.prompt,
            first_message: config.first_message,
            voice_id: config.voice_id,
            language: config.language,
            temperature: config.temperature,
            stability: config.stability,
            similarity_boost: config.similarity_boost,
          },
        });

        const data = parseToolResult<{ agent_id: string; error?: string }>(result);
        if (data?.error) {
          throw new Error(data.error);
        }
        if (data?.agent_id) {
          setCreatedAgent({ agentId: data.agent_id, name: config.name });
        } else {
          throw new Error("Failed to create agent");
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : `Failed to ${isEditMode ? "update" : "create"} agent`;
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const isIgnorableError = appError?.message?.includes("unknown message ID");
  if (appError && !isIgnorableError) {
    return (
      <div className="p-4 text-destructive">
        <strong>Error:</strong> {appError.message}
      </div>
    );
  }

  if (!app) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <div className="flex items-center gap-2 text-muted-foreground">
          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          <span>Connecting...</span>
        </div>
      </div>
    );
  }

  // Show conversation view if agent was created and user wants to talk
  if (showConversation && createdAgent) {
    return (
      <ConversationView
        agentId={createdAgent.agentId}
        agentName={createdAgent.name}
        onBack={() => setShowConversation(false)}
      />
    );
  }

  // Show success state with option to start conversation
  if (createdAgent) {
    return (
      <div className="w-full max-w-md mx-auto p-4">
        <div className="text-center mb-6">
          <div className="w-24 h-24 mx-auto mb-4">
            <Orb agentState="talking" className="w-full h-full" />
          </div>
          <h1 className="text-xl font-semibold">
            {isEditMode ? "Agent Updated!" : "Agent Created!"}
          </h1>
          <p className="text-sm text-muted-foreground mt-2">
            Your agent <strong className="text-foreground">{createdAgent.name}</strong> is ready.
          </p>
        </div>

        <div className="bg-card border rounded-xl p-4 mb-6">
          <div className="text-xs text-muted-foreground mb-1">Agent ID</div>
          <code className="text-sm break-all">{createdAgent.agentId}</code>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => setShowConversation(true)}
            className="w-full py-3 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
            Start Voice Conversation
          </button>

          <button
            onClick={() => {
              setCreatedAgent(null);
              if (!isEditMode) {
                setConfig((prev) => ({ ...prev, name: "" }));
              }
            }}
            className="w-full py-3 px-4 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
          >
            {isEditMode ? "Continue Editing" : "Create Another Agent"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto p-4">
      <div className="text-center mb-6">
        <div className="w-24 h-24 mx-auto mb-4">
          <Orb agentState="thinking" className="w-full h-full" />
        </div>
        <h1 className="text-xl font-semibold">{isEditMode ? "Edit ElevenLabs Agent" : "Create ElevenLabs Agent"}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isEditMode
            ? "Update your ElevenLabs Agent"
            : "Configure your ElevenLabs Agent"}
        </p>
      </div>

      {isLoadingConfig ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-2 text-muted-foreground">
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            <span>Loading configuration...</span>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <div className="bg-card border rounded-xl p-4 mb-4 space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-1.5">
                Agent Name
              </label>
              <input
                id="name"
                type="text"
                value={config.name}
                onChange={(e) => updateConfig("name", e.target.value)}
                placeholder="e.g., Customer Support Agent"
                className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5">
                Voice
              </label>
              {isLoadingVoices ? (
                <div className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm text-muted-foreground">
                  Loading voices...
                </div>
              ) : (
                <VoicePicker
                  voices={voices}
                  value={config.voice_id}
                  onValueChange={(value) => updateConfig("voice_id", value)}
                  placeholder="Select a voice..."
                  className="w-full"
                />
              )}
            </div>

            <div>
              <label htmlFor="language" className="block text-sm font-medium mb-1.5">
                Language
              </label>
              <div className="relative">
                <select
                  id="language"
                  value={config.language}
                  onChange={(e) => updateConfig("language", e.target.value)}
                  className="w-full appearance-none bg-background border border-border rounded-lg px-3 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-muted-foreground">
                    <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="prompt" className="block text-sm font-medium mb-1.5">
                System Prompt
              </label>
              <textarea
                id="prompt"
                value={config.prompt}
                onChange={(e) => updateConfig("prompt", e.target.value)}
                placeholder="Describe your agent's personality, knowledge, and behavior..."
                rows={4}
                className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label htmlFor="first_message" className="block text-sm font-medium mb-1.5">
                First Message
              </label>
              <input
                id="first_message"
                type="text"
                value={config.first_message}
                onChange={(e) => updateConfig("first_message", e.target.value)}
                placeholder="The greeting your agent will say first..."
                className="w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <button
            type="button"
            className="w-full flex items-center justify-between px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <span>Advanced Settings</span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              className={`transition-transform ${showAdvanced ? "rotate-180" : ""}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {showAdvanced && (
            <div className="bg-card border rounded-xl p-4 mb-4 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="temperature" className="text-sm font-medium">
                    Temperature
                  </label>
                  <span className="text-sm font-mono text-muted-foreground">{config.temperature.toFixed(2)}</span>
                </div>
                <input
                  id="temperature"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.temperature}
                  onChange={(e) => updateConfig("temperature", parseFloat(e.target.value))}
                  className="w-full accent-primary h-2 rounded-full bg-secondary cursor-pointer"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Focused</span>
                  <span>Creative</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="stability" className="text-sm font-medium">
                    Voice Stability
                  </label>
                  <span className="text-sm font-mono text-muted-foreground">{config.stability.toFixed(2)}</span>
                </div>
                <input
                  id="stability"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.stability}
                  onChange={(e) => updateConfig("stability", parseFloat(e.target.value))}
                  className="w-full accent-primary h-2 rounded-full bg-secondary cursor-pointer"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Expressive</span>
                  <span>Stable</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="similarity" className="text-sm font-medium">
                    Similarity Boost
                  </label>
                  <span className="text-sm font-mono text-muted-foreground">{config.similarity_boost.toFixed(2)}</span>
                </div>
                <input
                  id="similarity"
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={config.similarity_boost}
                  onChange={(e) => updateConfig("similarity_boost", parseFloat(e.target.value))}
                  className="w-full accent-primary h-2 rounded-full bg-secondary cursor-pointer"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>Low</span>
                  <span>High</span>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                {isEditMode ? "Updating Agent..." : "Creating Agent..."}
              </>
            ) : isEditMode ? (
              "Update Agent"
            ) : (
              "Create Agent"
            )}
          </button>
        </form>
      )}
    </div>
  );
}

// Theme initialization
function applyColorScheme() {
  const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", isDark);
}

applyColorScheme();
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyColorScheme);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AgentCreatorApp />
  </StrictMode>,
);
