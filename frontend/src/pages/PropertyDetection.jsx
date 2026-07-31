import { useState } from "react";
import { toast } from "sonner";
import api from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Lightning, UploadSimple, ImageSquare, ArrowsHorizontal } from "@phosphor-icons/react";

export default function PropertyDetection() {
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [oldFile, setOldFile] = useState(null);
  const [newFile, setNewFile] = useState(null);

  const runBundled = async () => {
    setRunning(true);
    const t = toast.loading("Running OpenCV change detection pipeline...");
    try {
      const { data } = await api.post("/detection/run");
      setResult(data);
      toast.success(`Detected ${data.count} changed regions`, { id: t });
    } catch (e) {
      toast.error("Detection failed", { id: t });
    } finally {
      setRunning(false);
    }
  };

  const runUpload = async () => {
    if (!oldFile || !newFile) {
      toast.error("Upload both historical and recent images");
      return;
    }
    setRunning(true);
    const t = toast.loading("Analyzing uploaded imagery...");
    try {
      const fd = new FormData();
      fd.append("old_image", oldFile);
      fd.append("new_image", newFile);
      const { data } = await api.post("/detection/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
      toast.success(`Detected ${data.count} changed regions`, { id: t });
    } catch (e) {
      toast.error("Upload failed. Please check image formats.", { id: t });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="p-6 space-y-6" data-testid="detection-page">
      <PageHeader
        title="Property Detection"
        subtitle="Compare historical and recent satellite tiles · OpenCV: grayscale → diff → threshold → morphology → contours"
        right={
          <button
            data-testid="btn-run-detection"
            onClick={runBundled}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-60"
          >
            <Lightning size={14} weight="fill" />
            {running ? "Running..." : "Run Detection on Sample"}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-md border border-border p-5 bg-card">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Step 1</div>
          <div className="text-base font-semibold">Historical Image</div>
          <label className="mt-3 block cursor-pointer border border-dashed border-border rounded-md p-4 hover:border-primary/50 transition-colors">
            <input
              data-testid="upload-old"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setOldFile(e.target.files?.[0] || null)}
            />
            <div className="flex items-center gap-2 text-sm">
              <UploadSimple size={16} />
              <span className="truncate">{oldFile?.name || "Upload old satellite tile"}</span>
            </div>
          </label>
        </div>

        <div className="rounded-md border border-border p-5 bg-card">
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Step 2</div>
          <div className="text-base font-semibold">Recent Image</div>
          <label className="mt-3 block cursor-pointer border border-dashed border-border rounded-md p-4 hover:border-primary/50 transition-colors">
            <input
              data-testid="upload-new"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setNewFile(e.target.files?.[0] || null)}
            />
            <div className="flex items-center gap-2 text-sm">
              <UploadSimple size={16} />
              <span className="truncate">{newFile?.name || "Upload recent satellite tile"}</span>
            </div>
          </label>
        </div>

        <div className="rounded-md border border-border p-5 bg-card flex flex-col justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Step 3</div>
            <div className="text-base font-semibold">Analyze</div>
            <p className="text-xs text-muted-foreground mt-2">
              Pipeline extracts contours from thresholded difference mask and returns bounding boxes with confidence scores.
            </p>
          </div>
          <button
            data-testid="btn-run-upload"
            onClick={runUpload}
            disabled={running || !oldFile || !newFile}
            className="mt-4 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider bg-white/5 border border-border rounded-md hover:bg-white/10 disabled:opacity-40"
          >
            <ArrowsHorizontal size={14} />
            Run on Uploaded Pair
          </button>
        </div>
      </div>

      {result && (
        <div className="rounded-md border border-border bg-card" data-testid="detection-result">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Detection Result</div>
              <div className="text-base font-semibold tracking-tight">
                {result.count} changed regions identified
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5">
            <ImagePanel label="Before (Historical)" src={result.old_image} />
            <ImagePanel label="After (Recent)" src={result.new_image} />
            <ImagePanel label="Detected Changes" src={result.overlay_image} highlight />
          </div>

          <div className="px-5 pb-5">
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground mb-2">
              Detected Bounding Boxes ({result.boxes.length})
            </div>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-sm">
                <thead className="bg-white/[0.02] text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="text-left px-4 py-2">#</th>
                    <th className="text-right px-4 py-2">X, Y</th>
                    <th className="text-right px-4 py-2">W × H</th>
                    <th className="text-right px-4 py-2">Area (px)</th>
                    <th className="text-right px-4 py-2">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {result.boxes.map((b, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="px-4 py-1.5 mono">{i + 1}</td>
                      <td className="px-4 py-1.5 mono text-right">{b.x}, {b.y}</td>
                      <td className="px-4 py-1.5 mono text-right">{b.w} × {b.h}</td>
                      <td className="px-4 py-1.5 mono text-right">{b.area}</td>
                      <td className="px-4 py-1.5 mono text-right text-emerald-400">
                        {Math.round(b.confidence * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ImagePanel({ label, src, highlight }) {
  return (
    <div className={`rounded-md border ${highlight ? "border-primary/40" : "border-border"} overflow-hidden bg-black`}>
      <div className="px-3 py-2 border-b border-border flex items-center gap-2">
        <ImageSquare size={13} className="text-muted-foreground" />
        <span className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</span>
      </div>
      <img src={src} alt={label} className="w-full h-56 object-cover" />
    </div>
  );
}
