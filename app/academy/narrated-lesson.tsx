"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type NarrationState = "starting" | "playing" | "paused" | "complete" | "unavailable";
type LessonSlide = { title: string; content: string };

function splitIntoSlides(content: string): LessonSlide[] {
  const sentences = content.trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  const slides: LessonSlide[] = [];
  let currentSentences: string[] = [];
  let currentWordCount = 0;

  function addSlide() {
    slides.push({
      title: `Key idea ${slides.length + 1}`,
      content: currentSentences.join(" "),
    });
    currentSentences = [];
    currentWordCount = 0;
  }

  for (const sentence of sentences) {
    const wordCount = sentence.trim().split(/\s+/).length;
    if (currentSentences.length && currentWordCount + wordCount > 38) addSlide();
    currentSentences.push(sentence);
    currentWordCount += wordCount;
  }
  if (currentSentences.length) addSlide();

  return slides.length ? slides : [{ title: "Lesson explanation", content: "No explanation has been added for this lesson yet." }];
}

export default function AcademyNarratedLesson({
  moduleNumber,
  moduleTitle,
  lessonTitle,
  content,
}: {
  moduleNumber: number;
  moduleTitle: string;
  lessonTitle: string;
  content: string;
}) {
  const [state, setState] = useState<NarrationState>("starting");
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [error, setError] = useState("");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const slides = useMemo(() => splitIntoSlides(content), [content]);

  const startNarration = useCallback(() => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setState("unavailable");
      setError("Spoken explanations are not supported by this browser. You can still read the lesson notes below.");
      return;
    }

    window.speechSynthesis.cancel();
    setError("");
    setState("playing");

    function speakSlide(index: number) {
      const slide = slides[index];
      if (!slide) {
        setState("complete");
        utteranceRef.current = null;
        return;
      }

      setActiveSlideIndex(index);
      const introduction = index === 0 ? `${moduleTitle}. ${lessonTitle}. ` : "";
      const utterance = new SpeechSynthesisUtterance(`${introduction}${slide.content}`);
      utterance.rate = 0.95;
      utterance.onend = () => speakSlide(index + 1);
      utterance.onerror = (event) => {
        utteranceRef.current = null;
        setState("complete");
        if (event.error !== "canceled" && event.error !== "interrupted") {
          setError("The narration could not be played. Please read the lesson notes below.");
        }
      };

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    }

    speakSlide(0);
  }, [lessonTitle, moduleTitle, slides]);

  useEffect(() => {
    const startTimer = window.setTimeout(startNarration, 0);
    return () => {
      window.clearTimeout(startTimer);
      const utterance = utteranceRef.current;
      if (utterance) {
        utterance.onend = null;
        utterance.onerror = null;
      }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [startNarration]);

  function pauseNarration() {
    if ("speechSynthesis" in window) window.speechSynthesis.pause();
    setState("paused");
  }

  function resumeNarration() {
    if ("speechSynthesis" in window) window.speechSynthesis.resume();
    setState("playing");
  }

  function stopNarration() {
    const utterance = utteranceRef.current;
    if (utterance) {
      utterance.onend = null;
      utterance.onerror = null;
      utteranceRef.current = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setState("complete");
  }

  const activeSlide = slides[activeSlideIndex] ?? slides[0];

  return (
    <>
      <div className="relative aspect-video min-h-[220px] overflow-hidden bg-[#173b28] sm:min-h-0">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(212,230,174,0.28),transparent_35%),linear-gradient(135deg,#173b28,#315c3c_55%,#6d8b5a)]" />
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full border-[24px] border-white/10" />
        <div className="relative flex h-full flex-col justify-between gap-3 p-4 text-white sm:p-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d9e8d0]">
              Module {moduleNumber} · narrated explainer
            </p>
            <p className="mt-1 text-xs font-medium text-white/75">{moduleTitle}</p>
          </div>
          <div key={activeSlideIndex} className="min-h-0 overflow-y-auto rounded-xl border border-white/15 bg-black/15 p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#d9e8d0]">{lessonTitle}</p>
            <h3 className="mt-1 text-base font-bold sm:text-xl">{activeSlide.title}</h3>
            <p className="mt-2 text-xs leading-5 text-white/90 sm:text-sm sm:leading-6">{activeSlide.content}</p>
          </div>
          <div>
            <div className="mb-2 flex gap-1" aria-hidden="true">
              {slides.map((slide, index) => (
                <span key={slide.title} className={`h-1.5 flex-1 rounded-full ${index <= activeSlideIndex ? "bg-[#f6c933]" : "bg-white/25"}`} />
              ))}
            </div>
            <p role="status" aria-live="polite" className="text-xs font-semibold text-[#e2efd9]">
              {state === "starting"
                ? "Starting lesson narration…"
                : state === "playing"
                  ? `Narration playing · slide ${activeSlideIndex + 1} of ${slides.length}`
                  : state === "paused"
                    ? `Narration paused · slide ${activeSlideIndex + 1} of ${slides.length}`
                    : state === "unavailable"
                      ? "Narration unavailable"
                      : "Explanation complete"}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-[#e8ede7] p-3 sm:px-4">
        {state === "playing" && (
          <button
            type="button"
            onClick={pauseNarration}
            className="rounded-lg border border-[#dce4da] px-3 py-2 text-sm font-semibold text-[#315c3c] hover:bg-[#f7f9f6]"
          >
            Pause
          </button>
        )}
        {state === "paused" && (
          <button
            type="button"
            onClick={resumeNarration}
            className="rounded-lg border border-[#dce4da] px-3 py-2 text-sm font-semibold text-[#315c3c] hover:bg-[#f7f9f6]"
          >
            Resume
          </button>
        )}
        {state === "playing" || state === "paused" ? (
          <button
            type="button"
            onClick={stopNarration}
            className="rounded-lg border border-[#dce4da] px-3 py-2 text-sm font-semibold text-[#315c3c] hover:bg-[#f7f9f6]"
          >
            Stop
          </button>
        ) : null}
        <p className="min-w-0 flex-1 text-xs leading-5 text-slate-500">
          {error || "The explanation starts automatically. Read the complete notes in the Materials tab."}
        </p>
      </div>
    </>
  );
}
