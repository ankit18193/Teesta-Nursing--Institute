"use client";

import ResponsiveImage from "@/components/common/ResponsiveImage";
import { useState, useEffect } from "react";

import TestimonialForm from "./TestimonialForm";
import ConfirmModal from "@/components/admin/common/ConfirmModal";
import api from "@/lib/api"

type Testimonial = {
  id: number;
  name: string;
  course: string;
  message: string;
  image?: string;
};


export default function TestimonialTable() {
  const [data, setData] = useState<Testimonial[]>([]);
  const [editing,setEditing] = useState<Testimonial | null>(null);
  const [open, setOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState<Testimonial | null>(null);

    const [revision, setRevision] = useState(0);
  const [feedback,setFeedback] = useState("Loading…");
  const fetchTestimonials = () => setRevision(n=>n+1);

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    async function load() {
      try {
      const res = await api.get("/testimonials",{signal});
      setData(res.data.data);

        setFeedback(res.data.data.length ? "" : "No records found.");
      } catch {
        if (!signal.aborted) setFeedback("Could not load records. Please refresh to retry.");
      }
    }
    void load();
    return () => controller.abort();
  }, [revision]);



  const handleDelete = async () => {
    if (!deleteItem) return;

    try {
      await api.delete(`/testimonials/${deleteItem.id}`);

      setData((prev) =>
        prev.filter((d) => d.id !== deleteItem.id)
      );

      setDeleteItem(null);
    } catch {
      alert("Delete failed. Please retry.");
    }
  };

  return (
    <div className="space-y-6">
      {feedback && <p className="p-3" role="status">{feedback}</p>}

      {/* HEADER */}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Testimonials</h2>

        <button
          onClick={() => setOpen(true)}
          className="bg-primary text-white px-4 py-2 rounded-lg"
        >
          + Add
        </button>
      </div>

      {/* TABLE */}
      <div className="bg-white border rounded-xl overflow-hidden">

        <table className="w-full text-sm">

          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">Student</th>
              <th className="px-4 py-3 text-left">Course</th>
              <th className="px-4 py-3 text-left">Message</th>
              <th className="px-4 py-3 text-center">Action</th>
            </tr>
          </thead>

          <tbody>
            {data.map((item) => (
              <tr key={item.id} className="border-t">

                <td className="px-4 py-3 flex items-center gap-3">

                  <ResponsiveImage sizes="40px"
                    src={item.image || "/images/logos/Teesta.png"} alt={item.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />

                  <span>{item.name}</span>

                </td>

                <td className="px-4 py-3 text-gray-500">
                  {item.course}
                </td>

                <td className="px-4 py-3 text-gray-500 line-clamp-2">
                  {item.message}
                </td>

                <td className="px-4 py-3 text-center">

                  <button className="text-blue-700 text-sm mr-3" onClick={()=>{setEditing(item);setOpen(true)}}>Edit</button>
                <button onClick={() => setDeleteItem(item)}
                    className="text-red-500 text-sm"
                  >
                    Delete
                  </button>

                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>

      {/* MODALS */}
      {open && (
        <TestimonialForm initial={editing}
          onClose={() => {
            setEditing(null);
            setOpen(false);
            fetchTestimonials(); 
          }}
        />
      )}

      {deleteItem && (
        <ConfirmModal
          title="Delete Testimonial"
          message="Are you sure?"
          onConfirm={handleDelete}
          onClose={() => setDeleteItem(null)}
        />
      )}

    </div>
  );
}