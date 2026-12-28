"use client";
import {createContext,useContext} from "react";
import {useRecords} from "@/lib/useRecords";
const defaults = {
  address:"MFV3 + 5FP, Teesta Campus, VIP Road, South Shanti Nagar, Ananda Pally, Siliguri, West Bengal- 734006",
  phone:"+91-9771406258 | +91-9733135555",email:"info@teesta.edu.in"
};
const Context = createContext(defaults);
export function useContact(){ return useContext(Context); }
export function ContactProvider({children}:{children: React.ReactNode}){
  const {rows} = useRecords<typeof defaults>("/contact");
  return <Context.Provider value={rows[0] ?? defaults}>{children}</Context.Provider>
}
