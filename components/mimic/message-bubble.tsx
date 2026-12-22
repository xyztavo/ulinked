"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";

export function MessageBubble({
  text,
  onComplete,
  skipAnimation = false,
}: {
  text: string;
  onComplete?: () => void;
  skipAnimation?: boolean;
}) {
  const [displayed, setDisplayed] = useState(skipAnimation ? text : "");
  const [showBubble, setShowBubble] = useState(skipAnimation);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (skipAnimation) {
      setDisplayed(text);
      setShowBubble(true);

      return;
    }
    setDisplayed("");
    setShowBubble(false);
  }, [text, skipAnimation]);

  useEffect(() => {
    if (!showBubble || !text || skipAnimation) return;

    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setDisplayed(text.slice(0, i));
      onCompleteRef.current?.();
      if (i >= text.length) {
        clearInterval(id);
        onCompleteRef.current?.();
      }
    }, 4);

    return () => clearInterval(id);
  }, [text, showBubble]);

  return (
    <motion.div
      animate={{ opacity: 1, x: 0 }}
      className="max-w-[82%]"
      initial={{ opacity: 0, x: -10 }}
      transition={{ duration: 0.24 }}
      onAnimationComplete={() => setShowBubble(true)}
    >
      <div className="break-words rounded-2xl rounded-bl-md border border-foreground/15 bg-transparent px-3.5 py-2 text-[13px] leading-relaxed text-foreground">
        {showBubble ? (
          <ReactMarkdown
            components={{
              a: ({ children, ...props }) => (
                <a
                  className="text-primary underline decoration-primary/50 underline-offset-2 hover:opacity-80"
                  rel="noopener noreferrer"
                  target="_blank"
                  {...props}
                >
                  {children}
                </a>
              ),
              code: ({ children, ...props }) => (
                <code
                  className="rounded bg-primary/15 px-1 py-0.5 font-mono text-[12px] text-primary"
                  {...props}
                >
                  {children}
                </code>
              ),
              p: ({ children }) => (
                <p className="my-0 first:mt-0 last:mb-0">{children}</p>
              ),
              ul: ({ children }) => (
                <ul className="my-1 list-disc space-y-1 pl-4">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="my-1 list-decimal space-y-1 pl-4">
                  {children}
                </ol>
              ),
            }}
          >
            {displayed || "..."}
          </ReactMarkdown>
        ) : (
          <div style={{ height: 16 }} />
        )}
      </div>
    </motion.div>
  );
}
