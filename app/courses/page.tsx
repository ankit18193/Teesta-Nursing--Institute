"use client";

import Link from "next/link";
import {useRecords} from "@/lib/useRecords";
import CoursesLayout from "@/components/courses/CoursesLayout";

type Course={id:number;title:string;duration:string;description:string;eligibility:string};

export default function Courses(){
  const {rows,status}=useRecords<Course>("/courses");
  return <CoursesLayout title="Courses">
    <div className="grid gap-4 sm:grid-cols-2">
      {Object.entries({gnm:"GNM Nursing",bsc:"B.Sc Nursing",bpharma:"B Pharma",dpharma:"D Pharma"}).map(([path,name])=>
        <Link key={path} href={"/courses/"+path} className="border p-5 rounded-xl text-primary font-semibold hover:underline">{name} →</Link>)}
    </div>
    <div className="mt-6 grid gap-4">
      {status && !status.startsWith("No entries") && <p role="status">{status}</p>}
      {rows.map(row=><article key={row.id} className="p-5 bg-gray-50 rounded-xl space-y-2">
        <h2 className="font-semibold text-primary text-xl">{row.title}</h2>
        {row.duration && <p>Duration · {row.duration}</p>}
        <p className="whitespace-pre-wrap">{row.description}</p>
        {row.eligibility && <p>Eligibility · {row.eligibility}</p>}
        <Link className="inline-block text-primary underline" href="/resources/application">Apply now</Link>
      </article>)}
    </div>
  </CoursesLayout>
}
