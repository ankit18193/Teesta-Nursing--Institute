"use client";
import ResponsiveImage from "@/components/common/ResponsiveImage";
import { isAxiosError } from "axios";

import { useState, useEffect } from "react";
import api from "@/lib/api"

type Props = {
  initial: {id:number;name:string;course:string;message:string;image?:string}|null;
  onClose: () => void;
};

export default function TestimonialForm({ onClose,initial }: Props) {
  const [busy,setBusy]=useState(false);
  const [name, setName] = useState(initial?.name ?? "");
  const [course, setCourse] = useState(initial?.course ?? "");
  const [message, setMessage] = useState(initial?.message ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(()=>()=>{if(preview) URL.revokeObjectURL(preview)},[preview]);
  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size>3145728) return alert("Image must be at most 3 MB.");

    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const toBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });

  const handleSubmit = async () => {
    try {
      if (!name || !message || !course) {
        alert("All fields required");
        return;
      }

      setBusy(true);
      const fields={name,course,message,image:file?await toBase64(file):undefined};
      if(initial) await api.patch("/testimonials/"+initial.id,fields);
      else await api.post("/testimonials",fields);
      onClose();
    } catch (error) {
      alert(isAxiosError(error) && error?.response?.data?.message || "Error");
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

      <div className="bg-white max-h-[90dvh] overflow-y-auto p-6 rounded-xl w-full max-w-md shadow-lg">

        <h2 className="text-lg font-semibold mb-4">
          Add Testimonial
        </h2>

        <div className="space-y-4">

          {/* NAME */}
          <input
            placeholder="Student Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg text-sm"
          />

          {/* COURSE */}
          <input
            placeholder="Course"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg text-sm"
          />

          {/* MESSAGE */}
          <textarea
            placeholder="Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full border px-3 py-2 rounded-lg text-sm"
          />

          {/* IMAGE */}
          <div>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImage} />

            {preview && (
              <ResponsiveImage sizes="64px"
                src={preview} alt="Upload preview"
                className="mt-3 w-16 h-16 rounded-full object-cover border"
              />
            )}
          </div>

        </div>

        <div className="flex justify-end gap-3 mt-6">

          <button
            onClick={onClose}
            className="border px-4 py-2 rounded-lg text-sm"
          >
            Cancel
          </button>

          <button
            disabled={busy} onClick={handleSubmit}
            className="bg-primary text-white px-4 py-2 rounded-lg text-sm"
          >
            Save
          </button>

        </div>

      </div>

    </div>
  );
}