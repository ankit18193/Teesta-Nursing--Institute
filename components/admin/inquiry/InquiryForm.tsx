"use client";
import { isAxiosError } from "axios";

import { useState } from "react";
import api from "@/lib/api"

type Inquiry = {
  id?: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  course?: string;
};

type Props = {
  onClose: () => void;
  onSuccess?: () => void;
  initialData?: Inquiry;
};

export default function InquiryForm({ onClose, onSuccess, initialData }: Props) {
  const [busy,setBusy]=useState(false);
  const [name, setName] = useState(initialData?.name ?? "");
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [email, setEmail] = useState(initialData?.email ?? "");
  const [course,setCourse]=useState(initialData?.course ?? "");
  const [message, setMessage] = useState(initialData?.message ?? "");



const handleSubmit = async () => {
  if (busy) return;
  if (!name.trim() || !phone.trim()) return alert("Enter the name and phone number.");
  setBusy(true);

  try {
    const fields={name,phone,email,message,course};
    const res=initialData?.id ? await api.patch("/inquiry/"+initialData.id,fields) : await api.post("/inquiry",fields);

    if (!res.data.success) {
      alert(res.data.message);
      return;
    }

    onSuccess?.();
    onClose();
  } catch (err) {
    alert(isAxiosError(err) && err.response?.data?.message || "Error");
  } finally {setBusy(false);}
};

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

      <div className="bg-white max-h-[90dvh] overflow-y-auto rounded-xl p-6 w-full max-w-md shadow-lg">

        <h2 className="text-lg font-semibold mb-4">
          {initialData ? "Edit Inquiry" : "Add Inquiry"}
        </h2>

        <div className="space-y-4">

          <input
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

          <input
            placeholder="Phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

          <input
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

          <input placeholder="Course" value={course} onChange={e=>setCourse(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm"/>
          <textarea
            placeholder="Message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />

        </div>

        <div className="flex justify-end gap-3 mt-6">

          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-sm"
          >
            Cancel
          </button>

          <button
            disabled={busy} onClick={handleSubmit}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            {initialData ? "Update" : "Save"}
          </button>

        </div>

      </div>
    </div>
  );
}