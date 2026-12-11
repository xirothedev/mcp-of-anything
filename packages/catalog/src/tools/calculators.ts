import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../types';

const ACTIVITY = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
} as const;

function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

export const calculatorTools: ToolDefinition[] = [
  defineTool({
    name: 'bmi',
    group: 'calculators',
    summary: 'Body mass index with its WHO category.',
    availability: 'free',
    input: z.object({ weight_kg: z.number().positive(), height_cm: z.number().positive() }),
    run: ({ weight_kg, height_cm }) => {
      const meters = height_cm / 100;
      const bmi = weight_kg / (meters * meters);
      return { bmi: Math.round(bmi * 10) / 10, category: bmiCategory(bmi) };
    },
  }),
  defineTool({
    name: 'tdee',
    group: 'calculators',
    summary: 'Basal metabolic rate and total daily energy expenditure (Mifflin-St Jeor).',
    availability: 'free',
    input: z.object({
      weight_kg: z.number().positive(),
      height_cm: z.number().positive(),
      age: z.number().int().positive(),
      sex: z.enum(['male', 'female']),
      activity: z
        .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
        .default('moderate'),
    }),
    run: ({ weight_kg, height_cm, age, sex, activity }) => {
      const bmr = 10 * weight_kg + 6.25 * height_cm - 5 * age + (sex === 'male' ? 5 : -161);
      return { bmr: Math.round(bmr), tdee: Math.round(bmr * ACTIVITY[activity]) };
    },
  }),
];
