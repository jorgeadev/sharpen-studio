import { useEffect } from "react";
import { api } from "@/lib/api";
import { usePyramid } from "@/lib/image-pyramid";
import { fitIn, useCanvasSurface } from "./image-canvas";

/** The picked image before it is upscaled, fitted to the view and drawn from an image pyramid. */
const ImageViewer = ({
  imagePath,
  setDimensions,
}: {
  imagePath: string;
  setDimensions: (dimensions: { width: number; height: number }) => void;
}) => {
  const { pyramid, version } = usePyramid(api.fileUrl(imagePath));
  const { boxRef, canvasRef, schedule } = useCanvasSurface((ctx, w, h) => {
    if (!pyramid) return;
    const fit = fitIn({ w: pyramid.width, h: pyramid.height }, { w, h });
    pyramid.draw(ctx, { x: 0, y: 0, w: pyramid.width, h: pyramid.height }, { x: fit.x, y: fit.y, w: fit.w, h: fit.h });
  });

  useEffect(schedule, [schedule, pyramid, version]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs only when the listed values change, on purpose
  useEffect(() => {
    if (pyramid) setDimensions({ width: pyramid.width, height: pyramid.height });
  }, [pyramid]);

  return (
    <div ref={boxRef} className="from-base-300 to-base-100 relative h-full w-full bg-linear-to-br select-none">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
    </div>
  );
};

export default ImageViewer;
