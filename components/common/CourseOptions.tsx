"use client";
import {useRecords} from "@/lib/useRecords";

export default function CourseOptions(){
  const {rows}=useRecords<{title:string}>("/courses");
  const titles = new Set(["GNM Nursing","B.Sc Nursing","B Pharma","D Pharma",...rows.map(row=>row.title)]);
  return <>{Array.from(titles).map(title=><option key={title}>{title}</option>)}</>
}
