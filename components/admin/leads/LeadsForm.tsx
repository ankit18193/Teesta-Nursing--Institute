"use client";
import { isAxiosError } from "axios";

import { useState } from "react";
import api from "@/lib/api";

type Lead = {
  id?: number;
  name: string;
  phone: string;
  course: string;
  status: string;
  email?: string;
  message?: string;
};

type Props = {
  onClose: () => void;
  initialData?: Lead;
  onSuccess?: () => void;
};

export default function LeadsForm({ onClose, initialData, onSuccess }: Props) {
  const [name, setName] = useState(initialData?.name ?? "");
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [email,setEmail]=useState(initialData?.email ?? "");
  const [message,setMessage]=useState(initialData?.message ?? "");
  const [course, setCourse] = useState(initialData?.course ?? "");
  const [status, setStatus] = useState(initialData?.status ?? "NEW");
  const [loading, setLoading] = useState(false);



  const handleSubmit = async () => {
    if (!name || !phone) {
      alert("Name and Phone are required");
      return;
    }

    try {
      setLoading(true);

      // ✅ EDIT MODE
      if (initialData?.id) {
        const res = await api.patch(`/leads/${initialData.id}`, {
          name,
          phone,
          email,
          message,
          course,
          status,
        });

        if (!res.data.success) {
          alert(res.data.message);
          return;
        }

        alert("Lead updated ✅");
      }

      // ✅ CREATE MODE
      else {
        const res = await api.post("/leads", {
          name,
          phone,
          email,
          message,
          course,
          status,
        });

        if (!res.data.success) {
          alert(res.data.message);
          return;
        }

        alert("Lead created ✅");
      }

      onSuccess?.();
      onClose();

    } catch (err) {
      alert(isAxiosError(err) && err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">

      <div className="bg-white max-h-[90dvh] overflow-y-auto rounded-xl p-6 w-full max-w-md shadow-lg">

        <h2 className="text-lg font-semibold mb-4">
          {initialData ? "Edit Lead" : "Add Lead"}
        </h2>

        <div className="space-y-4">

          <div>
            <label className="text-sm text-gray-600">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="text-sm text-gray-600">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>

          <label className="block text-sm">Email
            <input type="email" value={email} onChange={event=>setEmail(event.target.value)} className="w-full border rounded-lg p-2"/>
          </label>
          <label className="block text-sm">Message
            <textarea value={message} onChange={event=>setMessage(event.target.value)} className="w-full border rounded-lg p-2"/>
          </label>
          <div>
            <label className="text-sm text-gray-600">Course</label>
            <input
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="text-sm text-gray-600">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full mt-1 px-3 py-2 border rounded-lg text-sm"
            >
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="CONVERTED">Converted</option>
            </select>
          </div>

        </div>

        <div className="flex justify-end gap-3 mt-6">

          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-sm"
          >
            Cancel
          </button>

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            {loading
              ? "Saving..."
              : initialData
              ? "Update"
              : "Save"}
          </button>

        </div>

      </div>
    </div>
  );
}