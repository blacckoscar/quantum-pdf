"use client";

import { useCallback, useState } from "react";
import { Upload, X, File as FileIcon } from "lucide-react";

type Props = {
  accept: string;
  multiple?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
  label?: string;
};

export function FileDropzone({
  accept,
  multiple = false,
  files,
  onChange,
  label = "Select PDF files",
}: Props) {
  const [dragging, setDragging] = useState(false);

  const take = useCallback(
    (list: FileList | null) => {
      if (!list?.length) return;
      const next = Array.from(list);
      onChange(multiple ? [...files, ...next] : next.slice(0, 1));
    },
    [files, multiple, onChange],
  );

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          take(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 text-center transition ${
          dragging
            ? "border-[var(--brand)] bg-[var(--glow)]"
            : "border-[var(--line)] bg-white hover:border-[var(--brand)] hover:bg-[var(--glow)]"
        }`}
      >
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-deep)] text-white">
          <Upload className="h-6 w-6" />
        </span>
        <span className="font-[family-name:var(--font-syne)] text-lg font-semibold text-[var(--bg-deep)]">
          {label}
        </span>
        <span className="mt-2 max-w-md text-sm text-[var(--muted)]">
          Drag & drop here, or click to browse. Processing stays on your device.
        </span>
        <input
          type="file"
          className="hidden"
          accept={accept}
          multiple={multiple}
          onChange={(e) => take(e.target.files)}
        />
      </label>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, i) => (
            <li
              key={`${file.name}-${i}`}
              className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FileIcon className="h-4 w-4 shrink-0 text-[var(--brand)]" />
                <span className="truncate font-medium">{file.name}</span>
                <span className="shrink-0 text-[var(--muted)]">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </span>
              </span>
              <button
                type="button"
                aria-label="Remove file"
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-slate-100 hover:text-[var(--ink)]"
                onClick={() => onChange(files.filter((_, idx) => idx !== i))}
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
