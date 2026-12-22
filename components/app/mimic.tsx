"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Stars } from "lucide-react";
import axios from "axios";
import { Button } from "@heroui/button";
import { Input } from "@heroui/react";

import { AppModal } from "@/components/ui/app-modal";
import config from "@/config/config";
import { UmimicConfig } from "@/config/config.umimic";
import {
  MessageBubble,
  TypingIndicator,
  BotTypingIndicator,
} from "@/components/mimic";

type UmimicResponse = { reply: string };
type ChatMessage = { from: "user" | "bot"; text: string };

export function UMimic(): JSX.Element {
  const [isMimicOpen, setIsMimicOpen] = useState(false);
  const onMimicOpen = () => setIsMimicOpen(true);
  const onMimicOpenChange = (open: boolean) => setIsMimicOpen(open);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [message, setMessage] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [showPulse, setShowPulse] = useState<boolean>(true);
  const [isUserTyping, setIsUserTyping] = useState(false);
  const [systemMessage, setSystemMessage] = useState<{
    role: string;
    content: string;
  }>(() => {
    if (typeof window === "undefined")
      return {
        role: "system",
        content: UmimicConfig.personalities?.[0]?.prompt || "",
      };
    const stored = localStorage.getItem("umimic_personality");

    return stored
      ? { role: "system", content: stored }
      : {
          role: "system",
          content: UmimicConfig.personalities?.[0]?.prompt || "",
        };
  });
  const [personalityIndex, setPersonalityIndex] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const stored = localStorage.getItem("umimic_personality");

    if (!stored) return 0;
    const idx =
      UmimicConfig.personalities?.findIndex((p) => p.prompt === stored) ?? 0;

    return idx >= 0 ? idx : 0;
  });

  const defaultBotMessage: ChatMessage = {
    from: "bot",
    text: UmimicConfig.greeting,
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    try {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior, block: "end" });
      }
    } catch {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTo({
          top: messagesContainerRef.current.scrollHeight,
          behavior: behavior,
        });
      }
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const lastClearDate = localStorage.getItem("umimic_last_clear");
    const today = new Date().toDateString();

    if (lastClearDate !== today) {
      localStorage.removeItem("umimic_messages");
      localStorage.setItem("umimic_last_clear", today);
      setMessages([defaultBotMessage]);

      return;
    }

    const stored = localStorage.getItem("umimic_messages");

    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ChatMessage[];

        setMessages(parsed.length > 0 ? parsed : [defaultBotMessage]);
      } catch {
        localStorage.removeItem("umimic_messages");
        setMessages([defaultBotMessage]);
      }
    } else {
      setMessages([defaultBotMessage]);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    localStorage.setItem("umimic_messages", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    setIsUserTyping(message.trim().length > 0);
    scrollToBottom("smooth");
  }, [message]);

  useEffect(() => {
    if (!isMimicOpen) return;

    setShowPulse(false);
    setTimeout(() => inputRef.current?.focus(), 80);
    setTimeout(() => scrollToBottom("smooth"), 120);
  }, [isMimicOpen]);

  useEffect(() => {
    const timeout = setTimeout(() => scrollToBottom("smooth"), 60);

    return () => clearTimeout(timeout);
  }, [messages]);

  useEffect(() => {
    if (!loading) return;

    scrollToBottom("smooth");
    const timeout = setTimeout(() => scrollToBottom("smooth"), 100);

    return () => clearTimeout(timeout);
  }, [loading]);

  const handleSend = async (): Promise<void> => {
    if (!message.trim()) return;

    const newMessages: ChatMessage[] = [
      ...messages,
      { from: "user", text: message },
    ];

    setMessages(newMessages);
    setMessage("");
    setLoading(true);

    try {
      const history = [
        ...(systemMessage ? [systemMessage] : []),
        ...newMessages.map((m) => ({
          role: m.from === "user" ? "user" : "assistant",
          content: m.text,
        })),
      ];

      const res = await axios.post<UmimicResponse>(
        `${UmimicConfig.apiBaseUrl}/api/message`,
        { message, history },
      );

      const botReply: ChatMessage = { from: "bot", text: res.data.reply };

      setMessages([...newMessages, botReply]);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      setMessages([
        ...newMessages,
        { from: "bot", text: "Erro ao responder 😅" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {config.options.umimic && (
        <div className="flex flex-row items-center justify-center gap-2">
          <div className="relative inline-flex">
            {showPulse && (
              <span className="absolute -inset-1 rounded-full border-2 border-primary opacity-60 animate-ping pointer-events-none" />
            )}
            <Button
              isIconOnly
              className="text-foreground hover:text-white hover:bg-primary bg-transparent shadow-custom relative z-10"
              onPress={onMimicOpen}
            >
              <Stars />
            </Button>
          </div>
        </div>
      )}

      <AppModal
        isOpen={isMimicOpen}
        labelledBy="mimic-modal-title"
        size="lg"
        onClose={() => onMimicOpenChange(false)}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-col gap-3 pb-4 pl-5 pr-12 pt-5">
            <div className="flex w-full items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-foreground/15 text-primary">
                  <Stars size={18} />
                </span>
                <div className="flex flex-col">
                  <span
                    className="text-base font-semibold leading-tight"
                    id="mimic-modal-title"
                  >
                    {config.nickname}
                  </span>
                  <span className="text-[11px] font-normal text-foreground/50">
                    AI mimic · talk to me
                  </span>
                </div>
              </div>
            </div>
            {UmimicConfig.personalities && (
              <div className="flex flex-row flex-wrap gap-2">
                {UmimicConfig.personalities.map((personality, index) => (
                  <Button
                    key={personality.name}
                    className={
                      personalityIndex === index
                        ? "h-7 min-w-0 border border-primary bg-primary px-3 text-[11px] font-semibold text-white"
                        : "h-7 min-w-0 border border-foreground/15 bg-transparent px-3 text-[11px] font-semibold text-foreground hover:border-primary hover:bg-primary hover:text-white"
                    }
                    radius="full"
                    size="sm"
                    onClick={() => {
                      setPersonalityIndex(index);
                      const newSystemMessage = {
                        role: "system",
                        content: personality.prompt,
                      };

                      setSystemMessage(newSystemMessage);
                      localStorage.setItem(
                        "umimic_personality",
                        personality.prompt,
                      );
                    }}
                  >
                    {personality.name}
                  </Button>
                ))}
              </div>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
            <div
              ref={messagesContainerRef}
              className="flex min-h-full flex-col gap-3"
            >
              {messages.length === 0 && (
                <div className="rounded-xl border border-dashed border-foreground/15 px-4 py-6 text-center text-xs text-foreground/50">
                  Nenhuma conversa ainda 😶
                </div>
              )}

              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.from === "user" ? (
                    <div className="max-w-[82%] break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-[13px] leading-relaxed text-white">
                      {m.text}
                    </div>
                  ) : (
                    <MessageBubble
                      skipAnimation={i < messages.length - 1}
                      text={m.text}
                      onComplete={() => scrollToBottom("smooth")}
                    />
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <BotTypingIndicator />
                </div>
              )}

              {isUserTyping && (
                <div className="flex justify-end">
                  <TypingIndicator />
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>
          <div className="flex items-center gap-2 px-5 py-3">
            <Input
              ref={inputRef}
              aria-label="Message"
              classNames={{
                base: "flex-1",
                input: "text-sm text-foreground placeholder:text-foreground/40",
                inputWrapper:
                  "h-11 !border !border-foreground/15 !bg-transparent hover:!border-primary/60 group-data-[focus=true]:!border-primary",
              }}
              placeholder="Digite algo..."
              radius="lg"
              value={message}
              variant="bordered"
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <Button
              isIconOnly
              aria-label="Send message"
              className="shrink-0"
              color="primary"
              isDisabled={!message.trim() || loading}
              onPress={() => {
                void handleSend();
              }}
            >
              <Send size={17} />
            </Button>
          </div>
        </div>
      </AppModal>
    </>
  );
}
