import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { Compass, Home as HomeIcon } from "lucide-react";
import { LeafArt } from "@/components/CropGlyph";
import { Pressable } from "@/motion/Pressable";
import { gentle } from "@/motion/springs";

/**
 * Catch-all for any URL the router does not recognise, so a mistyped or stale
 * link lands somewhere with a way out instead of on a blank screen.
 */
export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="grid min-h-dvh place-items-center px-6 pb-32 pt-10 text-center">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={gentle}
        className="flex flex-col items-center"
      >
        <div className="relative grid place-items-center">
          <motion.span
            aria-hidden
            className="absolute h-36 w-36 rounded-full bg-wash"
            animate={{ scale: [1, 1.06, 1] }}
            transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }}
          />
          <LeafArt className="relative h-28 w-28 opacity-60" />
        </div>

        <h1 className="mt-7 font-display text-[26px] font-extrabold leading-tight text-canopy">
          This field is empty
        </h1>
        <p className="mt-2 max-w-[19rem] text-[14.5px] leading-relaxed text-muted">
          We could not find the page you were looking for. It may have been moved,
          or the link may be out of date.
        </p>

        <div className="mt-8 flex w-full max-w-[19rem] flex-col gap-3">
          <Pressable size="lg" block onClick={() => navigate("/")}>
            <HomeIcon className="h-5 w-5" />
            Go to home
          </Pressable>
          <Pressable variant="tonal" size="lg" block onClick={() => navigate(-1)}>
            <Compass className="h-5 w-5" />
            Go back
          </Pressable>
        </div>
      </motion.div>
    </div>
  );
}
