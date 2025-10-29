"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { v4 as uuidv4 } from "uuid";

// UI components
import BottomToolbar from "./components/BottomToolbar";
import dynamic from "next/dynamic";

const Live2DAvatarCanvas = dynamic(
  () => import("./components/Live2DAvatarCanvas").then(mod => ({ default: mod.Live2DAvatarCanvas })),
  { ssr: false }
);

// Types
import { AgentConfig, SessionStatus } from "@/app/components/Realtime/types";

// Context providers & hooks
import { useTranscript } from "@/app/components/Realtime/contexts/TranscriptContext";
import { useEvent } from "@/app/components/Realtime/contexts/EventContext";
import { useHandleServerEvent } from "./hooks/useHandleServerEvent";

// Utilities
import { createRealtimeConnection } from "./lib/realtimeConnection";
import { toast } from "@/components/ui/use-toast";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AvatarPreview from "../CreateCharacter/AvatarPreview";
import Transcript from "./components/Transcript";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { getPersonalityById } from "@/db/personalities";
import { createClient } from "@/utils/supabase/client";

interface AppProps {
  personalityIdState: string;
  isDoctor: boolean;
  userId: string;
}

function App({ personalityIdState, isDoctor, userId }: AppProps) {
  const supabase = createClient();

  const { transcriptItems, addTranscriptMessage, addTranscriptBreadcrumb } =
    useTranscript();
  const { logClientEvent, logServerEvent } = useEvent();

  const [selectedAgentName, setSelectedAgentName] = useState<string>("");
  const [selectedAgentConfigSet, setSelectedAgentConfigSet] =
    useState<AgentConfig[] | null>(null);

    const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);
    const [userText, setUserText] = useState<string>("");

  const isMobile = useMediaQuery("(max-width: 768px)");

  const [personality, setPersonality] = useState<IPersonality | null>(null);
  
  useEffect(() => {
    const fetchPersonality = async () => {
      if (personalityIdState) {
        const personalityData = await getPersonalityById(supabase, personalityIdState);
        setPersonality(personalityData);
      }
    };
    
    fetchPersonality();
  }, [personalityIdState, supabase]);


  const [dataChannel, setDataChannel] = useState<RTCDataChannel | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const [sessionStatus, setSessionStatus] =
    useState<SessionStatus>("DISCONNECTED");

  const [isEventsPaneExpanded, setIsEventsPaneExpanded] =
    useState<boolean>(true);
  const [isPTTActive, setIsPTTActive] = useState<boolean>(false);
  const [isPTTUserSpeaking, setIsPTTUserSpeaking] = useState<boolean>(false);
  const [isAudioPlaybackEnabled, setIsAudioPlaybackEnabled] =
    useState<boolean>(true);
  const [currentAssistantText, setCurrentAssistantText] = useState<string>('');
  
  // Avatar selection state
  const [showAvatarSelection, setShowAvatarSelection] = useState<boolean>(false);
  const [availableAvatars, setAvailableAvatars] = useState<any[]>([]);
  const [loadingAvatars, setLoadingAvatars] = useState<boolean>(false);
  const [isAvatarLoaded, setIsAvatarLoaded] = useState<boolean>(false);

  const sendClientEvent = (eventObj: any, eventNameSuffix = "") => {
    if (dcRef.current && dcRef.current.readyState === "open") {
      logClientEvent(eventObj, eventNameSuffix);
      dcRef.current.send(JSON.stringify(eventObj));
    } else {
      logClientEvent(
        { attemptedEvent: eventObj.type },
        "error.data_channel_not_open"
      );
      console.error(
        "Failed to send message - no data channel available",
        eventObj
      );
    }
  };

  const handleServerEventRef = useHandleServerEvent({
    setSessionStatus,
    selectedAgentName,
    selectedAgentConfigSet,
    sendClientEvent,
    setSelectedAgentName,
  });

  useEffect(() => {
    if (selectedAgentName && sessionStatus === "DISCONNECTED") {
      connectToRealtime();
    }
  }, [selectedAgentName]);

  useEffect(() => {
    // Reset avatar loaded state when connecting
    if (sessionStatus === "CONNECTED") {
      setIsAvatarLoaded(false);
    }
  }, [sessionStatus]);

  useEffect(() => {
    // Start the chat when CONNECTED
    if (sessionStatus === "CONNECTED") {
      // If there's a live2d model, wait for it to load; otherwise start immediately
      if (personality?.live2d_model_path) {
        if (isAvatarLoaded) {
          updateSession(true);
        }
      } else {
        // No avatar, start chat immediately
        updateSession(true);
      }
    }
  }, [sessionStatus, isAvatarLoaded, personality?.live2d_model_path]);

  const fetchEphemeralKey = async (): Promise<string | null> => {
    logClientEvent({ url: "/session" }, "fetch_session_token_request");
    const tokenResponse = await fetch("/api/session");
    const data = await tokenResponse.json();
    logServerEvent(data, "fetch_session_token_response");

    if (!data.client_secret?.value) {
      logClientEvent(data, "error.no_ephemeral_key");
      setSessionStatus("DISCONNECTED");
      toast({
        description: "Your API key is likely invalid. Please add it to your env variables.",
      });
      return null;
    }

    return data.client_secret.value;
  };

  const connectToRealtime = async () => {
    if (sessionStatus !== "DISCONNECTED") return;
    setSessionStatus("CONNECTING");

    try {
      const EPHEMERAL_KEY = await fetchEphemeralKey();
      if (!EPHEMERAL_KEY) {
        return;
      }

      if (!audioElementRef.current) {
        audioElementRef.current = document.createElement("audio");
        audioElementRef.current.autoplay = true;
      }
      audioElementRef.current.autoplay = isAudioPlaybackEnabled;
      audioElementRef.current.addEventListener('loadedmetadata', () => {
        console.log('🎵 Audio metadata loaded for Live2D');
        audioElementRef.current?.play().catch(e => console.warn('Autoplay blocked:', e));
      });

      const { pc, dc } = await createRealtimeConnection(
        EPHEMERAL_KEY,
        audioElementRef
      );
      pcRef.current = pc;
      dcRef.current = dc;

      dc.addEventListener("open", () => {
        logClientEvent({}, "data_channel.open");
      });
      dc.addEventListener("close", () => {
        logClientEvent({}, "data_channel.close");
      });
      dc.addEventListener("error", (err: any) => {
        logClientEvent({ error: err }, "data_channel.error");
      });
      dc.addEventListener("message", (e: MessageEvent) => {
        handleServerEventRef.current(JSON.parse(e.data));
      });

      setDataChannel(dc);
    } catch (err) {
      console.error("Error connecting to realtime:", err);
      setSessionStatus("DISCONNECTED");
    }
  };

  const disconnectFromRealtime = () => {
    if (pcRef.current) {
      pcRef.current.getSenders().forEach((sender) => {
        if (sender.track) {
          sender.track.stop();
        }
      });

      pcRef.current.close();
      pcRef.current = null;
    }
    setDataChannel(null);
    setSessionStatus("DISCONNECTED");
    setIsPTTUserSpeaking(false);

    logClientEvent({}, "disconnected");
  };

  const sendSimulatedUserMessage = (text: string) => {
    const id = uuidv4().slice(0, 32);
    addTranscriptMessage(id, "user", text, true);

    sendClientEvent(
      {
        type: "conversation.item.create",
        item: {
          id,
          type: "message",
          role: "user",
          content: [{ type: "input_text", text }],
        },
      },
      "(simulated user text message)"
    );
    sendClientEvent(
      { type: "response.create" },
      "(trigger response after simulated user text message)"
    );
  };

  const createFirstMessage = () => {
    return personality?.first_message_prompt
    ? `Always start the conversation following these instructions from the user: ${personality?.first_message_prompt}`
    : "The user is initiating a new chat here. Say something!";
  }

  const updateSession = (shouldTriggerResponse: boolean = false) => {
    sendClientEvent(
      { type: "input_audio_buffer.clear" },
      "clear audio buffer on session update"
    );

    const currentAgent = selectedAgentConfigSet?.find(
      (a) => a.name === selectedAgentName
    );

    const turnDetection = isPTTActive
      ? null
      : {
          type: "server_vad",
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 200,
          create_response: true,
        };

    const tools = currentAgent?.tools || [];

    const sessionUpdateEvent = {
      type: "session.update",
      session: {
        modalities: ["text", "audio"],
        input_audio_format: "pcm16",
        output_audio_format: "pcm16",
        input_audio_transcription: { model: "whisper-1" },
        turn_detection: turnDetection,
        tools,
      },
    };

    sendClientEvent(sessionUpdateEvent);

    if (shouldTriggerResponse) {
      sendSimulatedUserMessage(isDoctor ? "Ask the doctor if everything is good and how you can help them and their patient." : createFirstMessage());
    }
  };

  const fetchAvatars = async () => {
    setLoadingAvatars(true);
    try {
      const { data, error } = await supabase
        .from('live2d_avatars')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setAvailableAvatars(data || []);
    } catch (error) {
      console.error('Error fetching avatars:', error);
      toast({
        title: "Error",
        description: "Failed to load avatars",
        variant: "destructive"
      });
    } finally {
      setLoadingAvatars(false);
    }
  };

  const handleAvatarSelect = async (avatar: any) => {
    try {
      console.log('Selecting avatar:', avatar.name);
      console.log('Personality ID:', personality?.personality_id);
      console.log('Model path:', avatar.model_path);

      if (!personality?.personality_id) {
        throw new Error('Personality ID not found');
      }

      // Update personality with selected avatar
      const { data, error, status, statusText } = await supabase
        .from('personalities')
        .update({ live2d_model_path: avatar.model_path })
        .eq('personality_id', personality.personality_id)
        .select();
      
      console.log('Update result:', { data, error, status, statusText });

      if (error) {
        console.error('Database error:', error);
        throw error;
      }

      // Update local state
      setPersonality(prev => prev ? { ...prev, live2d_model_path: avatar.model_path } : null);
      setShowAvatarSelection(false);
      
      toast({
        title: "Avatar selected",
        description: `Using ${avatar.name} avatar`,
      });
      
      // Now connect
      connectToRealtime();
      setIsSheetOpen(true);
    } catch (error: any) {
      console.error('Error updating avatar:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      toast({
        title: "Error",
        description: error?.message || "Failed to update avatar. The avatar will still work for this session.",
        variant: "destructive"
      });
      
      // Still update local state even if database update fails
      setPersonality(prev => prev ? { ...prev, live2d_model_path: avatar.model_path } : null);
      setShowAvatarSelection(false);
      
      // Connect anyway with local state
      connectToRealtime();
      setIsSheetOpen(true);
    }
  };

  const onToggleConnection = () => {
    // Only connect if we're disconnected
    if (sessionStatus === "DISCONNECTED") {
      // Check if personality has a live2d_model_path
      if (!personality?.live2d_model_path) {
        // Show avatar selection dialog
        fetchAvatars();
        setShowAvatarSelection(true);
        return;
      }
      connectToRealtime();
      setIsSheetOpen(true);
    } else {
      // If already connected or connecting, disconnect
      disconnectFromRealtime();
      setSessionStatus("DISCONNECTED");
      setIsSheetOpen(false);
    }
  };

  const cancelAssistantSpeech = async () => {
    const mostRecentAssistantMessage = [...transcriptItems]
      .reverse()
      .find((item) => item.role === "assistant");

    if (!mostRecentAssistantMessage) {
      console.warn("can't cancel, no recent assistant message found");
      return;
    }
    if (mostRecentAssistantMessage.status === "DONE") {
      console.log("No truncation needed, message is DONE");
      return;
    }

    sendClientEvent({
      type: "conversation.item.truncate",
      item_id: mostRecentAssistantMessage?.itemId,
      content_index: 0,
      audio_end_ms: Date.now() - mostRecentAssistantMessage.createdAtMs,
    });
    sendClientEvent(
      { type: "response.cancel" },
      "(cancel due to user interruption)"
    );
  };

  const handleSendTextMessage = () => {
    if (!userText.trim()) return;
    cancelAssistantSpeech();

    sendClientEvent(
      {
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: userText.trim() }],
        },
      },
      "(send user text message)"
    );
    setUserText("");

    sendClientEvent({ type: "response.create" }, "trigger response");
  };

  useEffect(() => {
    const storedPushToTalkUI = localStorage.getItem("pushToTalkUI");
    if (storedPushToTalkUI) {
      setIsPTTActive(storedPushToTalkUI === "true");
    }
    const storedLogsExpanded = localStorage.getItem("logsExpanded");
    if (storedLogsExpanded) {
      setIsEventsPaneExpanded(storedLogsExpanded === "true");
    }
    const storedAudioPlaybackEnabled = localStorage.getItem(
      "audioPlaybackEnabled"
    );
    if (storedAudioPlaybackEnabled) {
      setIsAudioPlaybackEnabled(storedAudioPlaybackEnabled === "true");
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("pushToTalkUI", isPTTActive.toString());
  }, [isPTTActive]);

  useEffect(() => {
    localStorage.setItem("logsExpanded", isEventsPaneExpanded.toString());
  }, [isEventsPaneExpanded]);

  useEffect(() => {
    localStorage.setItem(
      "audioPlaybackEnabled",
      isAudioPlaybackEnabled.toString()
    );
  }, [isAudioPlaybackEnabled]);

  useEffect(() => {
    if (audioElementRef.current) {
      if (isAudioPlaybackEnabled) {
        audioElementRef.current.play().catch((err) => {
          console.warn("Autoplay may be blocked by browser:", err);
        });
      } else {
        audioElementRef.current.pause();
      }
    }
  }, [isAudioPlaybackEnabled]);

  // Track current assistant message for Live2D expression control
  useEffect(() => {
    const latestAssistantMessage = [...transcriptItems]
      .reverse()
      .find(item => item.role === 'assistant');
    
    if (latestAssistantMessage?.title) {
      setCurrentAssistantText(latestAssistantMessage.title);
    }
  }, [transcriptItems]);

  const handleSheetOpenChange = (open: boolean) => {
    setIsSheetOpen(open);
    
    // If sheet is closed, disconnect
    if (!open && (sessionStatus === "CONNECTED" || sessionStatus === "CONNECTING")) {
      disconnectFromRealtime();
      setSessionStatus("DISCONNECTED");
    }
  };

  if (!personality) {
    return null;
  }

  return (
    <>
      {/* Live2D Avatar - Fixed on Left Side (Full Screen) */}
      {sessionStatus === "CONNECTED" && personality?.live2d_model_path && (
        <div 
          className="fixed top-0 left-0 z-40"
          style={{ 
            width: '400px',
            height: '100vh'
          }}
        >
          <div className="bg-gradient-to-br from-purple-50 to-pink-50 shadow-lg border-r border-purple-200 h-full overflow-hidden">
            <Live2DAvatarCanvas
              audioElement={audioElementRef.current}
              isActive={sessionStatus === "CONNECTED" && isAudioPlaybackEnabled}
              currentTranscript={currentAssistantText}
              customModelPath={personality?.live2d_model_path || null}
              className="w-full h-full"
              onLoaded={() => setIsAvatarLoaded(true)}
            />
          </div>
        </div>
      )}

      <Sheet open={isSheetOpen} onOpenChange={handleSheetOpenChange}>
        <div className="inline-block">
          <BottomToolbar
            sessionStatus={sessionStatus}
            onToggleConnection={onToggleConnection}
            isDoctor={isDoctor}
            personality={personality}
          />
        </div>
        <SheetContent 
          side={isMobile ? "bottom" : "right"} 
          className="h-[80vh] md:h-full p-0"
          style={{ 
            maxWidth: isMobile ? "100%" : "50%",
            marginLeft: !isMobile && sessionStatus === "CONNECTED" && personality?.live2d_model_path ? "400px" : "0"
          }}
        >
          <SheetTitle className="sr-only">AI Conversation</SheetTitle>
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-hidden">
              <Transcript
                userText={userText}
                setUserText={setUserText}
                onSendMessage={handleSendTextMessage}
                canSend={
                  sessionStatus === "CONNECTED" &&
                  dcRef.current?.readyState === "open"
                }
                personality={personality}
                userId={userId}
                isDoctor={isDoctor}
                supabase={supabase}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

{/* Avatar Selection Dialog */}
<Dialog open={showAvatarSelection} onOpenChange={setShowAvatarSelection}>
  <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
    <DialogHeader>
      <DialogTitle>Select an Avatar</DialogTitle>
      <DialogDescription>
        Choose a Live2D avatar to represent your AI character in the conversation.
      </DialogDescription>
    </DialogHeader>
    
    {loadingAvatars ? (
      <div className="flex items-center justify-center py-8">
        <p>Loading avatars...</p>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        {availableAvatars.map((avatar) => (
          <Card 
            key={avatar.avatar_id} 
            className="cursor-pointer hover:border-primary transition-colors overflow-hidden"
            onClick={() => handleAvatarSelect(avatar)}
          >
            <div className="w-full bg-gray-100" style={{ height: '200px' }}>
              <AvatarPreview
                modelPath={avatar.model_path}
                backgroundUrl={avatar.background_url}
                backgroundType={avatar.background_type}
                width={400}
                height={200}
              />
            </div>
            <CardHeader>
              <CardTitle>{avatar.name}</CardTitle>
              <CardDescription className="line-clamp-2">
                {avatar.description}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    )}
  </DialogContent>
</Dialog>
    </>
  );
}

export default App;
