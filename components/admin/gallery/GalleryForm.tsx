"use client";
import ResponsiveImage from "@/components/common/ResponsiveImage";
import { isAxiosError } from "axios";

import { useState, useEffect } from "react";

import api from "@/lib/api"

export default function GalleryForm({ onClose,id }: { id?: number; onClose: () => void }) {
  const [previews, setPreviews] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);


  useEffect(()=>()=>previews.forEach(url=>URL.revokeObjectURL(url)),[previews]);
  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles) return;

    const fileArray = Array.from(selectedFiles);
    if (fileArray.length>10) return alert("Choose at most 10 images at a time.");
    if (fileArray.some(f=>f.size>3145728)) return alert("Each image must be at most 3 MB.");
    setFiles(fileArray);

    const previewArray = fileArray.map((file) =>
      URL.createObjectURL(file)
    );
    setPreviews(previewArray);
  };

  // convert to base64
  const toBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });

  const handleUpload = async () => {
    try {
      if (files.length === 0) {
        alert("Please select images");
        return;
      }

      setLoading(true);

      for (const file of files) {
        const image = await toBase64(file);
        if (id) await api.patch("/gallery/"+id,{image});
        else await api.post("/upload",{image});
        setFiles(previous=>previous.filter(item=>item!==file));
      }

      onClose(); // closes + refresh happens in parent
    } catch (error) {
      alert(isAxiosError(error) && error?.response?.data?.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

      <div className="bg-white max-h-[90dvh] overflow-y-auto p-6 rounded-xl w-full max-w-md">

        <h2 className="font-semibold text-lg mb-4">Upload Image</h2>

        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} multiple={!id} onChange={handleImage} />

        {previews.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mt-4">
            {previews.map((src, i) => (
              <ResponsiveImage
                key={i}
                src={src} alt="Upload preview"
                className="h-20 w-full object-cover rounded"
              />
            ))}
          </div>
        )}

        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="border px-4 py-2 rounded">
            Cancel
          </button>

          <button 
            onClick={handleUpload}
            disabled={loading}
            className="bg-primary text-white px-4 py-2 rounded"
          >
            {loading ? "Uploading..." : "Upload"}
          </button>
        </div>

      </div>

    </div>
  );
}