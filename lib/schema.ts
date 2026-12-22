import {z} from 'zod';
import {categories, MAX_REQUEST} from './review';
export const requestSchema=z.object({source:z.string().min(1).max(MAX_REQUEST).refine(s=>s.trim().length>0),consent:z.literal(true)}).strict();
export const candidateSchema=z.object({category:z.enum(categories),quote:z.string().min(4).max(500)}).strict();
export const outputSchema=z.object({items:z.array(candidateSchema).max(16)}).strict();
