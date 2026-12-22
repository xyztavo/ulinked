"use client";

import { memo } from "react";

export const TypingIndicator = memo(() => (
  <div className="typing-indicator-container flex items-center gap-1.5 rounded-2xl rounded-br-md bg-primary px-3 py-3">
    <span className="bounce-dot h-2 w-2 rounded-full bg-white/90" />
    <span className="bounce-dot h-2 w-2 rounded-full bg-white/90" />
    <span className="bounce-dot h-2 w-2 rounded-full bg-white/90" />
  </div>
));
TypingIndicator.displayName = "TypingIndicator";

export const BotTypingIndicator = memo(() => (
  <div className="typing-indicator-container flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-foreground/15 px-3 py-3">
    <span className="bounce-dot h-2 w-2 rounded-full bg-primary" />
    <span className="bounce-dot h-2 w-2 rounded-full bg-primary" />
    <span className="bounce-dot h-2 w-2 rounded-full bg-primary" />
  </div>
));
BotTypingIndicator.displayName = "BotTypingIndicator";
