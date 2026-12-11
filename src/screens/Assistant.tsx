import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Send, Sparkles } from "lucide-react";
import { Pressable, PressableCard } from "@/motion/Pressable";
import { gentle } from "@/motion/springs";
import { suggestedQuestions } from "@/data/app";
import { cn } from "@/lib/cn";
import { useLanguage } from "@/i18n/context";

type Msg = { id: number; from: "ai" | "user"; text: string };

export default function Assistant() {
  const { language, t } = useLanguage();
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: 0, from: "ai", text: t("assistant.opening") }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const seed = useRef(1);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, typing]);

  async function ask(text: string) {
    if (!text.trim()) return;
    setMsgs((m) => [...m, { id: seed.current++, from: "user", text }]);
    setInput("");
    setTyping(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: language === "en" ? text.trim() : `${text.trim()}\n\n(${t("assistant.reply")})` }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "AI assistant is unavailable.");
      setMsgs((m) => [...m, { id: seed.current++, from: "ai", text: result.answer }]);
    } catch (error) {
      setMsgs((m) => [...m, { id: seed.current++, from: "ai", text: error instanceof Error ? error.message : "AI assistant is unavailable." }]);
    } finally {
      setTyping(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      {/* header */}
      <div className="sticky top-0 z-30 bg-gradient-to-b from-canopy to-[#175943] px-5 pb-5 pt-6 text-white">
        <div className="flex items-center gap-3">
          <motion.span
            className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          >
            <Sparkles className="h-6 w-6" />
          </motion.span>
          <div className="flex-1">
            <h1 className="font-display text-[21px] font-extrabold leading-tight">
              Ask Smart Farmer AI 🌱
            </h1>
            <p className="text-[13px] text-white/70">Your AI farming companion</p>
          </div>
        </div>
      </div>

      {/* thread */}
      <div className="flex-1 px-5 pt-5">
        <div className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {msgs.map((m) => (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={gentle}
                className={cn("flex", m.from === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[86%] whitespace-pre-line rounded-[22px] px-4 py-3 text-[14.5px] leading-snug shadow-soft",
                    m.from === "user"
                      ? "rounded-br-md bg-leaf text-white"
                      : "rounded-bl-md bg-surface text-canopy",
                  )}
                >
                  {m.text}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {typing && <TypingBubble />}
        </div>

        {/* suggestions */}
        {msgs.length <= 1 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="mt-6"
          >
            <p className="mb-2.5 px-1 text-[13px] font-bold text-muted">Try asking</p>
            <div className="flex flex-col gap-2.5">
              {suggestedQuestions.map((q, i) => (
                <motion.div
                  key={q.text}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + i * 0.06 }}
                >
                  <PressableCard
                    onClick={() => ask(q.text)}
                    className="flex w-full items-center gap-3 rounded-[20px] bg-surface px-4 py-3.5 shadow-soft"
                  >
                    <span className="text-xl">{q.icon}</span>
                    <span className="flex-1 text-[14px] font-semibold text-canopy">{q.text}</span>
                  </PressableCard>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        <div ref={endRef} className="h-4" />
      </div>

      {/* composer */}
      <div className="sticky bottom-0 z-30 bg-cream/92 px-4 pb-24 pt-3 backdrop-blur-xl">
        <div className="flex items-end gap-2 rounded-[26px] bg-surface p-2 shadow-soft">
          <input
            aria-label="Ask about your farm"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask(input)}
            placeholder="Ask about your farm…"
            className="min-w-0 flex-1 bg-transparent py-3 text-[15px] text-canopy outline-none placeholder:text-muted"
          />
          <Pressable size="sm" className="h-11 w-11 px-0" disabled={!input.trim() || typing} onClick={() => ask(input)} aria-label="Send">
            <Send className="h-4.5 w-4.5" />
          </Pressable>
        </div>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex justify-start"
    >
      <div className="flex gap-1.5 rounded-[22px] rounded-bl-md bg-surface px-4 py-4 shadow-soft">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-2 w-2 rounded-full bg-leaf"
            animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
    </motion.div>
  );
}
