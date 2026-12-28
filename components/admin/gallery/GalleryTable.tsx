"use client";

import ResponsiveImage from "@/components/common/ResponsiveImage";
import { useState, useEffect } from "react";

import GalleryForm from "./GalleryForm";
import ConfirmModal from "@/components/admin/common/ConfirmModal";
import api from "@/lib/api"

interface GalleryItem {
  id: number;
  image: string;

}

export default function GalleryTable() {
  const [images, setImages] = useState<GalleryItem[]>([]);
  const [editing,setEditing] = useState<GalleryItem | null>(null);
  const [open, setOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState<GalleryItem | null>(null);

  const [revision, setRevision] = useState(0);
  const [feedback,setFeedback] = useState("Loading…");
  const fetchGallery = () => setRevision(n=>n+1);

  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    async function load() {
      try {
      const res = await api.get("/gallery",{signal});
      setImages(res.data.data);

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
      await api.delete(`/gallery/${deleteItem.id}`, {
      });

      setImages((prev) => prev.filter((item) => item.id !== deleteItem.id));
      setDeleteItem(null);
    } catch {
      alert("Delete failed. Please retry.");
    }
  };

  return (
    <div className="space-y-6">
      {feedback && <p className="p-3" role="status">{feedback}</p>}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold">Gallery</h2>

        <button
          onClick={() => setOpen(true)}
          className="bg-primary text-white px-4 py-2 rounded"
        >
          + Upload
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {images.map((item) => (
          <div key={item.id} className="relative group">
            <ResponsiveImage
              src={item.image}
              alt=""
              className="h-32 w-full object-cover rounded"
            />

            <button className="text-blue-700 text-sm mr-3" onClick={()=>{setEditing(item);setOpen(true)}}>Replace</button>
                <button onClick={() => setDeleteItem(item)}
              className="absolute top-2 right-2 bg-black/50 text-white px-2 py-1 text-xs rounded "
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      {open && (
        <GalleryForm id={editing?.id}
          onClose={() => {
            setEditing(null);
            setOpen(false);
            fetchGallery();
          }}
        />
      )}

      {deleteItem && (
        <ConfirmModal
          title="Delete Image"
          message="Are you sure?"
          onConfirm={handleDelete}
          onClose={() => setDeleteItem(null)}
        />
      )}
    </div>
  );
}
