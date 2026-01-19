/**
 * ConversationView - Voice conversation component for ElevenLabs agents
 *
 * NOTE: This component is currently unused because Claude Desktop / MCP apps
 * do not yet support microphone permissions. Once Anthropic adds microphone
 * support, this component can be re-enabled by:
 *
 * 1. Import it in mcp-app.tsx:
 *    import { ConversationView } from "@/components/conversation-view";
 *
 * 2. Add the showConversation state:
 *    const [showConversation, setShowConversation] = useState(false);
 *
 * 3. Add the conversation view check before the success state:
 *    if (showConversation && createdAgent) {
 *      return (
 *        <ConversationView
 *          agentId={createdAgent.agentId}
 *          agentName={createdAgent.name}
 *          onBack={() => setShowConversation(false)}
 *        />
 *      );
 *    }
 *
 * 4. Add a button in the success state to start the conversation:
 *    <button onClick={() => setShowConversation(true)}>
 *      Start Voice Conversation
 *    </button>
 */

import { useState, useEffect, useRef } from "react";
import { useConversation } from "@elevenlabs/react";
import { Orb } from "@/components/ui/orb";

interface ConversationViewProps {
  agentId: string;
  agentName: string;
  onBack: () => void;
}

export function ConversationView({
  agentId,
  agentName,
  onBack
}: ConversationViewProps) {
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
