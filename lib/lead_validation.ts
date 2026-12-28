import { z } from "zod";
import { LeadStatus } from "@prisma/client";
import { inquiry } from "./forms";

export const leadSchema = inquiry.extend({status:z.nativeEnum(LeadStatus).optional()});
