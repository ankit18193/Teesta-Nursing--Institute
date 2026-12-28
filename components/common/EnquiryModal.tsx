"use client";

import ResponsiveImage from "@/components/common/ResponsiveImage";
import SubmissionForm from "./SubmissionForm";

export default function EnquiryModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">

      {/* 🔥 BACKDROP */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-md"
        onClick={onClose}
      />

      {/* 🧾 MODAL */}
      <div
        role="dialog" aria-modal="true" aria-label="Enquiry" className="relative text-white max-h-[92vh] overflow-auto w-full max-w-md p-8 rounded-3xl
        bg-slate-900/95 backdrop-blur-2xl
        border border-white/20
        shadow-[0_20px_60px_rgba(0,0,0,0.4)]
        transition-all duration-300"
        onClick={(e) => e.stopPropagation()}
      >

        {/* 🌫️ Glow Effect */}
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-white/20 blur-3xl rounded-full opacity-30" />

        {/* 🏫 Background Logo */}
        <ResponsiveImage
          src="/images/logos/Teesta.png"
          alt="bg-logo"
          className="absolute inset-0 m-auto w-[460px] opacity-[0.06] pointer-events-none"
        />

        {/* ❌ Close */}
        <button aria-label="Close enquiry"
          onClick={onClose}
          className="absolute top-4 right-4 text-white/70 hover:text-white text-lg"
        >
          ✕
        </button>

        {/* 🏷️ Heading */}
        <h2 className="text-2xl font-bold text-white text-center mb-6 tracking-wide">
          Enquiry Form
        </h2>

        {/* 📋 Form */}
        <SubmissionForm kind="inquiry"/>
      </div>
    </div>
  );
}