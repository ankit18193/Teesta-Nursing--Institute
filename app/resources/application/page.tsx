"use client";

import {useContact} from "@/components/common/ContactProvider";
import ResponsiveImage from "@/components/common/ResponsiveImage";
import SubmissionForm from "@/components/common/SubmissionForm";
import ResourcesLayout from "@/components/resources/ResourcesLayout";

export default function ApplicationPage() {
  const contact=useContact();
  return (
    <ResourcesLayout title="Application Form">

      <div className="space-y-16">

        {/* 🔥 HERO */}
        <section className="relative rounded-3xl overflow-hidden">

          <div className="absolute inset-0">
            <ResponsiveImage sizes="100vw" alt=""
              src="/images/life/campus.png"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-black/20"></div>
          </div>

          <div className="relative p-5 sm:p-10 md:p-16 text-white max-w-3xl space-y-3">
            <h1 className="text-3xl md:text-4xl font-bold">
              Start Your Admission Journey
            </h1>

            <p className="text-sm md:text-base opacity-90">
              Fill out the application form and take the first step toward
              a successful healthcare career with us.
            </p>
          </div>

        </section>

        {/* 🔥 MAIN SECTION */}
        <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* 🔥 FORM */}
          <div className="xl:col-span-2 min-w-0 bg-white border rounded-3xl p-6 md:p-8 shadow-md space-y-6">

            <h2 className="text-xl font-semibold text-gray-800">
              Application Details
            </h2>

            <SubmissionForm kind="application" />

          </div>

          {/* 🔥 SIDE INFO PANEL */}
          <div className="space-y-6">

            {/* STEPS */}
            <div className="bg-gray-50 border rounded-2xl p-6 space-y-4">

              <h3 className="font-semibold text-gray-800">
                Admission Process
              </h3>

              <ul className="text-sm text-gray-600 space-y-2">
                <li>• Fill out the application form</li>
                <li>• Our team will contact you</li>
                <li>• Submit required documents</li>
                <li>• Confirm your admission</li>
              </ul>

            </div>

            {/* SUPPORT */}
            <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-2">

              <h3 className="font-semibold text-gray-800">
                Need Help?
              </h3>

              <p className="text-sm text-gray-600">
                Contact our admission team for guidance and support throughout
                your application process.
              </p>

              <p className="text-sm text-primary font-medium">
                📞 {contact.phone}
              </p>

            </div>

          </div>

        </section>

        {/* 🔥 CTA */}
        <section className="relative rounded-3xl bg-primary text-white p-10 text-center overflow-hidden">

          <ResponsiveImage src="/images/life/campus.png" alt="" className="absolute inset-0 w-full h-full opacity-10 object-cover" />

          <div className="relative space-y-3">
            <h3 className="text-2xl font-semibold">
              Your Future Starts Here
            </h3>

            <p className="text-sm opacity-90 max-w-xl mx-auto">
              Take the first step toward a rewarding healthcare career with Teesta.
            </p>

          </div>

        </section>

      </div>

    </ResourcesLayout>
  );
}